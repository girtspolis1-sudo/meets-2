// Event lists of city websites that do not use the state platform or an .ics feed:
// Daugavpils, Jelgava, Valmiera, Cēsis, Liepāja, Kuldīga, Rēzeknes novads, Olaine, Ventspils,
// Madona, Alūksne (monthly list on lvportals.lv) and the concert hall "Latvija". Each parser turns one fetched page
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
const DAY_MS=86400000;
const nextDay=(iso,n=1)=>new Date(Date.parse(iso+'T12:00:00Z')+n*DAY_MS).toISOString().slice(0,10);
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

// jelgava.lv/pasakumi/page/N/: cards with date, time, title, place and organizer. "00:00" is no hour (a
// workshop at an hour agreed with each visitor).
export function parseJelgava(html){
 const items=[];
 for(const part of String(html).split('<div class="events-wrap').slice(1)){
  const url=part.match(/<div class="events-title">\s*<a href="(https:\/\/www\.jelgava\.lv\/[^"]+)"/)?.[1];
  const title=oneLine(part.match(/<div class="events-title">\s*<a[^>]*>([\s\S]*?)<\/a>/)?.[1]).replace(/^(MAINĪTS|MAINĪTA|ATCELTS)[^!]*!\s*/i,'');
  const dates=[...oneLine(part.match(/<div class="events-dates">([\s\S]*?)<\/div>/)?.[1]).matchAll(new RegExp(DMY,'g'))].map(m=>m[3]+'-'+pad(m[2])+'-'+pad(m[1]));
  if(!url||!title||!dates.length)continue;
  const times=[...oneLine(part.match(/<div class="events-times">([\s\S]*?)<\/div>/)?.[1]).matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)].map(m=>pad(m[1])+':'+m[2]);
  if(times[0]==='00:00')times.length=0;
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

// A row named after its own place (Pneimatiska šautuve "Lodīte" at Pneimatiskā šautuve "Lodīte") is
// the place's opening hours, not an event; what happens there has a name of its own.
export const isOpeningHours=i=>{
 const bare=v=>plain(v).replace(/[^a-z0-9]/g,'');
 return !!i.venue&&bare(i.title)===bare(i.venue);
};

