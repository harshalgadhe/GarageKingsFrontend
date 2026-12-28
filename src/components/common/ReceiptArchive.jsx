import React, {useState} from 'react'
import {archiveRequest} from '../../lib/db'
const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:2})
async function download(r){
  const {jsPDF}=await import('jspdf')
  const doc=new jsPDF()
  let y=20
  function line(value){
    for(const part of doc.splitTextToSize(value.replaceAll('₹','INR '),175)){
      if(y>278){doc.addPage();y=20}
      doc.text(part,16,y);y+=7
    }
  }
  line('Garage Kings India | Archived receipt')
  doc.setFontSize(11)
  line(r.number+'    '+r.date)
  line(r.customer||'')
  for(const l of r.items){line(l.title);line(l.qty+' x '+money(l.unit)+' = '+money(l.qty*l.unit))}
  line('Shipping '+money(r.shipping))
  line('Total paid '+money(r.paid))
  doc.save(r.number+'.pdf')
}
export default function ReceiptArchive({admin=false}){
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState('')
  async function load(change){
    setBusy(true);setError('')
    try{
      if(change)await archiveRequest(true,change)
      setRows((await archiveRequest(admin)).sort((a,b)=>b.date.localeCompare(a.date)))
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
      {matches.map(r=><details key={r.number} style={{paddingBlock:12,borderBottom:'1px solid var(--shop-border)'}}>
        <summary style={{cursor:'pointer'}}>{r.date} · {r.number} · {admin&&r.customer+' · '}{money(r.paid)} {admin&&(r.owner?'· Linked':'· Unlinked')}</summary>
        {r.items.map((l,i)=><p key={i}>{l.title} · {l.qty} × {money(l.unit)}</p>)}
        <p>Shipping {money(r.shipping)} · Paid {money(r.paid)}</p>
        <button type="button" className="shop-secondary" onClick={()=>download(r)}>Download receipt</button>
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
