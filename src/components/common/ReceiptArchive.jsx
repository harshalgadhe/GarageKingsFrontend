import React, {useState} from 'react'
import ReceiptBody from './ReceiptBody'
import {downloadReceiptPdf} from '../../lib/downloadReceiptPdf'
import {formatReceiptDate} from '../../lib/receiptDates'
import {archiveRequest,historicalReceipt} from '../../lib/db'
const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:2})
function ArchiveDownload({row}){
  const stage=React.useRef(null)
  const [busy,setBusy]=useState(false)
  const [failed,setFailed]=useState(false)
  const receipt={...historicalReceipt(row),dateString:formatReceiptDate(row.date)}
  return <>
    <button type="button" className="shop-secondary" disabled={busy} onClick={async()=>{
      setBusy(true);setFailed(false)
      try{await downloadReceiptPdf(stage.current,row.number)}catch{setFailed(true)}finally{setBusy(false)}
    }}>{busy?'Preparing PDF�':'Download receipt'}</button>
    {failed&&<p role="alert">Download failed. Try again.</p>}
    <div className="printable-receipt-wrapper receipt-download-stage" aria-hidden="true" ref={stage}><ReceiptBody r={receipt} forPrint /></div>
  </>
}
export default function ReceiptArchive({admin=false}){
  const [opened,setOpened]=useState('')
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState('')
  async function load(change){
    setBusy(true);setError('')
    try{
      if(change)await archiveRequest(true,change)
      setRows((await archiveRequest(admin)).sort((a,b)=>Number(!!b.holdReason)-Number(!!a.holdReason)||b.date.localeCompare(a.date)))
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  const matches=rows?.filter(r=>[r.number,r.customer,r.phone,r.email,r.suggestion,r.linkedEmail,...r.items.map(l=>l.title)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <details style={{marginBlock:16,overflowWrap:'anywhere'}} onToggle={e=>{if(e.target.open&&!rows&&!busy)load()}}>
    <summary style={{cursor:'pointer',paddingBlock:12,fontWeight:600}}>Past purchases · Receipt archive</summary>
    {busy&&<p role="status">Loading receipts…</p>}
    {error&&<p role="alert">{error} <button type="button" onClick={()=>load()}>Retry</button></p>}
    {rows&&<>
      {admin&&<input className="shop-input" type="search" aria-label="Find archived receipt" placeholder="Receipt, name, phone, email or model" value={query} onChange={e=>setQuery(e.target.value)}/>}
      <p>{matches.length ? matches.length+' archived receipts' : 'No matching receipts.'}</p>
      {matches.map(r=><details key={r.number} open={opened===r.number} onToggle={e=>{if(e.target.open)setOpened(r.number)}} style={{paddingBlock:12,borderBottom:'1px solid var(--shop-border)'}}>
        <summary style={{cursor:'pointer'}}>{r.date} · {r.number} · {admin&&r.customer+' · '}{money(r.paid)} {admin&&(r.owner?'· Linked':'· Unlinked')}</summary>
        {r.items.map((l,i)=><p key={i}>{l.title} · {l.qty} × {money(l.unit)}</p>)}
        <p>Shipping {money(r.shipping)} · Paid {money(r.paid)}</p>
        {opened===r.number&&<ArchiveDownload row={r}/>}
        {admin&&<><p>{r.phone} · {r.email||'No original email'}</p>
          {r.owner?<button type="button" className="shop-secondary" disabled={busy} onClick={()=>window.confirm('Remove access for '+r.linkedEmail+'?')&&load({id:r.sk,confirmed:true,unlink:true})}>Remove access for {r.linkedEmail}</button>:
          <div>{r.suggestion&&<p>Possible match from a later receipt · {r.suggestion}</p>}
          <p>Confirm ownership with the original buyer before sharing this receipt. A phone match alone is insufficient.</p>
          <button type="button" className="shop-secondary" disabled={busy} onClick={()=>{
            const email=window.prompt('Enter the verified buyer’s Google email for '+r.number,r.email||'')?.trim()
            if(email&&window.confirm('I verified this buyer owns '+r.number+'. Share it with '+email+'?'))load({id:r.sk,email,confirmed:true})
          }}>Link verified customer</button></div>}
        </>}
      </details>)}
    </>}
  </details>
}
