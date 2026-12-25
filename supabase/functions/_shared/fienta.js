// Fienta (fienta.com) public events API as MEETS events: pure helpers shared by
// supabase/functions/sync-fienta-events and tests/fienta.test.js.
//
// GET https://fienta.com/api/v1/public/events?country=LV&locale=lv&page=N&per_page=100
// returns the published public events of organisers in Latvia, sorted by start.
// Rules decided with the owner (2026-11-30, claude/prompt_fienta_imports.md):
// * window: today … +3 months (as ICS/RSS);
// * sold out (sale_status soldOut), sales ended (salesEnded: no ticket can be bought)
//   and anything longer than 30 days (exhibitions, gift cards, season tickets) are not
//   imported;
// * online events stay (attendance_mode 'online', place "Tiešsaistē"); Fienta's
//   'mixed' is MEETS 'hybrid';
// * no personal data: organizer_phone / organizer_email are never read, and e-mail
//   addresses and phone numbers are removed from the description;
// * one Fienta date is one event; several sessions of one series on one day are one
//   event with the times in time_text_raw (no new schedule types).

import {elementText} from '../sync-calendar-feeds/rss.js';

export const FIENTA_API='https://fienta.com/api/v1/public/events';
export const PAGE_SIZE=100;
// The Estonian list holds ~33 pages, the window about pages 5–28 (long-running items first).
export const MAX_PAGES=40;
export const MAX_DAYS=30;
const RIGA='Europe/Riga';

// Countries read (decided 2026-12-01). Fienta's `country` is where the event takes place:
// every address and time zone of the EE and LT lists is in that country (Europe/Tallinn,
// Europe/Vilnius) and none of the 1548 LV entries is abroad. Each country is its own feed.
// Outside Latvia: no online events (they are in the local language and tied to no place),
// and in Estonia only the south, by the county in the address ("…, 51006 Tartu, Tartu
// maakond"): the counties on the Latvian border and Tartu. An address without a county
// cannot be placed and is left out.
// The three share one clock (EET/EEST), so wall times read the same; tz is stored as given.
export const COUNTRY_RULES={
 LV:{online:true,tz:'Europe/Riga'},
 LT:{online:false,tz:'Europe/Vilnius'},
 EE:{online:false,tz:'Europe/Tallinn',region:/\b(Tartu|Valga|V[õo]ru|P[äa]rnu|Viljandi) maakond\b/i}
};
export function feedCountry(url){
 try{const c=String(new URL(String(url)).searchParams.get('country')||'LV').toUpperCase();return COUNTRY_RULES[c]?c:'LV';}
 catch{return 'LV';}
}

export function pageUrl(page,{country='LV',locale='lv',perPage=PAGE_SIZE}={}){
 return FIENTA_API+'?country='+encodeURIComponent(country)+'&locale='+encodeURIComponent(locale)
  +'&page='+Number(page)+'&per_page='+Number(perPage);
}

// Fienta category codes → MEETS category names that lib/home-category-filters.js groups.
// Codes that do not say what the event is (food, family, business, spirituality, other)
// are left for review: the code is kept in primary_category_raw and no group is guessed.
// Organisers often put the broad 'art' first ("art, family, theatre"), so a specific
// code wins over 'art'/'culture' wherever it stands.
export const CATEGORY_MAP={
 music:'Koncerts',concert:'Koncerts',concerts:'Koncerts',
 theatre:'Teātris',theater:'Teātris',
 film:'Kino',cinema:'Kino',
 comedy:'Stāvizrāde',
 art:'Kultūra un māksla',arts:'Kultūra un māksla',culture:'Kultūra un māksla',
 exhibition:'Izstāde',exhibitions:'Izstāde',
 tour:'Ekskursija',tours:'Ekskursija',
 sport:'Sports',sports:'Sports',
 health:'Veselība',wellness:'Veselība',
 education:'Izglītība',
 conference:'Seminārs',conferences:'Seminārs',
 workshop:'Radošā darbnīca / Meistarklase',workshops:'Radošā darbnīca / Meistarklase',
 festival:'Festivāls',festivals:'Festivāls',
 market:'Tirgus'
};
const BROAD=new Set(['art','arts','culture']);
export function mapCategory(codes){
 const list=(Array.isArray(codes)?codes:[]).map(c=>String(c||'').trim().toLowerCase()).filter(Boolean);
 const hit=list.find(c=>CATEGORY_MAP[c]&&!BROAD.has(c))||list.find(c=>CATEGORY_MAP[c]);
 return {category:hit?CATEGORY_MAP[hit]:null,raw:list.length?'fienta: '+list.join(', '):null,codes:list};
}

