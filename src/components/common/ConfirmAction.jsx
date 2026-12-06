import { useEffect, useId, useRef } from 'react';

export default function ConfirmAction({ title, children, action, busy, error, onConfirm, onDismiss }) {
  const dialog = useRef(null);
  const titleId = useId();
  const bodyId = useId();
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="shop-mobile-menu shop-confirm" aria-labelledby={titleId} aria-describedby={bodyId}
      onCancel={event => { event.preventDefault(); if (!busy) onDismiss(); }}>
      <div className="space-y-4 p-5">
        <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
        <div id={bodyId} className="space-y-2 text-sm text-[#575757]">{children}</div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus disabled={busy} className="shop-secondary" onClick={onDismiss}>Go back</button>
          <button type="button" disabled={busy} className="shop-primary" onClick={onConfirm}>{busy ? 'Working…' : action}</button>
        </div>
      </div>
    </dialog>
  );
}
