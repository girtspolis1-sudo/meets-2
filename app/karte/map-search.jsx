'use client';
import MunicipalityFollowButton from '../components/municipality-follow-button.jsx';
import {useEffect,useRef,useState} from 'react';
import CategoryIcon from '../components/category-icon.jsx';
import Icon from '../components/line-icon.jsx';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from '../../lib/home-category-filters.js';
import {PERIODS,RADII,radiusLabel} from '../../lib/map-nearby.js';
import {RADIUS_STOPS,radiusStopIndex} from '../../lib/map-search.js';
import {LEVELS,LEVEL_KEYS,LEVEL_TITLE} from '../../lib/sport-level.js';
import './map-search.css';

// The shared line icons (lib/icon-paths.js); map-search.css sets their size.
const I={
 search:<Icon name="search" size={24}/>,
 map:<Icon name="map" size={24}/>,
 sliders:<Icon name="sliders" size={24}/>,
 locate:<Icon name="locate" size={24}/>,
 close:<Icon name="close" size={24}/>,
 pin:<Icon name="pin" size={24}/>
};
export const SEARCH_ICONS=I;

// Closes a floating panel on Escape or a click outside it, then gives focus back to its opener.
export function usePanelDismiss(open,onClose,panelRef,openerRef){
 useEffect(()=>{
  if(!open)return;
  function key(e){if(e.key==='Escape'){onClose();openerRef.current?.focus();}}
  function down(e){
   if(panelRef.current?.contains(e.target)||openerRef.current?.contains(e.target))return;
   // The bar, and a sheet opened from inside the panel (the place sheet), do not close it.
   if(e.target.closest?.('.msearch-bar')||e.target.closest?.('.msheet-layer'))return;
   onClose();
  }
  document.addEventListener('keydown',key);
  document.addEventListener('pointerdown',down);
  return()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',down);};
 },[open,onClose,panelRef,openerRef]);
}

export function SearchBar({radiusControl=null,whereLabel,whereActive,onClearWhere,panel,setPanel,whatQuery,setWhatQuery,filterCount,onSubmit,whereRef,whatRef,suggestions,onPickEvent,formatWhen}){
 const [suggestOpen,setSuggestOpen]=useState(false);
 const barRef=useRef(null);
 useEffect(()=>{
  if(!suggestOpen)return;
  function down(e){if(!barRef.current?.contains(e.target))setSuggestOpen(false);}
  document.addEventListener('pointerdown',down);
  return()=>document.removeEventListener('pointerdown',down);
 },[suggestOpen]);
 const showSuggestions=suggestOpen&&!panel&&whatQuery.trim().length>=2&&suggestions.length>0;
 function submit(){setSuggestOpen(false);onSubmit();}
 return <div className="msearch-bar" ref={barRef}>
  <div className={'msearch-where'+(panel==='where'?' open':'')}>
   <button type="button" ref={whereRef} className="msearch-where-button" aria-expanded={panel==='where'} aria-controls="msearch-where-panel"
    onClick={()=>setPanel(panel==='where'?'':'where')}>
    <span className="msearch-label">Kur</span>
    <span className={'msearch-where-value'+(whereActive?' chosen':'')}>{whereActive&&I.pin}<span>{whereLabel}</span></span>
    <span className="msearch-where-icon">{I.map}</span>
   </button>
   {radiusControl}
   {whereActive&&<button type="button" className="msearch-clear" onClick={onClearWhere} aria-label={'Noņemt vietu: '+whereLabel}>{I.close}</button>}
  </div>
  <div className={'msearch-what'+(panel==='what'?' open':'')}>
   <label className="msearch-what-field">
    <span className="msearch-label">Ko</span>
    <input type="search" value={whatQuery} onChange={e=>{setWhatQuery(e.target.value);setSuggestOpen(true);}} onFocus={()=>setSuggestOpen(true)}
     onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();submit();}if(e.key==='Escape')setSuggestOpen(false);}}
     placeholder="Ko meklē?" aria-label="Meklēt pasākumu pēc nosaukuma, rīkotāja vai vietas" autoComplete="off"/>
   </label>
   <button type="button" ref={whatRef} className="msearch-filters" aria-expanded={panel==='what'} aria-controls="msearch-what-panel"
    aria-label={'Filtri'+(filterCount?', ieslēgti '+filterCount:'')} onClick={()=>setPanel(panel==='what'?'':'what')}>
    {I.sliders}<span className="msearch-filters-text">Filtri</span>{filterCount>0&&<span className="msearch-count">{filterCount}</span>}
   </button>
  </div>
  <button type="button" className="msearch-go" onClick={submit} aria-label="Rādīt atrastos pasākumus">{I.search}</button>
  {showSuggestions&&<ul className="msearch-suggest" aria-label="Atrastie pasākumi">
   {suggestions.map(e=><li key={e.id}><button type="button" onClick={()=>{setSuggestOpen(false);onPickEvent(e);}}>
    <strong>{e.title}</strong><span>{[formatWhen(e),e.venue_name||e.settlement||e.municipality].filter(Boolean).join(' · ')}</span>
   </button></li>)}
  </ul>}
 </div>;
}