const GIFT=/d[āa]vanu\s*kart|gift\s*card|gift\s*voucher|подарочн|kinkekaart|kinkekupong|dovan[uų]\s*(kupon|[čc]ek|kortel)/i;
const ONLINE_VENUE=/^(online|on-line|tie[šs]saist[ēe]|онлайн|zoom|virtual)$/i;

// E-mail addresses and phone numbers (Latvian 8-digit numbers and +international) are
// removed from organiser texts; dates, times and prices stay.
const EMAIL=/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
const PHONE_INTL=/(?<![\p{L}\p{N}])\+\d{1,3}(?:[\s().-]*\d){6,13}(?![\p{N}])/gu;
const PHONE_LV=/(?<![\p{N}])(?<![\p{N}][.,:/-])[26]\d(?:[\s-]?\d){6}(?![\p{N}])(?![.,:/-][\p{N}])/gu;
// Local numbers without the country code: Estonian mobiles 5 + 6–7 digits ("5123 4567"),
// Lithuanian numbers 8 + 8 digits ("8 612 34567", "8 (5) 212 3456").
const PHONE_LOCAL=/(?<![\p{N}])(?<![\p{N}][.,:/-])[58](?:[\s().-]{0,2}\d){6,8}(?![\p{N}])(?![.,:/-][\p{N}])/gu;
const LOCAL_DIGITS={EE:m=>m[0]==='5'&&m.replace(/\D/g,'').length<=8,LT:m=>m[0]==='8'&&m.replace(/\D/g,'').length===9};
const YEARS=/^(?:19|20)\d\d[\s-]+(?:19|20)\d\d$/;
export function stripPersonal(text,country='LV'){
 let s=String(text||'').replace(EMAIL,'').replace(PHONE_INTL,'');
 if(country==='LV')s=s.replace(PHONE_LV,m=>YEARS.test(m)?m:'');
 else if(LOCAL_DIGITS[country])s=s.replace(PHONE_LOCAL,m=>LOCAL_DIGITS[country](m)?'':m);
 return s.replace(/[ \t]+([,.;:!?])/g,'$1').replace(/[ \t]{2,}/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function descriptionText(html,country='LV'){
 return stripPersonal(elementText(String(html||'')),country).slice(0,4000);
}

// "Stabu iela 42, 1011 Rīga" → "Stabu iela 42, LV-1011 Rīga"; repeated codes are dropped.
export function normalizeAddress(address){
 let s=String(address||'').replace(/\s+/g,' ').trim();
 if(!s)return '';
 s=s.replace(/(^|,\s*)(?:LV\s*-?\s*)?(\d{4})(?=\s|,|$)/g,'$1LV-$2').replace(/\bLV\s*-?\s*(\d{4})\b/g,'LV-$1');
 s=s.replace(/\b(LV-\d{4})(?:[\s,]+\1\b)+/g,'$1');
 return s;
}

// Wall-clock date and time in Riga of a UTC instant.
function rigaWall(utc){
 const d=new Date(utc);
 if(!Number.isFinite(d.getTime()))return null;
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:RIGA,hourCycle:'h23',year:'numeric',month:'2-digit',
  day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));
 return {date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute,seconds:p.hour+':'+p.minute+':'+p.second};
}
const LOCAL=/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;
function wall(local,utc,timezone){
 if((!timezone||timezone===RIGA)&&LOCAL.test(String(local||''))){
  const m=String(local).match(LOCAL);
  return {date:m[1],time:m[2]+':'+m[3],seconds:m[2]+':'+m[3]+':'+(m[4]||'00')};
 }
 return utc?rigaWall(utc):null;
}
export function addDays(iso,n){
 const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);
}
export function daysBetween(from,to){
 return Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/864e5);
}

