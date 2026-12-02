import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';

const router = Router();
const queryInput = z.object({ query: z.string().trim().min(3).max(140) }).strict();
const unavailable = 'Address search is unavailable. Enter your address below.';

function addressResult(properties) {
  const { type, name, street, housenumber, locality, district, city, county, state, postcode, countrycode } = properties;
  if (countrycode !== 'PH') return null;

  const road = street || (type === 'street' ? name : '');
  const cityName = city || (type === 'city' ? name : '') || county || '';
  const streetLine = [road && [housenumber, road].filter(Boolean).join(' '), locality].filter(Boolean).join(', ');
  const label = [...new Set([road ? streetLine : name, locality, cityName, state, postcode].filter(Boolean))].join(', ');
  if (!label || !cityName) return null;
  return { label, street: streetLine, city: cityName, province: state || '', postalCode: postcode || '' };
}

router.post('/search', rateLimit({
  windowMs: 60_000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many searches. Try again shortly or enter your address below.' },
}), validate(queryInput), async (req, res) => {
  const url = new URL('https://photon.komoot.io/api/');
  url.search = new URLSearchParams({ q: req.body.query, countrycode: 'PH', limit: '6', lang: 'en' });
  res.set('Cache-Control', 'no-store');

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!response.ok) return res.status(503).json({ message: unavailable });
    const { features } = await response.json();
    if (!Array.isArray(features)) return res.status(503).json({ message: unavailable });
    const results = new Map();
    for (const { properties } of features) {
      const result = properties && addressResult(properties);
      if (result) results.set(result.label, result);
    }
    res.json({ results: [...results.values()] });
  } catch {
    res.status(503).json({ message: unavailable });
  }
});

export default router;
