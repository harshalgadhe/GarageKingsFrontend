import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { SiGooglepay, SiPhonepe } from 'react-icons/si';

const mobileUpiApps = [
  { name: 'PhonePe', Icon: SiPhonepe, androidPackage: 'com.phonepe.app', iosScheme: 'phonepe' },
  { name: 'Google Pay', Icon: SiGooglepay, androidPackage: 'com.google.android.apps.nbu.paisa.user', iosScheme: 'gpay' },
];

function getAppLinks(paymentUri) {
  const { userAgent, maxTouchPoints } = navigator;
  if (/Android/i.test(userAgent)) {
    return mobileUpiApps.map(({ name, Icon, androidPackage }) => ({
      name, Icon, href: `intent://${paymentUri.slice('upi://'.length)}#Intent;scheme=upi;package=${androidPackage};end`,
    }));
  }
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) {
    return mobileUpiApps.map(({ name, Icon, iosScheme }) => ({
      name, Icon, href: `${iosScheme}://${paymentUri.replace('://', '/')}`,
    }));
  }
  return [];
}

export default function PaymentInstructions({ upiId, price, orderNumber }) {
  const [copied, setCopied] = useState('');
  const [generatedQr, setGeneratedQr] = useState(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied('UPI ID copied');
    } catch {
      setCopied('Copy unavailable. Select the UPI ID to copy it manually.');
    }
  };

  const finalUpiId = upiId || '';
  const validPayment = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(finalUpiId) && Number.isFinite(Number(price)) && Number(price) > 0;
  const amount = Number(price || 0).toFixed(2);
  const paymentUri = useMemo(() => {
    const params = new URLSearchParams({
      pa: finalUpiId,
      pn: 'GarageKings',
      am: amount,
      cu: 'INR',
      tn: orderNumber ? `GarageKings ${orderNumber}` : 'GarageKings order',
    });
    if (orderNumber) params.set('tr', String(orderNumber).slice(0, 35));
    return `upi://pay?${params.toString()}`;
  }, [amount, finalUpiId, orderNumber]);

  useEffect(() => {
    if (!validPayment) return;
    let active = true;
    QRCode.toDataURL(paymentUri, { width: 384, margin: 4, errorCorrectionLevel: 'M', color: { dark: '#080808', light: '#FFFFFF' } })
      .then(url => { if (active) setGeneratedQr({ paymentUri, url }); })
      .catch(() => { if (active) setGeneratedQr({ paymentUri, url: null }); });
    return () => { active = false; };
  }, [paymentUri, validPayment]);

  const currentQr = generatedQr?.paymentUri === paymentUri ? generatedQr : null;
  const qrUrl = currentQr?.url;
  if (!validPayment) return <p role="alert" className="text-sm text-[var(--shop-warning,#fef08a)]">Payment details are unavailable. Contact support before paying.</p>;
  const appLinks = getAppLinks(paymentUri);

  return (
    <section className="shop-panel space-y-4 p-4 sm:p-5" aria-labelledby="upi-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="upi-heading" className="text-lg font-semibold">1. Pay by UPI</h2>
        <p className="text-xl font-semibold tabular-nums" aria-label={`Amount to pay ₹${amount}`}>
          ₹{Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </p>
      </div>
      <div className="grid justify-items-center gap-3 border-t border-[var(--shop-border)] pt-4">
        <div className="grid aspect-square w-48 max-w-full place-items-center rounded-xl bg-white text-center">
          {qrUrl ? <img src={qrUrl} alt="UPI QR Code" width={192} height={192} className="rounded-xl" />
            : <span className="p-3 text-sm text-black">{currentQr ? 'Use the UPI app link below' : 'Preparing QR…'}</span>}
        </div>
        <p className="text-center text-sm text-[var(--shop-muted)]">Scan the QR or open a UPI app on this device.</p>
        {appLinks.length > 0 && <div className="grid w-full grid-cols-2 gap-2" role="group" aria-label="Choose a UPI app">
          {appLinks.map(({ name, Icon, href }) => (
            <a key={name} href={href} className="shop-field flex items-center justify-center gap-1.5 px-2 py-2 text-center text-sm font-semibold">
              <Icon size={name === 'Google Pay' ? 25 : 19} className={`shrink-0 ${name === 'PhonePe' ? 'text-[#6832a2]' : 'text-current'}`} aria-hidden="true" /> {name}
            </a>
          ))}
        </div>}
        <a href={paymentUri} className="shop-primary w-full">Open your UPI app</a>
        {appLinks.length > 0 && <p className="text-center text-xs text-[var(--shop-muted)]">If your app doesn’t open, use the QR from another device.</p>}
      </div>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--shop-border)] p-3">
        <div className="min-w-0">
          <p className="text-xs text-[var(--shop-muted)]">UPI ID</p>
          <p className="mt-1 select-all font-mono text-sm [overflow-wrap:anywhere]">{finalUpiId}</p>
        </div>
        <button type="button" onClick={handleCopy} className="shop-field shrink-0 px-3">Copy</button>
      </div>
      {copied && <p role="status" className="text-sm text-[var(--shop-muted)]">{copied}</p>}
      <p className="text-sm leading-relaxed text-[var(--shop-muted)]">Check the UPI ID and amount in your app before paying.</p>
    </section>
  );
}
