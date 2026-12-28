import {countryOfEvent} from './location-choice.js';
import {eventGroup} from './event-group.js';
import {MUNICIPALITIES,municipalityByName} from './lv-municipalities.js';
import {normText} from './map-search.js';
import {eventPath} from './seo.js';
import {MAX_QUERY,MIN_QUERY} from './venue-limits.js';

// "Vai tavi pasākumi jau ir kartē?" on /rikotajiem: the venues of the coming events, found by
// name. Sources write one place in many ways ("Tukuma SH", "Tukuma Sporta halle",
// "Aizputes kultūras nams, Aizpute"), so names are cleaned and compared in one form.
// Pure; tests in tests/venue-search.test.js.
export {MAX_QUERY,MIN_QUERY};
export const VENUE_LIMIT=8,VENUE_EVENTS=3;

const ABROAD={EE:'Igaunija',LT:'Lietuva'};
// The same place written short. SK is also a sports club, so it only helps the search.
const SHORT={sh:'sporta halle',sn:'sporta nams',sc:'sporta centrs',oc:'olimpiskais centrs',kn:'kulturas nams',kc:'kulturas centrs',tn:'tautas nams',
 vsk:'vidusskola',vidussk:'vidusskola',psk:'pamatskola',pamatsk:'pamatskola',gimn:'gimnazija'};
const SEARCH_ONLY={sk:'sporta komplekss',bjss:'bernu un jaunatnes sporta skola',bs:'basketbola skola'};
// Not a place anyone could call theirs.
const GENERIC=new Set(['cits','cita','cita vieta','tiessaiste','online','attalinati','zoom','nav noradita','nav zinama','norises vieta','vieta tiks precizeta','dazadas vietas','vairakas vietas','latvija','igaunija','lietuva','eesti','estonia','lithuania']);
const TOWNS=new Set([...MUNICIPALITIES.flatMap(m=>[normText(m.name),normText(m.short)]),
 'tallinn','tallina','tartu','tarbata','parnu','narva','valga','voru','viljandi','vilnius','vilna','kaunas','kauna','klaipeda','siauliai','panevezys']);
