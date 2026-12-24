import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {cache} from 'react';
import PrintToolbar from '../../../turniri/print-toolbar.jsx';
import PrintFit from '../../../turniri/print-fit.jsx';
import {publicVenue,publicVenueSchedule} from '../../../../lib/public-venues.js';
import {requestOrigin} from '../../../../lib/shared-event-server.js';
import {qrPath} from '../../../../lib/qr-path.js';
import {rigaTodayIso} from '../../../../lib/event-date.js';
import {DAY_NAMES,closedAhead,dateLabel,hallName,itemTitle,personOf,printSheets} from '../../../../lib/venue-schedule.js';
import '../../../workspace/tournament.css';
import './print.css';

export const dynamic='force-dynamic';

const find=cache(async id=>{const venue=await publicVenue(id).catch(()=>null);return venue?{venue,schedule:await publicVenueSchedule(id)}:null;});

export async function generateMetadata({params}){
 const found=await find((await params).id);
 return {title:found?.schedule?'Grafiks drukai: '+found.venue.name:'Grafiks nav publicēts',robots:{index:false,follow:false}};
}

// "Nodarbību grafiks" for the notice board: the published week, a hall on an A4 landscape
// sheet. Phones and e-mails are not printed; they are on the venue's page behind the QR code.
export default async function VenueSchedulePrint({params,searchParams}){
 const {id}=await params,{lapa=''}=await searchParams;
 const found=await find(id);
 if(!found?.schedule)notFound();
 const {venue,schedule}=found,today=rigaTodayIso();
 const halls=schedule.halls.filter(h=>printSheets(schedule,h.key).length);
 const choices=[['visas','Visas zāles'],...halls.map(h=>[h.key,h.name])];
 const choice=halls.some(h=>h.key===lapa)?lapa:'visas';
 const sheets=halls.filter(h=>choice==='visas'||h.key===choice).flatMap(h=>printSheets(schedule,h.key));
 const link=requestOrigin(await headers())+'/vietas/'+venue.id,qr=qrPath(link);
 const closed=closedAhead(schedule,today).map(dateLabel);
 const notes=[schedule.holidays?'Svētku dienās slēgts.':'',closed.length?'Slēgts arī: '+closed.join(', ')+'.':''].filter(Boolean).join(' ');
 return <div className="tn-print-screen vsp-screen">
  <PrintFit width={1123}/>
  <PrintToolbar backHref={'/vietas/'+venue.id} choices={choices} choice={choice}
   hint="A4 guļus · katra zāle uz savas lapas. Ja lapa drukājas stāvus, drukāšanas logā izvēlies guļus orientāciju."/>
  {sheets.map(sheet=><article className="vsp-sheet" key={sheet.hall+sheet.part} aria-label={hallName(schedule,sheet.hall)+(sheet.parts>1?', '+sheet.part+'. lapa':'')}>
   <header><div><p>{venue.name}</p><h1>{hallName(schedule,sheet.hall)}</h1></div>
    <span>Nodarbību grafiks{sheet.parts>1?' · '+sheet.part+'. lapa no '+sheet.parts:''}</span></header>
   <div className="vsp-days" style={{'--vsp-days':sheet.days.length}}>{sheet.days.map(({day,entries})=><section key={day}>
    <h2>{DAY_NAMES[day]}</h2>
    <ul>{entries.map(item=>{const person=item.reserved?null:personOf(schedule,item);return <li key={item.key} className={item.reserved?'is-reserved':undefined}>
     <time>{item.from}–{item.to}</time><strong>{itemTitle(item)}</strong>{person&&<span>{person.name}</span>}</li>;})}</ul>
   </section>)}</div>
   <div className="vsp-foot">
    <svg viewBox={`-2 -2 ${qr.size+4} ${qr.size+4}`} role="img" aria-label="QR kods uz vietas lapu" shapeRendering="crispEdges"><rect x="-2" y="-2" width={qr.size+4} height={qr.size+4} fill="#fff"/><path d={qr.d}/></svg>
    <div><strong>Aktuālais grafiks un kontakti: {link.replace(/^https?:\/\/(www\.)?/,'')}</strong>
     <span>{[venue.address,notes].filter(Boolean).join(' · ')}</span></div>
    <span>Drukāts {today.split('-').reverse().join('.')}. · meets.lv</span>
   </div>
  </article>)}
 </div>;
}
