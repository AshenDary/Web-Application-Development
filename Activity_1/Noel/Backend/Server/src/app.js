import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import cookieParser from 'cookie-parser';
import auth from './routes/auth.js';
import addresses from './routes/addresses.js';
import products from './routes/products.js';
import orders from './routes/orders.js';
import admin from './routes/admin.js';
import seller from './routes/seller.js';
import images from './routes/images.js';
import misc from './routes/misc.js';
import {errorHandler,notFound} from './middleware/validate.js';

const app=express();app.set('trust proxy',1);app.use(helmet());app.use(cors({origin:process.env.CLIENT_ORIGIN?.split(',')||'http://localhost:5173',credentials:true}));app.use(express.json({limit:'20kb'}));app.use(cookieParser());app.use(mongoSanitize());app.use('/api',rateLimit({windowMs:15*60*1000,max:500,standardHeaders:true,legacyHeaders:false}));app.use('/api/auth/login',rateLimit({windowMs:15*60*1000,max:10}),auth);app.use('/api/auth/register',rateLimit({windowMs:60*60*1000,max:8}),auth);app.use('/api/auth',auth);app.use('/api/addresses',addresses);app.use('/api/images',images);app.use('/api/seller',rateLimit({windowMs:60*60*1000,max:30,standardHeaders:true,legacyHeaders:false}),seller);app.use('/api/products',products);app.use('/api/orders',orders);app.use('/api/admin',admin);app.use('/api',misc);app.use(notFound);app.use(errorHandler);export default app;