const STREET=/(?:^|[\s.])(?:iela|ielā|ielas|laukums|laukumā|prospekts|prospektā|bulvāris|bulvārī|šoseja|gatve|gatvē|ceļš|krastmala|tänav|tn|gatvė|g|pr|al|mnt|pst)\.?(?=[\s,]|$)/i;
// An address written straight after the name: "Jūrmalas teātrī Muižas ielā 7".
const TAIL_ADDRESS=/(?:^|\s+)(?:\p{Lu}[\p{L}.]*\s+){1,3}(?:iela|ielā|prospekts|prospektā|laukums|laukumā|bulvāris|bulvārī|gatve|gatvē)\s+\d+\s?[a-zA-Z]?(?:[/-]\d+)?$/u;
// "Bunkas kultūras namā" → "Bunkas kultūras nams".
const NOMINATIVE=[[/(nam|centr|muzej|pagalm|dārz|klub|stadion|kompleks)ā(?=$|\s*["“„«])/i,'$1s'],[/ajā (centrs|nams)/i,'ais $1'],[/teātrī$/i,'teātris'],[/(bibliotēk|skol|baznīc|estrād|telp|studij|galerij)ā$/i,'$1a'],[/(zāl|hall)ē$/i,'$1e']];

const UNKNOWN=/koht täpsustamisel|tiks precizēt|tiks paziņot/i;

const trimPart=value=>String(value||'').replace(/^[\s,;.–-]+|[\s,;–-]+$/g,'');
// "Kalēju iela 9/11", "LV-1050", "Kuldīgas 74", "Centra laukumā 6".
const isAddress=(part,i)=>/^(?:LV|LT|EE)?-?\d{4,5}$/i.test(part)||/\d/.test(part)&&(STREET.test(part)||i>0&&/^\p{Lu}[\p{L}.]+(?: \p{Lu}?[\p{L}.]+)? \d+[a-z]?(?:[/-]\d+[a-z]?)?$/iu.test(part)&&!/vidusskola|skola|vsk|zāle|halle/i.test(part));
const isParish=part=>/(?:^|\s)(?:pagasts|pag\.?|novads|nov\.?|valstspilsēta|vald|maakond|rajonas|savivaldybė)$/i.test(part);

// The venue's own name, without its address, parish and hall. '' when only those are given.
export function venueTitle(value){
 let text=String(value||'').replace(/\s+/g,' ').trim();
 // "(Jūrmalas iela 14a, Piņķi, Babītes pag.)": an address in brackets.
 text=text.replace(/\s*\(([^()]*)\)/g,(all,inner)=>/\d|pag\.|nov\.|\biel/i.test(inner)?'':all).split(' / ')[0].trim();
 const parts=text.split(',').map(p=>trimPart(trimPart(p).replace(TAIL_ADDRESS,''))).filter(Boolean).filter((p,i)=>!isAddress(p,i)&&!isParish(p));
 if(parts.length>1){
  // "Bauska, Bauskas Kultūras centrs", "Dagda, Dagdas Kultūras centrs".
  const first=normText(parts[0]);
  if(!first.includes(' ')&&(TOWNS.has(first)||normText(parts[1]).startsWith(first.slice(0,Math.max(4,first.length-1)))))parts.shift();
 }
 let title=parts[0]||'';
 for(const [from,to] of NOMINATIVE)title=title.replace(from,to);
 return title.slice(0,160);
}
// One form for comparing: without diacritics and with short forms written out.
export function venueKey(title){
 return normText(title).split(' ').filter(Boolean).flatMap(w=>(SHORT[w]??w).split(' ')).join(' ');
}
// "DSN" with the address "Daugavas sporta nams, 107, …": the name behind the initials.
function spelledOut(title,event){
 const full=trimPart(String(event.address_raw||'').split(',')[0]);
 return /^\p{Lu}{3,6}$/u.test(title)&&normText(full).split(' ').map(w=>w[0]).join('')===normText(title)?full+' ('+title+')':'';
}
// A town or a parish in the place of a venue: "Valmiera", "Lizums" with the address
// "Lizums, Lizuma pagasts, Gulbenes novads", "Auce" with "Jelgavas iela 1A, Auce".
function isTown(key,event,towns){
 if(TOWNS.has(key)||towns.has(key))return true;
 if(key.includes(' '))return false;
 const address=String(event.address_raw||'');
 if(address.split(',').slice(1).some(part=>normText(part)===key))return true;
 return normText(address.split(',')[0])===key&&!/\d/.test(address.replace(/\bLV-\d{4}\b/gi,''))&&!STREET.test(address);
}
// For the visitor: "Rīga" for the city, "Mārupes novads", or the town named in the address.
function townOf(event){
 const municipality=String(event.municipality||'').trim(),known=municipalityByName(municipality);
 return trimPart(event.settlement)||(known?.kind==='city'?known.short:municipality)
  ||String(event.address_raw||'').split(',').map(trimPart).find(part=>TOWNS.has(normText(part)))||'';
}

const indexes=new WeakMap();
// Every venue with coming events. Built once per copy of the catalogue, not per search.
export function venueIndex(events){
 if(indexes.has(events))return indexes.get(events);
 const towns=new Set();
 for(const e of events){const t=normText(trimPart(e.settlement));if(t)towns.add(t);}
 const byTitle=new Map();
 for(const event of events){
  if(event.attendance_mode==='online'||eventGroup(event)==='civic')continue;
  const short=venueTitle(event.venue_name),title=spelledOut(short,event)||short,key=venueKey(title);
  if(key.length<3||GENERIC.has(key)||UNKNOWN.test(title)||isTown(key,event,towns))continue;
  const country=countryOfEvent(event)||'LV',area=normText(event.municipality||'');
  const places=byTitle.get(country+'|'+key)||new Map();
  const place=places.get(area)||{key,country,names:new Map(),towns:new Map(),events:[]};
  place.names.set(title,(place.names.get(title)||0)+1);
  const town=townOf(event);
  if(town)place.towns.set(town,(place.towns.get(town)||0)+1);
  place.events.push(event);
  places.set(area,place);byTitle.set(country+'|'+key,places);
 }
 const most=(map,better=()=>0)=>[...map].sort((a,b)=>better(b[0])-better(a[0])||b[1]-a[1]||a[0].localeCompare(b[0],'lv'))[0]?.[0]||'';
 const out=[];
 for(const places of byTitle.values()){
  // The same name without a local government belongs to the only one that has it.
  const unplaced=places.get('');
  if(unplaced&&places.size===2){
   const known=[...places].find(([area])=>area)[1];
   known.events.push(...unplaced.events);
   for(const [name,n] of unplaced.names)known.names.set(name,(known.names.get(name)||0)+n);
   places.delete('');
  }
  for(const place of places.values()){
   const name=most(place.names,n=>normText(n)===place.key?1:0),town=most(place.towns);
   const extra=[...place.names.keys()].flatMap(n=>normText(n).split(' ')).flatMap(w=>[w,...(SEARCH_ONLY[w]||'').split(' ')]);
   const nameWords=[...new Set([...place.key.split(' '),...extra])].filter(Boolean);
   out.push({key:place.key,name,town:[town,ABROAD[place.country]].filter(Boolean).join(', '),nameWords,
    words:[...new Set([...nameWords,...normText([...place.towns.keys()].join(' ')).split(' ')])].filter(Boolean),events:place.events});
  }
 }
 indexes.set(events,out);
 return out;
}

const byStart=(a,b)=>String(a.date_from).localeCompare(String(b.date_from))||String(a.time_from||'').localeCompare(String(b.time_from||''))||String(a.title).localeCompare(String(b.title),'lv');
// Every word of the question starts a word of the venue's name or of its town.
export function searchVenues(events,query,limit=VENUE_LIMIT){
 const q=venueKey(String(query||'').slice(0,MAX_QUERY)),words=q.split(' ').filter(Boolean);
 if(q.replace(/ /g,'').length<MIN_QUERY)return {venues:[],total:0};
 const starts=(list,w)=>list.some(x=>x.startsWith(w));
 const found=[];
 for(const place of venueIndex(events)){
  if(!words.every(w=>starts(place.words,w)))continue;
  const rank=place.key===q?-1:place.key.startsWith(q)?0:words.every(w=>starts(place.nameWords,w))?1:2;
  found.push({place,rank});
 }
 found.sort((a,b)=>a.rank-b.rank||b.place.events.length-a.place.events.length||a.place.name.localeCompare(b.place.name,'lv'));
 return {total:found.length,venues:found.slice(0,limit).map(({place})=>({
  name:place.name,town:place.town,count:place.events.length,
  events:[...place.events].sort(byStart).slice(0,VENUE_EVENTS).map(e=>({
   id:e.id,title:String(e.title||'').slice(0,160),path:eventPath(e),date_from:e.date_from,time_from:e.time_from?String(e.time_from).slice(0,5):'',
   // Only an imported event without an organizer can be asked for (meets_claim_event).
   claim:!e.organization_id
  }))
 }))};
}
