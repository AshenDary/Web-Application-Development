import mongoose from 'mongoose';
import { addressSchema } from './Address.js';

const shipmentSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['scheduled', 'dispatched', 'delivered'], default: 'scheduled' },
  courier: String,
  trackingNumber: String,
  shippedAt: Date,
  deliveredAt: Date,
});

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: String,
    status: { type: String, default: 'VERIFIED' },
    unitPrice: { type: Number, min: 0 },
    qty: { type: Number, min: 1 },
  }],
  deliveryAddress: addressSchema,
  shipments: { type: [shipmentSchema], default: undefined },
  subtotal: { type: Number, required: true, min: 0 },
  brokerageFee: { type: Number, required: true, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['pending', 'processing', 'completed', 'cancelled'], default: 'pending' },
  paymentStatus: { type: String, enum: ['pending', 'confirmed', 'refunded'], default: 'pending' },
  fulfillmentStatus: { type: String, enum: ['awaiting', 'scheduled', 'dispatched', 'delivered'], default: 'awaiting' },
  transactionId: { type: String, trim: true, index: true, sparse: true },
  brokerId: { type: String, trim: true },
  estimatedDeliveryAt: Date,
  pointsEarned: { type: Number, min: 0 },
}, { timestamps: true });

schema.index({ 'shipments.seller': 1, createdAt: -1 });

export default mongoose.model('Order', schema);