function Pills({label,children}){
 return <section className="msearch-section"><h3>{label}</h3><div className="msearch-pills">{children}</div></section>;
}
function Pill({on,onClick,children,title}){
 return <button type="button" className={'msearch-pill'+(on?' on':'')} aria-pressed={!!on} onClick={onClick} title={title}>{children}</button>;
}

// The filter panel of the map and the catalogue: Kad · Tēma · Sacensību līmenis ·
// Maksa · Citi · Sporta veids, then "Vēl" (the map's selects, the catalogue's own
// choices in `more`). Sections whose options are not passed are left out.
export function WhatPanel({portal=false,panelRef,onClose,count,f,set,periods=PERIODS,periodMode,changePeriod,from,to,today,publicTo,setFrom,setTo,setPeriodMode,
 audienceOptions=[],sportTypes=[],sourceCounts={},singleEventType='',competitionOptions=[],categories=[],countries=[],countryLabel=code=>code,countryNone='Visas valstis',onReset,onlineCount=null,highlightCount=null,more=null,where=null}){
 const sports=sportTypes.filter(t=>(sourceCounts[t.value]||0)>0||f.eventTypes?.includes(t.value));
 const selects=(singleEventType&&competitionOptions.length>0)||categories.length>0||countries.length>1;
 return <div id="msearch-what-panel" ref={panelRef} className={'msearch-panel msearch-panel-what'+(portal?' msearch-portal':'')} role="dialog" aria-label="Filtri">
  <div className="msearch-panel-head"><strong>Filtri</strong><button type="button" className="msearch-close" onClick={onClose} aria-label="Aizvērt filtrus">{I.close}</button></div>
  <div className="msearch-panel-body">
   {/* The catalogue on phones: the place first, the same button as above the list. */}
   {where&&<section className="msearch-section msearch-where-first"><h3>Kur</h3>{where}</section>}
   <Pills label="Kad">
    {periods.map(p=><Pill key={p.key} on={periodMode===p.key} onClick={()=>changePeriod(p.key)}>{p.label}</Pill>)}
   </Pills>
   {periodMode==='manual'&&setFrom&&<div className="msearch-dates">
    <input aria-label="Datums no" type="date" min={today} max={to||publicTo||undefined} value={from} onChange={e=>{const v=e.target.value;setPeriodMode('manual');setFrom(v);if(!to||v>to)setTo(v);}}/>
    <span aria-hidden="true">–</span>
    <input aria-label="Datums līdz" type="date" min={from||today} max={publicTo||undefined} value={to} onChange={e=>{setPeriodMode('manual');setTo(e.target.value);}}/>
   </div>}
   <Pills label="Tēma">
    {HOME_GROUP_KEYS.map(key=><Pill key={key} on={f.category===key} onClick={()=>set.category(f.category===key?'':key)}><CategoryIcon name={key}/>{HOME_CATEGORY_FILTERS[key].title}</Pill>)}
   </Pills>
   {(!f.category||f.category==='sport')&&<section className="msearch-section"><h3>{LEVEL_TITLE}<small className="msearch-hint">{f.category==='sport'?'':' · tikai sportam'}</small></h3>
    <LevelSwitch level={f.level} onLevel={set.level}/>
   </section>}
   <div className="msearch-two">
    <Pills label="Maksa">
     {[['','Visi'],['free','Bezmaksas'],['paid','Maksas']].map(([v,t])=><Pill key={t} on={f.price===v} onClick={()=>set.price(v)}>{t}</Pill>)}
    </Pills>
    {audienceOptions.length>0&&<Pills label="Kam">
     {audienceOptions.map(([key,title])=><Pill key={key} on={f.audience===key} onClick={()=>set.audience(f.audience===key?'':key)}>{title}</Pill>)}
    </Pills>}
   </div>
   <Pills label="Citi">
    <Pill on={f.onlineOnly} onClick={()=>set.onlineOnly(!f.onlineOnly)} title="Pasākumi, kuros var piedalīties tiešsaistē">Tiešsaistē{onlineCount!==null&&<> <small>{onlineCount}</small></>}</Pill>
    <Pill on={f.showLong} onClick={()=>set.showLong(!f.showLong)} title="Izstādes un citi pasākumi, kas ilgst vairāk nekā 2 nedēļas">Izstādes un ilgstošie</Pill>
    {set.highlightOnly&&<Pill on={f.highlightOnly} onClick={()=>set.highlightOnly(!f.highlightOnly)} title="Latvijas un citu valstu izlašu spēles, fināli un pusfināli">
     <span className="lv-flag" aria-hidden="true"/>Izlase un fināli{highlightCount!==null&&highlightCount!==undefined&&<> <small>{highlightCount}</small></>}</Pill>}
   </Pills>
   {sports.length>0&&(!f.category||f.category==='sport')&&<Pills label="Sporta veids">
    {sports.map(t=><Pill key={t.value} on={f.eventTypes.includes(t.value)} onClick={()=>set.toggleType(t.value)}><Icon name={t.icon} size={16}/>{t.label} <small>{sourceCounts[t.value]||0}</small></Pill>)}
   </Pills>}
   {(selects||more)&&<section className="msearch-section msearch-more"><h3>Vēl</h3>
    <div className="msearch-selects">
     {singleEventType&&competitionOptions.length>0&&<label><span>Turnīrs</span><select value={f.competition} onChange={e=>set.competition(e.target.value)}>
      <option value="">Visi turnīri</option>{competitionOptions.map(v=><option key={v.key} value={v.key}>{v.name} ({v.count})</option>)}
     </select></label>}
     {categories.length>0&&<label><span>Sīkāka kategorija</span><select value={f.subcategory} onChange={e=>set.subcategory(e.target.value)}>
      <option value="">Visas kategorijas</option>{categories.map(v=><option key={v}>{v}</option>)}
     </select></label>}
     {countries.length>1&&<label><span>Valsts</span><select value={f.country} onChange={e=>set.country(e.target.value)}>
      <option value="">{countryNone}</option>{countries.map(code=><option key={code} value={code}>{countryLabel(code)}</option>)}
     </select></label>}
     {more}
    </div>
   </section>}
  </div>
  <div className="msearch-panel-foot">
   <button type="button" className="msearch-reset" onClick={onReset}>Notīrīt filtrus</button>
   <button type="button" className="msearch-show" onClick={onClose}>Rādīt {count}</button>
  </div>
 </div>;
}

