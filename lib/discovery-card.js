import {sourceGroup,HOME_CATEGORY_FILTERS} from './home-category-filters.js';

export function cardGroup(event){
 const group=sourceGroup(event);
 return group&&HOME_CATEGORY_FILTERS[group]?group:'other';
}
export function cardCategory(event){
 const group=cardGroup(event);
 return HOME_CATEGORY_FILTERS[group]?.title||event.primary_category||'Pasākums';
}
export function cardPrice(event){
 if(event.price_status==='free')return 'Bezmaksas';
 const low=event.price_min==null||event.price_min===''?null:Number(event.price_min);
 const high=event.price_max==null||event.price_max===''?null:Number(event.price_max);
 if(Number.isFinite(low)&&low!==null&&low>=0){
  if(Number.isFinite(high)&&high!==null&&high!==low)return low.toLocaleString('lv-LV')+'–'+high.toLocaleString('lv-LV')+' €';
  return 'No '+low.toLocaleString('lv-LV')+' €';
 }
 return null;
}
export function cardDate(event){
 const iso=event.date_from;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso||'')))return 'Datums nav norādīts';
 const value=new Date(iso+'T12:00:00Z');
 if(!Number.isFinite(value.getTime()))return 'Datums nav norādīts';
 const date=value.toLocaleDateString('lv-LV',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 return date+(event.time_from?' · '+String(event.time_from).slice(0,5):'');
}
// The card's place line: the venue and its town or local government, and the
// country for an event outside Latvia ("Teater TEMUFI, Vīlande, Igaunija").
const ABROAD={EE:'Igaunija',LT:'Lietuva'};
export function cardPlace(event){
 const country=ABROAD[String(event?.country_code||'').toUpperCase()]||'';
 return [event?.venue_name,event?.settlement||event?.municipality,country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ')||'Vieta nav norādīta';
}
export function cardLocation(event){
 return event.venue_name||event.settlement||event.municipality||event.address_raw||'Norises vieta nav norādīta';
}
export function cardDescription(event){
 return String(event.description||event.summary||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}
export function cardImage(event){
 const source=String(event.cover_image_url||'').trim();
 // Only existing, trusted HTTPS images or same-origin media are eligible. No fabricated image.
 return source.startsWith('https://')||source.startsWith('/api/')||source.startsWith('/images/')?source:'';
}
// Paid or partly paid: shown as a small "€" mark next to the days badge.
export function isPaidEvent(event){
 if(event.price_status==='free')return false;
 if(event.price_status==='paid'||event.price_status==='mixed')return true;
 const low=Number(event.price_min);
 return event.price_min!=null&&event.price_min!==''&&Number.isFinite(low)&&low>0;
}

// The standard picture for an event without its own image: a field in the
// group's brand colour with a dot pattern and a large line icon. The title sits
// on the same dark band as on a photo, so every card reads the same way.
const CARD_ART={
 music:{palette:'karmins',icon:'note'},
 stage:{palette:'karmins',icon:'mask'},
 markets:{palette:'karmins',icon:'flag'},
 culture:{palette:'tinte',icon:'frame'},
 sport:{palette:'priede',icon:'ball'},
 active:{palette:'priede',icon:'leaf'},
 learning:{palette:'slate',icon:'bulb'},
 community:{palette:'slate',icon:'people'},
 civic:{palette:'slate',icon:'hall'},
 other:{palette:'tinte',icon:'spark'}
};
export function cardArt(event){return CARD_ART[cardGroup(event)]||CARD_ART.other;}
