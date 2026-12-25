'use client';
import Link from 'next/link';
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {trackStep} from '../../lib/analytics.js';
import {MAX_QUERY,MIN_QUERY} from '../../lib/venue-limits.js';
import {normText} from '../../lib/map-search.js';

// The search of /rikotajiem: the field stands in the hero's text and the answer takes the
// place of the sample beside it, so the two share this small store. The question is kept in
// the address (?q=), so a reload, "back" and a link sent to an organizer show the answer.
const EMPTY={status:'idle',query:'',venues:[],total:0};
let state=EMPTY,asked=0;
const listeners=new Set();
function set(next){state=next;for(const l of listeners)l();}
const useSearch=()=>useSyncExternalStore(l=>{listeners.add(l);return()=>listeners.delete(l);},()=>state,()=>EMPTY);

async function search(query,track){
 const id=++asked;
 set({...EMPTY,status:'loading',query});
 try{
  // One address per question for the CDN: "Mārupes  Kultūras nams" and "marupes kulturas nams".
  const response=await fetch('/api/venue-search?q='+encodeURIComponent(normText(query)));
  if(!response.ok)throw Error();
  const {venues=[],total=0}=await response.json();
  if(id!==asked)return;
  set({status:'done',query,venues,total});
  if(track)trackStep('venue_search',{found:venues.length>0});
 }catch{if(id===asked)set({...EMPTY,status:'error',query});}
}

export function VenueSearchForm(){
 const {status,query}=useSearch();
 const input=useRef(null);
 useEffect(()=>{
  const read=()=>{
   const q=(new URLSearchParams(window.location.search).get('q')||'').trim().slice(0,MAX_QUERY);
   if(input.current)input.current.value=q;
   if(normText(q).length>=MIN_QUERY)search(q,false);else{asked++;set(EMPTY);}
  };
  read();
  window.addEventListener('popstate',read);
  return()=>window.removeEventListener('popstate',read);
 },[]);
 function submit(e){
  e.preventDefault();
  const q=input.current.value.trim();
  if(normText(q).length<MIN_QUERY)return;
  trackStep('door_start',{door:'rikotajiem',action:'search'});
  window.history.replaceState(null,'',window.location.pathname+'?q='+encodeURIComponent(q));
  input.current.blur();
  search(q,true);
 }
 // Without JavaScript the same question opens the event list.
 return <form className="door-search" action="/pasakumi" role="search" onSubmit={submit}>
  <input type="hidden" name="view" value="list"/><input type="hidden" name="municipality" value=""/>
  <label htmlFor="door-q">Vietas nosaukums</label>
  <div><input ref={input} id="door-q" name="q" type="search" required minLength={MIN_QUERY} maxLength={MAX_QUERY} autoComplete="off" placeholder="Piem., kultūras nams"/>
   <button type="submit" className="door-cta" aria-busy={status==='loading'}>{status==='loading'&&query?'Meklē…':'Atrast'}</button></div>
 </form>;
}

const listHref=name=>'/pasakumi?view=list&municipality=&level=all&q='+encodeURIComponent(name);
const eventsText=n=>n+(n%10===1&&n%100!==11?' gaidāms pasākums':' gaidāmi pasākumi');
const DAYS=['Sv','Pr','Ot','Tr','Ce','Pk','Se'];
function dayText(iso){const [y,m,d]=String(iso).split('-').map(Number);return DAYS[new Date(Date.UTC(y,m-1,d)).getUTCDay()]+' '+String(d).padStart(2,'0')+'.'+String(m).padStart(2,'0');}

// children: the sample shown until something is searched for.
export function VenueSearchPlate({children}){
 const {status,query,venues,total}=useSearch();
 const heading=useRef(null);
 const settled=status==='done'||status==='error';
 useEffect(()=>{
  if(!settled||!heading.current)return;
  heading.current.focus({preventScroll:true});
  // On a phone the answer starts under the field.
  const top=heading.current.getBoundingClientRect().top;
  if(top>window.innerHeight*.6)heading.current.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 },[settled,query]);
 if(status==='idle')return children;
 if(status==='loading')return <div className="door-found" role="status"><p>Meklē «{query}»…</p></div>;
 const none=status==='done'&&!venues.length;
 return <div className="door-found">
  <h2 ref={heading} tabIndex={-1}>{status==='error'?'Meklēšana šobrīd neizdevās':none?'Šādu vietu kartē vēl neredzam':venues.length===1?'Šī vieta jau ir kartē':'Šīs vietas jau ir kartē'}</h2>
  {status==='error'?<p>Mēģini vēlreiz pēc brīža vai <Link href={listHref(query)}>meklē pasākumu sarakstā</Link>.</p>
   :none?<><p>Pārbaudi nosaukumu vai pievieno savu pirmo pasākumu, un vieta parādīsies kartē.</p>
    <Link className="button primary" href="/registre-pasakumu/vienkarsi" onClick={()=>trackStep('door_start',{door:'rikotajiem',action:'add_event'})}>Pievienot pasākumu</Link>
    <p><Link href={listHref(query)}>Meklēt pēc pasākuma nosaukuma</Link></p></>
   :<>
    {total>venues.length&&<p>Rādām {venues.length} no {total}. Pieraksti arī pilsētu vai precīzāku nosaukumu.</p>}
    <ul>{venues.map((venue,i)=><li key={venue.name+'|'+venue.town}>
     <details open={i===0} name="door-venue">
      <summary><span><strong>{venue.name}</strong>{venue.town&&<small>{venue.town}</small>}</span><b>{eventsText(venue.count)}</b></summary>
      <ul>{venue.events.map(event=><li key={event.id}><b>{dayText(event.date_from)}</b>
       <span><Link href={event.path}>{event.title}</Link>{event.claim?<Link className="door-claim" href={'/organizators/pieteikt?event='+encodeURIComponent(event.id)}>Tas ir mans pasākums</Link>:<i>Jau ir rīkotājs</i>}</span>
       <time>{event.time_from}</time></li>)}</ul>
      {venue.count>venue.events.length&&<Link className="door-more" href={listHref(venue.name)}>Visi šīs vietas pasākumi</Link>}
     </details></li>)}</ul>
   </>}
 </div>;
}
