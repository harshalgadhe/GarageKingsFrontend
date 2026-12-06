const pageWidth = 210;
const pageHeight = 297;
const marginX = 14;
const marginY = 12;
const contentWidth = pageWidth - 2 * marginX;

export async function downloadReceiptPdf(stage, receiptNumber) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  await document.fonts?.ready;
  const bounds = stage.getBoundingClientRect();
  const breakpoints = [...stage.querySelectorAll('[data-receipt-page-break]')]
    .map(item => item.getBoundingClientRect().top - bounds.top);
  const canvas = await html2canvas(stage, {
    backgroundColor: '#ffffff',
    logging: false,
    scale: Math.min(2, Math.sqrt(12_000_000 / (bounds.width * bounds.height))),
    onclone: (_document, clone) => {
      Object.assign(clone.style, { position: 'absolute', left: '0', top: '0' });
    },
  });

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const pxPerMillimetre = canvas.width / contentWidth;
  const contentHeight = pageHeight - 2 * marginY;
  const pagePixels = Math.floor(contentHeight * pxPerMillimetre);
  const name = String(receiptNumber || 'order').replace(/[^A-Za-z0-9_-]/g, '');
  const filename = `GarageKings-${name}-receipt.pdf`;
  const imageHeight = canvas.height / pxPerMillimetre;
  // Fit minor overflow from browser text metrics on the first page.
  if (imageHeight <= contentHeight * 1.04) {
    const scale = Math.min(1, contentHeight / imageHeight);
    const width = contentWidth * scale;
    pdf.addImage(canvas, 'PNG', (pageWidth - width) / 2, marginY, width, imageHeight * scale);
    pdf.save(filename);
    return;
  }
  const cuts = breakpoints.map(point => Math.floor(point * canvas.width / bounds.width));
  const segment = document.createElement('canvas');
  segment.width = canvas.width;
  const context = segment.getContext('2d');
  if (!context) throw new Error('PDF canvas is unavailable.');

  for (let start = 0; start < canvas.height;) {
    const limit = Math.min(start + pagePixels, canvas.height);
    const end = limit === canvas.height ? limit : (cuts.findLast(cut => cut > start && cut <= limit) ?? limit);
    segment.height = end - start;
    context.drawImage(canvas, 0, start, canvas.width, segment.height, 0, 0, segment.width, segment.height);
    if (start > 0) pdf.addPage();
    pdf.addImage(segment, 'PNG', marginX, marginY, contentWidth, segment.height / pxPerMillimetre);
    start = end;
  }
  pdf.save(filename);
}
