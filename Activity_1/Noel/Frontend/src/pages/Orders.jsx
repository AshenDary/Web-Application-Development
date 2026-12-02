import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { EmptyState, ErrorMessage, PageHeader, Spinner } from '../components/ui';
import { formatPeso } from '../lib/currency';

const receiptCode = (id) => `TRX-${id.slice(-5).toUpperCase()}-BLK`;

function deliveryLabel(order) {
  if (order.status === 'cancelled') return 'Cancelled';
  if (!order.shipments?.length) return 'Tracking unavailable';
  if (order.shipments.every((shipment) => shipment.status === 'delivered')) return 'Delivered';
  if (order.shipments.every((shipment) => shipment.status === 'scheduled')) return 'Preparing';
  return 'Shipping';
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    api('/orders/mine', { signal: request.signal })
      .then((result) => setOrders(result.orders))
      .catch((requestError) => {
        if (!request.signal.aborted) setError(requestError.message || 'Unable to load orders.');
      });
    return () => request.abort();
  }, []);

  return (
    <>
      <PageHeader title="My orders"><Link className="btn-secondary" to="/orders/sample">View sample receipt</Link></PageHeader>
      {error && <div role="alert"><ErrorMessage>{error}</ErrorMessage></div>}
      {!orders && !error && <Spinner label="Loading orders…" />}
      {orders?.length === 0 && <EmptyState>No orders yet.</EmptyState>}
      {orders?.length > 0 && (
        <ul className="card buyer-order-list" aria-label="Your orders">
          {orders.map((order) => {
            const receipt = `/orders/${order._id}`;
            const reference = order.transactionId || receiptCode(order._id);
            return (
              <li key={order._id} className="buyer-order-row">
                <div><strong>{reference}</strong><p>{order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Timestamp unavailable'}</p></div>
                <div><strong>{formatPeso(order.total)}</strong><p>{deliveryLabel(order)}</p></div>
                <div className="flex flex-wrap gap-2">
                  {order.shipments?.length > 0 && (
                    <Link className="btn-primary" to={receipt + '#delivery-tracking'} aria-label={`Track delivery for ${reference}`}>Track delivery</Link>
                  )}
                  <Link className="btn-secondary" to={receipt} aria-label={`View receipt for ${reference}`}>View receipt</Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
