export function AddressDetails({ address }) {
  return (
    <address className="not-italic text-sm leading-relaxed">
      <strong>{address.recipient}</strong>
      <p className="whitespace-pre-line">{address.street}</p>
      <p>{address.city}, {address.province} {address.postalCode}</p>
      <p>{address.phone}</p>
    </address>
  );
}
