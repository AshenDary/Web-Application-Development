import { createContext, useContext, useEffect, useState } from 'react';
import CartNotice from '../components/ui/CartNotice';
import { activity, api } from '../lib/api';

const Cart = createContext({ items: [] });
export const useCart = () => useContext(Cart);
export const cartLimit = (item) => item.unavailable ? 0 : Math.max(0, Math.min(item.stock || 0, 20));

const storageKey = (buyerId) => `stash:cart:${buyerId}`;

function loadCart(buyerId) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(buyerId)));
    return Array.isArray(stored)
      ? stored.filter((item) => typeof item?._id === 'string' && Number.isInteger(item.qty) && item.qty > 0)
      : [];
  } catch {
    return [];
  }
}

export function forgetCart(buyerId) {
  try {
    localStorage.removeItem(storageKey(buyerId));
  } catch {
    // The cart can still be used in memory when storage is unavailable.
  }
}

export function CartProvider({ buyerId, children }) {
  const [{ items, notice }, setCart] = useState(() => ({ items: loadCart(buyerId), notice: null }));

  useEffect(() => {
    try {
      localStorage.setItem(storageKey(buyerId), JSON.stringify(items));
    } catch {
      // The cart can still be used in memory when storage is unavailable.
    }
  }, [buyerId, items]);

  const setItems = (change) => setCart((cart) => ({ ...cart, items: change(cart.items) }));

  function add(product) {
    setCart((cart) => {
      const existing = cart.items.find((item) => item._id === product._id);
      const qty = (existing?.qty ?? 0) + 1;
      const limit = cartLimit(product);
      if (qty > limit) {
        const message = limit === 0 ? `${product.name} is out of stock.`
          : `You can add up to ${limit} of ${product.name}.`;
        return { ...cart, notice: { title: 'Stock limit', message } };
      }
      const next = { ...product, qty, selected: existing?.selected ?? true };
      return {
        items: existing ? cart.items.map((item) => item._id === product._id ? next : item) : [...cart.items, next],
        notice: { title: 'Cart updated', message: `${product.name} added to your order` },
      };
    });
    activity('add_to_cart', { productId: product._id });
  }

  function update(id, qty) {
    setItems((current) => (
      qty > 0
        ? current.map((item) => item._id === id && (qty < item.qty || qty <= cartLimit(item)) ? { ...item, qty } : item)
        : current.filter((item) => item._id !== id)
    ));
  }

  function selectItems(ids, selected) {
    const selection = new Set(ids);
    setItems((current) => current.map((item) => selection.has(item._id) ? { ...item, selected } : item));
  }

  function removeItems(ids) {
    const removal = new Set(ids);
    setItems((current) => current.filter((item) => !removal.has(item._id)));
  }

  async function refreshStocks(signal) {
    const refreshed = await Promise.all(items.map(async (item) => {
      try {
        const { product } = await api(`/products/${item._id}`, { signal });
        return [item._id, { stock: product.stock, price: product.price, unavailable: false }];
      } catch (error) {
        return error.status === 404 ? [item._id, { stock: 0, unavailable: true }] : null;
      }
    }));
    if (signal?.aborted) return;
    const latest = new Map(refreshed.filter(Boolean));
    setItems((current) => current.map((item) => ({ ...item, ...latest.get(item._id) })));
  }

  return (
    <Cart.Provider value={{ items, add, update, selectItems, removeItems, refreshStocks }}>
      {children}
      {notice && <CartNotice {...notice} onDismiss={() => setCart((cart) => ({ ...cart, notice: null }))} />}
    </Cart.Provider>
  );
}
