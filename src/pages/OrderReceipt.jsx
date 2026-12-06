import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import ReceiptBody from '../components/common/ReceiptBody';
import { getOrderReceipt } from '../lib/db';
import { formatReceiptDate } from '../lib/receiptDates';
import { downloadReceiptPdf } from '../lib/downloadReceiptPdf';

export default function OrderReceipt() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const stage = useRef(null);
  useEffect(() => {
    let active = true;
    getOrderReceipt(id).then(data => {
      if (active) setResult({ id, receipt: { ...data, dateString: formatReceiptDate(data.receiptDate), footerNote: data.footerNote || 'Thank you for choosing Garage Kings!' } });
    }).catch(error => {
      if (active) setResult({ id, error: error.message });
    });
    return () => { active = false; };
  }, [id]);
  const receipt = result?.id === id ? result.receipt : null;
  const error = result?.id === id ? result.error : null;
  async function download() {
    if (downloading || !receipt || !stage.current) return;
    setDownloading(true);
    setDownloadError('');
    try { await downloadReceiptPdf(stage.current, receipt.receiptNumber); }
    catch { setDownloadError('Could not create the PDF. Try downloading it again.'); }
    finally { setDownloading(false); }
  }
  useEffect(() => {
    if (!receipt) return;
    const title = document.title;
    document.title = `GarageKings-${receipt.receiptNumber}-receipt`;
    return () => { document.title = title; };
  }, [receipt]);
  return <main className="shop-page shop-floor min-h-screen px-4 py-6">
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link to="/account#website-orders" className="shop-back"><ArrowLeft size={16} aria-hidden="true" /> Back to orders</Link>
        {receipt && <button type="button" disabled={downloading} onClick={download} className="shop-primary">
          <Download size={16} aria-hidden="true" /> {downloading ? 'Preparing PDF…' : 'Download PDF'}
        </button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {downloadError && <p role="alert" className="mb-3 text-sm text-red-800">{downloadError}</p>}
      {!receipt && !error && <p role="status">Loading receipt…</p>}
      {receipt && <div className="overflow-hidden rounded-xl"><ReceiptBody r={receipt} /></div>}
    </div>
    {receipt && createPortal(<div ref={stage} className="printable-receipt-wrapper receipt-download-stage" aria-hidden="true"><ReceiptBody r={receipt} forPrint /></div>, document.body)}
  </main>;
}
