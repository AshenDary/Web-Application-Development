import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { AddressDetails } from './ui/AddressDetails';
import { Button, ErrorMessage } from './ui';

const steps = [['scheduled', 'Preparing'], ['dispatched', 'Shipped'], ['delivered', 'Delivered']];
const formatDate = (value) => new Date(value).toLocaleString();

export default function DeliveryTracking({ order, onUpdate }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeRequest = useRef(null);
  const section = useRef(null);
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === '#delivery-tracking') section.current?.scrollIntoView({ block: 'start' });
  }, [hash]);
  const inProgress = order.status !== 'cancelled' && order.shipments?.some(({ status }) => status !== 'delivered');

  const refresh = useCallback(async (manual = false) => {
    if (activeRequest.current) {
      if (!manual) return;
      activeRequest.current.abort();
    }
    const request = new AbortController();
    activeRequest.current = request;
    if (manual) {
      setBusy(true);
      setError('');
    }
    try {
      const { order: updatedOrder } = await api('/orders/' + order._id, { signal: request.signal });
      if (!request.signal.aborted) onUpdate(updatedOrder);
    } catch (requestError) {
      if (manual && !request.signal.aborted) setError(requestError.message);
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        if (manual) setBusy(false);
      }
    }
  }, [order._id, onUpdate]);

  useEffect(() => {
    if (!inProgress) return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = setInterval(refreshWhenVisible, 10_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      activeRequest.current?.abort();
    };
  }, [inProgress, refresh]);

  return (
    <section ref={section} id="delivery-tracking" className="seller-panel buyer-tracking" aria-labelledby="tracking-heading">
      <div className="tracking-heading">
        <h2 id="tracking-heading">Delivery tracking</h2>
        {inProgress && <Button type="button" variant="secondary" disabled={busy} onClick={() => refresh(true)}>{busy ? 'Refreshing…' : 'Refresh tracking'}</Button>}
      </div>
      {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
      {order.deliveryAddress && <div><h3>Order address</h3><AddressDetails address={order.deliveryAddress} /></div>}
      {order.status === 'cancelled' ? <p>This order was cancelled.</p>
        : !order.shipments?.length ? <p>Tracking is unavailable for this earlier order.</p>
          : <ul className="shipment-list">
            {order.shipments.map((shipment, index) => {
              const current = steps.findIndex(([status]) => status === shipment.status);
              const items = order.items.filter((item) => item.seller === shipment.seller);
              return (
                <li className="tracking-parcel" key={shipment._id}>
                  <h3>{order.shipments.length > 1 ? `Parcel ${index + 1}` : 'Shipment'}</h3>
                  <p>{items.map((item) => `${item.name} ×${item.qty}`).join(', ')}</p>
                  <ol className="tracking-steps" aria-label="Shipment progress">
                    {steps.map(([status, label], step) => (
                      <li key={status} data-reached={step <= current} aria-current={step === current ? 'step' : undefined}>{label}</li>
                    ))}
                  </ol>
                  {shipment.trackingNumber && <p><strong>{shipment.courier}</strong> <span className="break-all font-mono">{shipment.trackingNumber}</span></p>}
                  {shipment.shippedAt && <p>Shipped {formatDate(shipment.shippedAt)}</p>}
                  {shipment.deliveredAt && <p>Delivered {formatDate(shipment.deliveredAt)}</p>}
                </li>
              );
            })}
          </ul>}
    </section>
  );
}
