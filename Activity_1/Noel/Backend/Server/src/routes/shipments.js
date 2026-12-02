import mongoose from 'mongoose';
import { Router } from 'express';
import { z } from 'zod';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const optionalShippingField = z.string().trim().max(80)
  .refine((value) => !value || value.length >= 2).optional();
const shippingDetails = z.object({
  courier: optionalShippingField,
  trackingNumber: optionalShippingField,
}).strict();

async function shipmentOwners(user) {
  if (user.role !== 'admin') return [user._id];
  const retired = await User.find({
    role: 'seller',
    $or: [{ deletionPending: true }, { deletedAt: { $exists: true } }],
  }).select('_id').lean();
  return [null, ...retired.map((seller) => seller._id)];
}
const orderFilter = { paymentStatus: 'confirmed', status: { $ne: 'cancelled' } };

router.get('/', async (req, res, next) => {
  try {
    const sellers = await shipmentOwners(req.user);
    const ownerIds = new Set(sellers.map(String));
    const orders = await Order.find({
      ...orderFilter,
      shipments: { $elemMatch: { seller: { $in: sellers } } },
    }).select('transactionId createdAt deliveryAddress items shipments').sort({ createdAt: -1 }).lean();
    const shipments = orders.flatMap((order) => order.shipments
      .filter((shipment) => ownerIds.has(String(shipment.seller ?? null)))
      .map((shipment) => ({
        _id: shipment._id,
        status: shipment.status,
        courier: shipment.courier,
        trackingNumber: shipment.trackingNumber,
        shippedAt: shipment.shippedAt,
        deliveredAt: shipment.deliveredAt,
        orderId: order._id,
        transactionId: order.transactionId,
        createdAt: order.createdAt,
        address: order.deliveryAddress,
        items: order.items
          .filter((item) => String(item.seller ?? null) === String(shipment.seller ?? null))
          .map(({ name, qty, unitPrice }) => ({ name, qty, unitPrice })),
      })));
    res.json({ shipments });
  } catch (error) {
    next(error);
  }
});

const trackingDetails = z.object({
  courier: z.string().trim().min(2).max(80),
  trackingNumber: z.string().trim().min(2).max(80),
}).strict();

function transitionShipment(from, to, fields) {
  return async (req, res, next) => {
    try {
      const { orderId, shipmentId } = req.params;
      if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(shipmentId)) {
        return res.status(404).json({ message: 'Shipment not found' });
      }
      const sellerIds = await shipmentOwners(req.user);
      const order = await Order.findOneAndUpdate({
        ...orderFilter,
        _id: orderId,
        shipments: { $elemMatch: { _id: shipmentId, seller: { $in: sellerIds }, status: from } },
      }, {
        $set: { 'shipments.$.status': to, ...fields(req) },
      });
      if (!order) return res.status(409).json({ message: 'This shipment cannot be updated from its current status.' });
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  };
}

router.patch('/:orderId/:shipmentId/ship', validate(shippingDetails), transitionShipment('scheduled', 'dispatched', (req) => ({
  'shipments.$.courier': req.body.courier || 'STASH Demo Delivery',
  'shipments.$.trackingNumber': req.body.trackingNumber || 'DEMO-' + req.params.shipmentId.slice(-10).toUpperCase(),
  'shipments.$.shippedAt': new Date(),
})));

router.patch('/:orderId/:shipmentId/tracking', validate(trackingDetails), transitionShipment('dispatched', 'dispatched', (req) => ({
  'shipments.$.courier': req.body.courier,
  'shipments.$.trackingNumber': req.body.trackingNumber,
})));

router.patch('/:orderId/:shipmentId/deliver', transitionShipment('dispatched', 'delivered', () => ({
  'shipments.$.deliveredAt': new Date(),
})));

export default router;
