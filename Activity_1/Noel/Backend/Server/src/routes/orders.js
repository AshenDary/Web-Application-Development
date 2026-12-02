import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { activeAccount, requireAuth, requireBuyer } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { logActivity } from '../utils/activity.js';

const router = Router();
router.use(requireAuth, requireBuyer);
const schema = z.object({
	items: z.array(z.object({
		productId: z.string().regex(/^[a-f0-9]{24}$/i),
		unitPrice: z.number().min(0).optional(),
		qty: z.coerce.number().int().min(1).max(20),
	})).min(1).max(30),
}).strict().refine(({ items }) => new Set(items.map(({ productId }) => productId.toLowerCase())).size === items.length, {
	message: 'Combine duplicate product quantities into one line.', path: ['items'],
});

function transactionsAvailable() {
	const topology = mongoose.connection.client?.topology?.description?.type;
	return topology === 'ReplicaSetWithPrimary' || topology === 'Sharded';
}

async function applyOrder(req, session, state) {
	const items = [];
	const shipments = new Map();

	for (const item of req.body.items) {
		const options = { new: true };
		if (session) options.session = session;

		const product = await Product.findOneAndUpdate(
			{ _id: item.productId, isActive: true, stock: { $gte: item.qty }, ...(req.user.points >= 5000 ? {} : { blackTier: { $ne: true } }) },
			{ $inc: { stock: -item.qty } },
			options,
		);

		if (!product) {
			const available = await Product.findOne({
				_id: item.productId, isActive: true,
				...(req.user.points >= 5000 ? {} : { blackTier: { $ne: true } }),
			}).select('stock name').session(session);
			const message = available
				? available.stock > 0 ? `Only ${available.stock} of ${available.name} available.` : `${available.name} is out of stock.`
				: 'A listing in your cart is no longer available.';
			throw Object.assign(new Error(message), { status: 409 });
		}

		state.reservations.push({ productId: product._id, qty: item.qty });
		const cents = Math.round(product.price * 100);
		if (item.unitPrice !== undefined && Math.round(item.unitPrice * 100) !== cents) {
			throw Object.assign(new Error(`The price of ${product.name} changed. Review your cart and try again.`), { status: 409 });
		}
		const owner = product.createdBy && await User.findById(product.createdBy).select('role').session(session);
		const seller = owner?.role === 'seller' ? owner._id : null;
		shipments.set(String(seller), { seller, status: 'scheduled' });
		items.push({ product: product._id, seller, name: product.name, status: product.status || 'VERIFIED', unitPrice: cents / 100, qty: item.qty });
	}

	const subtotalCentavos = items.reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.qty, 0);
	const feeCentavos = Math.round(subtotalCentavos / 40);
	const subtotal = subtotalCentavos / 100;
	const brokerageFee = feeCentavos / 100;
	const total = (subtotalCentavos + feeCentavos) / 100;
	const points = Math.floor(total / 100);
	const orderData = { user: req.user._id, deliveryAddress: req.user.address.toObject(), shipments: [...shipments.values()], items, subtotal, brokerageFee, total, status: 'completed', paymentStatus: 'confirmed', fulfillmentStatus: 'scheduled', transactionId: `TRX-${randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}-BLK`, brokerId: `BRK-${randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`, estimatedDeliveryAt: new Date(Date.now() + 3 * 86400000), pointsEarned: points };

	if (session) {
		[state.order] = await Order.create([orderData], { session });
	} else {
		state.order = await Order.create(orderData);
	}

	const buyer = await User.findOneAndUpdate(
		{ ...activeAccount, _id: req.user._id, $or: [{ role: 'user' }, { role: { $exists: false } }] },
		{ $inc: { points } },
		{ new: true, session },
	).select('points');
	if (!buyer) throw Object.assign(new Error('Buyer access required'), { status: 403 });
	state.points = buyer.points;
}

async function applyOrderWithoutTransactions(req) {
	const state = { order: null, reservations: [] };

	try {
		await applyOrder(req, null, state);
		return state;
	} catch (error) {
		if (state.order) await Order.deleteOne({ _id: state.order._id });

		for (const reservation of state.reservations) {
			await Product.updateOne(
				{ _id: reservation.productId },
				{ $inc: { stock: reservation.qty } },
			);
		}

		throw error;
	}
}

router.post('/', validate(schema), async (req, res, next) => {
	try {
		if (!req.user.address) return res.status(400).json({ message: 'Save a delivery address before checking out.' });
		const ownListing = await Product.exists({ _id: { $in: req.body.items.map((item) => item.productId) }, createdBy: req.user._id });
		if (ownListing) return res.status(400).json({ message: "You can't buy your own listing" });
		let result;

		if (transactionsAvailable()) {
			const session = await mongoose.startSession();
			try {
				await session.withTransaction(async () => {
					const state = { order: null, reservations: [] };
					await applyOrder(req, session, state);
					result = state;
				});
			} finally {
				await session.endSession();
			}
		} else {
			result = await applyOrderWithoutTransactions(req);
		}

		const { order, points } = result;
		logActivity(req, 'order_placed', { entityType: 'order', entityId: order._id });
		res.status(201).json({ order, points });
	} catch (error) {
		if (error.status === 409) return res.status(409).json({ message: error.message });
		next(error);
	}
});

router.get('/mine', async (req, res, next) => {
	try {
		res.json({ orders: await Order.find({ user: req.user._id }).sort({ createdAt: -1 }) });
	} catch (error) {
		next(error);
	}
});

router.get('/:id', async (req, res, next) => {
	try {
		const { id } = req.params;
		const identifier = mongoose.isValidObjectId(id) ? { _id: id } : { transactionId: id.toUpperCase() };
		const order = await Order.findOne({ ...identifier, user: req.user._id });
		if (!order) return res.status(404).json({ message: 'Transfer not found' });
		res.json({ order });
	} catch (error) {
		next(error);
	}
});



export default router;
