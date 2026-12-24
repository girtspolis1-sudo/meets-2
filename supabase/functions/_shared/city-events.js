// Event lists of city websites that do not use the state platform or an .ics feed:
// Daugavpils, Jelgava, Valmiera, Cēsis, Liepāja, Kuldīga, Rēzeknes novads, Olaine and Ventspils. Each parser turns one fetched page
// into plain items; sync-city-events writes them like the other imports. Pure functions,
// tested in tests/city-events.test.js.

const ENTITIES={amp:'&',nbsp:' ',quot:'"',apos:"'",lt:'<',gt:'>',ndash:'–',mdash:'—',hellip:'…',laquo:'«',raquo:'»',bdquo:'„',ldquo:'“',rdquo:'”',
 lsquo:'‘',rsquo:'’',euro:'€',shy:'',deg:'°',
 // Latvian letters as some sites write them (olaine.lv: "tik&scaron;anās"); the case of the name is the case of the letter.
 scaron:'š',Scaron:'Š',zcaron:'ž',Zcaron:'Ž',ccaron:'č',Ccaron:'Č',amacr:'ā',Amacr:'Ā',emacr:'ē',Emacr:'Ē',imacr:'ī',Imacr:'Ī',
 umacr:'ū',Umacr:'Ū',gcedil:'ģ',Gcedil:'Ģ',kcedil:'ķ',Kcedil:'Ķ',lcedil:'ļ',Lcedil:'Ļ',ncedil:'ņ',Ncedil:'Ņ'};
export function text(html){
 return String(html||'').replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n')
  .replace(/<[^>]+>/g,' ')
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
  .replace(/&([a-z]+);/gi,(m,n)=>ENTITIES[n]??ENTITIES[n.toLowerCase()]??m)
  .replace(/[ \t\u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n').trim();
}
const oneLine=v=>text(v).replace(/\s+/g,' ').trim();
const plain=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const pad=n=>String(n).padStart(2,'0');
const DMY=/(\d{1,2})\.(\d{1,2})\.(\d{4})/;
function dmy(value){const m=String(value||'').match(DMY);return m?m[3]+'-'+pad(m[2])+'-'+pad(m[1]):null;}
function hm(value){const m=String(value||'').match(/\b(\d{1,2})[:.](\d{2})\b/);return m&&Number(m[1])<24?pad(m[1])+':'+m[2]:null;}
const MONTHS={jan:1,feb:2,mar:3,apr:4,mai:5,may:5,jun:6,jul:7,aug:8,sep:9,okt:10,oct:10,nov:11,dec:12};
// "12 Nov" without a year: this year, or next year when that date is more than two months back.
export function dayMonth(day,month,today){
 const m=MONTHS[plain(month).slice(0,3)],d=Number(day);
 if(!m||!(d>=1&&d<=31))return null;
 let year=Number(today.slice(0,4));
 const iso=y=>y+'-'+pad(m)+'-'+pad(d);
 const back=new Date(today+'T12:00:00Z');back.setUTCMonth(back.getUTCMonth()-2);
 if(iso(year)<back.toISOString().slice(0,10))year++;
 return iso(year);
}
// "Venue, Street 10, Town" -> venue "Venue"; an address alone stays the venue.
export function splitPlace(place){
 const value=oneLine(place);
 if(!value)return {venue:null,address:null};
 const first=value.split(',')[0].trim();
 const isAddress=/\d/.test(first)&&/\b(iela|ielā|gatve|aleja|bulvāris|laukums|prospekts|šoseja)\b/i.test(first);
 return {venue:isAddress?value:first,address:value};
}
// "Ieeja koncertā - bezmaksas; ballē 5 EUR" is free and paid at once (mixed).
const MONEY=/\d+(?:[.,]\d{1,2})?\s*(?:eur\b|€)|€\s*\d/i;
export function priceOf(value){
 const v=oneLine(value);
 if(!v)return {price_status:'unknown',price_text:null};
 if(/bez maksas|bezmaksas|ieeja brīva/i.test(v))return {price_status:MONEY.test(v)?'mixed':'free',price_text:v.slice(0,200)};
 return {price_status:/\d/.test(v)?'paid':'unknown',price_text:v.slice(0,200)};
}
// A price taken from running text, only when it says free or gives an amount: a ticket button
// ("Pirkt biļeti") says nothing of the price.
const knownPrice=v=>{const p=priceOf(v);return p.price_status==='unknown'?{}:p;};
const keyOf=url=>{try{return new URL(url).pathname.replace(/\/+$/,'');}catch{return '';}};

// daugavpils.lv/afisa/?page=N: cards with day, month, time, title and address.
export function parseDaugavpils(html,today){
 const items=[];
 for(const part of String(html).split('<div class="col-xs-6 col-sm-4 col-md-4 col-lg-3">').slice(1)){
  const url=part.match(/<a href="(https:\/\/www\.daugavpils\.lv\/afisa\/[^"]+)"/)?.[1];
  const title=oneLine(part.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]);
  const day=part.match(/<span class="date">\s*(\d{1,2})\s*<\/span>/)?.[1];
  const month=part.match(/<span class="month">\s*([^<]+?)\s*<\/span>/)?.[1];
  const date=day&&month?dayMonth(day,month,today):null;
  if(!url||!title||!date)continue;
  const {venue,address}=splitPlace(part.match(/<p class="place">([\s\S]*?)<\/p>/)?.[1]);
  items.push({key:keyOf(url),url,title,dateFrom:date,dateTo:date,timeFrom:hm(part.match(/<span class="time">([^<]*)/)?.[1]),timeTo:null,
   venue,address,description:'',category:null,price_status:'unknown',price_text:null});
 }
 return items;
}

