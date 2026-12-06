import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cancelCheckoutOrder } from '../../lib/db';
import { readCart, writeCart } from '../../lib/cart';
import ConfirmAction from '../common/ConfirmAction';

export default function CancelUnpaidOrder({ order, className = '' }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function cancel() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const cancelled = await cancelCheckoutOrder(order.id);
      if (!cancelled.orderKind) {
        const draft = readCart();
        const existing = new Set(draft.map(item => item.id));
        const restored = (cancelled.items || [])
          .filter(item => item.productId && !existing.has(item.productId))
          .map(item => ({ id: item.productId, name: item.name, brand: item.brand, image: item.image, price: item.unitPrice, quantity: item.quantity }));
        writeCart([...draft, ...restored]);
      }
      navigate(cancelled.orderKind ? '/account#my-garage' : '/cart', { replace: true });
    } catch (failure) {
      setError(failure.message || 'The order could not be cancelled.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className={`shop-secondary ${className}`} onClick={() => { setError(''); setOpen(true); }}>Cancel unpaid order</button>
    {open && <ConfirmAction title="Cancel this unpaid order?" action="Cancel order" busy={busy} error={error}
      onConfirm={cancel} onDismiss={() => setOpen(false)}>
      <p>{order.orderKind ? 'You can start checkout again from My Garage.' : 'The stock reservation will end and you can edit the items in your cart.'}</p>
      <p>If you already paid, keep this order open so we can verify your payment.</p>
    </ConfirmAction>}
  </>;
}
