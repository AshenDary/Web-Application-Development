import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { accountHome, useAuth } from '../context/AuthContext';
import WindowTitle from '../components/layout/WindowTitle';
import useWindowMotion from '../components/layout/useWindowMotion';
import { AuthDeskBar, AuthDesktopApps } from '../components/layout/AuthDesktop';
import DesktopWalker from '../components/layout/DesktopWalker';
import AddressFields, { readAddress } from '../components/ui/AddressFields';
import { PixelKey } from '../components/ui/PixelIcons';

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current';
const field = 'control auth-field';

export default function AuthForm({ register = false }) {
  const { login, register: signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const adminLogin = !register && location.state?.role === 'admin';
  const defaultRole = location.state?.role === 'seller' ? 'seller' : 'user';
  const [accountRole, setAccountRole] = useState(defaultRole);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const title = register ? 'Create account' : adminLogin ? 'Admin sign-in' : 'Log in';
  const frame = useWindowMotion(title);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const { name, email, password, role } = Object.fromEntries(form);
    setError('');
    setPending(true);
    try {
      const account = register
        ? await signUp({ name, email, password, role, address: readAddress(form) })
        : await login({ email, password, role });
      const requested = account.role === location.state?.role && location.state.from;
      navigate(requested || accountHome(account.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="desktop-auth">
      <AuthDeskBar />
      <AuthDesktopApps />

      <main className={register ? "desktop-auth-stage desktop-registration-stage" : "desktop-auth-stage"}>
        <section aria-labelledby="auth-title" className="desktop-window desktop-auth-window" ref={frame}>
          <WindowTitle title={title} id="auth-title" icon={PixelKey} />
          <div className="desktop-window-content">
            <div className="auth-account">
              <span className="auth-account-icon"><PixelKey size={24} /></span>
              <span>STASH account</span>
            </div>
            {!register && new URLSearchParams(location.search).get('account') === 'deleted' && <p className="seller-notice" role="status">Your account was deleted.</p>}
            <form className="space-y-5" onSubmit={submit} aria-busy={pending}>
              <div className={register ? "auth-registration-grid" : undefined}>
                <div className="space-y-5">
                  {register && <label className="block space-y-2 text-sm font-medium">
                    <span>Name</span>
                    <input className={field} name="name" autoComplete="name" minLength={2} required />
                  </label>}
                  {adminLogin ? <input type="hidden" name="role" value="admin" /> : (
                    <fieldset className="space-y-2 text-sm font-medium">
                      <legend>{register ? 'Account type' : 'Log in as'}</legend>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" className="btn-secondary" aria-pressed={accountRole === 'user'} onClick={() => setAccountRole('user')}>Buyer</button>
                        <button type="button" className="btn-secondary" aria-pressed={accountRole === 'seller'} onClick={() => setAccountRole('seller')}>Seller</button>
                      </div>
                    </fieldset>
                  )}
                  <label className="block space-y-2 text-sm font-medium">
                    <span>Email</span>
                    <input className={field} name="email" type="email" autoComplete={register ? 'email' : 'username'} required />
                  </label>
                  <div>
                    <label htmlFor="auth-password" className="mb-2 block text-sm font-medium">Password</label>
                    <div className="relative">
                      <input id="auth-password" className={`${field} pr-12`} name="password" type={showPassword ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} minLength={8} required />
                      <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-1 right-1 grid w-10 place-items-center text-black hover:bg-panel">
                        {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                </div>
                {register && (
                  <fieldset className="registration-address">
                    <legend>{accountRole === 'seller' ? 'Shop address' : 'Delivery address'}</legend>
                    <AddressFields disabled={pending} />
                  </fieldset>
                )}
              </div>
              {error && <p role="alert" className="desktop-error p-3 text-sm">{error}</p>}
              <button type="submit" disabled={pending} className="btn-primary w-full">
                {pending ? (register ? 'Creating account…' : 'Logging in…') : title}
              </button>
            </form>
            {!adminLogin && <p className="mt-7 border-t border-line pt-5 text-center text-sm text-black">
              {register ? 'Already have an account?' : 'New to STASH?'}{' '}
              <Link to={register ? '/login' : '/register'} state={location.state} className={`font-semibold text-black underline underline-offset-4 ${focus}`}>
                {register ? 'Log in' : 'Sign up'}
              </Link>
            </p>}
          </div>
        </section>
      </main>
      <DesktopWalker />
    </div>
  );
}
