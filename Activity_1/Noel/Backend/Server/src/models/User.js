import mongoose from 'mongoose';
import { addressSchema } from './Address.js';

const schema=new mongoose.Schema({name:{type:String,required:true,trim:true,maxlength:80},email:{type:String,required:true,unique:true,lowercase:true,trim:true},passwordHash:{type:String,required:true},role:{type:String,enum:['user','seller','admin'],default:'user'},points:{type:Number,default:0,min:0},address:addressSchema,lastLoginAt:Date,deletionPending:Boolean,deletedAt:Date},{timestamps:true}); export default mongoose.model('User',schema);
