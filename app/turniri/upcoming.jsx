'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import EventRow from '../components/event-row.jsx';
import {DoorSection} from '../components/door-page.jsx';

// The nearest tournaments anyone can join, read after the page opens: the page itself stays
// the same from day to day (no ISR writes) and never depends on the catalogue at build time.
export default function UpcomingTournaments(){
 const [events,setEvents]=useState([]);
 useEffect(()=>{
  let alive=true;
  fetch('/api/tournament-events').then(r=>r.ok?r.json():null).then(d=>{if(alive&&Array.isArray(d?.events))setEvents(d.events);}).catch(()=>{});
  return()=>{alive=false;};
 },[]);
 if(!events.length)return null;
 return <DoorSection title="Meklē, kur piedalīties?" aside={<Link className="door-more" href="/karte?q=turnīrs&period=30days">Vairāk turnīru kartē</Link>}>
  <ul className="door-events">{events.map(event=><EventRow key={event.id} event={event}/>)}</ul>
 </DoorSection>;
}
