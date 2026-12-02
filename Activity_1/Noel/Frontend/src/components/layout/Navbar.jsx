import { Link, NavLink } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { accountHome, useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { workspaceTabs } from './workspaceTabs';
import { PixelCart } from '../ui/PixelIcons';

const pagesByRole = {
  user: ['marketplace', 'hot-drops', 'rewards', 'orders'],
  seller: ['seller', 'shipping'],
  admin: ['admin'],
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const { items } = useCart();
  const buyer = user.role === 'user';
  const count = items.reduce((total, item) => total + item.qty, 0);
  const home = accountHome(user.role);

  return (
    <header className="desktop-menubar sticky top-0 z-30">
      <div className="desktop-menubar-inner">
        <Link to={home} className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="desktop-brand-mark">S</span><span className="desktop-wordmark">STASH</span>
        </Link>
        <nav aria-label="Store pages" className="desktop-menu-tabs">
          {(pagesByRole[user.role] ?? []).map((page) => {
            const { title, icon: Icon, path } = workspaceTabs[page];
            return (
              <NavLink end={page === 'seller'} key={page} to={page === 'admin' ? home : path ?? `/${page}`} className="desktop-menu-link">
                <Icon size={18} /><span>{title}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="desktop-menu-tools">
          {buyer && (
            <Link to="/cart" aria-label="Cart" className="desktop-tool-button">
              <PixelCart size={19} />
              {count > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center desktop-cart-count px-1 text-[11px] font-bold">{count}</span>}
            </Link>
          )}
          {user.role !== 'admin' && (
            <Link to={buyer ? '/account' : '/seller/account'} className="desktop-tool-button" aria-label="My account" title="My account">
              <UserRound size={18} aria-hidden="true" />
            </Link>
          )}
          <div className="hidden text-right text-sm sm:block">
            <p className="font-medium text-black">{user.name}</p>
            {buyer && <p className="font-mono text-xs text-black">{user.points} points</p>}
          </div>
          <button type="button" aria-label="Log out" className="desktop-tool-button" onClick={logout}>
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