// "Visi · Pieaugušie · Jaunieši": in the filter panel, and above the list when the theme is sport.
export function LevelSwitch({level,onLevel,className=''}){
 return <div className={'mwhere-seg msearch-level'+(className?' '+className:'')} role="group" aria-label={LEVEL_TITLE}>
  {LEVEL_KEYS.map(key=><button key={key} type="button" aria-pressed={level===key} className={level===key?'on':''} onClick={()=>onLevel(key)}>{LEVELS[key]}</button>)}
 </div>;
}

export function WherePanel({portal=false,wide=false,className='',modal=false,histogram=null,card=null,panelRef,onClose,query,setQuery,onSearch,searching,places,results,onPick,message,onLocate,onWholeCountry,origin,radiusKm,setRadius,count,areas=[],areaTotal=0,chosen=[],onArea,children}){
 const list=results.length?results:places;
 // "Visa Latvija" opens the list of places (local governments) with events, most events first.
 const towns=<PlaceDropdown areas={areas} total={areaTotal} chosen={chosen} origin={origin} onWholeCountry={onWholeCountry} onArea={onArea}/>;
 const placeList=list.length>0&&<ul className="msearch-places" aria-label="Atrastās vietas">
  {list.map(place=><li key={place.id||place.displayName||place.label}><button type="button" onClick={()=>onPick(place)}>
   {I.pin}<span><strong>{place.label||place.displayName}</strong>{place.displayName&&place.displayName!==place.label&&<small>{place.displayName}</small>}</span>
  </button></li>)}
 </ul>;
 // Desktop (K1): everything in one window — controls on the left, the map of local governments on the right.
 if(wide)return <div id="msearch-where-panel" ref={panelRef} className="msearch-panel msearch-panel-where mwhere" role="dialog" aria-label="Kur meklēt">
  <div className="mwhere-left">
   <strong className="mwhere-title">Kur meklēt</strong>
   <div className="mwhere-search">
    <label className="msearch-place-field">{I.search}
     <input type="search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onSearch();}}}
      placeholder="Pilsēta, novads, pagasts vai adrese" aria-label="Meklēt vietu" autoComplete="off"/>
     <button type="button" onClick={onSearch} disabled={searching} aria-label="Meklēt vietu">{searching?'…':I.search}</button>
    </label>
    <button type="button" className="mwhere-locate" onClick={onLocate} aria-label="Mana atrašanās vieta" title="Mana atrašanās vieta">{I.locate}</button>
   </div>
   {message&&<p className="msearch-message" role="status">{message}</p>}
   {towns}
   {origin&&<section className="mwhere-block"><h3>{'Cik tālu no: '+origin.label}</h3>
    <div className="mwhere-seg" role="group" aria-label="Cik tālu">
     {RADII.map(km=><button key={km} type="button" aria-pressed={radiusKm===km} className={radiusKm===km?'on':''} onClick={()=>setRadius(km)} title={radiusLabel(km)}>{km?(km===50?'50 km':km):'LV'}</button>)}
    </div>
   </section>}
   {histogram}
   <div className="mwhere-bottom">{card}<button type="button" className="msearch-show" onClick={onClose}>Rādīt {count}</button></div>
  </div>
  <div className="mwhere-right">
   <button type="button" className="msearch-close mwhere-close" onClick={onClose} aria-label="Aizvērt vietas izvēli">{I.close}</button>
   {placeList||children}
  </div>
 </div>;
 return <div id="msearch-where-panel" ref={panelRef} className={'msearch-panel msearch-panel-where'+(portal?' msearch-portal':'')+(className?' '+className:'')} role="dialog" aria-modal={modal||undefined} aria-label="Kur meklēt">
  <div className="msearch-panel-head"><strong>Kur meklēt</strong><button type="button" className="msearch-close" onClick={onClose} aria-label="Aizvērt vietas izvēli">{I.close}</button></div>
  <div className="msearch-panel-body">
   <div className="msearch-where-tools">
    <label className="msearch-place-field">{I.search}
     <input type="search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onSearch();}}}
      placeholder="Pilsēta, novads, pagasts vai adrese" aria-label="Meklēt vietu" autoComplete="off"/>
     <button type="button" onClick={onSearch} disabled={searching} aria-label="Meklēt vietu">{searching?'…':I.search}</button>
    </label>
    <button type="button" className="msearch-near" onClick={onLocate}>{I.locate}Mana atrašanās vieta</button>
    {towns}
   </div>
   {placeList}
   {message&&<p className="msearch-message" role="status">{message}</p>}
   {origin&&<section className="msearch-section"><h3>Cik tālu no: {origin.label}</h3><div className="msearch-pills" role="group" aria-label="Cik tālu">
    {RADII.map(km=><Pill key={km} on={radiusKm===km} onClick={()=>setRadius(km)} title={radiusLabel(km)}>{km?km+' km':'Visa Latvija'}</Pill>)}
   </div></section>}
   {children}
  </div>
  <div className="msearch-panel-foot"><span/><button type="button" className="msearch-show" onClick={onClose}>Rādīt {count}</button></div>
 </div>;
}

