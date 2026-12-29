import { archivePhone, receiptLinkPlan } from '../../lib/receiptLinkPlan'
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
  const [linkTarget,setLinkTarget]=useState(null)
  const [email,setEmail]=useState('')
  const [reviewing,setReviewing]=useState(false)
  const [notice,setNotice]=useState('')
  const plan=linkTarget && rows ? receiptLinkPlan(rows,linkTarget,email) : null
  function openLink(row){
    const phone=archivePhone(row.phone)
    const priorEmails=new Set(rows.filter(other=>phone && archivePhone(other.phone)===phone && other.owner && other.linkedEmail).map(other=>other.linkedEmail.trim().toLowerCase()))
    const priorEmail=priorEmails.size===1 ? [...priorEmails][0] : ''
    setLinkTarget(row);setEmail(row.linkedEmail||row.email||priorEmail||row.suggestion||'');setReviewing(false);setNotice('')
  }
  async function linkMatches(){
    setBusy(true);setError('')
    let count=0
    try{
      for(const row of plan.eligible){
        await archiveRequest(true,{id:row.sk,email:email.trim(),confirmed:true})
        count++
      }
    }catch(e){setError(e.message)}
    finally{
      setNotice(count+' receipt'+(count===1?'':'s')+' linked.');setLinkTarget(null)
      try{setRows(await archiveRequest(true))}catch(e){setRows(null);setError(e.message)}
      setBusy(false)
    }
  }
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
    {notice&&<p role="status">{notice}</p>}
    {admin&&plan&&<form key={linkTarget.sk} className="shop-panel space-y-3 p-4" onSubmit={e=>{e.preventDefault();if(reviewing)linkMatches();else setReviewing(true)}}>
      <h3>Link receipts for {linkTarget.customer}</h3>
      <p>{linkTarget.phone || 'No phone recorded'} &middot; {linkTarget.number}</p>
      <label>Verified customer email<input autoFocus required type="email" className="shop-input" value={email} disabled={busy} onChange={e=>{setEmail(e.target.value);setReviewing(false)}}/></label>
      {reviewing&&<><p>{plan.eligible.length} ready to share with {email}. {plan.linked.length} already linked.</p>
        <p>{plan.eligible.map(row=>row.number).join(', ')}</p>
        {plan.review.map(({row,reason})=><p key={row.sk}>{row.number} &middot; {reason}</p>)}</>}
      <button type="submit" className="shop-primary" disabled={busy||(reviewing&&!plan.eligible.length)}>{reviewing?'Confirm buyer and link receipts':'Review matching receipts'}</button>
      <button type="button" className="shop-secondary" disabled={busy} onClick={()=>setLinkTarget(null)}>Cancel</button>
    </form>}
    {rows&&<>
      {admin&&<input className="shop-input" type="search" aria-label="Find archived receipt" placeholder="Receipt, name, phone, email or model" value={query} onChange={e=>setQuery(e.target.value)}/>}
      <p>{matches.length ? matches.length+' archived receipts' : 'No matching receipts.'}</p>
      {matches.map(r=><details key={r.number} open={opened===r.number} onToggle={e=>{if(e.target.open)setOpened(r.number)}} style={{paddingBlock:12,borderBottom:'1px solid var(--shop-border)'}}>
        <summary style={{cursor:'pointer'}}>{r.date} · {r.number} · {admin&&r.customer+' · '}{money(r.paid)} {admin&&(r.owner?'· Linked':'· Unlinked')}</summary>
        {r.items.map((l,i)=><p key={i}>{l.title} · {l.qty} × {money(l.unit)}</p>)}
        <p>Shipping {money(r.shipping)} · Paid {money(r.paid)}</p>
        {opened===r.number&&<ArchiveDownload row={r}/>}
        {admin&&<><p>{r.phone} · {r.email||'No original email'}</p>
          {r.owner?<><button type="button" className="shop-secondary" disabled={busy} onClick={()=>openLink(r)}>Link other receipts for this phone</button> <button type="button" className="shop-secondary" disabled={busy} onClick={()=>window.confirm('Remove access for '+r.linkedEmail+'?')&&load({id:r.sk,confirmed:true,unlink:true})}>Remove access for {r.linkedEmail}</button></>:
          <div>{r.suggestion&&<p>Possible match from a later receipt · {r.suggestion}</p>}
          <p>Confirm ownership with the original buyer before sharing this receipt. A phone match alone is insufficient.</p>
          <button type="button" className="shop-secondary" disabled={busy} onClick={()=>openLink(r)}>Link receipts by phone</button></div>}
        </>}
      </details>)}
    </>}
  </details>
}
