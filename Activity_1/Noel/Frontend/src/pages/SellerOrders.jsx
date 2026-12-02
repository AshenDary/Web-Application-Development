import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { AddressDetails } from '../components/ui/AddressDetails';
import { Button, EmptyState, ErrorMessage, PageHeader, Spinner } from '../components/ui';

const filters = [['scheduled', 'To ship'], ['dispatched', 'Shipping'], ['delivered', 'Completed'], ['all', 'All']];

function TrackingForm({ shipment, endpoint, onSaved }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setSaving(true);
    try {
      await api(`${endpoint}/${shipment.orderId}/${shipment._id}/tracking`, {
        method: 'PATCH', body: JSON.stringify(details),
      });
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="dispatch-details">
      <summary className="btn-secondary">Edit tracking</summary>
      <form className="dispatch-form" onSubmit={submit}>
        <label className="seller-field">Courier<input className="control" name="courier" defaultValue={shipment.courier} required minLength={2} maxLength={80} /></label>
        <label className="seller-field">Tracking number<input className="control" name="trackingNumber" defaultValue={shipment.trackingNumber} required minLength={2} maxLength={80} /></label>
        {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
        <div><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save tracking'}</Button></div>
      </form>
    </details>
  );
}

export default function SellerOrders({ platform = false }) {
  const endpoint = platform ? '/admin/fulfillment' : '/seller/orders';
  const [shipments, setShipments] = useState(null);
  const [filter, setFilter] = useState('scheduled');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [updating, setUpdating] = useState('');

  function refresh() {
    setShipments(null);
    setError('');
    setRevision((current) => current + 1);
  }

  useEffect(() => {
    const request = new AbortController();
    api(endpoint, { signal: request.signal })
      .then(({ shipments: orders }) => setShipments(orders))
      .catch((requestError) => {
        if (!request.signal.aborted) setError(requestError.message);
      });
    return () => request.abort();
  }, [endpoint, revision]);

  async function changeStatus(shipment, action) {
    if (updating) return;
    setUpdating(shipment._id);
    setError('');
    setNotice('');
    try {
      await api(`${endpoint}/${shipment.orderId}/${shipment._id}/${action}`, { method: 'PATCH', body: '{}' });
      const shipping = action === 'ship';
      setNotice(shipping ? 'Shipment recorded. The buyer can now see the tracking number.' : 'Shipment marked as delivered.');
      setFilter(shipping ? 'dispatched' : 'delivered');
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdating('');
    }
  }

  const visible = shipments?.filter((shipment) => filter === 'all' || shipment.status === filter);
  return (
    <div className="seller-workspace">
      <PageHeader title={platform ? 'Platform shipments' : 'My orders'}>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-secondary" to={platform ? '/admin/orders' : '/seller'}>{platform ? 'All orders' : 'My listings'}</Link>
          <Button type="button" variant="secondary" onClick={refresh}>Refresh</Button>
        </div>
      </PageHeader>
      <div className="shipment-filters" aria-label="Filter orders" role="group">
        {filters.map(([status, label]) => {
          const count = shipments?.filter((shipment) => status === 'all' || shipment.status === status).length;
          return <button className="btn-secondary" type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{label}{count !== undefined && ` (${count})`}</button>;
        })}
      </div>
      {notice && <p className="seller-notice" role="status">{notice}</p>}
      {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
      {!shipments && !error && <Spinner label="Loading orders…" />}
      {visible?.length === 0 && <EmptyState>No shipments in this view.</EmptyState>}
      <ul className="shipment-list">
        {visible?.map((shipment) => (
          <li className="seller-panel" key={shipment._id}>
            <header className="shipment-card-header">
              <h2>{shipment.transactionId || 'Order shipment'}</h2>
              <span>{filters.find(([status]) => status === shipment.status)?.[1]}</span>
            </header>
            <div className="shipment-card-body">
              <ul aria-label="Items to ship" className="shipment-items">
                {shipment.items.map(({ name, qty }, index) => <li key={index}><strong>{name}</strong><span>×{qty}</span></li>)}
              </ul>
              {shipment.address && <div><h3>Ship to</h3><AddressDetails address={shipment.address} /></div>}
              {shipment.status === 'scheduled' ? (
                <div>
                  <Button type="button" disabled={Boolean(updating)} onClick={() => changeStatus(shipment, 'ship')}>
                    {updating === shipment._id ? 'Shipping…' : 'Ship order'}
                  </Button>
                </div>
              ) : (
                <>
                  <div><h3>Tracking</h3><p>{shipment.courier}</p><p className="break-all font-mono">{shipment.trackingNumber}</p></div>
                  {shipment.status === 'dispatched' && (
                    <div className="shipment-actions">
                      <TrackingForm shipment={shipment} endpoint={endpoint} onSaved={() => {
                        setNotice('Tracking details updated.');
                        refresh();
                      }} />
                      <Button type="button" disabled={Boolean(updating)} onClick={() => changeStatus(shipment, 'deliver')}>
                        {updating === shipment._id ? 'Saving…' : 'Mark delivered'}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