// "Visa Latvija ▾": a list of the places that have events, most events first. The button
// names the current choice; the list opens under the tools and pushes nothing else away.
export function PlaceDropdown({areas,total,chosen,origin,onWholeCountry,onArea}){
 const [open,setOpen]=useState(false);
 const current=chosen.length===1?areas.find(a=>a.name===chosen[0])?.label||chosen[0]:chosen.length>1?chosen.length+' vietas':origin?origin.label:'Visa Latvija';
 const pick=fn=>{setOpen(false);fn();};
 return <div className={'mplace'+(open?' open':'')}>
  <button type="button" className="msearch-all mplace-button" aria-expanded={open} aria-controls="mplace-list" onClick={()=>setOpen(v=>!v)}>
   <span>{current}</span><svg className="mplace-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
  </button>
  {open&&<ul id="mplace-list" className="mplace-list" aria-label="Vietas pēc pasākumu skaita">
   <li><button type="button" className={!chosen.length&&!origin?'on':''} onClick={()=>pick(onWholeCountry)}><span>Visa Latvija</span><b>{total}</b></button></li>
   {areas.map(a=><li key={a.name}><button type="button" className={chosen.includes(a.name)?'on':''} onClick={()=>pick(()=>onArea(a.name))}><span>{a.label}</span><b>{a.count}</b></button></li>)}
  </ul>}
 </div>;
}

