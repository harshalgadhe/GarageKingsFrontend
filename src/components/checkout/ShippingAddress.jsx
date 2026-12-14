import { useId, useState } from 'react';
import { MapPin } from 'lucide-react';
import { addCustomerDeliveryAddress } from '../../lib/db';

function localPhone(value = '') {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 14 && digits.startsWith('0091')) return digits.slice(4);
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

export function useDeliveryAddress(profile) {
  const [selection, setSelection] = useState(null);
  const [showErrors, setShowErrors] = useState(false);
  const [fields, setFields] = useState({ recipient: '', street: '', city: '', state: '', pin: '', phone: '' });
  const savedAddress = profile?.address?.trim() || '';
  const savedPhone = profile?.phone?.startsWith('unknown_') ? '' : localPhone(profile?.phone);
  const legacy = /\b[1-9]\d{5}\b/.test(savedAddress) && savedAddress.length >= 12 && savedAddress.length <= 500 && /^[6-9]\d{9}$/.test(savedPhone);
  const savedAddresses = [...(profile?.deliveryAddresses || []),
    ...(legacy ? [{ id: 'profile', label: 'Saved address', recipient: profile?.fullName || profile?.full_name || '', address: savedAddress, phone: savedPhone }] : [])];
  const selected = selection === 'new' ? null : savedAddresses.find(entry => entry.id === selection) || savedAddresses[0];
  const usingSaved = Boolean(selected);
  const address = selected?.address ?? `${fields.street.trim()}, ${fields.city.trim()}, ${fields.state.trim()} ${fields.pin}`;
  const phone = selected?.phone ?? localPhone(fields.phone);
  const recipient = selected?.recipient ?? fields.recipient.trim();
  const errors = usingSaved ? {} : {
    recipient: !recipient && 'Enter the recipient name.',
    street: !fields.street.trim() && 'Enter the street address.',
    city: !fields.city.trim() && 'Enter the city.',
    state: !fields.state.trim() && 'Enter the state.',
    pin: !/^[1-9]\d{5}$/.test(fields.pin) && 'Enter a valid 6-digit PIN code.',
    phone: !/^[6-9]\d{9}$/.test(phone) && 'Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
  };
  const ready = !Object.values(errors).some(Boolean);
  return {
    address, phone, recipient, ready, savedAddresses, selected, usingSaved, fields, errors, showErrors,
    validate: () => { setShowErrors(true); return ready; },
    select: setSelection,
    reset: () => {
      setShowErrors(false);
      setFields({ recipient: '', street: '', city: '', state: '', pin: '', phone: '' });
    },
    change: (key, value) => {
      setSelection('new');
      setFields(previous => ({ ...previous, [key]: key === 'pin' ? value.replace(/\D/g, '').slice(0, 6) : value }));
    },
  };
}

export default function ShippingAddress({ delivery, disabled, loading = false, onSaved }) {
  const id = useId();
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const phoneError = (delivery.showErrors || phoneTouched) && delivery.errors.phone;
  const inputClass = 'shop-field mt-1 block w-full px-3 py-2';
  const fields = [
    { key: 'recipient', label: 'Recipient name', autoComplete: 'shipping name', maxLength: 100 },
    { key: 'street', label: 'Flat, building and street', autoComplete: 'address-line1', maxLength: 260 },
    { key: 'city', label: 'City', autoComplete: 'address-level2', maxLength: 80 },
    { key: 'state', label: 'State', autoComplete: 'address-level1', maxLength: 80 },
    { key: 'pin', label: 'PIN code', autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6 },
  ];

  async function save() {
    if (saving) return;
    setError('');
    if (!delivery.validate()) return;
    setSaving(true);
    setMessage('');
    try {
      const { deliveryAddresses } = await addCustomerDeliveryAddress({ label: label.trim() || 'Delivery address', recipient: delivery.recipient, address: delivery.address, phone: delivery.phone });
      onSaved(deliveryAddresses);
      delivery.select(deliveryAddresses.at(-1).id);
      delivery.reset();
      setLabel('');
      setMessage('Address saved.');
    } catch (error) {
      setError(error.message || 'Unable to save address.');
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
            <input {...attributes} aria-label={label} value={delivery.fields[key]} onChange={event => delivery.change(key, event.target.value)} className={inputClass}
              aria-invalid={Boolean(delivery.showErrors && delivery.errors[key])}
              aria-describedby={delivery.showErrors && delivery.errors[key] ? `${id}-${key}-error` : undefined} />
            {delivery.showErrors && delivery.errors[key] && <span id={`${id}-${key}-error`} className="mt-1 block text-xs text-red-800">{delivery.errors[key]}</span>}
          </label>
        ))}
        <label className="col-span-2 min-w-0 text-sm">
          Mobile number for delivery
          <span className="mt-1 flex items-center gap-2">
            <span aria-hidden="true" className="shrink-0 rounded-lg border border-[var(--shop-border)] px-2 py-2 text-[var(--shop-muted)]">+91</span>
            <input type="tel" aria-label="Mobile number for delivery" inputMode="tel" autoComplete="tel-national" maxLength={24} value={delivery.fields.phone}
              aria-invalid={Boolean(phoneError)} aria-describedby={phoneError ? `${id}-phone-error` : undefined}
              onBlur={() => setPhoneTouched(Boolean(delivery.fields.phone))}
              onChange={event => delivery.change('phone', event.target.value)} className="shop-field min-w-0 flex-1 px-3 py-2" />
          </span>
          {phoneError && <span id={`${id}-phone-error`} className="mt-1 block text-xs text-red-800">{phoneError}</span>}
        </label>
      </div>}
      {!loading && !delivery.usingSaved && onSaved && <div className="space-y-2">
        <label className="block text-sm">
          Address label <span className="text-[var(--shop-muted)]">(optional)</span>
          <input maxLength={32} value={label} placeholder="Home or Work" onChange={event => setLabel(event.target.value)} className={inputClass} />
        </label>
        <button type="button" onClick={save} disabled={saving} className="shop-field px-3 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save for next time'}
        </button>
      </div>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="text-sm text-[var(--shop-muted)]">{message}</p>}
    </fieldset>
  );
}
