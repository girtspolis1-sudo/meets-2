'use client';
import {useEffect,useRef,useState} from 'react';
import EventQuickActions from './event-quick-actions.jsx';
import CardIcon from './card-icon.jsx';
import {cardImage,isPaidEvent} from '../../lib/discovery-card.js';
import {cardCategoryInfo} from '../../lib/card-standard.js';
import {coverSize,fitAttributes,pageWhole} from '../../lib/cover-fit.js';
import {topicArt} from '../../lib/topic-art.js';
import WhenChip from './when-chip.jsx';
import {priceLabel} from '../../lib/event-price.js';
import {isYouthSport,sportLine} from '../../lib/sport-line.js';
import {sportIcon} from '../../lib/event-map-icons.js';
import {sportHighlight} from '../../lib/sport-highlight.js';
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
// The frame never follows the picture: a picture with a known size (imported ones) gets
// its width/height and how it fits each frame (lib/cover-fit.js, read by event-card.css);
// a poster or a square sits whole on the event's theme colour instead of being cut.
// pictureBelow (the event page): such a picture is shown whole lower on the page
// (EventPicture), and the top keeps the theme picture.
export default function EventCardMedia({event,today,title,saved,onSave,className='',heading='h3',noFavorite=false,fullDate='',sport=true,category='',layout='band',pictureBelow=false}){
 const [broken,setBroken]=useState(false),imgRef=useRef(null);
 // An image that failed before hydration never fires onError: check it once mounted.
 useEffect(()=>{const img=imgRef.current;if(img&&img.complete&&!img.naturalWidth)setBroken(true);},[]);
 const own=cardImage(event),ownSize=own?coverSize(event):null;
 const image=broken||(pictureBelow&&ownSize&&pageWhole(ownSize.width,ownSize.height))?'':own,cat=cardCategoryInfo(event);
 const size=image?ownSize:null;
 const fill=size?topicArt(event).color:'';
 // A national team's game (lib/sport-highlight.js): Latvia's in the flag's colours.
 const hl=sportHighlight(event);
 // The top of an event page is the first thing on screen: not lazy.
 const first=heading==='h1';
 return <div className={'ec-media'+(image?' has-photo':' ec-art')+(hl.latvia?' is-latvia':'')+(layout==='below'?' ec-media-below':'')+(className?' '+className:'')}
  style={fill?{'--ec-fill':fill}:undefined}>
  {image?<img ref={imgRef} src={image} alt="" loading={first?'eager':'lazy'} decoding="async" fetchPriority={first?'high':undefined}
    width={size?.width} height={size?.height} {...(size?fitAttributes(size.width,size.height):{})} onError={()=>setBroken(true)}/>
   :<div className="ec-fallback" aria-hidden="true"><span className="ec-mark">m.</span><span className="ec-ring"><CardIcon name={cat.icon} size={40} strokeWidth={1.6}/></span></div>}
  <div className="ec-top">
   {hl.latvia?<span className="ec-category ec-national"><span className="lv-flag" aria-hidden="true"/><span>Latvijas izlase</span></span>
    :hl.national?<span className="ec-category ec-national"><CardIcon name={cat.icon} size={14}/><span>Valstu izlases</span></span>
    :<span className="ec-category"><CardIcon name={cat.icon} size={14}/><span>{category||cat.label}</span></span>}
   {!noFavorite&&<EventQuickActions event={event} favoriteOnly saved={saved} onSave={onSave}/>}
  </div>
  {layout!=='below'&&<div className="ec-band"><EventCardHead event={event} today={today} title={title} heading={heading} fullDate={fullDate} sport={sport}/></div>}
 </div>;
}

// Date chip, price, title and league: on the band of the page top, or on white
// under the picture in the grid and map cards.
export function EventCardHead({event,today,title,heading='h3',fullDate='',sport=true}){
 const Heading=heading;
 // One price label (lib/event-price.js): "Bezmaksas" also for a source that says 0,00 €.
 const price=priceLabel(event),free=price==='Bezmaksas',paid=!free&&Boolean(price||isPaidEvent(event));
 const league=sport?sportLine(event):'';
 const {stage,stageLabel}=sportHighlight(event);
 return <>
  <div className="ec-chips">
   <WhenChip event={event} className="ec-when"/>
   {stage&&<span className={'sport-stage is-'+stage}><Icon name="sport" size={13}/>{stageLabel}</span>}
   {paid&&<span className="ec-price" title={price?'Maksas pasākums: '+price:'Maksas pasākums'}>{price||'€'}</span>}
   {free&&<span className="ec-price free">Bezmaksas</span>}
  </div>
  <Heading className="ec-title">{title}</Heading>
  {league&&<p className="ec-sportline"><Icon name={sportIcon(event)?.icon||'sport'} size={14}/><span>{league}</span>{isYouthSport(event)&&<span className="sport-youth">Jaunieši</span>}</p>}
  {fullDate&&<p className="ec-fulldate">{fullDate}</p>}
 </>;
}
