import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { Button } from './index';

const addressFields = [
  ['recipient', 'Recipient name', 'shipping name', 80],
  ['phone', 'Phone number', 'shipping tel', 25],
  ['street', 'Street address', 'shipping street-address', 180],
  ['city', 'City or municipality', 'shipping address-level2', 80],
  ['province', 'Province or region', 'shipping address-level1', 80],
  ['postalCode', 'Postal code', 'shipping postal-code', 12],
];

export function readAddress(form) {
  return Object.fromEntries(addressFields.map(([name]) => [name, form.get(name)]));
}

export default function AddressFields({ initialAddress, disabled = false }) {
  const [address, setAddress] = useState(() => Object.fromEntries(
    addressFields.map(([name]) => [name, initialAddress?.[name] ?? '']),
  ));
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [message, setMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const request = useRef(null);
  const help = useId();

  useEffect(() => () => request.current?.abort(), []);

  function changeQuery(event) {
    request.current?.abort();
    setQuery(event.target.value);
    setSearching(false);
    setMessage('');
    setMatches([]);
  }

  async function search() {
    const value = query.trim();
    if (disabled || searching || value.length < 3) return;
    const controller = new AbortController();
    request.current = controller;
    setSearching(true);
    setMessage('');
    setMatches([]);
    try {
      const { results } = await api('/addresses/search', {
        method: 'POST', body: JSON.stringify({ query: value }), signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setMatches(results);
      setMessage(results.length ? 'Select a match to fill your address.' : 'No matches found. Try a nearby street or enter your address below.');
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error.message);
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  function choose(match) {
    setAddress((current) => ({
      ...current,
      street: match.street || current.street,
      city: match.city,
      province: match.province,
      postalCode: match.postalCode,
    }));
    setMatches([]);
    setMessage('Review the filled fields and add your house or unit number if needed.');
  }

  return (
    <div className="address-fields">
      <div className="address-search">
        <label className="seller-field">
          Search Philippine addresses
          <input className="control" type="search" value={query} onChange={changeQuery} maxLength={140} autoComplete="off" aria-describedby={help}
            placeholder="Street or barangay, city"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                search();
              }
            }} />
        </label>
        <Button type="button" variant="secondary" onClick={search} disabled={disabled || searching || query.trim().length < 3}>
          {searching ? 'Searching…' : 'Search'}
        </Button>
      </div>
      <p id={help} className="seller-help">Search sends the street or area you type to Photon using <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap data</a>. Enter your house or unit number in the address fields below.</p>
      {message && <p className="address-search-status" role="status">{message}</p>}
      {matches.length > 0 && (
        <ul className="address-matches" aria-label="Address matches">
          {matches.map((match) => (
            <li key={match.label}><button type="button" onClick={() => choose(match)} disabled={disabled}>{match.label}</button></li>
          ))}
        </ul>
      )}
      <div className="address-fields-grid">
        {addressFields.map(([name, label, autoComplete, maxLength]) => {
          const props = {
            className: 'control', name, autoComplete, maxLength, required: true,
            value: address[name],
            onChange: (event) => setAddress((current) => ({ ...current, [name]: event.target.value })),
          };
          return (
            <label className={name === 'street' ? 'seller-field address-street' : 'seller-field'} key={name}>{label}
              {name === 'street' ? <textarea {...props} rows={2} /> : <input {...props} type={name === 'phone' ? 'tel' : 'text'} />}
            </label>
          );
        })}
      </div>
    </div>
  );
}