// An evening that ends after midnight is in Liepāja's list twice: 31.12. 22.00 and, with the same
// event id and hour, 01.01. 22.00. The rows give no end, so a row looks like such a second day when
// the same event is listed the day before at the same evening hour and not the day after (of three
// days in a row only the last can be one). Its event page then tells (endsAfterMidnight).
export function nightTails(items){
 const at=i=>i.key+'|'+i.dateFrom+'|'+i.timeFrom;
 const listed=new Set(items.map(at));
 return items.filter(i=>i.timeFrom>='16:00'&&listed.has(at({...i,dateFrom:nextDay(i.dateFrom,-1)}))&&!listed.has(at({...i,dateFrom:nextDay(i.dateFrom)})));
}
// The event page of kalendars.liepaja.lv: "01.01.2027. 22.00–03.00" ends after midnight, a single
// hour or "18.00–20.00" does not; null when the page does not show that date with an hour.
export function endsAfterMidnight(html,date){
 const [y,m,d]=date.split('-').map(Number);
 const when=oneLine(html).match(new RegExp('(?<!\\d)0?'+d+'\\.\\s?0?'+m+'\\.\\s?'+y+'\\.?,?\\s*(\\d{1,2})[.:](\\d{2})(?:\\s*[–—-]\\s*(\\d{1,2})[.:](\\d{2})(?!\\d))?'));
 if(!when)return null;
 return Boolean(when[3])&&Number(when[3])*60+Number(when[4])<Number(when[1])*60+Number(when[2]);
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

// madona.lv/lat/pasakumi?fu=kal&y=Y&m=M: under the month grid, "Visi pasākumi <month>" lists every
// event of the whole municipality that month (the plain list shows only the town of Madona). A card
// has the title, "29. decembris 19:00 - 20:30", "25. decembris 21:00 - 26. decembris 03:00" or
// "28. novembris 12:00 - 17. janvāris 16:00" without a year, and a lead text. The place is only on
// the event page (parseMadonaEvent).
const DAY_HOUR=/(\d{1,2})\.\s*([a-zāēīūčģķļņšž]+)\s+(\d{1,2}:\d{2})(?:\s*[-–]\s*(?:(\d{1,2})\.\s*([a-zāēīūčģķļņšž]+)\s+)?(\d{1,2}:\d{2}))?/i;
// The dates of such a line: the last day is the one nearest to today (dayMonth), the first day the
// latest such day before it, so "28. novembris - 17. janvāris" starts the year before it ends.
function dayHourRange(value,today){
 const m=oneLine(value).match(DAY_HOUR);
 if(!m)return null;
 const to=dayMonth(m[4]||m[1],m[5]||m[2],today);
 if(!to)return null;
 const mon=MONTHS[plain(m[2]).slice(0,3)];
 if(!mon)return null;
 const inYear=y=>y+'-'+pad(mon)+'-'+pad(m[1]);
 let from=inYear(to.slice(0,4));
 if(from>to)from=inYear(Number(to.slice(0,4))-1);
 const timeFrom=hm(m[3]),timeTo=hm(m[6]);
 return {dateFrom:from,dateTo:to,timeFrom,timeTo:timeTo===timeFrom&&from===to?null:timeTo,text:m[0]};
}
// A party that ends after midnight is one evening with its starting hour, not a two-day event:
// 25.12. 21:00 - 26.12. 03:00 (an end before the start would be wrong on one date).
function overnight(r){
 return r.dateTo===nextDay(r.dateFrom)&&r.timeFrom>='18:00'&&r.timeTo&&r.timeTo<='09:00'?{...r,dateTo:r.dateFrom,timeTo:null}:r;
}
export function parseMadona(html,today){
 const items=[];
 for(const part of String(html).split(/<article\b/).slice(1)){
  const card=part.split('</article>')[0];
  const a=card.match(/<h3\b[\s\S]*?<a\b[^>]*href="[^"]*fu=read(?:&amp;|&)id=(\d+)"[^>]*>([\s\S]*?)<\/a>/);
  // "PĀRCELTS NO 18.12. UZ 23.01. - RIHARDS SAULE" keeps its new day; a cancelled event goes.
  const title=oneLine(a?.[2]).replace(/^PĀRCEL\S*\s[^–|-]*[–|-]\s*/i,'');
  const when=dayHourRange(card.split('</h3>')[1],today);
  if(!a||!title||!when||/\bATCEL(?:TS|TA|TI)\b|nenoteiktu laiku/i.test(oneLine(a[2])))continue;
  const {dateFrom,dateTo,timeFrom,timeTo}=overnight(when);
  // The hours of an exhibition are the opening and the closing day's, not every day's.
  const single=dateFrom===dateTo;
  items.push({key:'/e/'+a[1],url:'https://madona.lv/lat/pasakumi?fu=read&id='+a[1],title,dateFrom,dateTo,
   timeFrom:single?timeFrom:null,timeTo:single?timeTo:null,venue:null,address:null,description:'',category:null});
 }
 return items;
}
export function madonaMonthPage(n,today,windowTo){
 const first=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-1+(n-1),1)).toISOString().slice(0,10);
 return first>windowTo?null:'https://madona.lv/lat/pasakumi?fu=kal&y='+first.slice(0,4)+'&m='+Number(first.slice(5,7));
}
// An event page of madona.lv: "Notiek: 29. decembris 19:00 - 20:30", then "Madona; Madonas novada
// kultūras centrs" (town or parish; place), the text, and who entered it, which is left out.
export function parseMadonaEvent(html,max=300){
 const s=String(html||'');
 const at=s.search(/Notiek:/);
 if(at<0)return null;
 const head=s.slice(at).split(/<p\b/)[0];
 const when=text(head).match(DAY_HOUR);
 const after=when?text(head).slice(text(head).indexOf(when[0])+when[0].length):'';
 const place=(after.replace(/Pirkt biļet[^\n]*/i,' ').split('\n').map(oneLine).find(Boolean)||'').slice(0,160);
 const [town,...rest]=place.split(';').map(v=>v.trim());
 // "Lazdonas pagasta bibliotēka, Meža ielā 2", "kinoteātris „Vidzeme” Tirgus ielā 5": the name is the
 // place, the street goes into the address.
 const full=rest.join('; ').trim().replace(/\sielā(?=[\s,]|$)/g,' iela').replace(/(?<![,\s])\s+(?=\S+\siela\s\d)/,', ');
 const venue=full.split(',')[0].trim();
 const inTown=[...new Set([...full.split(',').map(v=>v.trim()),/novads$/i.test(town||'')?'':town,'Madonas novads'].filter(Boolean))].join(', ');
 const body=s.slice(at+head.length).split(/«\s*atpakaļ|&laquo;\s*atpakaļ/)[0];
 const paragraphs=withoutContacts([...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>oneLine(m[1])).filter(Boolean).join(' '));
 const fee=sentences(paragraphs).find(p=>p.length<=160&&/ieeja|biļet|dalības maksa|bez maksas|bezmaksas/i.test(p));
 return {venue:venue||(town?town:null),address:venue||town?inTown:null,description:shortText(paragraphs,max),...knownPrice(fee)};
}

