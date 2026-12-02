import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PackageOpen, Plus } from 'lucide-react';
import { api, imageSrc } from '../lib/api';
import { ErrorMessage, PageHeader, Spinner } from '../components/ui';
import Pagination from '../components/ui/Pagination';
import { formatPeso } from '../lib/currency';

export default function SellerDashboard() {
  const { state } = useLocation();
  const [listings, setListings] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setListings(null);
    setError('');
    api(`/seller/products?page=${page}&limit=5`, { signal: request.signal })
      .then((result) => {
        if (page > result.pages) setPage(result.pages);
        else setListings(result);
      })
      .catch((requestError) => {
        if (!request.signal.aborted) setError(requestError.message);
      });
    return () => request.abort();
  }, [page, revision]);

  async function remove(id) {
    if (removing || !window.confirm('Remove this listing from the marketplace?')) return;
    setRemoving(id);
    setError('');
    try {
      await api(`/seller/products/${id}`, { method: 'DELETE' });
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRemoving('');
    }
  }

  return (
    <div className="seller-workspace">
      <PageHeader title="My listings">
        <Link className="btn-primary" to="/seller/new"><Plus size={18} aria-hidden="true" /> New listing</Link>
      </PageHeader>
      {state?.listingMessage && <p className="seller-notice" role="status">{state.listingMessage}</p>}
      {error && (
        <div role="alert">
          <ErrorMessage>{error}</ErrorMessage>
          {!listings && <button type="button" className="btn-secondary" onClick={() => setRevision((value) => value + 1)}>Try again</button>}
        </div>
      )}
      {!listings && !error && <Spinner label="Loading listings…" />}
      {listings && (listings.products.length ? (
        <>
          <div className="seller-panel seller-catalog">
            <p className="seller-catalog-count">{listings.total.toLocaleString()} {listings.total === 1 ? 'listing' : 'listings'}</p>
            <div className="seller-catalog-grid seller-catalog-labels" aria-hidden="true">
              <span>Product</span><span>Price</span><span>Stock</span><span>Actions</span>
            </div>
            <ul aria-label="Your listings">
              {listings.products.map((product) => (
                <li className="seller-catalog-grid seller-listing" key={product._id}>
                  <div className="seller-item">
                    <img src={imageSrc(product.imageUrl)} alt="" loading="lazy" />
                    <div><h2>{product.name}</h2><p>{product.category} · {product.status}</p></div>
                  </div>
                  <p className="seller-amount"><span className="seller-mobile-label">Price</span><span>{formatPeso(product.price)}</span></p>
                  <p className="seller-amount"><span className="seller-mobile-label">Stock</span><span>{product.stock ? `${product.stock} in stock` : 'Out of stock'}</span></p>
                  <div className="seller-listing-actions">
                    <Link className="btn-secondary" aria-label={`Edit ${product.name}`} to={`/seller/${product._id}/edit`}>Edit</Link>
                    <button type="button" className="seller-remove" aria-label={`Remove ${product.name}`} disabled={Boolean(removing)} onClick={() => remove(product._id)}>
                      {removing === product._id ? 'Removing…' : 'Remove'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <Pagination {...listings} onChange={setPage} />
        </>
      ) : (
        <div className="seller-panel seller-empty">
          <PackageOpen size={34} aria-hidden="true" />
          <h2>No listings yet</h2>
          <p>Publish your first product to show it in the marketplace.</p>
        </div>
      ))}
    </div>
  );
}
