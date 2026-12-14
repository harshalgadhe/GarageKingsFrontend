import { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import ShippingAddress, { useDeliveryAddress } from '../checkout/ShippingAddress';
import { addCustomerDeliveryAddress } from '../../lib/db';

export default function AddressBook({ profile, onSaved }) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const book = useDeliveryAddress(profile);
  const draft = useDeliveryAddress(null);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const validAddress = draft.validate();
    if (!label.trim()) setError('Enter an address label, such as Home or Work.');
    if (!validAddress || !label.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { deliveryAddresses } = await addCustomerDeliveryAddress({ label: label.trim(), recipient: draft.recipient, address: draft.address, phone: draft.phone });
      onSaved(deliveryAddresses);
      draft.reset();
      setLabel('');
      setAdding(false);
      setSaved(true);
    } catch (err) {
      setError(err.message || 'Unable to save address.');
    } finally {
      setBusy(false);
    }
  }

  return <section id="saved-addresses" className="scroll-mt-20 space-y-3" aria-labelledby="address-book-heading">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="address-book-heading" className="text-xl font-semibold">Saved addresses</h2>
      {!adding && <button type="button" className="shop-secondary" onClick={() => { setSaved(false); setError(''); setAdding(true); }}>
        <Plus size={17} aria-hidden="true" /> Add address
      </button>}
    </div>
    {saved && <p role="status" className="text-sm text-emerald-800">Address saved.</p>}
    {book.savedAddresses.length > 0
      ? <div className="shop-panel shop-line-list">{book.savedAddresses.map(entry => (
        <article key={entry.id} className="flex gap-3 p-4 text-sm">
          <MapPin size={18} className="shrink-0 text-[#805d23]" aria-hidden="true" />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h3 className="font-semibold">{entry.label}</h3>
            {entry.recipient && <p className="mt-1">{entry.recipient}</p>}
            <p className="mt-1 whitespace-pre-line text-[var(--shop-muted)]">{entry.address}</p>
            <p className="mt-1 text-[var(--shop-muted)]">+91 {entry.phone}</p>
          </div>
        </article>
      ))}</div>
      : !adding && <p className="text-sm text-[var(--shop-muted)]">Save an address to use for checkout or a Garage shipment.</p>}
    {adding && <form onSubmit={save} className="shop-panel shop-stage-enter space-y-4 p-4">
      <label className="block text-sm">
        Address label
        <input maxLength={32} value={label} placeholder="Home or Work" onChange={event => setLabel(event.target.value)} className="shop-field mt-1 w-full px-3" />
      </label>
      <ShippingAddress delivery={draft} disabled={busy} />
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <button disabled={busy} className="shop-purchase min-h-11 rounded-xl px-4 text-sm font-semibold">
          {busy ? 'Saving…' : 'Save address'}
        </button>
        <button type="button" disabled={busy} className="shop-secondary" onClick={() => { draft.reset(); setLabel(''); setAdding(false); }}>Cancel</button>
      </div>
    </form>}
  </section>;
}
