// Shared receipt renderer for both screen preview and print portal
const preorderTerms = 'Pre-order deposits are non-refundable unless Garage Kings India cannot fulfill the order.';

export default function ReceiptBody({ r, forPrint = false }) {
  const items    = r.items || [];
  const subtotal = items.reduce((s, it) => s + Number(it.qty) * (Number(it.amount) || 0), 0);
  const shipping = r.includeShipping ? Number(r.shippingCharges || 0) : 0;
  const taxRate  = Number(r.taxPercent || 0);
  const taxAmt   = (subtotal + shipping) * (taxRate / 100);
  const discount = Number(r.discountAmount || 0);
  const saleDiscount = Number(r.saleDiscountAmount || 0);
  const savings = discount + saleDiscount;
  const summaryRow = { fontSize:"11px", display:"flex", justifyContent:"space-between", gap:"8px", width:"min(100%, 320px)", color:"#374151", marginBottom:"4px" };
  const total    = r.amountPaid != null ? Number(r.amountPaid) : subtotal + shipping + taxAmt - discount;
  const pending  = r.amountPaid != null || r.formatType === "prebooking" ? Number(r.pendingBalance || 0) : 0;
  const itemized = ['prebooking', 'mixed'].includes(r.formatType);
  const quantity = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const columns = itemized ? '2.2em repeat(3, minmax(0, 1fr))' : '2.2em minmax(0, 1fr) 7em';
  const row = { display: 'grid', gridTemplateColumns: columns, gap: '5px', padding: '8px 5px', fontSize: '11px' };
  const money = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' };

  const wrapStyle = {
    color: "#000",
    backgroundColor: "#fff",
    padding: forPrint ? "0" : "18px",
    fontFamily: "system-ui, sans-serif",
    ...(forPrint ? { width: "100%", boxSizing: "border-box" } : {}),
    position: "relative",
    overflow: forPrint ? "visible" : "hidden",
  };

  const fmt = (n) => Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div style={wrapStyle}>
      {/* Watermark */}
      <div style={{ position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%) rotate(-25deg)", fontSize:"70px", fontWeight:"900", letterSpacing:"0.25em", color:"rgba(43,149,201,0.085)", width:"90%", textAlign:"center", textTransform:"uppercase", lineHeight:"1.2", pointerEvents:"none", userSelect:"none", wordBreak:"break-word" }}>
        {r.companyName || "Garage Kings"}
      </div>

      <div style={{ position:"relative", zIndex:10, display:"flex", flexDirection:"column", justifyContent:"space-between", minHeight: forPrint ? "240mm" : "536px" }}>
        <div>
          {/* Header */}
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"24px" }}>
            <div>
              <h1 style={{ fontSize:"26px", fontWeight:"900", margin:0, color:"#000" }}>{r.companyName || "Garage Kings India"}</h1>
              <p style={{ fontSize:"13px", margin:"4px 0 0", color:"#4b5563" }}>{r.companyLocation || "Delhi"}</p>
            </div>
            <div style={{ textAlign:"right" }}>
              <h2 style={{ fontSize:"20px", fontWeight:"900", margin:"0 0 4px", color:"#1f2937" }}>{r.formatType === 'prebooking' ? 'Pre-order receipt' : 'Receipt'}</h2>
              <p style={{ fontSize:"12px", margin:0, color:"#4b5563" }}>Receipt #&nbsp;{r.receiptNumber}</p>
              <p style={{ fontSize:"11px", margin:"4px 0 0", color:"#6b7280" }}>Date&nbsp;{r.dateString}</p>
            </div>
          </div>

          {/* To */}
          {r.originalPreorderNumber && (
            <div style={{ ...summaryRow, display:'grid', marginBottom:'16px' }}>
              <div><strong>Original pre-order</strong> {r.originalPreorderNumber}</div>
              {r.depositReceiptNumber && <div><strong>Deposit receipt</strong> {r.depositReceiptNumber}</div>}
            </div>
          )}
          <div style={{ marginBottom:"24px" }}>
            <div style={{ fontSize:"11.5px", fontWeight:"bold", backgroundColor:"#2b95c9", color:"#fff", padding:"5px 12px", letterSpacing:"0.05em", borderRadius:"2px", marginBottom:"8px" }}>To</div>
            <div style={{ fontSize:"11px", color:"#1f2937", paddingLeft:"4px" }}>
              <div style={{ fontSize:"13px", fontWeight:"bold", marginBottom:"2px", color:"#000" }}>{r.customerName}</div>
              {r.customerPhone   && <div style={{ fontWeight:"600" }}>{r.customerPhone}</div>}
              {r.customerEmail   && <div style={{ color:"#4b5563" }}>{r.customerEmail}</div>}
              {r.customerInsta   && <div style={{ color:"#2563eb" }}>{r.customerInsta.startsWith("@") ? r.customerInsta : "@"+r.customerInsta}</div>}
              {r.customerAddress && <div style={{ lineHeight:"1.5", color:"#4b5563", whiteSpace:"pre-line", marginTop:"4px" }}>{r.customerAddress}</div>}
            </div>
          </div>

          {/* Items table */}
          <div style={{ marginBottom:"24px" }}>
            <div style={{ ...row, fontWeight:"bold", backgroundColor:"#2b95c9", color:"#fff", borderRadius:"2px" }}>
              <div style={{ textAlign:"center" }}>Qty</div>
              {!itemized && <div>Description</div>}
              {itemized && <div style={money}>Unit price</div>}
              <div style={money}>{itemized ? (discount > 0 ? 'Upfront / item' : 'Paid / item') : 'Amount'}</div>
              {itemized && <div style={money}>Pending / item</div>}
            </div>
            <div style={{ borderBottom:"1px solid #e5e7eb" }}>
              {items.map((it, i) => (
                <div key={i} data-receipt-page-break style={{ ...row, breakInside:"avoid", borderTop: i>0?"1px solid #f3f4f6":"none" }}>
                  {itemized && <div style={{ gridColumn: '1 / -1', color: '#1f2937', fontWeight: 600, marginBottom: 5 }}>{it.description}{it.eta && <div style={{ fontWeight: 400, marginTop: 2 }}>ETA {it.eta}</div>}</div>}
                  <div style={{ textAlign:"center", color:"#4b5563" }}>{it.qty}</div>
                  {!itemized && <div style={{ color:"#1f2937", overflowWrap:"anywhere" }}>
                    {it.description}
                    {itemized && it.eta && <div style={{ color:'#9a3412', marginTop:2 }}>ETA {it.eta}</div>}
                  </div>}
                  {itemized && <div style={money}>{it.unitPrice == null ? '—' : `₹${fmt(it.unitPrice)}`}</div>}
                  <div style={{ ...money, fontWeight:600 }}>₹{fmt(itemized ? (it.linePaidAmount ?? Number(it.qty) * (Number(it.amount) || 0)) / Math.max(1, Number(it.qty)) : (it.linePaidAmount ?? Number(it.qty) * (Number(it.amount) || 0)))}</div>
                  {itemized && <div style={{ ...money, color:'#b91c1c' }}>{it.pendingBalance == null ? '—' : `₹${fmt(Number(it.pendingBalance) / Math.max(1, Number(it.qty)))}`}</div>}
                </div>
              ))}
              {r.includeShipping && (
                <div data-receipt-page-break style={{ ...row, borderTop:"1px solid #f3f4f6" }}>
                  <div style={{ textAlign:"center", color:"#4b5563" }}>1</div>
                  <div style={itemized ? { gridColumn: 'span 2' } : {}}>Shipping charges</div>
                  <div style={{ ...money, fontWeight:600 }}>₹{fmt(shipping)}</div>
                </div>
              )}
            </div>
            {itemized && <p style={{ fontSize: '10px', color: '#374151', marginTop: 8 }}>Unit price, paid and pending are per item. Receipt totals include all quantities.</p>}
            {quantity > 0 && <div data-receipt-page-break style={{ fontSize:'11px', marginTop:'8px' }}>Total quantity <strong>{quantity}</strong></div>}
          </div>
        </div>

        {/* Totals */}
        <div data-receipt-page-break>
          <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", paddingTop:"8px" }}>
            {saleDiscount > 0 && <>
              <div style={summaryRow}><span>Original model total</span><span>₹{fmt(r.originalModelTotal)}</span></div>
              <div style={summaryRow}><span>Sale discount</span><span>−₹{fmt(saleDiscount)}</span></div>
            </>}
            {discount > 0 && <div style={summaryRow}>
              <span>Coupon discount{r.couponCode ? ` · ${r.couponCode}` : ''}</span><span>−₹{fmt(discount)}</span>
            </div>}
            {savings > 0 && <div style={{ ...summaryRow, fontWeight:"bold" }}>
              <span>Total saved</span><span>₹{fmt(savings)}</span>
            </div>}
            {taxRate > 0 && (
              <div style={{ fontSize:"11px", display:"flex", justifyContent:"space-between", width:"min(100%, 320px)", color:"#4b5563", marginBottom:"4px" }}>
                <span>Including Tax ({taxRate}%)</span>
                <span style={{ fontFamily:"monospace", fontWeight:"600" }}>&#x20B9;{fmt(taxAmt)}</span>
              </div>
            )}
            <div style={{ borderTop:"1px solid #d1d5db", paddingTop:"6px", marginTop:"4px", fontSize:"14px", fontWeight:"bold", display:"flex", justifyContent:"space-between", width:"min(100%, 320px)", color:"#000" }}>
              <span>Total Paid</span>
              <span style={{ fontSize:"18px", fontWeight:"900", fontFamily:"monospace" }}>&#x20B9;{fmt(total)}</span>
            </div>
            {pending > 0 && (
              <div style={{ borderTop:"1px dashed #d1d5db", paddingTop:"6px", marginTop:"6px", fontSize:"11px", fontWeight:"bold", display:"flex", justifyContent:"space-between", alignItems:"flex-start", width:"min(100%, 320px)", color:"#dc2626", gap:"12px" }}>
                <div>
                  <div>Balance Due Before Delivery</div>
                  <div style={{ fontSize:"9.5px", fontWeight:"500", marginTop:"1px" }}>(Excluding shipping)</div>
                </div>
                <span style={{ fontFamily:"monospace", fontWeight:"bold", whiteSpace:"nowrap" }}>&#x20B9;{fmt(pending)}</span>
              </div>
            )}
          </div>
          {(r.footerNote || itemized) && (
            <div data-receipt-page-break style={{ marginTop: forPrint ? "22px" : "24px", fontSize:"11px", textAlign:"center", color:"#374151", lineHeight:"1.5" }}>
              {r.footerNote || (itemized && <>
                {pending > 0 && <div>The remaining balance is due when stock arrives.</div>}
                <div>{preorderTerms}</div>
              </>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
