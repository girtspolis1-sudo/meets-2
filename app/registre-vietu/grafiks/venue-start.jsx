'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useState} from 'react';
import {accountRequest} from '../../../lib/account-store.js';
import {trackStep} from '../../../lib/analytics.js';
import {canWriteOrganization} from '../../../lib/organizer-workspace.js';

// "Izveidot grafiku" without a venue chosen: the person's venues, or the few lines needed to
// make the first one (its name and address, and the organizer's name when there is none).
export default function VenueStart(){
 const router=useRouter();
 const [data,setData]=useState(null),[adding,setAdding]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [form,setForm]=useState({name:'',address:'',organizer:'',organizationId:'',is_public:false});
 const set=(key,value)=>setForm(f=>({...f,[key]:value}));
 const open=id=>router.replace('/registre-vietu/grafiks?venue='+encodeURIComponent(id));
 async function load(){
  setError('');
  try{
   const list=await accountRequest('/api/organizer','list'),orgs=(list.organizations||[]).filter(o=>canWriteOrganization(o.role)),ids=new Set(orgs.map(o=>o.id));
   const venues=(list.venues||[]).filter(v=>ids.has(v.organization_id));
   if(venues.length===1){open(venues[0].id);return;}
   setData({orgs,venues});set('organizationId',orgs.length===1?orgs[0].id:'');
  }catch(e){setError(e.message);}
 }
 useEffect(()=>{load();},[]);
 async function create(e){
  e.preventDefault();setBusy(true);setError('');
  try{
   let organizationId=form.organizationId;
   if(!data.orgs.length){
    const {item}=await accountRequest('/api/organizer','createOrganization',{name:form.organizer.trim()||form.name.trim(),kind:'venue'});
    if(!item?.id)throw Error('Rīkotāju neizdevās izveidot.');
    trackStep('org_create',{from:'venue'});
    organizationId=item.id;setData(d=>({...d,orgs:[item]}));set('organizationId',item.id);
   }
   const {item}=await accountRequest('/api/organizer','createVenue',{organization_id:organizationId,name:form.name.trim(),address:form.address.trim(),latitude:null,longitude:null,description:'',directions:'',is_public:form.is_public});
   if(item?.organization_id!==organizationId)throw Error('Šī vieta meets.lv jau ir, un to pārvalda cits rīkotājs. Ja tā ir tava, raksti uz info@meets.lv.');
   open(item.id);
  }catch(err){setError(err.message);}
  finally{setBusy(false);}
 }
 if(!data)return <section className="quick-flow"><div className="quick-flow-card"><h1>Nodarbību grafiks</h1>{error?<><p className="meets-inline-error" role="alert">{error}</p><button type="button" className="button" onClick={load}>Mēģināt vēlreiz</button></>:<p role="status">Ielādē tavas vietas…</p>}</div></section>;
 const form_=!data.venues.length||adding;
 return <section className="quick-flow"><div className="quick-flow-card vse-start"><h1>Nodarbību grafiks</h1>
  {!form_&&<><p>Kurai vietai veidosi grafiku?</p>
   <ul>{data.venues.map(v=><li key={v.id}><Link href={'/registre-vietu/grafiks?venue='+v.id}><strong>{v.name}</strong><span>{v.address}</span></Link></li>)}</ul>
   <button type="button" className="button" onClick={()=>setAdding(true)}>Pievienot citu vietu</button></>}
  {form_&&<><p>Vispirms pasaki, kur notiek nodarbības. Zāles un laikus pievienosi nākamajā solī.</p>
   <form className="quick-flow-stack" onSubmit={create}>
    <label>Vietas nosaukums<input required minLength={2} maxLength={160} value={form.name} placeholder="Piem., deju studija" onChange={e=>set('name',e.target.value)}/></label>
    <label>Adrese<input required minLength={5} maxLength={300} autoComplete="street-address" value={form.address} placeholder="Iela, numurs, pilsēta" onChange={e=>set('address',e.target.value)}/></label>
    {!data.orgs.length&&<label>Rīkotāja nosaukums <small>(ja atšķiras no vietas nosaukuma)</small><input maxLength={160} autoComplete="organization" value={form.organizer} onChange={e=>set('organizer',e.target.value)}/></label>}
    {data.orgs.length>1&&<label>Rīkotājs<select required value={form.organizationId} onChange={e=>set('organizationId',e.target.value)}><option value="">Izvēlies rīkotāju</option>{data.orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
    <label className="quick-flow-check"><input type="checkbox" checked={form.is_public} onChange={e=>set('is_public',e.target.checked)}/> Rādīt vietas lapu publiski. Bez tā grafiku varēs sagatavot, bet ne publicēt.</label>
    {error&&<p className="meets-inline-error" role="alert">{error}</p>}
    <div className="quick-flow-actions"><button type="submit" className="button primary" disabled={busy}>{busy?'Saglabā…':'Turpināt ar grafiku'}</button>{adding&&<button type="button" className="button" disabled={busy} onClick={()=>setAdding(false)}>Atpakaļ</button>}</div>
   </form></>}
 </div></section>;
}