// jelgava.lv/pasakumi/page/N/: cards with date, time, title, place and organizer.
export function parseJelgava(html){
 const items=[];
 for(const part of String(html).split('<div class="events-wrap').slice(1)){
  const url=part.match(/<div class="events-title">\s*<a href="(https:\/\/www\.jelgava\.lv\/[^"]+)"/)?.[1];
  const title=oneLine(part.match(/<div class="events-title">\s*<a[^>]*>([\s\S]*?)<\/a>/)?.[1]).replace(/^(MAINĪTS|MAINĪTA|ATCELTS)[^!]*!\s*/i,'');
  const dates=[...oneLine(part.match(/<div class="events-dates">([\s\S]*?)<\/div>/)?.[1]).matchAll(new RegExp(DMY,'g'))].map(m=>m[3]+'-'+pad(m[2])+'-'+pad(m[1]));
  if(!url||!title||!dates.length)continue;
  const times=[...oneLine(part.match(/<div class="events-times">([\s\S]*?)<\/div>/)?.[1]).matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)].map(m=>pad(m[1])+':'+m[2]);
  const {venue,address}=splitPlace(part.match(/<div class="events-places">([\s\S]*?)<\/div>/)?.[1]);
  items.push({key:keyOf(url),url,title,dateFrom:dates[0],dateTo:dates[1]&&dates[1]>=dates[0]?dates[1]:dates[0],timeFrom:times[0]||null,timeTo:times[1]||null,
   venue,address,description:'',category:null,...priceOf(part.match(/<div class="events-price">([\s\S]*?)<\/div>/)?.[1])});
 }
 return items;
}

// A short summary: whole sentences up to max characters, otherwise cut at a word with "…".
export function shortText(value,max=300){
 const t=String(value||'').replace(/\s+/g,' ').trim();
 if(t.length<=max)return t;
 const head=t.slice(0,max);
 const end=Math.max(head.lastIndexOf('. '),head.lastIndexOf('! '),head.lastIndexOf('? '));
 if(end>=max*0.5)return head.slice(0,end+1);
 return head.replace(/\s+\S*$/,'').replace(/[,;:–—-]\s*$/,'')+'…';
}

