import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, ArrowUpRight, Search } from 'lucide-react';
import { businessIntelligenceRequest as request } from '../../lib/db';
import AdminDataGate from './AdminDataGate';
import './BusinessIntelligence.css';

const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const money = n => n == null ? 'Unavailable' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n / 100);
const number = n => n == null ? 'Unavailable' : Number(n).toLocaleString('en-IN');
const pct = n => n == null ? 'N/A' : `${n.toFixed(1)}%`;
const metricNames = { firstObserved: 'First observed customers', returning: 'Returning customers', customers: 'Active purchasing customers', frequentCustomers: 'Customers with 5+ monthly orders', poUnits: 'PO units booked', poValuePaise: 'PO merchandise value', stockUnits: 'Ready-stock units sold', stockValuePaise: 'Ready-stock merchandise value', merchandiseGrowthPct: 'Merchandise value growth (%)' };
function Table({ headings, children, label }) { return <div className="bi-table-scroll" role="region" aria-label={label} tabIndex={0}><table><thead><tr>{headings.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>; }
function Empty({ children = 'No purchases found for these dates and filters.' }) { return <p className="bi-empty">{children}</p>; }

export default function BusinessIntelligence() {
  const initial = { from: today().slice(0, 7) + '-01', to: today(), brand: '', orderType: 'all', inactivityDays: '90' };
  const [draft, setDraft] = useState(initial), [filters, setFilters] = useState(initial);
  const [tab, setTab] = useState('Overview'), [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  const [search, setSearch] = useState(''), [sort, setSort] = useState('orders'), [frequency, setFrequency] = useState('all');
  const [recordLimit, setRecordLimit] = useState(30);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    request('report?' + new URLSearchParams(filters), undefined, controller.signal).then(data => { setReport(data); setRecordLimit(30); })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, retry]);
  const customers = useMemo(() => (report?.customers || []).filter(c => (!search || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(search.toLowerCase())) &&
    (frequency === 'all' || frequency === 'frequent' && c.frequentMonths >= 1 || frequency === 'consistent' && c.frequentMonths >= 2 || frequency === 'inactive' && c.inactivity === 'inactive'))
    .sort((a,b) => sort === 'value' ? b.purchaseValuePaise-a.purchaseValuePaise : sort === 'recent' ? b.lastPurchase.localeCompare(a.lastPurchase) : b.observedOrders-a.observedOrders), [report,search,sort,frequency]);
  function chooseMonth(month) { const last = new Date(Number(month.slice(0,4)), Number(month.slice(5)), 0).getDate(); const next = { ...filters, from: month+'-01', to: month+'-'+last }; if(next.to>today())next.to=today();setDraft(next);setFilters(next); }
  return <section className="bi-workspace" aria-label="Business intelligence">
    <div className="bi-intro"><p>Sales, payments and customer activity</p><button className="shop-secondary" disabled={loading} onClick={() => setRetry(n=>n+1)}><RefreshCw size={16} aria-hidden="true" />{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    <nav className="bi-tabs" aria-label="Business intelligence sections">{['Overview','Customers','Sales & Products','Targets'].map(t=><button key={t} aria-current={tab===t?'page':undefined} onClick={()=>setTab(t)}>{t}</button>)}</nav>
    {tab !== 'Targets' && <>
      <div className="bi-period">{['Today','Last 7 days','This month','Last month'].map(label=>{
        const end = new Date(today())
        const start = new Date(end)
        if(label==='Last 7 days') start.setUTCDate(start.getUTCDate()-6)
        if(label==='This month') start.setUTCDate(1)
        if(label==='Last month'){ end.setUTCDate(0); start.setTime(end.getTime()); start.setUTCDate(1) }
        const from=start.toISOString().slice(0,10), to=end.toISOString().slice(0,10)
        return <button key={label} aria-pressed={filters.from===from && filters.to===to} onClick={()=>{
          const next={...filters,from,to}
          setFilters(next);setDraft(next)
        }}>{label}</button>
      })}</div>
      <details className="bi-definitions"><summary>Custom dates and filters</summary><form className="bi-filters" onSubmit={e=>{e.preventDefault();setFilters({...draft});}}>
      <label>From<input type="date" required max={draft.to} value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
      <label>To<input type="date" required min={draft.from} max={today()} value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
      <label>Brand<select value={draft.brand} onChange={e=>setDraft({...draft,brand:e.target.value})}><option value="">All brands</option>{report?.brands?.map(b=><option key={b}>{b}</option>)}</select></label>
      <label>Purchase type<select value={draft.orderType} onChange={e=>setDraft({...draft,orderType:e.target.value})}><option value="all">All purchases</option><option value="po">Pre-orders</option><option value="stock">Ready stock</option></select></label>
      <label>Inactive after (days)<input type="number" min="30" max="730" required value={draft.inactivityDays} onChange={e=>setDraft({...draft,inactivityDays:e.target.value})}/></label>
      <button className="shop-primary" disabled={loading}>Update report</button>
    </form></details></>}
    {tab === 'Targets' ? <Targets/> : <AdminDataGate loading={loading} error={error} showRefreshError label="Loading business intelligence…" onRetry={()=>setRetry(n=>n+1)}>
      {report && !report.ready && <Empty>{report.message}</Empty>}
      {report?.ready && <>
        <div className="bi-coverage"><strong>{report.filters.from} — {report.filters.to}</strong><span>{report.filters.brand || "All brands"} · {{all:"All purchases",po:"Pre-orders",stock:"Ready stock"}[report.filters.orderType]}</span><span>Updated {new Date(report.projectionUpdatedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</span>
          {report.coverage.requestedBeforeCoverage && <strong>Records start on {report.coverage.from}. Earlier dates are missing.</strong>}{report.coverage.truncated && <strong>24-month window: earlier purchase history is not included.</strong>}</div>
        {report.quality.noCoverage && <p role="status">This period is outside available coverage. Figures are unavailable, rather than zero.</p>}
        {report.quality.incompletePurchases && <p role="alert">Some purchase lines could not be valued. Purchase totals are unavailable and tables contain valid records only. Review data quality before using this period.</p>}
        {report.metrics.unknownUnits > 0 && <p role="status">{report.metrics.unknownUnits} SKU units have no reliable PO/ready-stock classification.</p>}
        {report.quality.unknownIdOrders>0 && <p role="status">{report.quality.unknownIdOrders} purchases have no stable customer ID and are excluded from buyer counts.</p>}
        {tab === 'Overview' && <>
          <dl className="bi-metrics bi-summary">{[
            ['Orders',number(report.metrics.orders),'Placed in this period'],
            ['Order value',money(report.metrics.merchandisePaise),'Full model prices, including pre-orders'],
            ['Payments received',money(report.metrics.confirmedPaise),'Confirmed in this period, including shipping and older orders'],
            ['Still owed',money(report.metrics.outstandingPaise),'Current balance on orders from this period']
          ].map(([label,value,hint])=><div key={label}><dt>{label}</dt><dd>{value}</dd><small>{hint}</small></div>)}</dl>
          <p className="bi-note">A ₹200 deposit on a ₹1,500 pre-order counts as ₹1,500 in order value. Once confirmed, ₹200 is received and ₹1,300 remains due.</p>
          <div className="bi-breakdown">
            <section><h2>What sold?</h2>
              <p>Pre-order units <strong>{number(report.metrics.poUnits)}</strong></p>
              <p>Ready-stock units <strong>{number(report.metrics.stockUnits)}</strong></p>
              <button className="bi-link" onClick={()=>setTab('Sales & Products')}>See sales by model →</button>
            </section>
            <section><h2>Who bought?</h2>
              <p>Purchasing customers <strong>{number(report.metrics.customers)}</strong></p>
              <p>Returning customers <strong>{number(report.metrics.returning)}</strong></p>
              <button className="bi-link" onClick={()=>setTab('Customers')}>See customer history →</button>
            </section>
          </div>
          {report.quality.unavailablePaymentFilter && <p className="bi-note">Choose All brands and All purchases to see payments and balances. A single payment can cover several models.</p>}
          <details className="bi-definitions"><summary>More figures and monthly trends</summary>
          <dl className="bi-metrics">{[["Average order value",money(report.metrics.averagePaise)],["First purchase on record",number(report.metrics.firstObserved)],["Refunds",money(report.metrics.refundsPaise)],["Receipt total",money(report.metrics.receiptPaise)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <p className="bi-note">Records start on {report.coverage.from}. Receipts can include payments already counted above. Refunds are shown separately.</p>
          <section className="bi-section"><h2>Change in order value</h2><p className="bi-growth">{report.quality.incompletePurchases ? 'Unavailable' : report.comparison.complete ? pct(report.comparison.growthPct) : 'Insufficient history'}</p><p className="bi-note">Compared with {report.comparison.from} — {report.comparison.to}. {report.comparison.growthPct===null?'No non-zero comparison baseline.':''}</p></section>
          <section className="bi-section"><h2>Share of order value by top customers</h2><p className="bi-note">Each group includes the buyers who spent the most.</p><div className="bi-concentration">{report.concentration.map(c=><div key={c.top}><span>Top {c.top}</span><strong>{pct(c.percent)}</strong><meter min="0" max="100" value={c.percent||0} aria-label={`Top ${c.top} customer share`}/><small>{money(c.valuePaise)}</small></div>)}</div></section>
          <section className="bi-section"><h2>Monthly purchasing activity</h2>{!report.monthly.some(m=>m.orders>0)?<Empty/>:<><div className="bi-chart" aria-label="Monthly customer chart">{report.monthly.slice(-12).map(m=><button key={m.month} onClick={()=>chooseMonth(m.month)} aria-label={`${m.month}: ${m.customers} buyers, ${m.orders} purchases. Open this month.`}><span>{m.customers}</span><i style={{height:`${Math.max(2,m.customers/Math.max(1,...report.monthly.map(x=>x.customers))*100)}px`}}/><small>{m.month.slice(2)}</small></button>)}</div><Table label="Monthly purchase totals" headings={['Month','Purchases','Buyers','First observed','Returning','Merchandise value']}>{report.monthly.map(m=><tr key={m.month}><th scope="row"><button className="bi-link" onClick={()=>chooseMonth(m.month)}>{m.month}</button></th><td>{m.orders}</td><td>{m.customers}</td><td>{m.firstObserved}</td><td>{m.returning}</td><td>{money(m.valuePaise)}</td></tr>)}</Table></>}</section>
          </details>
          <details className="bi-definitions"><summary>View individual orders</summary><PurchaseRecords rows={report.records.slice(0,recordLimit)}/>{report.records.length>recordLimit&&<button className="shop-secondary" onClick={()=>setRecordLimit(n=>n+30)}>Load more purchases</button>}</details>
          <Exclusions report={report} onSaved={()=>setRetry(n=>n+1)}/>
        </>}
        {tab === 'Customers' && <>
          <div className="bi-toolbar"><label className="bi-search"><Search size={16} aria-hidden="true"/><input aria-label="Search purchasing customers" placeholder="Find a customer" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="orders">Most orders</option><option value="value">Highest spend</option><option value="recent">Last purchase</option></select></label><label>Activity<select value={frequency} onChange={e=>setFrequency(e.target.value)}><option value="all">All customers</option><option value="frequent">5+ orders in a month</option><option value="consistent">5+ orders in 2+ months</option><option value="inactive">Inactive customers</option></select></label></div>
          <p className="bi-note">History and frequency are measured across available coverage; the selected date period is shown separately. Inactivity considers open POs and purchasing intervals. It does not trigger messages.</p>
          <div className="bi-segments">{report.segments.map(s=><span key={s.label}><strong>{s.count}</strong> {s.label}</span>)}</div>
          {customers.length===0?<Empty>No customers match these filters.</Empty>:<><Table label="Customer monthly activity heatmap" headings={['Customer','Orders on record',...report.monthly.slice(-12).map(m=>m.month)]}>{customers.map(c=><tr key={c.id}><th scope="row">{c.name}<small>{c.email||c.id}</small></th><td>{c.observedOrders}</td>{report.monthly.slice(-12).map(m=><td key={m.month} className={(c.monthly[m.month]||0)>=5?'bi-heat-high':(c.monthly[m.month]||0)>0?'bi-heat-some':''} aria-label={`${c.name}, ${m.month}, ${c.monthly[m.month]||0} purchases`}>{c.monthly[m.month]||0}</td>)}</tr>)}</Table>
          <Table label="Customer purchase history and contact" headings={['Customer','Total on record','Selected period','Last purchase','Activity','Contact & history']}>{customers.map(c=><tr key={c.id}><th scope="row">{c.name}<small>{c.email||'Email unavailable'}</small></th><td>{money(c.purchaseValuePaise)}</td><td>{c.periodOrders} purchases<br/>{money(c.periodValuePaise)}</td><td>{c.lastPurchase}</td><td>{c.inactivity==='insufficient-history'?'Insufficient history':c.inactivity==='open-preorder'?'Open pre-order':c.inactivity}<small>Threshold: {c.inactivityThresholdDays} days</small></td><td><details><summary>Purchase history</summary>{c.history.map(r=><p key={r.id}>{r.date} · {r.orderNumber} · {money(r.valuePaise)}</p>)}<small>History details above follow available coverage and the brand/type filters.</small></details>{/^(\+?91)?[6-9]\d{9}$/.test(c.phone?.replace(/[\s-]/g,''))&&<a className="bi-link" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+c.phone.replace(/\D/g,'').replace(/^(\d{10})$/,'91$1')}>Open WhatsApp <ArrowUpRight size={13}/></a>}</td></tr>)}</Table></>}
        </>}
        {tab === 'Sales & Products' && <>
          <section className="bi-section"><h2>Models purchased</h2><p className="bi-note">Sellable SKU units; a set is one SKU unless pack size is explicitly captured.</p>{!report.products.length?<Empty/>:<Table label="Product sales" headings={['Model','Brand','SKU units','PO units','Merchandise value']}>{report.products.map(p=><tr key={p.productId}><th scope="row">{p.name}</th><td>{p.brand}</td><td>{p.units}</td><td>{p.poUnits}</td><td>{money(p.valuePaise)}</td></tr>)}</Table>}</section>
          <section className="bi-section"><h2>MINI GT packaging observed</h2><p className="bi-note">Explicit purchase snapshots only. Unknown packaging remains unknown. These sales distributions do not prove relative demand or a stocking ratio.</p><Table label="MINI GT packaging distribution" headings={['Packaging','SKU units','Unique buyers','Share of observed units']}>{report.packaging.map(p=><tr key={p.packaging}><th scope="row">{p.packaging}</th><td>{p.units}</td><td>{p.customers}</td><td>{pct(report.packaging.reduce((n,x)=>n+x.units,0)>0?p.units*100/report.packaging.reduce((n,x)=>n+x.units,0):null)}</td></tr>)}</Table>
          {report.packaging.some(p=>p.units>0)&&<Table label="Monthly packaging units" headings={['Month','Blister','Box','Unknown']}>{report.monthly.map(m=><tr key={m.month}><th scope="row">{m.month}</th>{report.packaging.map(p=><td key={p.packaging}>{p.monthly[m.month]||0}</td>)}</tr>)}</Table>}</section>
          <p className="bi-note">Historical costs, profit, fulfilled revenue and supply-normalized sell-through are unavailable until their source data and definitions are approved.</p>
        </>}
        <details className="bi-definitions"><summary>Metric definitions & data quality</summary><dl>{Object.entries(report.definitions).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p>{report.quality.invalidPurchases} invalid purchase records omitted. No historical backfill has been executed.</p></details>
      </>}
    </AdminDataGate>}
  </section>;
}
function PurchaseRecords({ rows }) {return <section className="bi-section"><h2>Orders in this period</h2>{!rows.length?<Empty/>:<Table label="Underlying qualifying purchases" headings={['Order','Date','Customer','Lines','Merchandise value']}>{rows.map(r=><tr key={r.id}><th scope="row">{r.orderNumber}</th><td>{r.date}</td><td>{r.name||'Customer ID unavailable'}</td><td><details><summary>{r.lines.length} lines</summary>{r.lines.map((l,i)=><p key={i}>{l.quantity} × {l.name} · {l.isPrebook===null?'Type unknown':l.isPrebook?'PO':'Ready stock'} · {money(l.valuePaise)}</p>)}</details></td><td>{money(r.valuePaise)}</td></tr>)}</Table>}</section>;}
function Exclusions({ report, onSaved }) {
  const [entries,setEntries]=useState(report.exclusions||[]),[kind,setKind]=useState('source'),[id,setId]=useState(''),[reason,setReason]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>setEntries(report.exclusions||[]),[report.exclusionRevision]);
  async function save(){setBusy(true);setError('');try{await request('exclusions',{entries,revision:report.exclusionRevision});onSaved();}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <details className="bi-definitions"><summary>Analytics exclusions · {report.exclusions.length}</summary><p className="bi-note">Exclude explicit test/internal IDs with a reason. This changes analytics only; it never deletes orders, changes stock or excludes all administrators.</p><form className="bi-filters" onSubmit={e=>{e.preventDefault();setEntries([...entries,{kind,id:id.trim(),reason:reason.trim()}]);setId('');setReason('');}}><label>Type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="source">Order / receipt ID</option><option value="customer">Stable customer ID</option></select></label><label>Stable ID<input required maxLength={160} value={id} onChange={e=>setId(e.target.value)}/></label><label>Reason<input required minLength={5} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><button className="shop-secondary" disabled={entries.length>=100||busy}>Add exclusion</button></form>{entries.map((e,i)=><p key={i} className="bi-exclusion"><span>{e.kind}: {e.id} · {e.reason}</span><button className="bi-link" disabled={busy} onClick={()=>setEntries(entries.filter((_,n)=>n!==i))}>Remove exclusion</button></p>)}{error&&<p role="alert">{error}</p>}<button className="shop-secondary" onClick={save} disabled={busy}>{busy?'Saving…':'Save exclusions with audit history'}</button></details>;
}
function Targets() {
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [period,setPeriod]=useState(today().slice(0,7)),[state,setState]=useState('draft'),[values,setValues]=useState({}),[revision,setRevision]=useState(null),[reason,setReason]=useState('');
  const [actual,setActual]=useState(null),[history,setHistory]=useState(null),[actualBusy,setActualBusy]=useState(false),[retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;setBusy(true);request('targets').then(r=>{if(active){setRows(r);setError('');}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[retry]);
  useEffect(()=>{const row=rows?.find(r=>r.period===period);setValues(Object.fromEntries(Object.entries(row?.values||{}).map(([k,v])=>[k,k.endsWith('Paise')?String(v/100):String(v)])));setState(row?.state||'draft');setRevision(row?.revision||null);setActual(null);setHistory(null);setReason('');},[period,rows]);
  async function save(e){e.preventDefault();setError('');setNotice('');setBusy(true);try{const parsed={};for(const[k,v]of Object.entries(values)){if(v==='')continue;if(!/^\d+(\.\d{1,2})?$/.test(v)||!k.endsWith('Paise')&&!/^\d+$/.test(v))throw Error('Enter whole-number counts/percentages or money with up to two decimals.');parsed[k]=k.endsWith('Paise')?Math.round(Number(v)*100):Number(v);}await request('targets',{period,state,revision,reason,values:parsed});setNotice('Target saved. Revision recorded.');setRetry(n=>n+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function loadActual(){setActualBusy(true);setError('');try{const result=await request('targets/'+encodeURIComponent(period));setActual(result);setHistory(await request('targets/'+encodeURIComponent(period)+'/history'));}catch(e){setError(e.message);}finally{setActualBusy(false);}}
  return <AdminDataGate loading={busy&&rows===null} error={error} label="Loading targets…" onRetry={()=>setRetry(n=>n+1)}><p className="bi-note">Set monthly or quarterly goals before the period starts. No defaults are invented. Quarterly customer actuals are deduplicated across the quarter. Fulfilled revenue targets are unavailable until the business definition is approved.</p>{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
    <form onSubmit={save} className="bi-target-form"><div className="bi-toolbar"><label>Period · YYYY-MM or YYYY-Q1<input required pattern="[0-9]{4}-(0[1-9]|1[0-2]|Q[1-4])" value={period} onChange={e=>setPeriod(e.target.value)}/></label><label>State<select value={state} onChange={e=>setState(e.target.value)}><option value="draft">Draft</option><option value="finalized">Finalized</option></select></label></div><div className="bi-target-values">{Object.entries(metricNames).map(([k,label])=><label key={k}>{label}{k.endsWith('Paise')?' (₹)':''}<input type="number" min="0" step={k.endsWith('Paise')?'0.01':'1'} value={values[k]??''} placeholder="Not set" onChange={e=>setValues({...values,[k]:e.target.value})}/></label>)}</div><label>Revision reason<input maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Required when revising a finalized target"/></label><div className="bi-toolbar"><button className="shop-primary" disabled={busy}>{busy?'Saving…':'Save target'}</button><button type="button" className="shop-secondary" disabled={!revision||busy||actualBusy} onClick={loadActual}>{actualBusy?'Calculating…':'Show actuals & revision history'}</button></div></form>
    {actual&&<section className="bi-section"><h2>Actual versus target · {period}</h2><p>{actual.status}{actual.actuals?' · Unavailable actuals indicate insufficient coverage or an undefined measure.':''}</p>{actual.actuals&&<Table label="Target achievement" headings={['Metric','Target','Actual','Achievement']}>{Object.entries(actual.actuals).map(([k,v])=><tr key={k}><th scope="row">{metricNames[k]}</th><td>{k.endsWith('Paise')?money(v.target):number(v.target)}</td><td>{k.endsWith('Paise')?money(v.actual):number(v.actual)}</td><td>{pct(v.achievementPct)}</td></tr>)}</Table>}</section>}
    {history&&<details className="bi-definitions"><summary>Revision history · {history.length}</summary>{history.map(h=><p key={h.sk}>{h.next.updatedAt} · {h.actor} · {h.next.state} · {h.next.reason||'Initial save'}</p>)}</details>}
    <section className="bi-section"><h2>Saved targets</h2>{!rows?.length?<Empty>No targets set yet.</Empty>:<Table label="Historical targets" headings={['Period','State','Last updated','Action']}>{rows.map(r=><tr key={r.period}><th scope="row">{r.period}</th><td>{r.state}</td><td>{new Date(r.updatedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</td><td><button className="bi-link" onClick={()=>setPeriod(r.period)}>Open target</button></td></tr>)}</Table>}</section>
  </AdminDataGate>;
}
