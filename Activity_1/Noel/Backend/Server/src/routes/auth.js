import {Router} from 'express'; import rateLimit from 'express-rate-limit'; import Product from '../models/Product.js'; import { addressInput } from '../models/Address.js'; import bcrypt from 'bcrypt';import jwt from 'jsonwebtoken';import {z} from 'zod';import User from '../models/User.js';import {validate} from '../middleware/validate.js';import {accountSession,requireAccountSession,requireAuth} from '../middleware/auth.js';import {logActivity} from '../utils/activity.js'; const r=Router(), schema=z.object({name:z.string().trim().min(2).max(80),email:z.string().email(),password:z.string().min(8).max(128),role:z.enum(['user','seller']).default('user'),address:addressInput}), login=z.object({email:z.string().email(),password:z.string().min(8).max(128),role:z.enum(['user','seller','admin']).default('user')});const cookie=(res,user)=>{const token=jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'7d'});res.cookie('token',token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:604800000})};const dto=u=>({_id:u._id,name:u.name,email:u.email,role:u.role,points:u.points,address:u.address,deletionPending:u.deletionPending});r.post('/register',validate(schema),async(req,res,next)=>{try{const exists=await User.exists({email:req.body.email.toLowerCase()});if(exists)return res.status(409).json({message:'Unable to create account'});const user=await User.create({...req.body,email:req.body.email.toLowerCase(),passwordHash:await bcrypt.hash(req.body.password,12)});cookie(res,user);req.user=user;logActivity(req,'register');res.status(201).json({user:dto(user)})}catch(e){next(e)}});r.post('/login',validate(login),async(req,res,next)=>{try{const user=await User.findOne({...accountSession,email:req.body.email.toLowerCase()});if(!user||!await bcrypt.compare(req.body.password,user.passwordHash)){logActivity(req,'login_failure');return res.status(401).json({message:'Invalid email or password'})}if(req.body.role!==user.role)return res.status(403).json({message:'This account cannot sign in with the selected account type'});user.lastLoginAt=new Date();await user.save();cookie(res,user);req.user=user;logActivity(req,'login_success');res.json({user:dto(user)})}catch(e){next(e)}});r.post('/logout',requireAccountSession,(req,res)=>{logActivity(req,'logout');res.clearCookie('token',{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production'}).json({ok:true})});r.get('/me',requireAccountSession,(req,res)=>res.json({user:dto(req.user)}));
r.put('/me/address', requireAuth, validate(addressInput), async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.user._id, { $set: { address: req.body } }, { new: true, runValidators: true });
    if (!user) return res.status(401).json({ message: 'Authentication required' });
    res.json({ user: dto(user) });
  } catch (error) {
    next(error);
  }
});

const deletionInput = z.object({ password: z.string().min(1).max(128) }).strict();
const deletionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
});

r.delete('/me', requireAccountSession, deletionLimit, validate(deletionInput), async (req, res, next) => {
  try {
    const { _id, role, passwordHash } = req.user;
    if (role !== 'user' && role !== 'seller') return res.status(403).json({ message: 'Account deletion is unavailable.' });
    if (!await bcrypt.compare(req.body.password, passwordHash)) return res.status(403).json({ message: 'Incorrect password.' });

    // Keep only the account reference needed by existing orders and platform fulfillment.
    const account = await User.findOneAndUpdate({ ...accountSession, _id }, {
      $set: { deletionPending: true },
    }, { new: true });
    if (account) {
      if (role === 'seller') await Product.deleteMany({ createdBy: _id });
      await User.updateOne({ _id, deletionPending: true }, {
        $set: { name: 'Deleted account', email: `deleted-${_id}@deleted.invalid`, deletedAt: new Date() },
        $unset: { passwordHash: 1, address: 1, lastLoginAt: 1, deletionPending: 1, points: 1 },
      });
      logActivity(req, 'account_delete', { entityType: 'user', entityId: _id });
    }

    res.clearCookie('token', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }).json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default r;