// An event page of jelgava.lv: the paragraphs of the article, without lines that are only a
// link (ticket shops), as a short summary. The list cards have no description.
export function parseJelgavaDescription(html,max=300){
 const s=String(html||'');
 const start=s.indexOf('<div class="block-article-open"');
 if(start<0)return '';
 let part=s.slice(start);
 const stop=part.indexOf('event-organizer-title');
 if(stop>0)part=part.slice(0,stop);
 const paragraphs=[...part.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
  .filter(m=>!/^\s*<a\b[\s\S]*<\/a>\s*$/i.test(m[1]))
  .map(m=>oneLine(m[1])).filter(Boolean);
 return shortText(paragraphs.join(' '),max);
}

// valmierasnovads.lv/wp-json/valmiera/events: every event of the site as JSON.
export function parseValmiera(list){
 const items=[];
 for(const e of Array.isArray(list)?list:[]){
  const from=/^\d{4}-\d{2}-\d{2}$/.test(e?.startDate||'')?e.startDate:null;
  const title=oneLine(e?.summary);
  if(!from||!title||!/^https:\/\/www\.valmierasnovads\.lv\//.test(e?.link||''))continue;
  const to=/^\d{4}-\d{2}-\d{2}$/.test(e?.endDate||'')&&e.endDate>=from?e.endDate:from;
  const place=oneLine(e?.place);
  items.push({key:keyOf(e.link),url:e.link,title,dateFrom:from,dateTo:to,timeFrom:hm(e?.timeFrom),timeTo:null,
   venue:place||null,address:place||null,description:text(e?.content).slice(0,4000),category:null,price_status:'unknown',price_text:null});
 }
 return items;
}

// pasakumi.cesis.lv: one table of rows with date, time, title, place and price.
export function parseCesis(html){
 const items=[];
 for(const part of String(html).split('<div class="row results-event').slice(1)){
  const url=part.match(/<a class="title" href="(https:\/\/pasakumi\.cesis\.lv\/[^"]+)"/)?.[1];
  const title=oneLine(part.match(/<a class="title"[^>]*>([\s\S]*?)<\/a>/)?.[1]);
  const date=dmy(part.match(/<span class="date">([^<]*)/)?.[1]);
  if(!url||!title||!date)continue;
  const place=oneLine(part.match(/<span class="location">([\s\S]*?)<\/span>/)?.[1]);
  items.push({key:keyOf(url),url,title,dateFrom:date,dateTo:date,timeFrom:hm(part.match(/<span class="time">([^<]*)/)?.[1]),timeTo:null,
   venue:place||null,address:place||null,description:'',category:null,...priceOf(part.match(/<span class="price">([\s\S]*?)<\/span>/)?.[1])});
 }
 return items;
}

// kalendars.liepaja.lv/lv/page:N,date_from:…,date_until:…: one row per day an event
// takes place. The address /lv/<date>:<event id>:<day id>/ gives the date; the row gives
// "Weekday, 9. decembris, 14.00", the place and the price. Key /e/<event id>.
export function parseLiepaja(html){
 const items=[];
 for(const part of String(html).split('<a class="title" href="').slice(1)){
  const m=part.match(/^(https:\/\/kalendars\.liepaja\.lv\/lv\/(\d{4}-\d{2}-\d{2}):(\d+):\d+\/?)"/);
  const title=oneLine(part.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]);
  if(!m||!title)continue;
  const when=oneLine(part.match(/<div class="event-date">([\s\S]*?)<\/div>/)?.[1]);
  const place=oneLine(part.match(/<div class="event-place">([\s\S]*?)<\/div>/)?.[1]);
  // "0.00" is how the list shows an exhibition without an hour.
  const times=[...when.matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)].map(t=>pad(t[1])+':'+t[2]).filter(t=>Number(t.slice(0,2))<24&&t!=='00:00');
  items.push({key:'/e/'+m[3],url:m[1],title,dateFrom:m[2],dateTo:m[2],timeFrom:times[0]||null,timeTo:times[1]||null,
   venue:place||null,address:place||null,description:'',category:null,...priceOf(part.match(/<div class="event-fee">([\s\S]*?)<\/div>/)?.[1])});
 }
 return items;
}

