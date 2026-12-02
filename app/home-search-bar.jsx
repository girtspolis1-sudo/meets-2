'use client';
import Link from 'next/link';
import {useEffect,useMemo,useRef,useState} from 'react';
import Icon from './components/line-icon.jsx';
import CategoryIcon from './components/category-icon.jsx';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from '../lib/home-category-filters.js';
import {DEFAULT_RADIUS} from '../lib/map-nearby.js';
import {ALL_COUNTRIES,COUNTRIES,choiceForCountry,choiceKey} from '../lib/location-choice.js';
import {COUNTRY_TOWNS,WHEN_CHOICES,catalogueHref,chosenCountry,countryCounts,mapHref,searchCount,townChoice,whereLabel} from '../lib/home-search.js';

const number=n=>Number(n||0).toLocaleString('lv-LV');
// "Rādīt 1 pasākumu", "Rādīt 21 pasākumu", "Rādīt 5 pasākumus".
function showLabel(count){
 if(!count)return 'Rādīt pasākumus';
 return 'Rādīt '+number(count)+' '+(count%10===1&&count%100!==11?'pasākumu':'pasākumus');
}

// The home page's search bar (design B): Kur · Kad · Ko and "Rādīt", which opens
// the map with all three (the list is the link under the bar). Kur is the place for the whole site (the map and
// the catalogue read it too); its panel has every country with its towns.
export default function HomeSearchBar({choice,onChoice,period,onPeriod,topic,onTopic,events,today,className=''}){
 const [open,setOpen]=useState(''),[note,setNote]=useState(''),[locating,setLocating]=useState(false);
 const wrap=useRef(null),triggers={where:useRef(null),when:useRef(null),what:useRef(null)},panel=useRef(null);
 const counts=useMemo(()=>events?countryCounts(events,today,{period,topic}):null,[events,today,period,topic]);
 const total=useMemo(()=>events?searchCount(events,today,{choice,period,topic}):0,[events,today,choice,period,topic]);
 const search={choice,period,topic};

 // A panel closes on a click outside or Escape (focus goes back to its button).
 useEffect(()=>{
  if(!open)return;
  const away=event=>{if(wrap.current&&!wrap.current.contains(event.target))setOpen('');};
  document.addEventListener('pointerdown',away);
  panel.current?.querySelector('button')?.focus();
  return()=>document.removeEventListener('pointerdown',away);
 },[open]);
 function onKeyDown(event){
  if(event.key!=='Escape'||!open)return;
  const back=triggers[open]?.current;
  setOpen('');back?.focus();
 }
 const toggle=key=>setOpen(current=>current===key?'':key);
 function pick(next){onChoice(next);setNote('');setOpen('');triggers.where.current?.focus();}
 function locate(){
  if(!navigator.geolocation){setNote('Pārlūks nevar noteikt atrašanās vietu. Izvēlies valsti vai pilsētu.');return;}
  setLocating(true);setNote('Nosaka atrašanās vietu…');
  navigator.geolocation.getCurrentPosition(
   position=>{setLocating(false);pick({lat:position.coords.latitude,lon:position.coords.longitude,label:'Mana atrašanās vieta',source:'browser',radiusKm:DEFAULT_RADIUS});},
   ()=>{setLocating(false);setNote('Atrašanās vietu neizdevās noteikt. Izvēlies valsti vai pilsētu.');},
   {enableHighAccuracy:false,timeout:10000,maximumAge:600000});
 }

 const key=choiceKey(choice),country=chosenCountry(choice);
 const whenLabel=WHEN_CHOICES.find(([k])=>k===period)?.[1]||WHEN_CHOICES[0][1];
 const whatLabel=topic?HOME_CATEGORY_FILTERS[topic]?.title:'Visas tēmas';
 const trigger=(name,label,value)=><button ref={triggers[name]} type="button" className="hb-trigger" aria-expanded={open===name} aria-controls={'hb-'+name+'-panel'} onClick={()=>toggle(name)}>
  <span className="hb-label">{label}</span><span className="hb-value"><span>{value}</span><Icon name="chevron-down" size={16}/></span>
 </button>;
 const option=(id,on,label,onClick,icon=null)=><button key={id} type="button" className="hb-option" aria-pressed={on} onClick={onClick}>{icon}{label}</button>;

 return <div ref={wrap} className={'hb-search'+(className?' '+className:'')} onKeyDown={onKeyDown}>
  <div className="hb-bar" role="search" aria-label="Meklēt pasākumus">
   <div className="hb-field hb-where">{trigger('where','Kur',whereLabel(choice))}</div>
   <span className="hb-sep" aria-hidden="true"/>
   <div className="hb-field">
    {trigger('when','Kad',whenLabel)}
    {open==='when'&&<div ref={panel} id="hb-when-panel" className="hb-pop" role="group" aria-label="Kad">
     {WHEN_CHOICES.map(([k,label])=>option(k||'all',period===k,label,()=>{onPeriod(k);setOpen('');triggers.when.current?.focus();}))}
    </div>}
   </div>
   <span className="hb-sep" aria-hidden="true"/>
   <div className="hb-field">
    {trigger('what','Ko',whatLabel)}
    {open==='what'&&<div ref={panel} id="hb-what-panel" className="hb-pop" role="group" aria-label="Ko">
     {option('all',!topic,'Visas tēmas',()=>{onTopic('');setOpen('');triggers.what.current?.focus();})}
     {HOME_GROUP_KEYS.map(k=>option(k,topic===k,HOME_CATEGORY_FILTERS[k].title,()=>{onTopic(k);setOpen('');triggers.what.current?.focus();},<CategoryIcon name={k}/>))}
    </div>}
   </div>
   <Link className="hb-go" href={mapHref(search)}><Icon name="map" size={20}/>{showLabel(events?total:0)}</Link>
  </div>

  {open==='where'&&<div ref={panel} id="hb-where-panel" className="hb-panel" role="group" aria-label="Kur">
   <div className="hb-panel-top">
    <button type="button" className="hb-pill" aria-pressed={key==='me'} onClick={locate} disabled={locating}><Icon name="locate" size={18}/>{locating?'Nosaka…':'Mana atrašanās vieta'}</button>
    <button type="button" className="hb-pill" aria-pressed={country===ALL_COUNTRIES} onClick={()=>pick(null)}>Visas valstis{counts&&<small>{number(counts.ALL)}</small>}</button>
   </div>
   <div className="hb-countries">
    {COUNTRIES.map(c=><div key={c.code} className="hb-country">
     <button type="button" className="hb-country-head" aria-pressed={country===c.code} onClick={()=>pick(choiceForCountry(c.code))}>
      <strong>{c.code==='LV'?'Visa Latvija':c.name}</strong>{counts&&<small>{number(counts[c.code])}</small>}
     </button>
     <div className="hb-towns" role="group" aria-label={'Pilsētas: '+c.name}>
      {COUNTRY_TOWNS[c.code].map(place=>{
       const next=townChoice(place),on=choiceKey(next)===key;
       return <button key={place.key} type="button" className="hb-town" aria-pressed={on} onClick={()=>pick(next)}>{place.label}</button>;
      })}
     </div>
    </div>)}
   </div>
   {note&&<p className="hb-note" role="status">{note}</p>}
  </div>}

  <p className="hb-under">vai <Link href={catalogueHref(search)}>skaties sarakstā <span aria-hidden="true">→</span></Link></p>
 </div>;
}
