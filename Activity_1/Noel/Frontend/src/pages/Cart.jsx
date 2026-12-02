import { useEffect, useState } from 'react';
import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, imageSrc } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { cartLimit, useCart } from '../context/CartContext';
import { Button, EmptyState, ErrorMessage, PageHeader } from '../components/ui';
import { AddressDetails } from '../components/ui/AddressDetails';
import { formatPeso, toCentavos } from '../lib/currency';

function CartItem({ item, disabled, onSelect, onUpdate, onRemove }) {
  const quantityLimit = cartLimit(item);
  const warning = !quantityLimit ? (item.unavailable ? 'Listing unavailable.' : 'Out of stock.')
    : item.qty > quantityLimit ? `Only ${quantityLimit} available for checkout.` : '';
  const stockMessageId = 'cart-stock-' + item._id;

  return (
    <li className="cart-row">
      <div className="cart-product">
        <button type="button" className="btn-secondary px-2" aria-label={`Select ${item.name}`} aria-pressed={item.selected !== false} aria-describedby={warning ? stockMessageId : undefined} disabled={disabled} onClick={() => onSelect([item._id], item.selected === false)}>
          {item.selected !== false ? 'Selected' : 'Select'}
        </button>
        <Link to={`/products/${item._id}`} className="cart-product-link">
          <img src={imageSrc(item.imageUrl)} alt="" />
          <span><strong>{item.name}</strong><small>{item.category}</small>{warning && <small id={stockMessageId} className="cart-stock-warning">{warning}</small>}</span>
        </Link>
      </div>
      <div className="cart-price"><span className="cart-mobile-label">Unit price</span>{formatPeso(item.price)}</div>
      <div className="cart-quantity">
        <span className="cart-mobile-label">Quantity</span>
        <div className="cart-stepper">
          <button type="button" aria-label={`Remove one ${item.name}`} disabled={disabled || item.qty <= 1} onClick={() => onUpdate(item._id, item.qty - 1)}><Minus size={15} aria-hidden="true" /></button>
          <span>{item.qty}</span>
          <button type="button" aria-label={`Add one ${item.name}`} disabled={disabled || item.qty >= quantityLimit} onClick={() => onUpdate(item._id, item.qty + 1)}><Plus size={15} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="cart-line-total"><span className="cart-mobile-label">Total</span>{formatPeso(toCentavos(item.price) * item.qty / 100)}</div>
      <button type="button" className="cart-remove" aria-label={`Remove ${item.name} from cart`} disabled={disabled} onClick={() => onRemove([item._id])}>
        <Trash2 size={16} aria-hidden="true" /> Remove
      </button>
    </li>
  );
}

export default function Cart() {
  const { items, update, selectItems, removeItems, refreshStocks } = useCart();
  const { user, updatePoints } = useAuth();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [checkingStock, setCheckingStock] = useState(items.length > 0);
  const navigate = useNavigate();
  const selected = items.filter((item) => item.selected !== false);
  const selectedCount = selected.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = selected.reduce((sum, item) => sum + toCentavos(item.price) * item.qty, 0);
  const feeCentavos = Math.round(subtotal / 40);
  const brokerageFee = feeCentavos / 100;
  const total = (subtotal + feeCentavos) / 100;
  const invalidSelection = selected.some((item) => item.qty > cartLimit(item));
  const checkoutDisabled = pending || checkingStock || invalidSelection || !user.address || !selected.length;
  const allSelected = selected.length === items.length;

  useEffect(() => {
    const controller = new AbortController();
    refreshStocks(controller.signal).finally(() => {
      if (!controller.signal.aborted) setCheckingStock(false);
    });
    return () => controller.abort();
  }, []);

  async function order() {
    if (checkoutDisabled) return;
    setError('');
    setPending(true);
    try {
      const { order: purchase, points } = await api('/orders', {
        method: 'POST',
        body: JSON.stringify({ items: selected.map((item) => ({ productId: item._id, qty: item.qty, unitPrice: toCentavos(item.price) / 100 })) }),
      });
      updatePoints(user._id, points);
      removeItems(selected.map((item) => item._id));
      navigate(`/orders/${purchase._id}`, { replace: true });
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 409) await refreshStocks();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="shopping-cart">
      <PageHeader title="Shopping cart">
        <Link className="cart-continue" to="/marketplace"><ArrowLeft size={16} aria-hidden="true" /> Continue shopping</Link>
      </PageHeader>
      {items.length === 0 ? <EmptyState>Your cart is empty.</EmptyState> : (
        <>
          <div className="card cart-row cart-column-headings" aria-hidden="true">
            <span>Product</span><span>Unit price</span><span>Quantity</span><span>Total price</span><span>Actions</span>
          </div>
          <ul className="card cart-items" aria-label="Products in cart">
            {items.map((item) => <CartItem key={item._id} item={item} disabled={pending} onSelect={selectItems} onUpdate={update} onRemove={removeItems} />)}
          </ul>
          <div className="card checkout-address">
            <div><strong>Delivery address</strong>
              {user.address ? <AddressDetails address={user.address} /> : <p>Add an address before placing your order.</p>}
            </div>
            <Link className="btn-secondary" to="/account" state={{ fromCart: true }}>{user.address ? 'Change address' : 'Add address'}</Link>
          </div>
          <section className="card cart-checkout" aria-label="Checkout summary" aria-busy={pending}>
            {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
            <div className="cart-checkout-row">
              <div className="cart-bulk-actions">
                <button type="button" className="btn-secondary" disabled={pending} onClick={() => selectItems(items.map((item) => item._id), !allSelected)}>
                  {allSelected ? 'Clear selection' : 'Select all'} ({items.length})
                </button>
                <button type="button" className="cart-remove" disabled={pending || !selected.length} onClick={() => removeItems(selected.map((item) => item._id))}>Remove selected</button>
              </div>
              <div className="cart-totals" aria-live="polite">
                <p>Total ({selectedCount} {selectedCount === 1 ? 'item' : 'items'}) <strong>{formatPeso(total)}</strong></p>
                <p className="cart-fee">Demo checkout · no payment will be collected</p>
                <p className="cart-fee">Brokerage fee included: {formatPeso(brokerageFee)}</p>
                {user?.points >= 250 && <p className="cart-fee">Silent Checkout active</p>}
              </div>
              <Button type="button" disabled={checkoutDisabled} onClick={order}>{pending ? 'Placing order…' : checkingStock ? 'Checking stock…' : 'Check out'}</Button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
