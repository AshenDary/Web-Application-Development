import { useEffect, useState } from 'react';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, imageSrc } from '../lib/api';
import { Button, ErrorMessage, PageHeader, Spinner } from '../components/ui';

const categories = ['Tech', 'Jewelry', 'Watches', 'Vehicles', 'Fashion', 'Companions'];
const conditions = { NEW: 'New', TESTED: 'Tested', 'PRE-OWNED': 'Pre-owned', REFURBISHED: 'Refurbished' };
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const emptyListing = { name: '', description: '', category: 'Tech', condition: 'NEW', price: '', stock: '', autoRestock: false, baseStock: '' };

function ListingEditor({ id }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(id ? null : emptyListing);
  const [savedPhoto, setSavedPhoto] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    const request = new AbortController();
    api(`/seller/products/${id}`, { signal: request.signal })
      .then(({ product }) => {
        const { name, description, category, status, price, stock, imageUrl, autoRestock, baseStock } = product;
        setForm({ name, description, category, condition: status, price, stock, autoRestock: Boolean(autoRestock), baseStock: baseStock || '' });
        setSavedPhoto(imageSrc(imageUrl));
      })
      .catch((requestError) => {
        if (!request.signal.aborted) setLoadError(requestError.message);
      });
    return () => request.abort();
  }, [id]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function change({ target: { name, value } }) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function choose(event) {
    const next = event.target.files?.[0];
    setError('');
    if (next && (!imageTypes.includes(next.type) || next.size > 2 * 1024 * 1024)) {
      setError('Choose a JPEG, PNG, or WebP photo up to 2 MB.');
      event.target.value = '';
      setFile(null);
      return;
    }
    setFile(next ?? null);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const body = new FormData();
      const { baseStock, ...fields } = form;
      Object.entries(fields).forEach(([key, value]) => body.append(key, value));
      if (form.autoRestock) body.append('baseStock', baseStock);
      if (file) body.append('image', file);
      await api(id ? `/seller/products/${id}` : '/seller/products', { method: id ? 'PUT' : 'POST', body });
      navigate('/seller', { replace: true, state: { listingMessage: id ? 'Listing updated.' : 'Listing published.' } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  const photo = file ? preview : savedPhoto;
  return (
    <div className="seller-workspace">
      <PageHeader title={id ? 'Edit listing' : 'New listing'}>
        <Link className="btn-secondary" to="/seller"><ArrowLeft size={16} aria-hidden="true" /> My listings</Link>
      </PageHeader>
      {loadError && <div role="alert"><ErrorMessage>{loadError}</ErrorMessage></div>}
      {!form && !loadError && <Spinner label="Loading listing…" />}
      {form && (
        <form onSubmit={submit} aria-busy={saving}>
          <div className="seller-editor">
            <section className="seller-panel seller-photo" aria-labelledby="seller-photo-heading">
              <h2 id="seller-photo-heading">Product photo</h2>
              <div className="seller-photo-preview">
                {photo ? <img src={photo} alt="Listing photo preview" /> : <ImagePlus size={36} aria-hidden="true" />}
              </div>
              <label className="seller-field">Choose photo
                <input className="control seller-file" type="file" accept={imageTypes.join(',')} onChange={choose} required={!id} disabled={saving} aria-describedby="seller-photo-help" />
              </label>
              <p id="seller-photo-help" className="seller-help">JPEG, PNG or WebP · up to 2 MB</p>
            </section>
            <div className="seller-editor-fields">
              <section className="seller-panel seller-fields" aria-labelledby="seller-details-heading">
                <h2 id="seller-details-heading">Product details</h2>
                <label className="seller-field">Product name
                  <input className="control" name="name" value={form.name} onChange={change} minLength={2} maxLength={80} required />
                </label>
                <div className="seller-field-pair">
                  <label className="seller-field">Category
                    <select className="control" name="category" value={form.category} onChange={change}>
                      {[...new Set([...categories, form.category])].map((category) => <option key={category}>{category}</option>)}
                    </select>
                  </label>
                  <label className="seller-field">Condition
                    <select className="control" name="condition" value={form.condition} onChange={change}>
                      {Object.entries(conditions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </div>
                <label className="seller-field">Description
                  <textarea className="control" name="description" value={form.description} onChange={change} minLength={5} maxLength={400} rows={4} required />
                  <span className="seller-help">{form.description.length}/400 characters</span>
                </label>
              </section>
              <section className="seller-panel seller-fields" aria-labelledby="seller-inventory-heading">
                <h2 id="seller-inventory-heading">Price and stock</h2>
                <div className="seller-field-pair">
                  <label className="seller-field">Price (₱)
                    <input className="control" name="price" value={form.price} onChange={change} type="number" min={1} max={10000000} step="0.01" required />
                  </label>
                  <label className="seller-field">Stock quantity
                    <input className="control" name="stock" value={form.stock} onChange={change} type="number" min={id ? 0 : 1} max={999} required />
                  </label>
                </div>
                <button type="button" className="btn-secondary justify-self-start" aria-label="Automatically restock" aria-pressed={form.autoRestock}
                  onClick={() => setForm((current) => ({ ...current, autoRestock: !current.autoRestock, baseStock: current.baseStock || current.stock || '' }))}>
                  Automatically restock � {form.autoRestock ? 'On' : 'Off'}
                </button>
                {form.autoRestock && <label className="seller-field">Restock target
                  <input className="control" type="number" name="baseStock" value={form.baseStock} onChange={change} min={1} max={999} required />
                </label>}
              </section>
            </div>
          </div>
          {error && <div role="alert" className="mt-4"><ErrorMessage>{error}</ErrorMessage></div>}
          <div className="seller-form-actions">
            <Link className="btn-secondary" to="/seller">Cancel</Link>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : id ? 'Save changes' : 'Publish listing'}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function SellerProductForm() {
  const { id } = useParams();
  return <ListingEditor id={id} key={id ?? 'new'} />;
}