// kalendars.kuldigasnovads.lv (WordPress "Ova Events"): cards of layout 1, either the HTML
// of an archive page or the {"result": html} answer of admin-ajax search_ajax_events. A card
// has the first category, the title, "07.11.2026 - 09.01.2027" or "08.12.2026" with
// "11:00 - 13:00", the place and sometimes a price. Council sittings and the chair's
// calendar (category Dome and below) are not events for the map.
const KULDIGA_SKIP=/\/event_category\/(dome|sedes|priekssedetajas-kalendars)\//;
// The first category of a card is sometimes the parish ("Laidu pagasts"), which is a place,
// not a kind of event.
const kuldigaCategory=v=>{const c=oneLine(v);return !c||/pagasts|pilsēta|^Kuldīga$/i.test(c)?null:c;};
export function parseKuldiga(input){
 const html=typeof input==='string'?input:String(input?.result||'');
 const items=[];
 for(const part of html.split('<div class="ovaev-content">').slice(1)){
  const url=part.match(/<h[23] class="(?:second_font )?event_title">\s*<a href="(https:\/\/kalendars\.kuldigasnovads\.lv\/event\/[^"]+)"/)?.[1];
  const title=oneLine(part.match(/<h[23] class="(?:second_font )?event_title">\s*<a[^>]*>([\s\S]*?)<\/a>/)?.[1]);
  if(!url||!title)continue;
  const catHref=part.match(/<a class="event_type" href="([^"]+)"/)?.[1]||'';
  if(KULDIGA_SKIP.test(catHref))continue;
  const childs=[...part.matchAll(/<span class="date-child">([\s\S]*?)<\/span>/g)].map(m=>oneLine(m[1]));
  // A range "07.11.2026 - 09.01.2027" is in the card; a one-day event has its date in the
  // highlight above ("08." "decembris" "2026") and only the hour in the card.
  let dates=childs.flatMap(c=>[...c.matchAll(new RegExp(DMY,'g'))].map(m=>m[3]+'-'+pad(m[2])+'-'+pad(m[1])));
  if(!dates.length){
   const d=part.match(/<span class="date second_font">\s*(\d{1,2})\.?\s*<\/span>/)?.[1];
   const mon=MONTHS[plain(part.match(/<span class="month">\s*([^<]+?)\s*<\/span>/)?.[1]).slice(0,3)];
   const y=part.match(/<span class="year">\s*(\d{4})\s*<\/span>/)?.[1];
   if(d&&mon&&y)dates=[y+'-'+pad(mon)+'-'+pad(d)];
  }
  if(!dates.length)continue;
  const times=childs.filter(c=>!DMY.test(c)).flatMap(c=>[...c.matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)].map(t=>pad(t[1])+':'+t[2]))
   .filter(t=>Number(t.slice(0,2))<24&&t!=='00:00');
  const place=oneLine(part.match(/<span class="number">([\s\S]*?)<\/span>/)?.[1]);
  const euro=oneLine(part.match(/<span class="number number--euro">([\s\S]*?)<\/span>/)?.[1]);
  const price=euro?(/^0+([.,]0+)?$/.test(euro)?{price_status:'free',price_text:'Bezmaksas'}:{price_status:'paid',price_text:euro.replace('.',',')+' €'}):{price_status:'unknown',price_text:null};
  items.push({key:keyOf(url),url,title,dateFrom:dates[0],dateTo:dates[1]&&dates[1]>=dates[0]?dates[1]:dates[0],timeFrom:times[0]||null,timeTo:times[1]||null,
   venue:place||null,address:place||null,description:'',category:kuldigaCategory(part.match(/<a class="event_type"[^>]*>([\s\S]*?)<\/a>/)?.[1]),...price});
 }
 return items;
}
// The POST that the calendar's own list sends, for page n (layout 1, 50 cards, upcoming and
// running, by start date). The site leaves exclude_category out of this answer, so running
// exhibitions come too; their category page is read as well (extraPages) in case it changes.
export function kuldigaRequest(n){
 const form=new URLSearchParams({action:n===1?'search_ajax_events':'search_ajax_events_pagination',start_date:'',end_date:'',category:'',
  layout:'1',column:'col3',per_page:'50',order:'ASC',orderby:'ovaev_start_date_time',cat_slug:'all',time_event:'upcoming',exclude_category:'izstades'});
 if(n>1)form.set('offset',String(n));
 return {url:'https://kalendars.kuldigasnovads.lv/wp-admin/admin-ajax.php',
  init:{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'},body:form.toString()}};
}

// rezeknesnovads.lv/iedzivotajiem/kalendars/?pno=N (WordPress "Events Manager" with the
// site's own cards, 12 a page, today's first): title, parish, place, "18:30" or
// "08:30 - 11:35" and "10.12.2026". The parish goes into the address for the map, not into
// the category. Price and text are only on the event page (parseRezekneEvent).
export function parseRezekne(html){
 const items=[];
 for(const part of String(html).split('<article class="pdg-event').slice(1)){
  const card=part.split('</article>')[0];
  const url=card.match(/<a class="post-overlay" href="(https:\/\/rezeknesnovads\.lv\/iedzivotajiem\/kalendars\/[^"]+)"/)?.[1];
  const title=oneLine(card.match(/<h3 class="pdg-event__title[^"]*">([\s\S]*?)<\/h3>/)?.[1]);
  const metas=[...card.matchAll(/<p class="pdg-event__meta">([\s\S]*?)<\/p>/g)].map(m=>({place:/ic-marker/.test(m[1]),value:oneLine(m[1])}));
  const dates=metas.flatMap(m=>[...m.value.matchAll(new RegExp(DMY,'g'))].map(d=>d[3]+'-'+pad(d[2])+'-'+pad(d[1])));
  if(!url||!title||!dates.length)continue;
  const times=metas.filter(m=>!m.place&&!DMY.test(m.value)).flatMap(m=>[...m.value.matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)].map(t=>pad(t[1])+':'+t[2]))
   .filter(t=>Number(t.slice(0,2))<24);
  const venue=metas.find(m=>m.place)?.value||null;
  const parish=oneLine(card.match(/<p class="c-primary semibold">([\s\S]*?)<\/p>/)?.[1])||null;
  items.push({key:keyOf(url),url,title,dateFrom:dates[0],dateTo:dates[1]&&dates[1]>=dates[0]?dates[1]:dates[0],timeFrom:times[0]||null,timeTo:times[1]||null,
   venue,address:[venue,parish,'Rēzeknes novads'].filter(Boolean).join(', '),description:'',category:null});
 }
 return items;
}
// An event page of rezeknesnovads.lv: the article text as a short summary, and the entry fee
// ("Ieejas maksa") when the page has one.
export function parseRezekneEvent(html,max=300){
 const s=String(html||'');
 let description='';
 const start=s.indexOf('em-event-single');
 if(start>=0){
  let part=s.slice(start);
  const stop=part.search(/gsp_post_data|<\/article>/);
  if(stop>0)part=part.slice(0,stop);
  const paragraphs=[...part.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
   .filter(m=>!/^\s*<a\b[\s\S]*<\/a>\s*$/i.test(m[1]))
   .map(m=>oneLine(m[1])).filter(Boolean);
  description=shortText(paragraphs.join(' '),max);
 }
 const fee=s.match(/<div class="meta-col-1[^"]*">\s*Ieejas maksa\s*<\/div>\s*<div class="meta-col-2">([\s\S]*?)<\/div>/)?.[1];
 return {description,...(fee?priceOf(fee):{})};
}

// olaine.lv/lv/pasakumi?year=Y&month=M: a month grid, each day with links (title only) to
// the events of that day. Only the chosen month's days carry "this-month", and only on the
// current month, so the month of a cell comes from the day numbers: cells before the first
// "1" are the month before, cells after the month's last day the month after. An event
// that is on many days (an exhibition) is one link on each day.
export function parseOlaineMonth(html){
 const s=String(html||'');
 const year=Number(s.match(/name="year"\s+value="(\d{4})"\s+checked/)?.[1]);
 const month=Number(s.match(/name="month"\s+value="(\d{1,2})"\s+checked/)?.[1]);
 if(!year||!month)return [];
 const items=[];
 let phase=0,prev=0;
 // A cell is <div class="day …">, not its <div class="day-events">.
 for(const cell of s.split(/<div class="day(?=[\s"])/).slice(1)){
  const d=Number(cell.match(/^[^>]*>\s*<p>(\d{1,2})<\/p>/)?.[1]);
  if(!d)continue;
  if(prev===0)phase=d===1?1:0;else if(d<prev)phase++;
  prev=d;
  const date=new Date(Date.UTC(year,month-1+phase-1,d)).toISOString().slice(0,10);
  for(const m of cell.matchAll(/<a href="(\/lv\/pasakumi\/[^"?#]+)" class="item"[^>]*>([\s\S]*?)<\/a>/g)){
   const title=oneLine(m[2]);
   if(!title)continue;
   items.push({key:m[1],url:'https://www.olaine.lv'+m[1],title,dateFrom:date,dateTo:date,timeFrom:null,timeTo:null,
    venue:null,address:null,description:'',category:null});
  }
 }
 return items;
}
// The month pages of the three-month window (the month of today first).
export function olaineMonthPage(n,today,windowTo){
 const y=Number(today.slice(0,4)),m=Number(today.slice(5,7))-1+(n-1);
 const first=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);
 if(first>windowTo)return null;
 return 'https://www.olaine.lv/lv/pasakumi?year='+first.slice(0,4)+'&month='+Number(first.slice(5,7));
}
// An event page of olaine.lv: the kind ("Kultūra"), "09.12.2026 19:00", "07.12.2026 10:00 -
// 13.12.2026 18:00" or "01.12.2026 - 30.12.2026", the place, the text, and the entry when a
// short paragraph of the text gives it ("Ieeja brīva"). One page can stand for several
// dates of a weekly event, so its dates are not used, only its hours.
export function parseOlaineEvent(html,max=300){
 const s=String(html||'');
 const line=icon=>oneLine(s.match(new RegExp('#'+icon+'"></use>\\s*</svg>\\s*<span class="icon-text__text">([\\s\\S]*?)</span>'))?.[1]);
 const when=line('calendar');
 if(!when)return null;
 const times=[...when.matchAll(/\b(\d{1,2}):(\d{2})\b/g)].map(t=>pad(t[1])+':'+t[2]).filter(t=>Number(t.slice(0,2))<24&&t!=='00:00');
 let body=s.slice(Math.max(0,s.indexOf('<div class="text">')));
 const stop=body.search(/<div class="width-100 margin-bottom-80"|<\/article>/);
 if(stop>0)body=body.slice(0,stop);
 const paragraphs=s.includes('<div class="text">')?[...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>oneLine(m[1])).filter(Boolean):[];
 const fee=paragraphs.find(p=>p.length<=120&&/ieeja|ieejas maksa|biļet|bez maksas|bezmaksas/i.test(p));
 const venue=line('place')||null;
 return {timeFrom:times[0]||null,timeTo:times[1]||null,venue,address:venue?venue+', Olaines novads':null,
  category:oneLine(s.match(/<p class="article-head__category">([\s\S]*?)<\/p>/)?.[1])||null,
  description:shortText(paragraphs.join(' '),max),...knownPrice(fee)};
}
// ventspils.lv/notikumi/page/N/?view=all: 9 cards a page by date, each with "09.decembris,
// 2026", the title and the address /notikumi/<theme>/<slug>/. Hour and place are only on the
// event page (parseVentspilsEvent).
export function parseVentspils(html,today){
 const items=[];
 for(const part of String(html).split('<article class="post-item').slice(1)){
  const card=part.split('</article>')[0];
  const a=card.match(/<h2 class="post-item__title">\s*<a href="(https:\/\/www\.ventspils\.lv\/notikumi\/[^"]+)">([\s\S]*?)<\/a>/);
  const when=oneLine(card.match(/<p class="post-item__event-date">([\s\S]*?)<\/p>/)?.[1]);
  const m=when.match(/(\d{1,2})\.\s*([^\s,]+),?\s*(\d{4})/);
  const mon=m?MONTHS[plain(m[2]).slice(0,3)]:null;
  const title=oneLine(a?.[2]);
  if(!a||!title||!mon)continue;
  const date=m[3]+'-'+pad(mon)+'-'+pad(m[1]);
  items.push({key:keyOf(a[1]),url:a[1],title,dateFrom:date,dateTo:date,timeFrom:null,timeTo:null,
   venue:null,address:null,description:'',category:null});
 }
 return items;
}
// An event page of ventspils.lv: the schema.org Event of the page (startDate and endDate with
// the hour, the place), the theme ("Izklaide un kultūra") and the text. "00:00" is a day
// without an hour; an end equal to the start is no end.
export function parseVentspilsEvent(html,max=300){
 const s=String(html||'');
 let event=null;
 for(const m of s.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)){
  try{
   const data=JSON.parse(m[1]);
   const all=[data,...(Array.isArray(data?.['@graph'])?data['@graph']:[])];
   event=all.find(x=>x?.['@type']==='Event')||event;
  }catch{}
 }
 const at=v=>{const m=String(v||'').match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/);return m?{date:m[1],time:m[2]&&m[2]!=='00:00'?m[2]:null}:null;};
 const start=at(event?.startDate),end=at(event?.endDate);
 if(!start)return null;
 const sameEnd=!end||(end.date===start.date&&end.time===start.time);
 const venue=oneLine(event?.location?.name)||oneLine(s.match(/<div class="post-meta__item">\s*<div>\s*<p>([\s\S]*?)<\/p>/)?.[1])||null;
 let body=s.slice(Math.max(0,s.indexOf('<div class="entry-content">')));
 const stop=body.search(/<div class="post-gallery|<\/article>/);
 if(stop>0)body=body.slice(0,stop);
 const textAll=s.includes('<div class="entry-content">')?oneLine(body):'';
 const fee=textAll.split(/(?<=[.!?])\s+/).find(p=>p.length<=120&&/ieeja|ieejas maksa|biļet|bez maksas|bezmaksas/i.test(p));
 return {dateFrom:start.date,dateTo:end&&end.date>start.date?end.date:start.date,timeFrom:start.time,timeTo:sameEnd?null:end.time,
  venue,address:venue?venue+', Ventspils':null,category:oneLine(s.match(/<p class="post-meta__cat">([\s\S]*?)<\/p>/)?.[1])||null,
  description:shortText(textAll,max),...knownPrice(fee)};
}

