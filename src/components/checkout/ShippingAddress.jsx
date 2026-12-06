import { useId, useState } from 'react';
import { MapPin } from 'lucide-react';
import { addCustomerDeliveryAddress } from '../../lib/db';

function localPhone(value = '') {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

export function useDeliveryAddress(profile) {
  const [selection, setSelection] = useState(null);
  const [fields, setFields] = useState({ recipient: '', street: '', city: '', state: '', pin: '', phone: '' });
  const savedAddress = profile?.address?.trim() || '';
  const savedPhone = profile?.phone?.startsWith('unknown_') ? '' : localPhone(profile?.phone);
  const legacy = /\b[1-9]\d{5}\b/.test(savedAddress) && savedAddress.length >= 12 && savedAddress.length <= 500 && /^[6-9]\d{9}$/.test(savedPhone);
  const savedAddresses = [...(profile?.deliveryAddresses || []),
    ...(legacy ? [{ id: 'profile', label: 'Saved address', recipient: profile?.fullName || profile?.full_name || '', address: savedAddress, phone: savedPhone }] : [])];
  const selected = selection === 'new' ? null : savedAddresses.find(entry => entry.id === selection) || savedAddresses[0];
  const usingSaved = Boolean(selected);
  const address = selected?.address ?? `${fields.street.trim()}, ${fields.city.trim()}, ${fields.state.trim()} ${fields.pin}`;
  const phone = selected?.phone ?? fields.phone;
  const recipient = selected?.recipient ?? fields.recipient.trim();
  const ready = usingSaved || Boolean(recipient && fields.street.trim() && fields.city.trim() && fields.state.trim() &&
    /^[1-9]\d{5}$/.test(fields.pin) && /^[6-9]\d{9}$/.test(phone));
  return {
    address, phone, recipient, ready, savedAddresses, selected, usingSaved, fields,
    select: setSelection,
    reset: () => setFields({ recipient: '', street: '', city: '', state: '', pin: '', phone: '' }),
    change: (key, value) => {
      setSelection('new');
      setFields(previous => ({ ...previous, [key]: key === 'phone' ? localPhone(value) : key === 'pin' ? value.replace(/\D/g, '').slice(0, 6) : value }));
    },
  };
}

export default function ShippingAddress({ delivery, disabled, loading = false, onSaved }) {
  const id = useId();
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const inputClass = 'shop-field mt-1 block w-full px-3 py-2';
  const fields = [
    { key: 'recipient', label: 'Recipient name', autoComplete: 'shipping name', maxLength: 100 },
    { key: 'street', label: 'Flat, building and street', autoComplete: 'address-line1', maxLength: 260 },
    { key: 'city', label: 'City', autoComplete: 'address-level2', maxLength: 80 },
    { key: 'state', label: 'State', autoComplete: 'address-level1', maxLength: 80 },
    { key: 'pin', label: 'PIN code', autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6 },
  ];

  async function save() {
    if (saving || !delivery.ready || !label.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      const { deliveryAddresses } = await addCustomerDeliveryAddress({ label: label.trim(), recipient: delivery.recipient, address: delivery.address, phone: delivery.phone });
      onSaved(deliveryAddresses);
      delivery.select(deliveryAddresses.at(-1).id);
      delivery.reset();
      setLabel('');
      setMessage('Address saved.');
    } catch (error) {
      setMessage(error.message || 'Unable to save address.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset disabled={disabled || saving} className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-semibold">Delivery address</legend>
      {loading && <p role="status" className="text-sm text-[var(--shop-muted)]">Checking for a saved address…</p>}
      {delivery.savedAddresses.length > 0 && (
        <div className="space-y-2">
          {delivery.savedAddresses.map(entry => <label key={entry.id} className="shop-choice flex cursor-pointer items-start gap-3 rounded-xl border border-white/15 p-3 text-sm">
            <input type="radio" name={id} checked={delivery.selected?.id === entry.id} onChange={() => delivery.select(entry.id)} className="mt-1 shrink-0" />
            <span className="min-w-0 space-y-1">
              <span className="flex items-center gap-1.5 font-semibold"><MapPin size={15} aria-hidden="true" /> {entry.label}</span>
              {entry.recipient && <span className="block [overflow-wrap:anywhere]">{entry.recipient}</span>}
              <span className="block whitespace-pre-line [overflow-wrap:anywhere] text-[var(--shop-muted)]">{entry.address}</span>
              <span className="block text-[var(--shop-muted)]">+91 {entry.phone}</span>
            </span>
          </label>)}
          <label className="shop-choice flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-white/15 px-3 text-sm">
            <input type="radio" name={id} checked={!delivery.usingSaved} onChange={() => delivery.select('new')} />
            Use a different address
          </label>
        </div>
      )}
      {!loading && !delivery.usingSaved && <div className="shop-stage-enter grid grid-cols-2 gap-3">
        {fields.map(({ key, label, ...attributes }) => (
          <label key={key} className={`min-w-0 text-sm ${key === 'street' || key === 'recipient' ? 'col-span-2' : ''}`}>
            {label}
            <input {...attributes} value={delivery.fields[key]} onChange={event => delivery.change(key, event.target.value)} className={inputClass} />
          </label>
        ))}
        <label className="col-span-2 min-w-0 text-sm">
          Mobile number for delivery
          <span className="relative block">
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--shop-muted)]">+91</span>
            <input type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} value={delivery.fields.phone}
              onChange={event => delivery.change('phone', event.target.value)} className={`${inputClass} pl-12`} />
          </span>
          {delivery.fields.phone.length >= 10 && !/^[6-9]\d{9}$/.test(delivery.fields.phone) &&
            <span className="mt-1 block text-xs text-amber-200">Enter a valid 10-digit mobile number.</span>}
        </label>
      </div>}
      {!loading && !delivery.usingSaved && onSaved && <div className="space-y-2">
        <label className="block text-sm">
          Address label <span className="text-[var(--shop-muted)]">(optional)</span>
          <input maxLength={32} value={label} placeholder="Home or Work" onChange={event => setLabel(event.target.value)} className={inputClass} />
        </label>
        <button type="button" onClick={save} disabled={saving || !delivery.ready || !label.trim()} className="shop-field px-3 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save for next time'}
        </button>
      </div>}
      {message && <p role="status" className="text-sm text-[var(--shop-muted)]">{message}</p>}
    </fieldset>
  );
}
