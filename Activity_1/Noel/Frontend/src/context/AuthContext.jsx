import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const Auth = createContext(null);
export const useAuth = () => useContext(Auth);

export function accountHome(role) {
  if (role === 'seller') return '/seller';
  if (role === 'admin') return '/admin/products';
  return '/marketplace';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const request = new AbortController();
    api('/auth/me', { signal: request.signal })
      .then(({ user: account }) => setUser((current) => current ?? account))
      .catch(() => {})
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, []);

  async function authenticate(action, body) {
    const { user: account } = await api(`/auth/${action}`, { method: 'POST', body: JSON.stringify(body) });
    setUser(account);
    return account;
  }

  const value = {
    user,
    loading,
    login: (body) => authenticate('login', body),
    register: (body) => authenticate('register', body),
    async logout() {
      await api('/auth/logout', { method: 'POST' });
      window.location.replace('/login');
    },
    async saveAddress(address) {
      const { user: account } = await api('/auth/me/address', { method: 'PUT', body: JSON.stringify(address) });
      setUser((current) => current?._id === account._id ? { ...current, address: account.address } : current);
    },
    updatePoints(userId, points) {
      setUser((current) => current?._id === userId && Number.isFinite(points) ? { ...current, points } : current);
    },
  };

  return <Auth.Provider value={value}>{children}</Auth.Provider>;
}
