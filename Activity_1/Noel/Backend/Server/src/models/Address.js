import mongoose from 'mongoose';
import { z } from 'zod';

const addressFields = {
  recipient: 80,
  phone: 25,
  street: 180,
  city: 80,
  province: 80,
  postalCode: 12,
};

export const addressInput = z.object(Object.fromEntries(
  Object.entries(addressFields).map(([key, max]) => [key, z.string().trim().min(1).max(max)]),
)).strict();

export const addressSchema = new mongoose.Schema(Object.fromEntries(
  Object.entries(addressFields).map(([key, maxlength]) => [key, { type: String, required: true, trim: true, maxlength }]),
), { _id: false });