// What an event page adds to a list item: the page wins for place, kind, text and price, and
// for the dates when it gives them (Ventspils); the hours only fill an item that has none.
export function mergeDetail(item,detail){
 if(!detail)return item;
 const out={...item};
 for(const f of ['venue','address','category','description','price_status','price_text'])if(detail[f])out[f]=detail[f];
 if(detail.dateFrom){out.dateFrom=detail.dateFrom;out.dateTo=detail.dateTo||detail.dateFrom;}
 if(!out.timeFrom&&detail.timeFrom){out.timeFrom=detail.timeFrom;out.timeTo=detail.timeTo||null;}
 return out;
}

const DAY_MS=86400000;
// An exhibition or a simulator is listed once for every opening day. An event seen on at
// least four days, on most days of its span, becomes one running item (first to last
// day, key without a date); so does an event already stored as running (runningKeys),
// so its last few days do not turn into separate events. Other events keep one item per day.
export function groupRunning(items,runningKeys=new Set()){
 const byKey=new Map();
 for(const item of uniqueItems([...items].sort((a,b)=>(a.dateFrom+(a.timeFrom||'')).localeCompare(b.dateFrom+(b.timeFrom||''))))){
  if(!byKey.has(item.key))byKey.set(item.key,[]);
  byKey.get(item.key).push(item);
 }
 const out=[];
 for(const [key,list] of byKey){
  const from=list[0].dateFrom,to=list[list.length-1].dateTo;
  const span=Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/DAY_MS)+1;
  const dense=list.length>=4&&list.length/span>=0.4;
  if(!dense&&!runningKeys.has(key)){out.push(...list);continue;}
  const sameTime=list.every(i=>i.timeFrom===list[0].timeFrom&&i.timeTo===list[0].timeTo);
  out.push({...list[0],dateFrom:from,dateTo:to,timeFrom:sameTime?list[0].timeFrom:null,timeTo:sameTime?list[0].timeTo:null,
   importKey:key,running:true});
 }
 return out;
}