// Dates and times of one Fienta event in Riga. 23:59:59 means "no end time"; an end at
// the same moment is no end time; an end in the small hours of the next day is a night
// event of the start day.
export function eventTimes(e){
 const start=wall(e?.starts_at_local,e?.starts_at_utc,e?.timezone);
 if(!start)return null;
 let end=wall(e?.ends_at_local,e?.ends_at_utc,e?.timezone);
 if(end&&(end.date<start.date||(end.date===start.date&&end.seconds<start.seconds)))end=null;
 const allDay=start.seconds==='00:00:00'&&(!end||end.seconds==='23:59:59');
 let dateTo=end?end.date:start.date,timeTo=null;
 if(end&&end.date===start.date&&end.seconds!==start.seconds&&end.seconds!=='23:59:59')timeTo=end.time;
 if(end&&end.date===addDays(start.date,1)&&end.seconds<='08:00:00'&&!allDay)dateTo=start.date;
 return {dateFrom:start.date,dateTo,timeFrom:allDay?null:start.time,timeTo:allDay?null:timeTo};
}

// price_from_string → MEETS price fields. "From 20 EUR" → paid from 20; "58 EUR" → paid 58;
// a price and "bez maksas"/"free" → mixed; only free or 0 EUR → free; nothing → unknown.
export function parsePrice(value){
 const text=String(value??'').replace(/\s+/g,' ').trim();
 const none={price_status:'unknown',price_text:null,price_min:null,price_max:null,currency:'EUR'};
 if(!text)return none;
 const nums=[...text.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:EUR|€)/gi)].map(m=>Number(m[1].replace(',','.'))).filter(Number.isFinite);
 const free=/bez\s*maksas|bezmaksas|\bfree\b|бесплатн/i.test(text);
 const from=/^(from|no|от)\b/i.test(text);
 const paid=nums.filter(n=>n>0);
 if(!paid.length){
  if(free||nums.length)return {...none,price_status:'free',price_text:text,price_min:0,price_max:0};
  return {...none,price_text:text};
 }
 const min=Math.min(...paid),max=Math.max(...paid);
 if(free)return {...none,price_status:'mixed',price_text:text,price_min:0,price_max:from?null:max};
 return {...none,price_status:'paid',price_text:text,price_min:min,price_max:from?null:max};
}

export function isOnlineEvent(e){
 const venue=String(e?.venue||'').trim(),address=String(e?.address||'').trim();
 if(e?.attendance_mode==='online')return true;
 if(ONLINE_VENUE.test(venue))return true;
 return !address&&/\b(online|tie[šs]saist)/i.test(venue);
}
export function attendanceMode(e){
 if(isOnlineEvent(e))return 'online';
 return ['hybrid','mixed'].includes(e?.attendance_mode)?'hybrid':'in_person';
}

export function importKey(feedId,e,date){
 return 'fienta:'+feedId+':'+String(e?.series_id||e?.id)+':'+date;
}

// An organiser often leaves the event on sale and writes in the title that it will not take
// place: "[JÄÄB ÄRA] Jõuluaja kelgumatk", "ATCELTS: Koncerts", "Contsert – cancelled". Only a
// mark set apart by brackets or punctuation counts, not the word inside a title.
const OFF='j[äa][äa]b\\s+[äa]ra|t[üu]histatud|atcelt[sai]?|cancell?ed|at[šs]aukt[as]s?|отмен[её]?н[оаы]?';
const OFF_TITLE=new RegExp('[\\[(*]\\s*(?:'+OFF+')\\s*!*\\s*[\\])*]|^\\s*(?:'+OFF+')\\s*(?:[!:|/–—-]|$)|[!:|/–—-]\\s*(?:'+OFF+')\\s*!*\\s*$','iu');
export const cancelledTitle=title=>OFF_TITLE.test(String(title||''));

const bump=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};
// Sale states in which no ticket can be bought, with their skip reason.
const CLOSED={soldOut:'sold_out',salesEnded:'sales_ended'};

