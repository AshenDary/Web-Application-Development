import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const accountSession = { deletedAt: { $exists: false } };
export const activeAccount = { ...accountSession, deletionPending: { $ne: true } };

async function requireSession(req, res, next, filter) {
	try {
		const token = req.cookies.token;
		if (!token) return res.status(401).json({ message: 'Authentication required' });
		const { id } = jwt.verify(token, process.env.JWT_SECRET);
		const user = await User.findOne({ ...filter, _id: id });
		if (!user) return res.status(401).json({ message: 'Authentication required' });
		req.user = user;
		next();
	} catch {
		return res.status(401).json({ message: 'Authentication required' });
	}
}

export const requireAuth = (req, res, next) => requireSession(req, res, next, activeAccount);
export const requireAccountSession = (req, res, next) => requireSession(req, res, next, accountSession);

export async function optionalAuth(req, res, next) {
	const token = req.cookies.token;
	if (token) {
		try {
			const { id } = jwt.verify(token, process.env.JWT_SECRET);
			req.user = await User.findOne({ ...activeAccount, _id: id }) || undefined;
		} catch {
			req.user = undefined;
		}
	}
	next();
}

export const requireAdmin = (req, res, next) => (
	req.user?.role === 'admin' ? next() : res.status(403).json({ message: 'Admin access required' })
);
export const requireSeller = (req, res, next) => (
	req.user?.role === 'seller' ? next() : res.status(403).json({ message: 'Seller access required' })
);

export const requireBuyer = (req, res, next) => (
	req.user?.role === 'user' ? next() : res.status(403).json({ message: 'Buyer access required' })
);