// Two titles of one game from different lists ("Liepājas HK pret Prizma/RTU" and
// "Liepājas hokeja komanda – HK Prizma/RTU"): they share a team word other than generic words
// and the site's own town (home: its plain spellings), which is in most titles of that list.
const GAME_NOISE=new Set(['novada','komanda','hokeja','hokejs','basketbola','futbola','florbola',
 'klubs','sporta','skola','pret','spele','halle','latvijas','cempionats','liga','ligas','virsliga']);
const gameWords=(t,home=[])=>new Set(plain(oneLine(t)).split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!GAME_NOISE.has(w)&&!home.includes(w)&&!/^\d+$/.test(w)));
export function sameGame(a,b,home=[]){
 const wa=gameWords(a,home);
 for(const w of gameWords(b,home))if(wa.has(w))return true;
 return false;
}
// The two lists can give one game different hours (Ventspils 12:30, the league 11:00): hours
// within three of each other, or an hour missing on one side, count as the same game.
export function nearTime(a,b,max=180){
 if(!a||!b)return true;
 const m=t=>Number(String(t).slice(0,2))*60+Number(String(t).slice(3,5));
 return Math.abs(m(a)-m(b))<=max;
}

// One item per site key and date; later pages repeat running exhibitions.
export function uniqueItems(items){
 const seen=new Map();
 for(const item of items){const k=item.key+'|'+item.dateFrom;if(item.key&&!seen.has(k))seen.set(k,item);}
 return [...seen.values()];
}