// All Fienta events of a read → MEETS items, with the count of every skip reason, the
// keys of series days that are sold out (or their sales ended) or cancelled (existing
// events of those keys are hidden or cancelled by the import) and the values seen (for
// the dry run).
export function classify(events,{feedId,today,windowTo,country='LV'}){
 const rules=COUNTRY_RULES[country]||COUNTRY_RULES.LV;
 const skipped={},values={event_status:{},sale_status:{},attendance_mode:{},categories:{}};
 const groups=new Map(),soldOut=new Set(),cancelled=new Set();
 for(const e of Array.isArray(events)?events:[]){
  bump(values.event_status,String(e?.event_status??'—'));
  bump(values.sale_status,String(e?.sale_status??'—'));
  bump(values.attendance_mode,String(e?.attendance_mode??'—'));
  for(const c of (Array.isArray(e?.categories)?e.categories:[]))bump(values.categories,String(c));
  const title=String(e?.title||'').replace(/\s+/g,' ').trim();
  const t=eventTimes(e);
  if(!title||!t||!e?.id){bump(skipped,'invalid');continue;}
  if(e.is_public!==true){bump(skipped,'not_public');continue;}
  if(t.dateTo<today||t.dateFrom>windowTo){bump(skipped,'outside_window');continue;}
  if(!rules.online&&isOnlineEvent(e)){bump(skipped,'online_abroad');continue;}
  if(rules.region&&!rules.region.test(String(e.address||''))){bump(skipped,'outside_region');continue;}
  const key=importKey(feedId,e,t.dateFrom);
  if(String(e.event_status||'').toLowerCase()==='cancelled'||cancelledTitle(title)){cancelled.add(key);bump(skipped,'cancelled');continue;}
  if(GIFT.test(title)){bump(skipped,'gift_card');continue;}
  if(daysBetween(t.dateFrom,t.dateTo)>MAX_DAYS){bump(skipped,'too_long');continue;}
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({e,t,title});
 }
 const items=[];
 for(const [key,sessions] of groups){
  sessions.sort((a,b)=>String(a.t.timeFrom||'').localeCompare(String(b.t.timeFrom||''))||Number(a.e.id)-Number(b.e.id));
  const open=sessions.filter(s=>!CLOSED[s.e.sale_status]);
  for(const s of sessions)if(CLOSED[s.e.sale_status])bump(skipped,CLOSED[s.e.sale_status]);
  if(!open.length){soldOut.add(key);continue;}
  const first=open[0],e=first.e;
  const times=[...new Set(open.map(s=>s.t.timeFrom).filter(Boolean))];
  const ends=open.map(s=>s.t.timeTo);
  const several=open.length>1;
  const category=mapCategory(e.categories);
  const online=isOnlineEvent(e);
  const notes=String(e.notes_about_time||'').replace(/\s+/g,' ').trim();
  items.push({
   key,fientaIds:open.map(s=>Number(s.e.id)),
   title:first.title.slice(0,300),
   description:descriptionText(e.description,country),
   dateFrom:first.t.dateFrom,dateTo:open.reduce((m,s)=>s.t.dateTo>m?s.t.dateTo:m,first.t.dateTo),
   timeFrom:times[0]||null,
   timeTo:several?(ends.every(Boolean)?ends.reduce((m,x)=>x>m?x:m):null):first.t.timeTo,
   dateText:String(e.duration_string||'').trim()||null,
   timeText:[several&&times.length>1?'Laiki: '+times.join(', '):'',notes].filter(Boolean).join('. ')||null,
   attendance:attendanceMode(e),
   venueName:online?'Tiešsaistē':String(e.venue||'').replace(/\s+/g,' ').trim(),
   // Latvian postal codes are written LV-XXXX; other countries keep the address as given.
   addressRaw:online?'Tiešsaistē':(country==='LV'?normalizeAddress(e.address):String(e.address||'').replace(/\s+/g,' ').trim())||null,
   ...parsePrice(e.price_from_string),
   category:category.category,categoryRaw:category.category?null:category.raw,
   url:String(e.url||e.buy_tickets_url||'').trim()||null,
   imageUrl:String(e.image_url||'').trim()||null
  });
 }
 items.sort((a,b)=>a.dateFrom.localeCompare(b.dateFrom)||String(a.timeFrom||'').localeCompare(String(b.timeFrom||''))||a.key.localeCompare(b.key));
 return {items,skipped,soldOutKeys:[...soldOut],// A day of a series is cancelled only when none of its sessions is still on.
  cancelledKeys:[...cancelled].filter(k=>!groups.has(k)),values};
}

