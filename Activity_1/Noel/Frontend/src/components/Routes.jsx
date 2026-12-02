import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { accountHome, useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

export default function AccountRoute({ role }) {
  const { user, loading } = useAuth();
  const { pathname, search, hash } = useLocation();

  if (loading) return <Spinner label="Checking session…" />;
  if (!user) return <Navigate to="/login" state={{ from: { pathname, search, hash }, role }} replace />;
  if (user.deletionPending) {
    const accountPath = user.role === 'seller' ? '/seller/account' : '/account';
    if (pathname.replace(/\/$/, '').toLowerCase() !== accountPath) return <Navigate to={accountPath} replace />;
  }
  return user.role === role ? <Outlet /> : <Navigate to={accountHome(user.role)} replace />;
}