export const SITES={
 daugavpils:{domain:'daugavpils.lv',municipality:'Daugavpils valstspilsēta',calendar:'https://www.daugavpils.lv/afisa/',
  pages:n=>'https://www.daugavpils.lv/afisa/'+(n>1?'?page='+n:''),parse:parseDaugavpils,maxPages:15},
 jelgava:{domain:'jelgava.lv',municipality:'Jelgavas valstspilsēta',calendar:'https://www.jelgava.lv/pasakumi/',
  pages:n=>'https://www.jelgava.lv/pasakumi/'+(n>1?'page/'+n+'/':''),parse:parseJelgava,maxPages:15,
  // Each event page is read once, while the event has no description yet.
  describe:parseJelgavaDescription},
 valmiera:{domain:'valmierasnovads.lv',municipality:'Valmieras novads',calendar:'https://www.valmierasnovads.lv/aktualitates/norisu-kalendars/',
  pages:n=>n===1?'https://www.valmierasnovads.lv/wp-json/valmiera/events':null,parse:parseValmiera,json:true,maxPages:1},
 cesis:{domain:'pasakumi.cesis.lv',municipality:'Cēsu novads',calendar:'https://pasakumi.cesis.lv/',
  pages:n=>n===1?'https://pasakumi.cesis.lv/':null,parse:parseCesis,maxPages:1},
 // ~14 rows a page, ~30 pages for three months.
 liepaja:{domain:'kalendars.liepaja.lv',municipality:'Liepājas valstspilsēta',calendar:'https://kalendars.liepaja.lv/',
  pages:(n,today,windowTo)=>'https://kalendars.liepaja.lv/lv/page:'+n+',date_from:'+today+',date_until:'+windowTo+',a:f',
  // The list also has the league games of Liepāja teams, which the sports imports bring.
  parse:parseLiepaja,group:groupRunning,sportsTwins:true,homeWords:['liepaja','liepajas'],maxPages:80},
 // ~190 upcoming cards, 50 a page; the exhibitions page lists the running ones with their dates.
 kuldiga:{domain:'kalendars.kuldigasnovads.lv',municipality:'Kuldīgas novads',calendar:'https://kalendars.kuldigasnovads.lv/',
  request:kuldigaRequest,json:true,parse:parseKuldiga,maxPages:10,sportsTwins:true,homeWords:['kuldiga','kuldigas'],
  extraPages:['https://kalendars.kuldigasnovads.lv/event_category/izstades/']},
 // ~75 upcoming cards; the list ends with the last event the parishes have entered.
 rezekne:{domain:'rezeknesnovads.lv',municipality:'Rēzeknes novads',calendar:'https://rezeknesnovads.lv/iedzivotajiem/kalendars/',
  pages:n=>'https://rezeknesnovads.lv/iedzivotajiem/kalendars/'+(n>1?'?pno='+n:''),parse:parseRezekne,maxPages:20,
  describe:parseRezekneEvent},
 // Four month grids (~35 events a month); every event page is read each run for its hour and
 // place (detail), so an exhibition seen on every day becomes one running item.
 olaine:{domain:'olaine.lv',municipality:'Olaines novads',calendar:'https://www.olaine.lv/lv/pasakumi',
  pages:olaineMonthPage,parse:parseOlaineMonth,allPages:true,maxPages:4,detail:parseOlaineEvent,group:groupRunning},
 // ~70 events in three months, 9 a page; every event page is read each run for its dates, hour and place.
 ventspils:{domain:'ventspils.lv',municipality:'Ventspils valstspilsēta',calendar:'https://www.ventspils.lv/notikumi/?view=all',
  // The list also has league games (Ventspils "Spars"), which the sports imports may bring; "Spars",
  // the home sports school, is in most of them, so only the other team tells two games apart.
  pages:n=>'https://www.ventspils.lv/notikumi/'+(n>1?'page/'+n+'/':'')+'?view=all',parse:parseVentspils,maxPages:20,detail:parseVentspilsEvent,
  detailBatch:6,sportsTwins:true,homeWords:['ventspils','ventspilts','spars']}
};
