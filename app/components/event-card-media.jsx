'use client';
import {useEffect,useRef,useState} from 'react';
import EventQuickActions from './event-quick-actions.jsx';
import CardIcon from './card-icon.jsx';
import {cardImage,isPaidEvent} from '../../lib/discovery-card.js';
import {cardCategoryInfo} from '../../lib/card-standard.js';
import WhenChip from './when-chip.jsx';
import {priceLabel} from '../../lib/map-nearby.js';
import {isYouthSport,sportLine} from '../../lib/sport-line.js';
import {sportIcon} from '../../lib/event-map-icons.js';
import Icon from './line-icon.jsx';
import './event-card.css';

// The event card standard (lib/card-standard.js, variant A): a 16:9 picture, the
// event's own or the standard one (navy gradient, dot grid, the transparent "m."
// and the category's Lucide icon in a rose ring), with the category chip and the
// heart on top. Shared by the grid cards, the map cards and the event pages.
//
// layout="below": the picture only; the card puts <EventCardHead> under it, so
// the title sits on white like everywhere else on the site (grid and map).
// layout="band" (default): the date, the title and the league on a navy band at
// the bottom of the picture, for the large event page top.
// saved/onSave make the heart controlled (the map keeps its own favourites).
// fullDate: the whole date under the title, on the event page.
// sport: the league line for sports events (sport-line.js); the event page turns
// it off when its «Spēle» block shows it.
// category: the chip text when the category name is not enough ("Futbols · Grupu turnīrs").
export default function EventCardMedia({event,today,title,saved,onSave,className='',heading='h3',noFavorite=false,fullDate='',sport=true,category='',layout='band'}){
 const [broken,setBroken]=useState(false),imgRef=useRef(null);
 // An image that failed before hydration never fires onError: check it once mounted.
 useEffect(()=>{const img=imgRef.current;if(img&&img.complete&&!img.naturalWidth)setBroken(true);},[]);
 const image=broken?'':cardImage(event),cat=cardCategoryInfo(event);
 return <div className={'ec-media'+(image?' has-photo':' ec-art')+(layout==='below'?' ec-media-below':'')+(className?' '+className:'')}>
  {image?<img ref={imgRef} src={image} alt="" loading="lazy" decoding="async" onError={()=>setBroken(true)}/>
   :<div className="ec-fallback" aria-hidden="true"><span className="ec-mark">m.</span><span className="ec-ring"><CardIcon name={cat.icon} size={40} strokeWidth={1.6}/></span></div>}
  <div className="ec-top">
   <span className="ec-category"><CardIcon name={cat.icon} size={14}/><span>{category||cat.label}</span></span>
   {!noFavorite&&<EventQuickActions event={event} favoriteOnly saved={saved} onSave={onSave}/>}
  </div>
  {layout!=='below'&&<div className="ec-band"><EventCardHead event={event} today={today} title={title} heading={heading} fullDate={fullDate} sport={sport}/></div>}
 </div>;
}

// Date chip, price, title and league: on the band of the page top, or on white
// under the picture in the grid and map cards.
export function EventCardHead({event,today,title,heading='h3',fullDate='',sport=true}){
 const Heading=heading;
 const paid=isPaidEvent(event),price=priceLabel(event);
 const league=sport?sportLine(event):'';
 return <>
  <div className="ec-chips">
   <WhenChip event={event} today={today} className="ec-when"/>
   {paid&&<span className="ec-price" title={price?'Maksas pasākums: '+price:'Maksas pasākums'}>{price||'€'}</span>}
   {event.price_status==='free'&&<span className="ec-price free">Bezmaksas</span>}
  </div>
  <Heading className="ec-title">{title}</Heading>
  {league&&<p className="ec-sportline"><Icon name={sportIcon(event)?.icon||'sport'} size={14}/><span>{league}</span>{isYouthSport(event)&&<span className="sport-youth">Jaunieši</span>}</p>}
  {fullDate&&<p className="ec-fulldate">{fullDate}</p>}
 </>;
}