// Text in sentences: a full stop after a number ("36. gadadiena"), an initial ("V. Pumpure") or
// before a small letter ends nothing, nor does one inside a quoted name ("“Satiec. Pamēģini.”").
const openQuote=v=>(v.match(/[“„«]/g)||[]).length>(v.match(/[”»]/g)||[]).length||(v.match(/"/g)||[]).length%2===1&&!/[„“]/.test(v);
export function sentences(value){
 const t=oneLine(value),out=[];
 let from=0;
 for(const m of t.matchAll(/(?:[A-Za-zĀČĒĢĪĶĻŅŠŪŽāčēģīķļņšūž]{2,}|[)”"»])[.!?…]+[”"»]?(?=\s+[A-ZĀČĒĢĪĶĻŅŠŪŽ“„"«]|$)/g)){
  const part=t.slice(from,m.index+m[0].length);
  if(openQuote(part))continue;
  out.push(part.trim());from=m.index+m[0].length;
 }
 if(t.slice(from).trim())out.push(t.slice(from).trim());
 return out;
}
// Phone numbers, e-mail addresses and the names beside them are not ours to publish: the sentence
// that holds them goes, and so does the signature ("Informāciju ievietoja: …") with all after it.
export function withoutContacts(value){
 const t=oneLine(value).replace(/\s*Informāciju (?:ievietoja|sagatavoja)[\s\S]*$/i,'');
 return sentences(t).filter(p=>!/[^\s@]+@[^\s@]+\.[a-z]{2,}|(?:\+371\s*)?\b[2367]\d(?:\s?\d{3}){2}\b|\b[2367]\d{7}\b/i.test(p)).join(' ');
}

// "Kultūras, atpūtas un sporta pasākumi Alūksnes novadā janvārī": the municipality's monthly list,
// published as a public notice on lvportals.lv (its own calendar gives only a digest per day). The
// index is the page of the municipality's notices; the newest three lists are read.
export function aluksneIndex(html){
 const found=[...String(html||'').matchAll(/href="((?:https:\/\/lvportals\.lv)?\/dienaskartiba\/(\d+)-kulturas-atputas-un-sporta-pasakumi-aluksnes-novada[^"]*)"/g)]
  .map(m=>({id:Number(m[2]),url:m[1].startsWith('/')?'https://lvportals.lv'+m[1]:m[1]}));
 return [...new Map(found.map(f=>[f.id,f.url])).entries()].sort((a,b)=>b[0]-a[0]).slice(0,3).map(f=>f[1]);
}
const MONTH_WORD='(janvār|februār|mart|aprīl|maij|jūnij|jūlij|august|septembr|oktobr|novembr|decembr)[a-zāīū]*';
const DAY_LIST=new RegExp('^((?:\\d{1,2}\\.\\s*(?:,|un)\\s*)*\\d{1,2}\\.)\\s*'+MONTH_WORD,'i');
const DAY_SPAN=new RegExp('^\\d{1,2}\\.\\s*[-–]\\s*\\d{1,2}\\.\\s*'+MONTH_WORD,'i');
const DAY_FROM_TO=new RegExp('^No\\s+(\\d{1,2})\\.\\s*(?:'+MONTH_WORD+'\\s+)?līdz\\s+(\\d{1,2})\\.\\s*'+MONTH_WORD,'i');
const DAY_UNTIL=new RegExp('^Līdz\\s+(\\d{1,2})\\.\\s*'+MONTH_WORD,'i');
const CLOCK=/^\s*(?:no\s+)?(?:plkst\.\s*)?(\d{1,2})[.:](\d{2})(?:\s*[-–]\s*(\d{1,2})[.:](\d{2}))?/;
// The dates and hours at the start of a paragraph, and what is left of the line after them:
// "27. janvārī 19.00", "9. un 10. janvārī 10.00", "7., 14., 21. janvārī 10.00–13.00", "2.–15. janvārī",
// "No 12. janvāra līdz 12. februārim", "Līdz 20. janvārim" (from the first day of the list's month).
export function readWhen(value,today,listMonth=null){
 const t=oneLine(value);
 let days=null,len=0,open=false;
 const one=(d,mon)=>dayMonth(d,mon,today);
 const span=(d1,m1,d2,m2)=>{
  const to=one(d2,m2);if(!to)return null;
  const mon=MONTHS[plain(m1||m2).slice(0,3)];
  let from=to.slice(0,4)+'-'+pad(mon)+'-'+pad(d1);
  if(from>to)from=(Number(to.slice(0,4))-1)+from.slice(4);
  return [[from,to]];
 };
 let m;
 if((m=t.match(DAY_FROM_TO))){days=span(m[1],m[2],m[3],m[4]);len=m[0].length;}
 else if((m=t.match(DAY_UNTIL))){
  const to=one(m[1],m[2]);
  if(to){const first=listMonth&&listMonth<=to?listMonth:to.slice(0,8)+'01';days=[[first,to]];open=true;}
  len=m[0].length;
 }
 else if((m=t.match(DAY_SPAN))){const d=m[0].match(/\d{1,2}/g);days=span(d[0],null,d[1],m[1]);len=m[0].length;}
 else if((m=t.match(DAY_LIST))){days=m[1].match(/\d{1,2}/g).map(d=>one(d,m[2])).filter(Boolean).map(d=>[d,d]);len=m[0].length;}
 if(!days?.length)return null;
 let rest=t.slice(len);
 const c=rest.match(CLOCK);
 let timeFrom=null,timeTo=null;
 if(c&&Number(c[1])<24){timeFrom=pad(c[1])+':'+c[2];timeTo=c[3]&&Number(c[3])<24?pad(c[3])+':'+c[4]:null;rest=rest.slice(c[0].length);}
 // Two days in a row without an hour ("22. un 23. janvārī", a rally) are one event.
 if(days.length===2&&!timeFrom&&Date.parse(days[1][0])-Date.parse(days[0][0])===DAY_MS)days=[[days[0][0],days[1][1]]];
 return {days,timeFrom,timeTo,open,rest:rest.replace(/^[\s,;:–-]+/,'').trim()};
}
// "Alsviķu kultūras namā" -> "Alsviķu kultūras nams": the place as a name, so it matches the places
// already known.
const NOMINATIVE={centrā:'centrs',namā:'nams',bibliotēkā:'bibliotēka',muzejā:'muzejs',zālē:'zāle',mazajā:'mazā',lielajā:'lielā',stacijā:'stacija',skolā:'skola',
 ģimnāzijā:'ģimnāzija',baznīcā:'baznīca',pilī:'pils',parkā:'parks',estrādē:'estrāde',vietā:'vieta',kultūrtelpā:'kultūrtelpa',laukumā:'laukums',krātuvē:'krātuve',telpā:'telpa',kamerzālē:'kamerzāle',ezerā:'ezers',ezeru:'ezers',
 galerijā:'galerija',stadionā:'stadions',pagastā:'pagasts',novadā:'novads',muižā:'muiža',hallē:'halle',tornī:'tornis',salā:'sala'};
export function placeName(value){
 return oneLine(value).split(' ').map(w=>{
  const word=w.replace(/[,.;:]+$/,''),to=NOMINATIVE[word.toLowerCase()];
  if(!to)return w;
  return (word[0]===word[0].toUpperCase()?to[0].toUpperCase()+to.slice(1):to)+w.slice(word.length);
 }).join(' ').replace(/[\s,;:.–-]+$/,'');
}
const upperFirst=v=>v?v[0].toUpperCase()+v.slice(1):v;
// The title out of running text: the first sentence without tickets and notes; a long one is its
// quoted name ("Izstāde “…”"), or ends after a quoted name, at a dash, a bracket or a comma.
const EVENT_NOUN=/(?:^|\s)(izstāde|izrāde|koncerts|koncertprogramma|pasākums|balle|konkurss|darbnīca|meistarklase|festivāls|lekcija|filma|spēlfilma|konference)\s+([“„"«][^”"»]{3,90}[”"»])/i;
export function titleFrom(value,max=110){
 let t=(sentences(value)[0]||'').replace(/^[\s–,;:-]+/,'').split(/\.\s+(?=Biļet|Ieeja|Dalīb|Pieteik|Neatbilst|Sīkāk|Vairāk|\d{1,2}[.:]\d{2}\b)/)[0]
  .replace(/\s*\([^)]*\)[\s;,.]*$/,'').replace(/\s+(?:VKKF\s+)?projekt(?:ā|a ietvaros)\s+[“„"«][^”"»]*[”"»]?$/i,'');
 const named=t.length>max?t.match(EVENT_NOUN):null;
 if(named)t=named[1]+' '+named[2];
 else if(t.length>max){
  const quotes=[...t.matchAll(/[”"»]/g)].map(m=>m.index+1).filter(i=>i<=max&&/[“„"«]/.test(t.slice(0,i-1)));
  const cuts=[...t.matchAll(/\s[–-]\s|\s\(|,\s/g)].map(m=>m.index).filter(i=>i>=25&&i<=max);
  t=quotes.length?t.slice(0,quotes[quotes.length-1]):cuts.length?t.slice(0,cuts[cuts.length-1]):shortText(t,max);
  // A cut inside a quoted name leaves the name out.
  if(/[“„«][^”»]*$/.test(t))t=t.replace(/\s*[“„«][^”»]*$/,'');
 }
 return upperFirst(t.replace(/[\s.,;:–-]+$/,'').trim());
}
const slug=v=>plain(oneLine(v)).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
// Book displays of the libraries, online meetings, school classes and league games (the sports
// imports bring those) are not events for the map.
const ALUKSNE_SKIP=/literatūras izstād|lasāmizstād|grāmatu varoņu|dzimušie|tiešsaist|\d\.\s*klas(?:ei|ēm|es)\b|līgas spēle/i;
export function parseAluksne(html,today,url='https://lvportals.lv/iestade/1299-aluksnes-novada-pasvaldiba'){
 const s=String(html||'');
 const start=s.search(/<h1\b/);
 const article=s.slice(Math.max(0,start)).split(/Šī informācija ir publisks paziņojums/)[0];
 const heading=oneLine(article.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
 const month=heading.match(new RegExp(MONTH_WORD+'\\s*$','i'))?.[1];
 const listMonth=month?dayMonth(1,month,today):null;
 const items=[];
 let parish='Alūksne',sectionVenue=null,sport=false,books=false;
 for(const block of article.matchAll(/<(h2|h3|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)){
  const [,tag,inner]=block,line=oneLine(inner);
  if(!line)continue;
  if(tag==='h2'){
   sport=/^sport/i.test(line);sectionVenue=null;books=false;
   const p=line.match(/^(.+?)\s+pagastā$/i)?.[1];
   parish=sport?null:p?upperFirst(p.toLowerCase())+' pagasts':/^alūksnē$/i.test(line)?'Alūksne':null;
   continue;
  }
  if(tag==='h3'){sectionVenue=placeName(line);books=false;continue;}
  // Bold text is where a paragraph gives its date and place; one paragraph can hold two events, each
  // starting with a bold date.
  const marked=inner.replace(/<(?!\/?(?:strong|b)\b)[^>]+>/g,' ');
  const parts=marked.split(/(?=<(?:strong|b)\b[^>]*>\s*(?:(?:No|Līdz)\s+)?\d{1,2}\.(?!\d))/).filter(p=>oneLine(p));
  const dated=parts.some(p=>readWhen(p,today));
  if(!dated){if(/^literatūras izstādes\s*:?$/i.test(line))books=true;else if(/^pasākumi/i.test(line))books=false;continue;}
  if(books)continue;
  let carry='';
  for(const part of parts){
   // "1.–10." and "janvārī" in two bold pieces are one date.
   const raw=carry+part;
   const when=readWhen(raw,today,listMonth);
   if(!when){carry=/^\s*<(?:strong|b)\b[^>]*>\s*(?:No\s+|Līdz\s+)?\d{1,2}\.[^<]*<\/(?:strong|b)>\s*$/.test(part)?raw:'';continue;}
   carry='';
   const lead=raw.match(/^(?:\s*<(?:strong|b)\b[^>]*>[\s\S]*?<\/(?:strong|b)>)+/)?.[0]||'';
   const inLead=readWhen(lead,today,listMonth);
   const bold=inLead?inLead.rest:'';
   // In bold after the date comes the place ("Alsviķu kultūras namā"), if it starts like a name.
   const isPlace=bold&&/^(?:(?:pa|pie)\s)?[A-ZĀČĒĢĪĶĻŅŠŪŽ]/.test(bold)&&when.rest.startsWith(bold);
   // A hall alone ("Lielajā zālē") is a room of the section's place.
   const room=sectionVenue&&/^(?:(?:liel|maz)\S+\s+)?(?:kamer)?zāl\S*$/i.test(bold);
   const venue=isPlace&&!room?placeName(bold.replace(/^(?:pa|pie)\s+/,'').replace(/Jaunās pils$/,'Jaunā pils')):sectionVenue;
   const full=(isPlace?when.rest.slice(bold.length):when.rest).replace(/\s+([.,;:!?])/g,'$1').replace(/([“„«])\s+/g,'$1').trim();
   const title=titleFrom(withoutContacts(full)||full);
   if(title.length<4||ALUKSNE_SKIP.test(full))continue;
   const text_=withoutContacts(full);
   const fee=sentences(text_).find(p=>/^(?:ieeja|dalības? maksa|dalība)(?=[\s:])/i.test(p)&&(MONEY.test(p)||/bez maksas/i.test(p)))?.replace(/\.$/,'');
   const address=[...new Set([venue,parish,'Alūksnes novads'].filter(Boolean))].join(', ');
   for(const [dateFrom,dateTo] of when.days){
    const key='/aluksne/'+slug(venue||parish||'')+'/'+slug(title);
    items.push({key,url,title,dateFrom,dateTo,timeFrom:when.timeFrom,timeTo:when.timeTo,venue:venue||parish||'Alūksnes novads',address,
     description:shortText(upperFirst(text_),300),category:sport?'Sports':null,...(fee?priceOf(fee):{price_status:'unknown',price_text:null}),
     ...(when.open?{importKey:key+':lidz:'+dateTo,running:true}:{})});
   }
  }
 }
 return items;
}
// "Līdz 20. janvārim" stands in two monthly lists with two first days: one event, from the earlier.
export function mergeOpenRuns(items){
 const out=new Map();
 for(const item of [...items].sort((a,b)=>a.dateFrom.localeCompare(b.dateFrom))){
  const k=item.importKey||item.key+'|'+item.dateFrom;
  if(!out.has(k))out.set(k,item);
 }
 return [...out.values()];
}

// koncertzalelatvija.lv/lv/pasakumi: the nearest five events (more come only through a button), each
// with "Sestdiena 09 Jan", "Sākums:18:00 | Lielā zāle", the title and "20.00 - 45.00 €". Read weekly,
// every event is among the nearest five before its day. Season tickets and gift cards are no events.
export function parseKoncertzale(html,today){
 const items=[],s=String(html||'');
 const links=[...s.matchAll(/<h2\b[^>]*>\s*<a\b[^>]*href="(https:\/\/www\.koncertzalelatvija\.lv\/lv\/pasakumi\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/g)];
 let from=0;
 links.forEach((m,i)=>{
  const before=oneLine(s.slice(from,m.index)),after=oneLine(s.slice(m.index+m[0].length,links[i+1]?.index??s.length));
  from=m.index+m[0].length;
  const title=oneLine(m[2]);
  // The day of this card is the last one before its title.
  const day=[...before.matchAll(/(?:pirmdiena|otrdiena|trešdiena|ceturtdiena|piektdiena|sestdiena|svētdiena)\s+(\d{1,2})\s+([a-zāēīūš]{3,})/gi)].pop();
  const date=day?dayMonth(day[1],day[2],today):null;
  if(!title||!date||/abonement|dāvanu kart/i.test(title))return;
  const info=before.slice(day.index);
  const hall=info.match(/(lielā|mazā)\s+zāle/i)?.[0];
  const price=after.match(/^\D{0,40}?(\d+[.,]\d{2})(?:\s*-\s*(\d+[.,]\d{2}))?\s*€/);
  const euro=v=>v.replace('.',',').replace(/,00$/,'');
  items.push({key:keyOf(m[1]),url:m[1],title,dateFrom:date,dateTo:date,timeFrom:hm(info.match(/Sākums:?\s*(\d{1,2}[:.]\d{2})/i)?.[1]),timeTo:null,
   venue:'Koncertzāle "Latvija"',address:'Koncertzāle "Latvija", Ventspils',description:'',category:/ekskursij/i.test(title)?'Ekskursija':'Koncerts',hall:hall||null,
   ...(price?{price_status:'paid',price_text:euro(price[1])+(price[2]?'–'+euro(price[2]):'')+' €'}:{price_status:'unknown',price_text:null})});
 });
 return items;
}
// An event page of the hall: the first paragraphs of the article.
export function parseKoncertzaleDescription(html,max=300){
 const body=String(html||'').split(/<h1\b/)[1];
 if(!body)return '';
 return shortText(withoutContacts([...body.split('</article>')[0].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>oneLine(m[1])).filter(Boolean).join(' ')),max);
}

// The same concert in the lists of the hall and of the town: most of the shorter title's words are in
// the longer one.
const titleWords=t=>new Set(plain(oneLine(t)).split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!['koncerts','koncertuzvedums','izrade','izstade','ventspils','ventspili'].includes(w)));
export function sameTitle(a,b){
 const wa=titleWords(a),wb=titleWords(b),[small,big]=wa.size<=wb.size?[wa,wb]:[wb,wa];
 if(!small.size)return false;
 return [...small].filter(w=>big.has(w)).length/small.size>=0.6;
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

// delayMs: the Crawl-delay of the site's robots.txt, kept between any two requests (_shared/paced.js).
export const SITES={
 daugavpils:{domain:'daugavpils.lv',municipality:'Daugavpils valstspilsēta',calendar:'https://www.daugavpils.lv/afisa/',
  pages:n=>'https://www.daugavpils.lv/afisa/'+(n>1?'?page='+n:''),parse:parseDaugavpils,maxPages:9,delayMs:10000},
 jelgava:{domain:'jelgava.lv',municipality:'Jelgavas valstspilsēta',calendar:'https://www.jelgava.lv/pasakumi/',
  pages:n=>'https://www.jelgava.lv/pasakumi/'+(n>1?'page/'+n+'/':''),parse:parseJelgava,maxPages:15,
  // Each event page is read once, while the event has no description yet.
  describe:parseJelgavaDescription,delayMs:5000},
 valmiera:{domain:'valmierasnovads.lv',municipality:'Valmieras novads',calendar:'https://www.valmierasnovads.lv/aktualitates/norisu-kalendars/',
  pages:n=>n===1?'https://www.valmierasnovads.lv/wp-json/valmiera/events':null,parse:parseValmiera,json:true,maxPages:1},
 cesis:{domain:'pasakumi.cesis.lv',municipality:'Cēsu novads',calendar:'https://pasakumi.cesis.lv/',
  pages:n=>n===1?'https://pasakumi.cesis.lv/':null,parse:parseCesis,maxPages:1},
 // ~14 rows a page, ~30 pages for three months.
 liepaja:{domain:'kalendars.liepaja.lv',municipality:'Liepājas valstspilsēta',calendar:'https://kalendars.liepaja.lv/',
  // From the day before: only next to last night's row can today's row be seen as its second day.
  pages:(n,today,windowTo)=>'https://kalendars.liepaja.lv/lv/page:'+n+',date_from:'+nextDay(today,-1)+',date_until:'+windowTo+',a:f',
  nightTails,endsAfterMidnight,
  // The list also has the league games of Liepāja teams, which the sports imports bring.
  parse:parseLiepaja,group:(items,running)=>groupRunning(items.filter(i=>!isOpeningHours(i)),running),sportsTwins:true,homeWords:['liepaja','liepajas'],maxPages:80},
 // ~190 upcoming cards, 50 a page; the exhibitions page lists the running ones with their dates.
 kuldiga:{domain:'kalendars.kuldigasnovads.lv',municipality:'Kuldīgas novads',calendar:'https://kalendars.kuldigasnovads.lv/',
  request:kuldigaRequest,json:true,parse:parseKuldiga,maxPages:10,sportsTwins:true,homeWords:['kuldiga','kuldigas'],
  extraPages:['https://kalendars.kuldigasnovads.lv/event_category/izstades/']},
 // ~75 upcoming cards; the list ends with the last event the parishes have entered.
 rezekne:{domain:'rezeknesnovads.lv',municipality:'Rēzeknes novads',calendar:'https://rezeknesnovads.lv/iedzivotajiem/kalendars/',
  pages:n=>'https://rezeknesnovads.lv/iedzivotajiem/kalendars/'+(n>1?'?pno='+n:''),parse:parseRezekne,maxPages:20,
  describe:parseRezekneEvent,delayMs:2000},
 // Four month grids (~35 events a month); every event page is read each run for its hour and
 // place (detail), so an exhibition seen on every day becomes one running item.
 olaine:{domain:'olaine.lv',municipality:'Olaines novads',calendar:'https://www.olaine.lv/lv/pasakumi',
  pages:olaineMonthPage,parse:parseOlaineMonth,allPages:true,maxPages:4,detail:parseOlaineEvent,group:groupRunning},
 // ~70 events in three months, 9 a page; every event page is read each run for its dates, hour and place.
 ventspils:{domain:'ventspils.lv',municipality:'Ventspils valstspilsēta',calendar:'https://www.ventspils.lv/notikumi/?view=all',
  // The list also has league games (Ventspils "Spars"), which the sports imports may bring; "Spars",
  // the home sports school, is in most of them, so only the other team tells two games apart.
  pages:n=>'https://www.ventspils.lv/notikumi/'+(n>1?'page/'+n+'/':'')+'?view=all',parse:parseVentspils,maxPages:20,detail:parseVentspilsEvent,
  detailBatch:6,sportsTwins:true,homeWords:['ventspils','ventspilts','spars'],titleTwins:true},
 // The concert hall of Ventspils: its own list has concerts the town's list leaves out. What the
 // town's list already has is not added again (titleTwins, both ways).
 koncertzale:{domain:'koncertzalelatvija.lv',municipality:'Ventspils valstspilsēta',calendar:'https://www.koncertzalelatvija.lv/lv/pasakumi',
  pages:n=>n===1?'https://www.koncertzalelatvija.lv/lv/pasakumi':null,parse:parseKoncertzale,maxPages:1,describe:parseKoncertzaleDescription,titleTwins:true},
 // One page a month with every event of the municipality; every event page is read each run for its place.
 madona:{domain:'madona.lv',municipality:'Madonas novads',calendar:'https://madona.lv/lat/pasakumi?fu=kal',
  pages:madonaMonthPage,parse:parseMadona,allPages:true,maxPages:4,detail:parseMadonaEvent},
 // Monthly lists of the municipality on lvportals.lv, found from its page there (index).
 aluksne:{domain:'lvportals.lv',municipality:'Alūksnes novads',calendar:'https://lvportals.lv/iestade/1299-aluksnes-novada-pasvaldiba',
  index:'https://lvportals.lv/iestade/1299-aluksnes-novada-pasvaldiba',indexPages:aluksneIndex,parse:parseAluksne,allPages:true,delayMs:1000,
  group:mergeOpenRuns,sportsTwins:true,homeWords:['aluksne','aluksnes','mezusili']}
};