// The chosen local government: where it is, how many events, and its towns and parishes.
export function NovadsCard({name,region,count,areas,area,onArea,onBack,onClear}){
 return <section className="mnovads" aria-label={'Izvēlētais novads: '+name}>
  <button type="button" className="mnovads-back" onClick={onBack} aria-label="Atpakaļ uz novadu karti" title="Novadu karte">{I.map}</button>
  <div className="mnovads-title"><small>Latvija{region?' › '+region:''}</small><strong>{name}</strong><span>{count}</span></div>
  <MunicipalityFollowButton name={name} className="mnovads-follow" iconOnly/>
  <AreaChips areas={areas} area={area} onArea={onArea}/>
  <button type="button" className="mnovads-clear" onClick={onClear} aria-label={'Noņemt novadu: '+name}>{I.close}</button>
 </section>;
}

// Town and parish chips of the chosen local government ("Visur" = all of it).
export function AreaChips({areas,area,onArea}){
 if(areas.length<2)return null;
 return <div className="mnovads-areas" role="group" aria-label="Pilsēta vai pagasts">
  <button type="button" className={!area?'on':''} aria-pressed={!area} onClick={()=>area&&onArea(area)}>Visur</button>
  {areas.map(g=><button key={g.name} type="button" className={area===g.name?'on':''} aria-pressed={area===g.name} onClick={()=>onArea(g.name)}>
   {g.name.replace(/ pagasts$/,' pag.')}<small>{g.count}</small></button>)}
 </div>;
}

// Phones with a local government open: Kur, Ko, Kad and filters folded into one line, so the map
// keeps the screen. The place opens the Kur panel, the magnifier the full bar, the sliders Ko.
export function CompactBar({label,meta,filterCount,onWhere,onSearch,onFilters}){
 return <div className="mcompact">
  <button type="button" className="mcompact-main" onClick={onWhere} aria-label={'Mainīt vietu: '+label}>
   {I.pin}<span><strong>{label}</strong><small>{meta}</small></span>
  </button>
  <button type="button" className="mcompact-icon" onClick={onSearch} aria-label="Meklēt pasākumu">{I.search}</button>
  <button type="button" className="mcompact-icon" onClick={onFilters} aria-label={'Filtri'+(filterCount?', ieslēgti '+filterCount:'')}>
   {I.sliders}{filterCount>0&&<span className="msearch-count">{filterCount}</span>}
  </button>
 </div>;
}

// "30 km ▾" next to the place, and its slider: 5–50 km, or all of Latvia.
export function RadiusChip({km,open,onToggle,chipRef}){
 return <button type="button" ref={chipRef} className="msearch-radius" aria-expanded={open} aria-controls="msearch-radius-panel" onClick={onToggle}
  aria-label={'Cik tālu: '+(km?km+' km':'visa Latvija')}>{km?km+' km':'Visa LV'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>;
}
export function RadiusPopover({panelRef,km,onChange,onAll,count,onClose}){
 const index=radiusStopIndex(km||30);
 return <div id="msearch-radius-panel" ref={panelRef} className="mradius" role="dialog" aria-label="Cik tālu">
  <div className="mradius-head"><strong>Cik tālu</strong><b>{km?km+' km':'Visa Latvija'}</b></div>
  <input type="range" min={0} max={RADIUS_STOPS.length-1} step={1} value={km?index:RADIUS_STOPS.length-1}
   onChange={e=>onChange(RADIUS_STOPS[Number(e.target.value)])} aria-label="Attālums kilometros" aria-valuetext={RADIUS_STOPS[index]+' km'}/>
  <div className="mradius-ticks" aria-hidden="true">{RADIUS_STOPS.map(s=><span key={s}>{s}</span>)}</div>
  <div className="mradius-actions">
   <button type="button" className={'mradius-all'+(km?'':' on')} aria-pressed={!km} onClick={onAll}>Visa Latvija</button>
   <button type="button" className="msearch-show" onClick={onClose}>Rādīt {count}</button>
  </div>
 </div>;
}
