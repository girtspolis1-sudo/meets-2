'use client';
import {useMemo,useState} from 'react';
import Icon from './line-icon.jsx';
import BottomSheet from './bottom-sheet.jsx';
import {WherePanel} from '../karte/map-search.jsx';
import {useLocationChoice} from '../../lib/location-store.js';
import {DEFAULT_RADIUS,RADII,countLabel} from '../../lib/map-nearby.js';
import {ALL_COUNTRIES,WHOLE_COUNTRY,choiceAround,choiceForCountry,choiceForMunicipality,choiceKey,choiceLabel,choiceName,choiceShortLabel,isNovadsChoice,isPointChoice,placeGroups,searchPlaces} from '../../lib/location-choice.js';
import {COUNTRY_TOWNS,townChoice} from '../../lib/home-search.js';

// The place button on phones ("Ogre · 30 km") and its "Kur meklēt" sheet: the
// map's WherePanel with the browser's position, all of Latvia, a search, the
// recent places, Igaunija, Lietuva or all three countries with their towns, every
// local government once with its number of events, and the radius. Controlled: the page passes the choice it shows and gets the new one.
// trigger(open): another opener instead of the place button (the home page's first-visit card).
// short: the narrow button of the catalogue's bar ("Tuvumā 30 km").
export default function LocationPicker({choice,onChange,events=[],countFor=null,className='',trigger=null,short=false}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[message,setMessage]=useState(''),[locating,setLocating]=useState(false);
 const {recent}=useLocationChoice();
 const groups=useMemo(()=>placeGroups(events),[events]);
 const results=useMemo(()=>searchPlaces(query,events,groups),[query,events,groups]);
 const current=choice||null,key=choiceKey(current);

 function close(){setOpen(false);setQuery('');setMessage('');}
 function pick(next,{stay=false}={}){onChange(next);setMessage('');setQuery('');if(!stay)setOpen(false);}
 function locate(){
  if(!navigator.geolocation){setMessage('Pārlūks nevar noteikt atrašanās vietu. Izvēlies novadu vai pilsētu.');return;}
  setLocating(true);setMessage('Nosaka atrašanās vietu…');
  navigator.geolocation.getCurrentPosition(
   position=>{setLocating(false);pick({lat:position.coords.latitude,lon:position.coords.longitude,label:'Mana atrašanās vieta',source:'browser',
    radiusKm:isPointChoice(current)&&current.radiusKm>0?current.radiusKm:DEFAULT_RADIUS},{stay:true});},
   ()=>{setLocating(false);setMessage('Atrašanās vietu neizdevās noteikt. Izvēlies novadu vai pilsētu.');},
   {enableHighAccuracy:false,timeout:10000,maximumAge:600000});
 }
 // Radius: around a point, or around a local government's town ("Viss novads" = all of it).
 const novadsName=isNovadsChoice(current)?current.municipality:current?.municipality||'';
 const canRadius=isPointChoice(current)||(isNovadsChoice(current)&&current.lat!=null);
 const radiusNow=isNovadsChoice(current)?0:current?.radiusKm||0;
 function setRadius(km){
  if(km>0)pick(isNovadsChoice(current)?choiceAround(current,km):{...current,radiusKm:km},{stay:true});
  else pick(novadsName?choiceForMunicipality(novadsName):WHOLE_COUNTRY,{stay:true});
 }
 const row=item=>{
  const on=key==='novads:'+item.name;
  return <li key={item.name}><button type="button" aria-pressed={on} className={on?'on':''} onClick={()=>pick(choiceForMunicipality(item.name))}>
   <span>{item.name}</span><small aria-label={countLabel(item.count)}>{item.count}</small></button></li>;
 };
 const group=(title,items)=>items.length>0&&<section className="mloc-group"><h3>{title}</h3><ul className="mloc-list">{items.map(row)}</ul></section>;
 const count=countFor?countLabel(countFor(current)):'pasākumus';
 const pill=(next,label)=>{const on=choiceKey(next)===key;
  return <button key={choiceKey(next)} type="button" className={'msearch-pill'+(on?' on':'')} aria-pressed={on} onClick={()=>pick(next)}>{label}</button>;};

 return <>
  {trigger?trigger(()=>setOpen(true)):<button type="button" className={'loc-pill'+(current&&current.source!=='fallback'?' is-set':'')+(className?' '+className:'')} aria-haspopup="dialog" aria-expanded={open}
   aria-label={'Vieta: '+choiceLabel(current)+'. Mainīt vietu'} onClick={()=>setOpen(true)}>
   <Icon name="pin" size={17}/><span className="loc-pill-text">{short?choiceShortLabel(current):choiceLabel(current)}</span><Icon name="chevron-down" size={15}/>
  </button>}
  <BottomSheet open={open} onClose={close} className="msheet-where">
   <WherePanel className="mloc-panel" modal onClose={close} query={query} setQuery={setQuery} searching={locating}
    onSearch={()=>{if(results[0])pick(choiceForMunicipality(results[0].name));}}
    places={[]} results={results.map(r=>({id:'mun:'+r.name,label:r.name,displayName:r.via?r.via+' · '+r.name:countLabel(r.count)}))}
    onPick={place=>pick(choiceForMunicipality(String(place.id||'').replace(/^mun:/,'')||place.label))}
    message={message} onLocate={locate} onWholeCountry={()=>pick(WHOLE_COUNTRY)} origin={null} count={count}>
    {!query.trim()&&<>
     {canRadius&&<section className="msearch-section mloc-radius"><h3>Cik tālu no: {isNovadsChoice(current)?current.label:choiceName(current)}</h3>
      <div className="msearch-pills" role="group" aria-label="Cik tālu">
       {RADII.filter(Boolean).map(km=><button key={km} type="button" className={'msearch-pill'+(radiusNow===km?' on':'')} aria-pressed={radiusNow===km} onClick={()=>setRadius(km)}>{km} km</button>)}
       <button type="button" className={'msearch-pill'+(!radiusNow?' on':'')} aria-pressed={!radiusNow} onClick={()=>setRadius(0)}>{novadsName?'Viss novads':'Visa Latvija'}</button>
      </div></section>}
     {recent.length>0&&<section className="mloc-group"><h3>Nesen</h3><div className="msearch-pills">
      {recent.map(item=><button key={choiceKey(item)} type="button" className={'msearch-pill'+(choiceKey(item)===key?' on':'')} aria-pressed={choiceKey(item)===key}
       onClick={()=>pick(item)}>{choiceLabel(item)}</button>)}
     </div></section>}
     <section className="mloc-group"><h3>Valstis</h3><div className="msearch-pills">
      {pill(choiceForCountry(ALL_COUNTRIES),'Visas valstis')}{pill(choiceForCountry('EE'),'Igaunija')}{pill(choiceForCountry('LT'),'Lietuva')}
     </div></section>
     <section className="mloc-group"><h3>Pilsētas Igaunijā un Lietuvā</h3><div className="msearch-pills">
      {[...COUNTRY_TOWNS.EE,...COUNTRY_TOWNS.LT].map(place=>pill(townChoice(place),place.label))}
     </div></section>
     {group('Valstspilsētas',groups.cities)}
     {group('Novadi',groups.novadi)}
     {group('Citi',groups.other)}
    </>}
   </WherePanel>
  </BottomSheet>
 </>;
}