// Pages are read until a whole page starts after the window (the list is sorted by start)
// or the last page; never more than MAX_PAGES.
export function pageIsPastWindow(events,windowTo){
 const list=Array.isArray(events)?events:[];
 if(!list.length)return true;
 return list.every(e=>{const t=eventTimes(e);return t&&t.dateFrom>windowTo;});
}

// Titles compared across sources: case, quotes, punctuation and diacritics ignored.
export function normalizeTitle(value){
 return String(value||'').toLocaleLowerCase('lv').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[«»"“”„'’`]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const words=value=>new Set(normalizeTitle(value).split(' ').filter(w=>w.length>=4));
// The same event from another source: same day, the same title (or one contains the
// other, at least 12 characters) and a place that shares a word, or no place to compare.
export function possibleDuplicate(item,others){
 const title=normalizeTitle(item?.title);
 if(!title)return null;
 const place=words(item?.venueName);
 for(const o of Array.isArray(others)?others:[]){
  if(o?.date_from!==item.dateFrom)continue;
  const other=normalizeTitle(o?.title);
  if(!other)continue;
  const same=other===title||(Math.min(other.length,title.length)>=12&&(other.includes(title)||title.includes(other)));
  if(!same)continue;
  const theirs=words(o?.venue_name);
  if(item.attendance==='online'||!place.size||!theirs.size||[...place].some(w=>theirs.has(w)))return o.id||true;
 }
 return null;
}

const hm=v=>v?String(v).slice(0,5):null;
const same=(a,b)=>(a??null)===(b??null);
// Whether a stored event differs from the item in a field the import writes.
export function needsWrite(item,stored){
 if(!stored)return true;
 const loc=Array.isArray(stored.event_locations)?stored.event_locations[0]:stored.event_locations;
 return !same(stored.title,item.title)||!same(stored.description||'',item.description||'')
  ||!same(stored.date_from,item.dateFrom)||!same(stored.date_to,item.dateTo)
  ||!same(hm(stored.time_from),item.timeFrom)||!same(hm(stored.time_to),item.timeTo)
  ||!same(stored.time_text_raw,item.timeText)||!same(stored.date_text_raw,item.dateText)
  ||!same(stored.attendance_mode,item.attendance)||!same(stored.price_text,item.price_text)
  ||(item.category?!same(stored.primary_category,item.category):!same(stored.primary_category_raw,item.categoryRaw))
  ||(!loc?.verified_at&&(!same(loc?.venue_name,item.venueName)||!same(loc?.address_raw,item.addressRaw)));
}

// Flags the import uses to hide its own events; an archived event without them was
// archived by an admin and is never brought back.
export const HIDE_FLAGS=['sold_out','source_missing'];
export const hiddenByImport=stored=>stored?.status==='archived'&&(stored.quality_flags||[]).some(f=>HIDE_FLAGS.includes(f));

// Coming events of this feed that Fienta no longer lists. Nothing is touched when most
// of them would go (a broken or partial read).
export function missingEvents(stored,seenKeys,{today}){
 const seen=new Set(seenKeys);
 const live=(Array.isArray(stored)?stored:[]).filter(s=>s.status!=='archived'&&s.status!=='cancelled'
  &&String(s.date_to||s.date_from)>=today);
 const gone=live.filter(s=>!seen.has(s.import_key));
 return {gone,trusted:gone.length<=Math.max(5,live.length/2)};
}

// A short form of an item for the dry run (items never carry organiser contacts).
export function sampleOf(item){
 return {...item,description:item.description?item.description.slice(0,160):''};
}
