'use client';
import {useState} from 'react';
import {PlateHead} from '../components/door-page.jsx';
import {DAY_ON,entriesOn,itemTitle} from '../../lib/venue-schedule.js';
import {DEMO_SCHEDULE} from '../../lib/venue-demo.js';

const DAYS=[1,2,3,4];
const upper=text=>text.charAt(0).toLocaleUpperCase('lv')+text.slice(1);
// The sample schedule in the hero: four days of one hall, and the halls can be switched.
export default function ScheduleSample(){
 const [hall,setHall]=useState(DEMO_SCHEDULE.halls[0].key);
 return <div className="door-schedule">
  <PlateHead title="Sporta nams" text="Nodarbību grafiks"/>
  <div className="door-halls" role="group" aria-label="Zāle">{DEMO_SCHEDULE.halls.map(h=><button key={h.key} type="button" aria-pressed={h.key===hall} onClick={()=>setHall(h.key)}>{h.name}</button>)}</div>
  <div className="door-days">{DAYS.map(day=><section key={day}><h2>{upper(DAY_ON[day])}</h2>
   <ul>{entriesOn(DEMO_SCHEDULE,day,hall).map(item=><li key={item.key} className={item.reserved?'is-reserved':undefined}><time>{item.from}–{item.to}</time><strong>{itemTitle(item)}</strong></li>)}</ul>
  </section>)}</div>
 </div>;
}
