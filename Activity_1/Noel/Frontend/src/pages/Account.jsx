import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { forgetCart } from '../context/CartContext';
import AddressFields, { readAddress } from '../components/ui/AddressFields';
import { AddressDetails } from '../components/ui/AddressDetails';
import { Button, ErrorMessage, PageHeader } from '../components/ui';

function DeleteAccount({ buyerId, seller, pendingDeletion }) {
  const [confirming, setConfirming] = useState(Boolean(pendingDeletion));
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  async function remove(event) {
    event.preventDefault();
    if (deleting) return;
    const password = new FormData(event.currentTarget).get('confirmPassword');
    setDeleting(true);
    setError('');
    try {
      await api('/auth/me', { method: 'DELETE', body: JSON.stringify({ password }) });
      if (buyerId) forgetCart(buyerId);
      window.location.replace('/login?account=deleted');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="seller-panel seller-fields account-deletion" aria-labelledby="delete-account-heading">
      <h2 id="delete-account-heading" className="text-xl">Delete account</h2>
      <p className="text-sm">{seller ? 'Deleting your account also permanently deletes all your listings.' : 'Deleting your account permanently removes your access to STASH.'}</p>
      {pendingDeletion && <p role="status" className="text-sm">Account deletion is pending. Enter your password to finish deleting your account.</p>}
      {confirming ? (
        <form className="account-delete-form" onSubmit={remove} aria-busy={deleting}>
          <label className="seller-field">Confirm your password
            <input className="control" name="confirmPassword" type="password" autoComplete="current-password" maxLength={128} disabled={deleting} required autoFocus />
          </label>
          {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
          <div className="seller-form-actions">
            {!pendingDeletion && <Button type="button" variant="secondary" disabled={deleting} onClick={() => { setConfirming(false); setError(''); }}>Cancel</Button>}
            <button className="btn-secondary account-delete-confirm" type="submit" disabled={deleting}>
              {deleting ? 'Deleting…' : 'Permanently delete account'}
            </button>
          </div>
        </form>
      ) : (
        <div><button className="btn-secondary account-delete-trigger" type="button" onClick={() => setConfirming(true)}>Delete my account</button></div>
      )}
    </section>
  );
}

export default function Account() {
  const { user, saveAddress } = useAuth();
  const { state } = useLocation();
  const [editing, setEditing] = useState(!user.address || state?.fromCart === true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const address = readAddress(new FormData(event.currentTarget));
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await saveAddress(address);
      setEditing(false);
      setMessage('Address saved.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="seller-workspace account-workspace">
      <PageHeader title="My account">{state?.fromCart && !user.deletionPending && <Link className="btn-secondary" to="/cart">Back to cart</Link>}</PageHeader>
      <div className="account-columns">
        <section className="seller-panel seller-fields" aria-labelledby="account-details">
          <h2 id="account-details" className="text-xl">Account details</h2>
          <dl className="account-data">
            <div><dt>Name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Account type</dt><dd>{user.role === 'seller' ? 'Seller' : 'Buyer'}</dd></div>
          </dl>
        </section>
        {!user.deletionPending && <section className="seller-panel seller-fields" aria-labelledby="account-address">
          <h2 id="account-address" className="text-xl">{user.role === 'seller' ? 'Shop address' : 'Delivery address'}</h2>
          {message && <p role="status">{message}</p>}
          {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
          {editing ? (
            <form className="account-address-form" onSubmit={submit} aria-busy={saving}>
              <AddressFields initialAddress={user.address} disabled={saving} />
              <div className="seller-form-actions">
                {user.address && <Button type="button" variant="secondary" onClick={() => { setEditing(false); setError(''); }} disabled={saving}>Cancel</Button>}
                <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save address'}</Button>
              </div>
            </form>
          ) : (
            <>
              <AddressDetails address={user.address} />
              <div><Button type="button" variant="secondary" onClick={() => { setEditing(true); setMessage(''); }}>Edit address</Button></div>
            </>
          )}
        </section>}
      </div>
      <DeleteAccount buyerId={user.role === 'user' ? user._id : null} seller={user.role === 'seller'} pendingDeletion={user.deletionPending} />
    </div>
  );
}
