// Programmes of theatres, concert halls and concert organisers from their own sites: Dailes teātris, the
// National Opera, Jaunais Rīgas teātris, the Čehova theatre, the puppet theatre, VEF Kultūras pils, VSIA
// "Latvijas Koncerti", the Valmiera theatre, Ģertrūdes ielas teātris, Dirty Deal Teatro, Hanzas perons, the
// Dzintari concert hall, Rīgas cirks, Xiaomi Arēna, the Latgale concert hall GORS and the state art museums. Each parser turns one fetched page into plain items, one a performance;
// sync-stage-events writes only what is new or changed. Pure functions, tested in tests/stage-events.test.js.
//
// As with Fienta (decisions of 30.11.2026): the window is three months, the performances of one show on one
// day are one event, and sold-out ones are not shown: a new one is not added, one already shown is hidden and
// comes back when there are tickets again. Tours abroad, halls let to others and cancelled performances are
// left out.
import {dayMonth,nearTime,placeName,sameTitle,sentences,text,withoutContacts} from './city-events.js';
import {hiddenByImport,missingEvents} from './fienta.js';

export const oneLine=v=>text(v).replace(/\s+/g,' ').trim();
const plain=v=>oneLine(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const slug=v=>plain(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
export const pad=n=>String(n).padStart(2,'0');
export const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
const RIGA='Rīgas valstspilsēta';
// The audience "Ģimenēm ar bērniem" reads this label (lib/home-category-filters.js).
export const FAMILY_TAG='Pasākums bērniem';
export const SOLD_OUT=/izpārdot/i;
export const CANCELLED=/(?<!\p{L})(?:atcelt|pārcelt)(?:s|a|i|as)?(?!\p{L})/iu;

export const clocks=value=>[...oneLine(value).matchAll(/(?<!\d)(\d{1,2}):(\d{2})(?!\d)/g)].filter(m=>Number(m[1])<24).map(m=>pad(m[1])+':'+m[2]);
// "2h 45min", "1h", "1 h 15" or "50min" after 13:00 -> 15:45; nothing when the show would end after midnight.
export function endTime(start,length){
 const v=String(length||''),h=Number(v.match(/(\d+)\s*h/)?.[1]||0),m=Number(v.match(/(\d+)\s*min/)?.[1]||v.match(/\d\s*h\s*(\d{1,2})(?!\d)/)?.[1]||0);
 if(!start||!(h||m))return null;
 const end=minutes(start)+h*60+m;
 return end<1440?pad(Math.floor(end/60))+':'+pad(end%60):null;
}

const NO_PRICE={price_status:'unknown',price_text:null,price_min:null,price_max:null};
const TICKETS={...NO_PRICE,price_status:'paid'}; // tickets are sold, the list gives no amount
export const FREE={...NO_PRICE,price_status:'free',price_text:'Bezmaksas'};
function amounts(list){
 const n=list.filter(v=>v>0);
 if(!n.length)return NO_PRICE;
 const f=v=>Number.isInteger(v)?String(v):v.toFixed(2).replace('.',','),low=Math.min(...n),high=Math.max(...n);
 return {price_status:'paid',price_text:f(low)+(high>low?'–'+f(high):'')+' €',price_min:low,price_max:high>low?high:null};
}
// "18 - 43 EUR", "12,00 - 25,00 EUR", "€ 20 – 40", "15-52 €" -> "18–43 €".
export const priceRange=value=>amounts([...oneLine(value).matchAll(/\d+(?:[.,]\d{1,2})?/g)].map(m=>Number(m[0].replace(',','.'))));

// path: the page of the show, which with the day makes the import key. about: what the list itself says of
// the show, for the summary. page: whether the address is the show's own page.
export const entry=({path,dateTo,...o})=>({key:path.replace(/\/+$/,'')+(dateTo&&dateTo>o.dateFrom?'':':'+o.dateFrom),dateTo:dateTo||o.dateFrom,timeFrom:null,timeTo:null,
 category:'Teātris',tags:[],about:'',page:true,...NO_PRICE,soldOut:false,cancelled:false,municipality:null,...o});
const kindOf=title=>/koncert/i.test(title)?'Koncerts':/ekskursij/i.test(title)?'Ekskursija':'Teātris';

// dailesteatris.lv/lv/kalendars: the whole season on one page. A row has the show with its page, the hall,
// the length and the price, and a schema.org Event with the day and the hour. "Izbraukuma izrāde" in
// "Citi spēles laukumi" is a tour (Finland, Australia); "NOMAS PASĀKUMS" has no page: the hall is let. A guest
// theatre stands in the title ('VALMIERAS DRĀMAS TEĀTRA IZRĀDE "LAIPOTĀJI"'): the title is that of the show,
// as the guest's own list has it, so that the two are seen as one.
const DAILES={venue:'Dailes teātris',address:'Dailes teātris, Brīvības iela 75, Rīga'};
export function parseDailes(html){
 const items=[];
 for(const part of String(html||'').split('<div class="izrade ').slice(1)){
  const start=part.match(/"startDate":\s*"(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  const link=part.match(/<h3 class="title">\s*<a\b[^>]*href="(\/lv\/izrades\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if(!start||!link||/Izbraukuma izrāde|Citi spēles laukumi/i.test(part))continue;
  const facts=[...(part.match(/<div class="column3">([\s\S]*?)<div class="column4"/)?.[1]||'').matchAll(/<div>([\s\S]*?)<\/div>/g)].map(m=>oneLine(m[1]));
  const guest=oneLine(link[2]).match(/^([^"“”„]*TEĀTRA) (?:VIES)?IZRĀDE\s*["“„]([^"“”„]+)["“”]$/i),title=guest?guest[2]:oneLine(link[2]);
  items.push(entry({...DAILES,path:link[1],url:'https://dailesteatris.lv'+link[1],title,dateFrom:start[1],timeFrom:start[2],
   timeTo:endTime(start[2],facts.find(f=>/^(?:\d+\s*h)?\s*(?:\d+\s*min)?$/.test(f))),category:kindOf(title),
   about:guest?guest[1].toLocaleLowerCase('lv').replace(/^\p{L}/u,c=>c.toLocaleUpperCase('lv'))+' viesizrāde.':'',
   ...priceRange(facts.find(f=>/EUR|€/.test(f))),soldOut:/"availability":\s*"[^"]*SoldOut"/.test(part),cancelled:CANCELLED.test(title)}));
 }
 return items;
}

// opera.lv/lv/kalendars/<year>/<month>/0/list: one page a month (the year and month are only in the
// address). A card has the day, "19:00 – 21:10", the composer, the title, "Balets divos cēlienos" and the
// ticket button or "Izpārdots".
const OPERA={venue:'Latvijas Nacionālā opera un balets',address:'Latvijas Nacionālā opera un balets, Aspazijas bulvāris 3, Rīga'};
function operaKind(title,kind){
 if(/koncert/i.test(kind))return 'Koncerts';
 if(/balet|oper|izrād|uzvedum|cēlien/i.test(kind))return 'Izrāde';
 if(/ekskursij/i.test(title))return 'Ekskursija';
 if(/^sarunas/i.test(title))return 'Lekcija';
 return /mazul|bērn/i.test(title)?FAMILY_TAG:'Koncerts';
}
export function parseOpera(html,today,url=''){
 const ym=String(url).match(/\/kalendars\/(\d{4})\/(\d{1,2})\//);
 if(!ym)return [];
 const items=[];
 for(const part of String(html||'').split('<article data-role="calendar-block-event"').slice(1)){
  const card=part.split('</article>')[0];
  const day=card.match(/<figure>\s*(\d{1,2})\s*<\/figure>/)?.[1];
  const link=card.match(/calendar-list-entry__title">\s*<a\b[^>]*href="(\/lv\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  const title=oneLine(link?.[2]);
  if(!day||!title)continue;
  const [timeFrom=null,timeTo=null]=clocks(card.match(/<time>([\s\S]*?)<\/time>/)?.[1]);
  const author=oneLine(card.match(/calendar-list-entry__author">([\s\S]*?)<\/h3>/)?.[1]);
  const kind=oneLine(card.match(/<small>([\s\S]*?)<\/small>/)?.[1]).replace(/^Chamber Music Concert$/i,'Kamermūzikas koncerts');
  const tickets=card.split('calendar-list-entry__tickets')[1]||'';
  const category=operaKind(title,kind);
  items.push(entry({...OPERA,path:link[1],url:'https://opera.lv'+link[1],title,dateFrom:ym[1]+'-'+pad(ym[2])+'-'+pad(day),timeFrom,timeTo,category,
   tags:/ģimen|bērn/i.test(kind)?[FAMILY_TAG]:[],about:[author,kind==='Koncerts'?'':kind].filter(Boolean).map(v=>v.replace(/\.?$/,'.')).join(' '),
   ...(/biletes\.opera\.lv/.test(tickets)?TICKETS:{}),soldOut:SOLD_OUT.test(tickets),
   cancelled:CANCELLED.test(title+' '+oneLine(card.match(/calendar-list-entry__label">([\s\S]*?)<\/p>/)?.[1]))}));
 }
 return items;
}
// One request for each month from today's to the last one of the window.
export function monthly(today,windowTo,request){
 const out=[];
 for(let y=Number(today.slice(0,4)),m=Number(today.slice(5,7));y+'-'+pad(m)<=windowTo.slice(0,7);m===12?(y++,m=1):m++)out.push({month:y+'-'+pad(m),...request(y,m)});
 return out;
}

// jrt.lv/repertuars/: every coming performance on one page: "27. Dec", the hour, the show, the director,
// "Rīga, Lāčplēša iela 25, Jaunais Rīgas teātris, Jaunā zāle" and the price or "Izpārdots". A performance in
// another town ("Viesizrāde Latgales vēstniecībā GORS") links only the ticket shop: its page is that of the
// same show in Riga, or the list when there is none.
export function parseJrt(html,today){
 const items=[],shows=new Map([...String(html||'').matchAll(/<a class="url" href="(\/izrades\/[^"]+)">\s*<h3 class="title">([\s\S]*?)<\/h3>/g)].map(m=>[slug(m[2]),m[1]]));
 for(const part of String(html||'').split('<div class="row-wrapper">').slice(1)){
  const when=oneLine(part.match(/class="day_small">([^<]*)/)?.[1]).match(/^(\d{1,2})\.\s*([^\s.\d]+)/);
  const date=when?dayMonth(when[1],when[2],today):null;
  const link=part.match(/<a class="url" href="([^"]+)">([\s\S]*?)<\/a>/);
  const title=oneLine(link?.[2].match(/class="title">([\s\S]*?)<\/h3>/)?.[1]);
  if(!date||!title)continue;
  const page=/^\/izrades\//.test(link[1])?link[1]:shows.get(slug(title))||null;
  const [town,street,...rest]=oneLine(link[2].match(/class="address">([\s\S]*?)<\/p>/)?.[1]).split(',').map(v=>v.trim()).filter(Boolean);
  const tickets=part.match(/<div class="cenas">([\s\S]*?)<\/div>/)?.[1]||'';
  items.push(entry({...placeAt(town,rest.find(v=>!/zāle$/i.test(v)),street),path:page||'/viesizrades/'+slug(title),url:'https://www.jrt.lv'+(page||'/repertuars/'),
   page:Boolean(page),title,dateFrom:date,timeFrom:clocks(part.match(/class="laiks">([\s\S]*?)<\/div>/)?.[1])[0]||null,category:kindOf(title),
   ...priceRange(oneLine(tickets).match(/^[^€]*€/)?.[0]),soldOut:SOLD_OUT.test(tickets),cancelled:CANCELLED.test(title)}));
 }
 return items;
}

// mct.lv/lv/kalendars?year=Y&month=M: "5. decembrī / Sestdiena", the show, the hour, the hall and a status
// ("Izpārdota", "ATCELTS", "Pirmizrāde").
const MCT={venue:'Mihaila Čehova Rīgas Krievu teātris',address:'Mihaila Čehova Rīgas Krievu teātris, Kaļķu iela 16, Rīga'};
export function parseMct(html,today){
 const items=[];
 for(const part of String(html||'').split('<div class="repertoir-item repertoire-item-day-').slice(1)){
  const when=oneLine(part).match(/(\d{1,2})\.\s*(\p{L}+)\s*\/\s*\p{L}+diena/iu);
  const date=when?dayMonth(when[1],when[2],today):null;
  const link=part.match(/<a href="(\/lv\/izrades\/[^"]+)">([\s\S]*?)<\/a>/);
  const title=oneLine(link?.[2]);
  if(!date||!title)continue;
  const status=oneLine(part.match(/repertoir-item-status">([\s\S]*?)<\/span>/)?.[1]);
  const price=oneLine(part.match(/repertoir-item-full-price">([\s\S]*?)<\/span>/)?.[1]);
  items.push(entry({...MCT,path:link[1],url:'https://www.mct.lv'+link[1],title,dateFrom:date,
   timeFrom:clocks(part.match(/repertoir-item-full-time[^>]*>([^<]*)/)?.[1])[0]||null,category:kindOf(title),
   ...(price?priceRange(price):/repertoir-item-buy">\s*<a\b/.test(part)?TICKETS:{}),soldOut:SOLD_OUT.test(status),cancelled:CANCELLED.test(status+' '+title)}));
 }
 return items;
}

// lelluteatris.lv/lv/repertuars: a card has <time datetime="2026-12-27 11:00:00">, the show, the hall with
// the length, the recommended age ("5+") and the price or "Izpārdots".
const LELLES={venue:'Latvijas Leļļu teātris',address:'Latvijas Leļļu teātris, Krišjāņa Barona iela 16/18, Rīga'};
export function parseLelles(html){
 const items=[];
 for(const part of String(html||'').split(/<div class="performance-card\s/).slice(1)){
  const start=part.match(/<time datetime="(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/);
  const link=part.match(/<h4 class="title">\s*<a href="(\/lv\/izrades\/[^"]+)">([\s\S]*?)<\/a>/);
  const title=oneLine(link?.[2]);
  if(!start||!title)continue;
  const age=Number(part.match(/title="Ieteicamais vecums"[^>]*>\s*(\d{1,2})\+/)?.[1]||0);
  items.push(entry({...LELLES,path:link[1],url:'https://www.lelluteatris.lv'+link[1],title,dateFrom:start[1],timeFrom:start[2],
   timeTo:endTime(start[2],oneLine(part.match(/<div class="info">([\s\S]*?)<\/div>/)?.[1])),
   about:age?'Ieteicamais vecums: '+age+'+.':'',tags:age&&age<=10?[FAMILY_TAG]:[],
   ...priceRange(part.match(/class="price price-head">([\s\S]*?)<\/div>/)?.[1]),soldOut:/info-izpardots/.test(part),cancelled:CANCELLED.test(title)}));
 }
 return items;
}

// vefkp.lv/pasakumi/ asks for each month of its calendar with a request to admin-ajax.php (robots.txt allows
// it) that carries the nonce of the page. A card has the days and the kinds as data attributes,
// "Sv. 27.12.2026. 14:00", the title, the hall and a notice of its own ("ATCELTS", "IZPĀRDOTS", "IELŪGUMI IR
// BEIGUŠIES", "NOMAINĪTA UZ IZRĀDI …"). "Ar ielūgumiem" is by invitation.
const VEF={venue:'VEF Kultūras pils',address:'VEF Kultūras pils, Ropažu iela 2, Rīga'};
export function vefRequests(today,windowTo,html){
 const nonce=String(html||'').match(/php_vars\s*=\s*\{[\s\S]*?"nonce":"([0-9a-z]+)"/i)?.[1];
 return nonce?monthly(today,windowTo,(y,m)=>({url:'https://www.vefkp.lv/wp-admin/admin-ajax.php',
  init:{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'},
   body:new URLSearchParams({action:'event_days',nonce,date:m+'/1/'+y}).toString()}})):[];
}
const VEF_KINDS=[['45','Izrāde'],['44','Koncerts'],['41','Izstāde'],['314','Meistarklase'],['54','Radošās darbnīcas'],['368','Seminārs'],
 ['406','Konkurss'],['379','Konkurss'],['407','Festivāls']];
export function parseVef(input){
 let html=String(input||'');
 // The answer of the request is {"calendar":"…","archive":"the cards of the month","days":[…]}.
 if(/^\s*\{/.test(html))try{html=String(JSON.parse(html).archive||'');}catch{return [];}
 const items=[];
 const mdy=v=>{const m=String(v||'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?m[3]+'-'+m[1]+'-'+m[2]:null;};
 for(const part of html.split('<div class="loop-event"').slice(1)){
  const data=name=>part.match(new RegExp('data-'+name+'="([^"]*)"'))?.[1]||'';
  const dateFrom=mdy(data('date-from')),dateTo=mdy(data('date-to'))||dateFrom;
  const link=part.match(/href="https:\/\/www\.vefkp\.lv(\/pasakumi\/[^"]+)"/)?.[1];
  const title=oneLine(part.match(/<div class="event-title">([\s\S]*?)<\/div>/)?.[1]);
  if(!dateFrom||!link||!title)continue;
  const kinds=data('event_categories').split(/[;,]/),entries=data('entry_types').split(/[;,]/),has=(...ids)=>ids.some(id=>entries.includes(id));
  const links=oneLine(part.match(/<div class="event-links">([\s\S]*?)<\/div>/)?.[1]);
  const notice=oneLine(part.match(/<div class="event-tag tag-notice">([\s\S]*?)<\/div>/)?.[1]);
  items.push(entry({...VEF,path:link,url:'https://www.vefkp.lv'+link,title,dateFrom,dateTo,
   // The hours of an exhibition are the opening's and the closing day's, not every day's.
   timeFrom:dateTo>dateFrom?null:clocks(part.match(/<div class="event-date">([\s\S]*?)<\/div>/)?.[1])[0]||null,
   category:kinds.includes('44')&&/koncert/i.test(title)?'Koncerts':VEF_KINDS.find(([id])=>kinds.includes(id))?.[1]||(kinds.includes('261')?FAMILY_TAG:null),
   tags:kinds.includes('261')?[FAMILY_TAG]:[],
   ...(has('405','21')||/bez maksas/i.test(links)?FREE:has('22')?{price_text:'Ar ielūgumiem'}:has('404','49')?TICKETS:{}),
   soldOut:/izpārdot|beigušies/i.test(notice+' '+links),cancelled:CANCELLED.test(notice+' '+title)||/nomainīt/i.test(notice)}));
 }
 return items;
}

// latvijaskoncerti.lv/lv/kalendars/: every coming concert on one page: "27. Jan 2027", "19:00" or "11:00
// 13:00" (two concerts), "Rīgā, Rīgas Kongresu namā" and "€ 25 – 55". A concert of a season ticket stands
// twice, once without a price.
// Words placeName does not know. They are kept here: the places of Alūksne's list are part of its import keys,
// so a new word in the shared dictionary would bring its events in a second time.
const PLACE_WORDS={koncertzālē:'koncertzāle',aulā:'aula',vēstniecībā:'vēstniecība',dārzā:'dārzs'};
const concertPlace=v=>placeName(v.replace(/(?<!\p{L})(?:koncertzālē|aulā|vēstniecībā|dārzā)(?!\p{L})/gu,w=>PLACE_WORDS[w]));
export function parseKoncerti(html,today){
 const items=[];
 for(const part of String(html||'').split('<div class="calendar-list__item">').slice(1)){
  const of=name=>oneLine(part.match(new RegExp('class="'+name+'">([\\s\\S]*?)</div>'))?.[1]);
  const when=of('calendar-teaser-date__fulldate').match(/^(\d{1,2})\.\s*([^\s.\d]+)\s*(\d{4})?/);
  const near=when?dayMonth(when[1],when[2],today):null;
  const dateFrom=near&&when[3]?when[3]+near.slice(4):near;
  const link=part.match(/calendar-teaser-data__title">\s*<a href="(\/lv\/[^"]+)">([\s\S]*?)<\/a>/);
  const title=oneLine(link?.[2]);
  if(!dateFrom||!title)continue;
  const [town,...rest]=(of('calendar-teaser-data__place')||of('calendar-teaser-date__place')).split(',').map(v=>v.trim()).filter(Boolean);
  const tickets=oneLine(part.split('class="calendar-teaser-reservation"')[1]),hours=[...new Set(clocks(of('calendar-teaser-date__time')))];
  for(const timeFrom of hours.length?hours:[null]){
   const item=entry({...placeAt(town,concertPlace(rest.join(', '))),path:link[1],url:'https://latvijaskoncerti.lv'+link[1],title,dateFrom,timeFrom,
    category:'Koncerts',tags:/bērn|maziņ/i.test(of('calendar-teaser-data__tag')+' '+title)?[FAMILY_TAG]:[],
    ...priceRange(tickets.match(/€\s*\d[\d.,]*(?:\s*[–-]\s*\d[\d.,]*)?/)?.[0]),soldOut:SOLD_OUT.test(tickets),cancelled:CANCELLED.test(title)});
   const twin=items.findIndex(i=>i.dateFrom===dateFrom&&i.timeFrom===timeFrom&&i.venue===item.venue&&sameTitle(i.title,title));
   if(twin<0)items.push(item);else if(!items[twin].price_text&&item.price_text)items[twin]=item;
  }
 }
 return items;
}

// valmierasteatris.lv/kalendars/: the whole season on one page, a card a performance: the hour, the show, the
// hall as a badge, the length and "Biļetes: EUR 25/ 30". Which are sold out the page asks for apart: numbers
// of tickets left by the id of the ticket shop, {"179817":0,"179990":26}. A tour carries the badge "Izbraukuma
// izrāde" and a note with the place; the note "LIEPĀJAS TEĀTRA VIESIZRĀDE" is of a guest at home.
const VALMIERA='https://valmierasteatris.lv',VALMIERA_MUNICIPALITY='Valmieras novads';
const VALMIERA_HOUSE={venue:'Valmieras teātris',address:'Valmieras teātris, Lāčplēša iela 4, Valmiera',municipality:VALMIERA_MUNICIPALITY};
const KURTUVE={...VALMIERA_HOUSE,venue:'Valmieras teātra “Kurtuve”',address:'Valmieras teātra “Kurtuve”, Rīgas iela 25A, Valmiera'};
const TOURS=[[/dailes teātr/i,['Rīga','Dailes teātris','Brīvības iela 75']],[/gorā?s?(?!\p{L})/iu,['Rēzekne','Latgales vēstniecība GORS','Pils iela 4']],
 [/zirgu past/i,['Rīga','LKA teātra māja “Zirgu pasts”','Dzirnavu iela 46']]];
export function valmieraRequests(today,windowTo,left){
 try{const seats=JSON.parse(left);return seats&&Object.keys(seats).length?[{url:VALMIERA+'/kalendars/',extra:seats}]:[];}catch{return [];}
}
export function parseValmiera(html,today,url,seats={}){
 const items=[];
 // A day begins with its heading "Svētdiena, 27. decembris"; the month and the year stand on the cards.
 for(const section of String(html||'').split('<h4 class="section-title').slice(1))for(const part of section.split(/<div\s+data-hall-condition="/).slice(1)){
  const day=oneLine(section.match(/^[^>]*>([^<]*)/)?.[1]).match(/,\s*(\d{1,2})\./)?.[1],of=name=>part.match(new RegExp('data-'+name+'="(\\d+)"'))?.[1];
  const link=part.match(/<a href="https:\/\/(?:www\.)?valmierasteatris\.lv(\/izrade\/[^"]+)" class="event-title[^"]*">([\s\S]*?)<\/a>/),full=oneLine(link?.[2]);
  if(!day||!of('month')||!of('year')||!full)continue;
  const note=[...part.matchAll(/class="info-field-text">([\s\S]*?)<\/span>/g)].map(m=>oneLine(m[1])).join(' '),hall=oneLine(part.match(/hall-badge">([\s\S]*?)<\/div>/)?.[1]);
  const away=/type-badge">\s*Izbraukuma/i.test(part)||/^viesizrāde/i.test(note),tour=away?TOURS.find(([word])=>word.test(note)):null;
  const place=tour?placeAt(...tour[1]):away?placeAt(null,note||null):/kurtuve/i.test(hall)?KURTUVE:VALMIERA_HOUSE;
  // "Teātra gada balva 2026 KAZA KOŽ ZIRGAM PAPĒDĪ": the evening of the theatre's award.
  const evening=full.match(/^(Teātra gada balva \d{4})\s+(?=\S)/)?.[1],title=evening?full.slice(evening.length).trim():full;
  const price=[...part.matchAll(/class="single-event-row">([\s\S]*?)<\/div>/g)].map(m=>oneLine(m[1])).find(r=>/^Biļetes/i.test(r));
  const timeFrom=clocks(part.match(/class="event-time">([^<]*)/)?.[1])[0]||null;
  items.push(entry({...place,path:link[1],url:VALMIERA+link[1],title,dateFrom:of('year')+'-'+pad(of('month'))+'-'+pad(day),timeFrom,
   timeTo:endTime(timeFrom,oneLine(part.match(/class="event-duration">([^<]*)/)?.[1])),category:kindOf(title),about:evening?evening+'.':'',
   ...priceRange(price?.replace(/,\s*(?:bērn|skol)[\s\S]*$/i,'')),soldOut:seats[of('external-id')]===0,cancelled:CANCELLED.test(title+' '+note)}));
 }
 return items;
}

// git.lv/lv/events/program: a row has the day and the hour, the show (its age in brackets: "SIRDSLIETAS (3+)"),
// a line about it, the address, the price and a button. "Pirkt biļeti" leads to a page of the performance
// itself; "Vairāk", on the shows for children, straight to the ticket shop.
const GERTRUDE={venue:'Ģertrūdes ielas teātris',address:'Ģertrūdes ielas teātris, Ģertrūdes iela 101A, Rīga'};
export function parseGertrude(html){
 const items=[];
 for(const part of String(html||'').replace(/<!--[\s\S]*?-->/g,'').split(/<div class="row[^"]*\bevents-row\b/).slice(1)){
  const link=part.match(/href="(\/lv\/events\/view\/\d+)"/)?.[1],d=part.match(/<span>(\d{2})\/(\d{2})\/(\d{4})<\/span>/);
  const full=oneLine(part.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1]);
  if(!d||!full)continue;
  const age=Number(full.match(/\(\+?(\d{1,2})\+?\)/)?.[1]||0),bare=full.replace(/\s*\(\+?\d{1,2}\+?\)/,'').trim();
  // Without a page of its own there is no text to take the spelling of a title in capitals from.
  const title=!link&&/^\p{Lu}{5,}$/u.test(bare)?bare[0]+bare.slice(1).toLocaleLowerCase('lv'):bare;
  const about=oneLine(part.match(/visible-description-div">([\s\S]*?)<\/div>/)?.[1]),facts=oneLine(part.split('event-last-row')[1]);
  const place=facts.split(/Biļetes cena|Pirkt|Vairāk/)[0].replace(/^">\s*/,'').trim();
  items.push(entry({...(!place||/ģertrūdes iela 101/i.test(place)?GERTRUDE:placeAt('Rīga',place)),path:link||'/izrades/'+slug(title),
   url:'https://git.lv'+(link||'/lv/events/program'),page:Boolean(link),title,dateFrom:d[3]+'-'+d[2]+'-'+d[1],timeFrom:clocks(part)[0]||null,category:/koncert/i.test(title+' '+about)?'Koncerts':'Teātris',
   about:age?'Ieteicamais vecums: '+age+'+.':'',tags:(age&&age<=10)||/ģimen|bērn/i.test(about)?[FAMILY_TAG]:[],
   ...priceRange(facts.match(/Biļetes cena:\s*([\d.,\s–-]+)€/)?.[1]),soldOut:SOLD_OUT.test(facts),cancelled:CANCELLED.test(title)||/^atcelt/i.test(about)}));
 }
 return items;
}

// dirtydealteatro.lv/lv/repertuars?y=2027&m=01: one page a month. Each performance stands twice, for phones
// and for wide screens; the wide one is read. Badges: "Izrāde bērniem", an age, "PĒDĒJO REIZI".
const DIRTY={venue:'Dirty Deal Teatro',address:'Dirty Deal Teatro, Talsu iela 1, Rīga'};
export function parseDirty(html,today){
 const items=[];
 for(const part of String(html||'').split('<div class="d-none seanss').slice(1)){
  const row=part.split('d-lg-none')[0];
  const when=oneLine(row.match(/<time>\s*<strong>([\s\S]*?)<\/strong>/)?.[1]).match(/^(\d{1,2})\.\s*(\p{L}+)/u);
  const date=when?dayMonth(when[1],when[2],today):null,link=row.match(/<a class="title" href="(\/lv\/[^"]+)">([\s\S]*?)<\/a>/),title=oneLine(link?.[2]);
  if(!date||!title)continue;
  const badges=[...row.matchAll(/<li class="[^"]*">([\s\S]*?)<\/li>/g)].map(m=>oneLine(m[1])),age=Number(badges.join(' ').match(/(\d{1,2})\s*\+/)?.[1]||0);
  const timeFrom=clocks(row.split('</strong>')[1])[0]||null,bottom=oneLine(row.split('class="price')[1]);
  items.push(entry({...DIRTY,path:link[1],url:'https://dirtydealteatro.lv'+link[1],title,dateFrom:date,timeFrom,
   timeTo:endTime(timeFrom,oneLine(row.match(/class="seanss-length">([^<]*)/)?.[1])),category:kindOf(title),
   about:age?'Ieteicamais vecums: '+age+'+.':'',tags:/class="kids"/.test(row)?[FAMILY_TAG]:[],
   ...priceRange(row.match(/class="price[^"]*">[\s\S]*?<span>([\s\S]*?)<\/span>/)?.[1]),soldOut:SOLD_OUT.test(bottom),cancelled:CANCELLED.test(badges.join(' ')+' '+title)}));
 }
 return items;
}

// hanzasperons.lv/visi-pasakumi/: every day of years as a <div> with attributes; most are "Slēgts pasākums".
// The list gives the hour the doors open, not the start.
const HANZA={venue:'Hanzas perons',address:'Hanzas perons, Hanzas iela 18, Rīga'};
const HANZA_KINDS=[[/sovs/,'Balle'],[/teatra-izrade|dejas-izrade/,'Izrāde'],[/izstade/,'Izstāde'],[/konference/,'Konference'],[/koncerts|concert|music/,'Koncerts'],[/festiv/,'Festivāls']];
export function parseHanza(html){
 const items=new Map();
 for(const m of String(html||'').matchAll(/<div class="qcc-day-event" ([^>]*)>/g)){
  const of=name=>oneLine(m[1].match(new RegExp('(?:^|\\s)'+name+'="([^"]*)"'))?.[1]),kinds=of('category');
  const d=of('data-timestamp').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),path=of('link').match(/^https:\/\/hanzasperons\.lv(\/event\/[^?#]+)/)?.[1],title=oneLine(of('title')).replace(/\.?\s+(?:Koncerts\s+)?Hanzas peronā$/i,'');
  if(!d||!path||!title||/slēgts pasākums/i.test(title)||/slegts-pasakums/.test(kinds))continue;
  const price=of('price').replace(/^Cena:\s*/i,''),doors=clocks(of('entrance').replace(/(\d)\.(\d{2})/,'$1:$2'))[0]||null;
  const item=entry({...HANZA,path,url:'https://hanzasperons.lv'+path,title,dateFrom:d[1]+'-'+pad(d[2])+'-'+pad(d[3]),timeFrom:doors,category:HANZA_KINDS.find(([k])=>k.test(kinds))?.[1]||null,
   about:doors?'Norādīts laiks, no kura ver durvis.':'',tags:/berni-gimene/.test(kinds)?[FAMILY_TAG]:[],
   ...(/bez maksas/i.test(price)?FREE:from(priceRange(price),/(?:^|\s)no(?:\s|:)/i.test(price))),soldOut:SOLD_OUT.test(price+' '+title),cancelled:CANCELLED.test(title)});
  if(!items.has(item.key))items.set(item.key,item);
 }
 return [...items.values()];
}
// "no 25 EUR": the lowest price only.
export const from=(price,least)=>least&&price.price_text?{...price,price_text:'no '+price.price_text}:price;

// The Events Calendar (WordPress) gives its events as JSON: /wp-json/tribe/events/v1/events. Dzintari enters
// each concert in Latvian and in English (categories LV and ENG), and season tickets as events; the ends of
// its events are filled in at random and are not taken.
const DZINTARI={venue:'Dzintaru koncertzāle',address:'Dzintaru koncertzāle, Turaidas iela 1, Jūrmala',municipality:'Jūrmalas valstspilsēta'};
export const tribeUrl=(site,today,windowTo)=>site+'/wp-json/tribe/events/v1/events?per_page=50&start_date='+today+'&end_date='+windowTo;
export function tribeNext(body){
 try{return JSON.parse(body).next_rest_url||null;}catch{return null;}
}
export function parseDzintari(body){
 let events=[];
 try{events=JSON.parse(body).events||[];}catch{return [];}
 const items=[];
 for(const e of events){
  const kinds=(e.categories||[]).map(c=>oneLine(c.name)),title=oneLine(e.title),start=String(e.start_date||'').match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/);
  const path=String(e.url||'').match(/^https:\/\/(?:www\.)?dzintarukoncertzale\.lv(\/event\/[^?#]+)/)?.[1];
  if(!start||!path||!title||!kinds.includes('LV')||/abonement/i.test(title))continue;
  const words=paragraphs(e.description),children=/mazaj|bērn|skol/i.test(kinds.join(' ')+' '+title);
  items.push(entry({...DZINTARI,path,url:'https://dzintarukoncertzale.lv'+path,title,dateFrom:start[1],timeFrom:e.all_day?null:start[2],
   category:/koncert|festivāl|mūzika|dziesm|jazz/i.test(kinds.join(' ')+' '+title)?'Koncerts':/(?<!\p{L})(?:izrād|monoizrād|luga|mūzikl)/iu.test(words.slice(0,4).join(' '))?'Izrāde':'Koncerts',
   tags:children?[FAMILY_TAG]:[],page:false,about:shorten(words.filter(p=>/[.!?…”"»)]$/.test(p)&&!/^\W*(?:Mākslinieki|Piedalās|Programmā:|Koncerta ilgums|Izrādes ilgums)/i.test(p)),300),
   ...(e.cost?priceRange(e.cost):e.website?TICKETS:{}),soldOut:SOLD_OUT.test(title+' '+(e.cost||'')),cancelled:CANCELLED.test(title)||/cancel|postpone/i.test(e.status||'')}));
 }
 return items;
}

// cirks.lv/kalendars/: a block a performance with the day, "18.30", the show, its first lines and a ticket
// button. The page of one show stands now under /biletes/, now under /jaunumi/: only its last part is the key.
const CIRCUS={venue:'Rīgas cirks',address:'Rīgas cirks, Merķeļa iela 4, Rīga'};
export function parseCirks(html){
 const items=[];
 for(const part of String(html||'').split('<!--single instance START -->').slice(1)){
  const date=part.match(/data-from="(\d{4}-\d{2}-\d{2})"/)?.[1],to=part.match(/data-to="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const link=part.match(/<h2>\s*<a href="https:\/\/cirks\.lv(\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/),title=oneLine(link?.[2]);
  if(!date||!title)continue;
  const words=paragraphs(part.split('</h2>')[1]),tickets=oneLine(part.match(/class="buy-tickets-wrapper[^>]*>([\s\S]*?)<\/div>/)?.[1]);
  items.push(entry({...CIRCUS,path:'/izrades/'+link[1].replace(/\/+$/,'').split('/').pop(),url:'https://cirks.lv'+link[1],title,dateFrom:date,dateTo:to,
   timeFrom:clocks(oneLine(part.match(/class='time'>([^<]*)/)?.[1]).replace('.',':'))[0]||null,category:'Cirks',
   tags:/ģimen|bērn/i.test(title+' '+words.join(' '))?[FAMILY_TAG]:[],page:false,about:shorten(words,300),...(/biļetes/i.test(tickets)?TICKETS:{}),
   soldOut:SOLD_OUT.test(tickets+' '+title),cancelled:CANCELLED.test(title)}));
 }
 return items;
}

// xiaomi-arena.com/lv: cards of all coming events with the day only; the hours stand on the page of each
// (arenaDetail). Every card holds the words "Atcelts" and "Pārcelts": the class of the card (atcelts,
// parcelts) says which of them shows.
const ARENA={venue:'Xiaomi Arēna',address:'Xiaomi Arēna, Skanstes iela 21, Rīga'};
export function parseArena(html,today){
 const items=[];
 for(const m of String(html||'').matchAll(/<article class="([^"]*)">([\s\S]*?)<\/article>/g)){
  const link=m[2].match(/class="event_href" href="https:\/\/xiaomi-arena\.com(\/pasakums\/[^"]+)"/)?.[1],title=oneLine(m[2].match(/<h3 class="entry-title">([\s\S]*?)<\/h3>/)?.[1]);
  const [when,kind='']=oneLine(m[2].match(/<div class="date[^"]*">([\s\S]*?)<\/div>/)?.[1]).split(/•|&bull;/).map(v=>v.trim()),d=when.match(/(\d{1,2})\.\s*(\p{L}+),\s*(\d{4})/u);
  const near=d?dayMonth(d[1],d[2],today):null;
  if(!link||!title||!near)continue;
  const tickets=oneLine(m[2].match(/<a [^>]*class="buy-ticket[^>]*>([\s\S]*?)<\/a>/)?.[1]);
  items.push(entry({...ARENA,path:link,url:'https://xiaomi-arena.com'+link,title,dateFrom:d[3]+near.slice(4),category:/sport/i.test(kind)?'Sports':/balet/i.test(title)?'Izrāde':/mūzik/i.test(kind)?'Koncerts':'Izklaide',
   ...(tickets?TICKETS:{}),soldOut:SOLD_OUT.test(tickets),cancelled:/(?:^|\s)(?:atcelts|parcelts)(?:\s|$)/.test(m[1])||CANCELLED.test(title)}));
 }
 return items;
}
const ARENA_SPORTS=[[/basketbol|rīgas zeļļi|fiba/i,'Basketbols'],[/florbol/i,'Florbols'],[/hokej/i,'Hokejs'],[/volejbol/i,'Volejbols'],[/handbol/i,'Handbols'],[/futbol/i,'Futbols']];
export function arenaDetail(item,html){
 const cell=name=>clocks(String(html||'').match(new RegExp('<td>\\s*'+name+':?\\s*</td>\\s*<td>([^<]*)','i'))?.[1])[0]||null;
 const doors=cell('Ieeja no'),start=cell('Sākums')||doors,end=cell('Beigas'),words=paragraphs(between(html,/class="contents"/,/class="footer_details"/));
 if(!start&&!words.length)return null;
 return {...item,page:false,timeFrom:start,timeTo:start&&end&&minutes(end)>minutes(start)?end:null,about:shorten(words,300),
  category:item.category==='Sports'?ARENA_SPORTS.find(([word])=>word.test(item.title))?.[1]||ARENA_SPORTS.find(([word])=>word.test(words.join(' ')))?.[1]||'Sports':item.category};
}

// latgalesgors.lv/lv/notikumi: ten events a page, with the first lines of the text and "05. Feb", "19:00,
// piektdiena": the day of the week says the year. The titles are in capitals with what it is after them:
// "KRITIENS AUGŠUP. Jaunā Rīgas teātra viesizrāde" is the show "Kritiens augšup", as the theatre has it.
const GORS='https://latgalesgors.lv';
const GORS_KINDS=[[/sporta dej|čempionāt/i,'Sports'],[/koncert|dziesm|mūzik|orķestr|(?<!\p{L})trio(?!\p{L})/iu,'Koncerts'],[/oper[aā](?!\p{L})|operet|balet|ballet|kabarē/iu,'Izrāde'],
 [/izrād|teātr/i,'Teātris'],[/(?<!\p{L})balle(?!\p{L})/iu,'Balle'],[/šovs|komēdij/i,'Izklaide']];
const WEEKDAYS=['svetdiena','pirmdiena','otrdiena','tresdiena','ceturtdiena','piektdiena','sestdiena'];
export function parseGors(html,today){
 const items=[],list=String(html||'').split(/view-id-events view-display-id-page/)[1]||'';
 for(const part of list.split(/<div class="wrapper">/).slice(1)){
  const link=part.match(/^\s*<a href="(\/lv\/[^"]+)">([\s\S]*?)<\/a>/),full=oneLine(link?.[2]);
  const near=dayMonth(oneLine(part.match(/<span class="event-block-date">([^<]*)/)?.[1]).replace('.',''),oneLine(part.match(/event-block-month">([^<]*)/)?.[1]),today);
  const time=oneLine(part.match(/<span class="event-block-time">([^<]*)/)?.[1]);
  if(!full||!near)continue;
  const day=WEEKDAYS.indexOf(plain(time.split(',')[1]));
  const date=[0,1].map(n=>Number(near.slice(0,4))+n+near.slice(4)).find(d=>new Date(d+'T12:00:00Z').getUTCDay()===day)||near;
  const lead=oneLine(part.match(/<div class="field-body">([\s\S]*?)<\/div>/)?.[1]).replace(/\u200b/g,'');
  const guest=full.match(/^(.+)\.\s+((?:[^.]*\s)?teātra (?:vies)?izrāde)$/iu),named=guest?guest[1]:full,buttons=oneLine(part.split('</div>').slice(1).join(' '));
  const kind=v=>GORS_KINDS.find(([word])=>word.test(v))?.[1];
  items.push(entry({...placeAt('Rēzekne','Latgales vēstniecība GORS','Pils iela 4'),path:link[1],url:GORS+link[1],title:spelledTitle(named,lead),dateFrom:date,timeFrom:clocks(time)[0]||null,
   category:guest?'Teātris':kind(full)||kind(lead)||null,tags:/(?<!\p{L})(?:bērn|ģimen|lācēn)/iu.test(full+' '+lead)?[FAMILY_TAG]:[],page:false,
   about:shorten([guest&&!/^teātra/i.test(guest[2])?guest[2]+'.':'',lead].filter(Boolean),300),...(/Iegādāties biļeti/i.test(buttons)?TICKETS:{}),
   soldOut:SOLD_OUT.test(buttons),cancelled:CANCELLED.test(full)||CANCELLED.test(buttons)}));
 }
 return items;
}
export const gorsNext=body=>{const path=String(body||'').match(/<li class="next"><a href="(\/lv\/notikumi\?page=\d+)"/)?.[1];return path?GORS+path:null;};

// lnmm.gov.lv/pasakumi: the Latvian National Museum of Art and its other houses, six events a page
// ("26.12.2026.", "11.30", the house, "Es un māksla I (bērniem): Ziemas pasaka"). The page of an event has
// its text and a table: the length, the fee ("9,00 EUR pieaugušajiem"), whether one has to sign up.
const LNMM='https://lnmm.gov.lv';
const HOUSES={'latvijas-nacionalais-makslas-muzejs':['Latvijas Nacionālais mākslas muzejs','Jaņa Rozentāla laukums 1'],'makslas-muzejs-rigas-birza':['Mākslas muzejs RĪGAS BIRŽA','Doma laukums 6'],
 'dekorativas-makslas-un-dizaina-muzejs':['Dekoratīvās mākslas un dizaina muzejs','Skārņu iela 10'],'romana-sutas-un-aleksandras-belcovas-muzejs':['Romana Sutas un Aleksandras Beļcovas muzejs','Elizabetes iela 57A'],
 'muzeju-kratuve-un-skulpturu-mezs':['Muzeju krātuve un SKULPTŪRU MEŽS','Pulka iela 8'],'makslas-muzejs-arsenals':['Mākslas muzejs ARSENĀLS','Torņa iela 1']};
const LNMM_KINDS=[[/koncert/i,'Koncerts'],[/performanc/i,'Izrāde'],[/ekskursij/i,'Ekskursija'],[/es un māksla|darbnīc|nodarbīb/i,'Radošās darbnīcas'],[/sarunas|lekcij|senioru rīts/i,'Lekcija']];
export function parseLnmm(html){
 const items=[];
 for(const part of String(html||'').split('<div class="col-12 col-md-6 item">').slice(1)){
  const when=oneLine(part.match(/<div class="datetime">([\s\S]*?)<\/div>/)?.[1]),d=[...when.matchAll(/(\d{2})\.(\d{2})\.(\d{4})/g)].map(m=>m[3]+'-'+m[2]+'-'+m[1]);
  const link=part.match(/<h2>\s*<a href="(\/([^/"]+)\/pasakumi\/[^"]+)">([\s\S]*?)<\/a>/),title=oneLine(link?.[3]);
  if(!d.length||!title)continue;
  const name=oneLine(part.match(/class="museums">([\s\S]*?)<\/a>/)?.[1]),house=HOUSES[link[2]]||Object.values(HOUSES).find(h=>sameLetters(h[0],name));
  items.push(entry({...placeAt('Rīga',house?.[0]||name,house?.[1]),path:link[1],url:LNMM+link[1],title,dateFrom:d[0],dateTo:d[1],
   timeFrom:clocks(when.replace(/\d{2}\.\d{2}\.\d{4}\.?/g,' ').replace(/(\d{1,2})\.(\d{2})/g,'$1:$2'))[0]||null,category:LNMM_KINDS.find(([word])=>word.test(title))?.[1]||(/\/darbnicas\//.test(link[1])?'Radošās darbnīcas':'Kultūra un māksla'),
   tags:/bērn|ģimen|no \d{1,2} gad/i.test(title)?[FAMILY_TAG]:[],soldOut:SOLD_OUT.test(title),cancelled:CANCELLED.test(title)}));
 }
 return items;
}
export const lnmmNext=body=>{const query=String(body||'').match(/href="(\?action=load_events[^"]+)"/)?.[1];return query?LNMM+'/pasakumi'+query.replace(/&amp;/g,'&'):null;};
const lnmmFacts=html=>new Map([...String(html||'').matchAll(/<h2>([^<]+)<\/h2>\s*<div class="content">([\s\S]*?)<\/div>/g)].map(m=>[plain(m[1]),oneLine(m[2])]));
export function describeLnmm(html,max=300){
 const facts=lnmmFacts(html),length=facts.get('norises ilgums'),sign=facts.get('pieteiksanas')||'';
 const notes=[/^\d+(?:\s*[–-]\s*\d+)? (?:minūt|stund)\p{L}*$/u.test(length||'')?'Ilgums: '+length+'.':'',/nepieciešam|obligāt|jāpiesak/i.test(sign)&&!/nav nepieciešam/i.test(sign)?'Iepriekš jāpiesakās.':''].filter(Boolean).join(' ');
 return [shorten([oneLine(String(html||'').match(/<p class="intro">([\s\S]*?)<\/p>/)?.[1])].filter(Boolean),max-notes.length-1),notes].filter(Boolean).join(' ');
}
// The fee, read once with the text. "Gada kartes īpašniekiem … bez maksas" is not a free event.
export function priceLnmm(html){
 const fee=lnmmFacts(html).get('dalibas maksa')||'';
 if(/^(?:(?:dalība|ieeja|pasākums)\s+(?:ir\s+)?)?(?:bez maksas|bezmaksas)/i.test(fee))return FREE;
 const sums=[...fee.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:EUR|€|eiro)/gi)].map(m=>Number(m[1].replace(',','.')));
 return sums.length?amounts(sums):/biļet|cenrād/i.test(fee)?TICKETS:NO_PRICE;
}

// Towns as the lists name them ("Rīgā", "Rēzekne"), with the municipality the map knows.
const TOWNS=[['Rīga','Rīgā',RIGA],['Rēzekne','Rēzeknē','Rēzeknes valstspilsēta'],['Liepāja','Liepājā','Liepājas valstspilsēta'],
 ['Ventspils','Ventspilī','Ventspils valstspilsēta'],['Daugavpils','Daugavpilī','Daugavpils valstspilsēta'],['Jelgava','Jelgavā','Jelgavas valstspilsēta'],
 ['Jūrmala','Jūrmalā','Jūrmalas valstspilsēta'],['Valmiera','Valmierā','Valmieras novads'],['Cēsis','Cēsīs','Cēsu novads'],['Sigulda','Siguldā','Siguldas novads'],
 ['Ogre','Ogrē','Ogres novads'],['Kuldīga','Kuldīgā','Kuldīgas novads'],['Rundāle','Rundālē','Bauskas novads'],['Bauska','Bauskā','Bauskas novads'],
 ['Madona','Madonā','Madonas novads'],['Talsi','Talsos','Talsu novads'],['Tukums','Tukumā','Tukuma novads'],['Saldus','Saldū','Saldus novads'],
 ['Gulbene','Gulbenē','Gulbenes novads'],['Smiltene','Smiltenē','Smiltenes novads'],['Limbaži','Limbažos','Limbažu novads'],['Jēkabpils','Jēkabpilī','Jēkabpils novads']];
// Street addresses of the places the lists give only by name: the map finds the point in the State Address
// Register by them (checked 25.12.2026).
const PLACES={'Rīgas Kongresu nams':'Krišjāņa Valdemāra iela 5','LU Lielā aula':'Raiņa bulvāris 19','Sv. Jāņa baznīca':'Jāņa iela 7',
 'Mūzikas nams “Daile”':'Krišjāņa Barona iela 31','Lutera (Torņakalna) baznīca':'Torņakalna iela 3','Spīķeru koncertzāle':'Ģenerāļa Radziņa krastmala 3',
 'Latgales vēstniecība GORS':'Pils iela 4'};
// elsewhere: a town that is not on the list, perhaps abroad: its municipality is left for the review.
export function placeAt(town,name,street=null){
 const known=TOWNS.find(t=>t[0]===town||t[1]===town),at=known?known[0]:town||null;
 const venue=name||(at==='Rēzekne'&&street==='Pils iela 4'?'Latgales vēstniecība GORS':null)||[street,at].filter(Boolean).join(', ')||null;
 const address=[...new Set([venue,street||PLACES[venue],at].filter(Boolean))].join(', ');
 return {venue,address:address||null,municipality:known?known[2]:null,elsewhere:!known};
}

// The text of a show's page as a short summary (with a link to the page): whole sentences, without credits,
// headings, contacts and the quotation (of the book or of a review) many Dailes pages begin with.
export const paragraphs=html=>[...String(html||'').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>oneLine(m[1])).filter(Boolean);
export function between(html,from,to){
 const s=String(html||'').replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi,' '),a=s.search(from);
 if(a<0)return '';
 const rest=s.slice(a),b=rest.slice(1).search(to);
 return b<0?rest:rest.slice(0,b+1);
}
const upper=v=>v===v.toLocaleUpperCase('lv')&&v!==v.toLocaleLowerCase('lv');
const CREDITS=/^(?:Pirmizrāde|Ilgums|Izrādes ilgums|Izrāde notiek|Novērtē|Producents|Līdzproducent|Izpildproducent|Atbalsta|Biļe)|Spēlmaņu nakt/i;
const QUOTATION=/^(?:"[^"]{60,}"|[“„«][\s\S]{60,}[”»“])\s*(?:\([^)]*\)\.?|[–—-][^.]{3,80}\.?)?$/;
const SIGNATURE=/^.{3,90}(?:\d{4}\.?|[”"»])$/;
function cut(value,max){
 let out='';
 for(const part of sentences(value)){
  if((out+' '+part).trim().length>max)break;
  out=(out+' '+part).trim();
 }
 if(value.length<=max)return value;
 return out.length>=max/2?out:value.slice(0,max).replace(/\s+\S*$/,'').replace(/[\s,;:–—-]+$/,'')+'…';
}
export function shorten(paragraphs,max){
 const kept=[];
 let quoted=false;
 for(const p of paragraphs){
  if(QUOTATION.test(p)){quoted=true;continue;}
  if(/^\/.{3,90}\/$/.test(p)){kept.pop();continue;} // "/Eiripīds, Mēdeja/" under the lines quoted
  const signed=quoted&&SIGNATURE.test(p);
  quoted=false;
  if(!signed&&!CREDITS.test(p)&&!upper(p))kept.push(/[.!?…:”"»)]$/.test(p)?p:p+'.');
 }
 return cut(withoutContacts(kept.join(' ')),max);
}
const summary=(html,from,to,max)=>shorten(paragraphs(between(html,from,to)),max);
// "Iesakām no 10 gadu vecuma" and the language of the show stand under the text of a Dailes page.
export function describeDailes(html,max=300){
 const notes=[...between(html,/class="restriction"/,/<\/ul>/).matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m=>oneLine(m[1])).filter(v=>/vecum|valod/i.test(v)).map(v=>v.replace(/\.?$/,'.')).join(' ');
 return [summary(html,/class="main-title"/,/class="readmore|class="restriction"/,max-notes.length-1),notes].filter(Boolean).join(' ');
}
// The text of an opera page stands whole in its og:description, its paragraphs apart by empty lines; a page
// without a text has the site's own name there.
export const describeOpera=(html,max=300)=>shorten((String(html||'').match(/property="og:description" content="([^"]*)"/)?.[1]||'').split(/\n\s*\n/).map(oneLine).filter(p=>!/oficiālā mājas\s?lapa/i.test(p)),max);
export const describeJrt=(html,max=300)=>summary(html,/<div class="readable">/,/split-content-container/,max);
export const describeMct=(html,max=300)=>summary(html,/production-title"/,/Izvēlēties datumu|Radošā komanda/,max);
export const describeLelles=(html,max=300)=>summary(html,/Par izrādi\s*<\/h2>/,/btn-outline-secondary|<\/section>/,max);
export const describeVef=(html,max=300)=>summary(html,/class="article-content"/,/class="notice"|class="article-menu"/,max);
export const describeKoncerti=(html,max=300)=>summary(html,/class="node__title"/,/<h3>\s*Programma|<\/article>/,max);
export const describeValmiera=(html,max=300)=>summary(html,/Par izrādi\s*<\/h2>/,/id="performance-artists"|<h2/,max);
export const describeGertrude=(html,max=300)=>summary(html,/>Apraksts<\/h3>/,/collapse-container-header|class="footer|<footer/,max);
export const describeDirty=(html,max=300)=>summary(html,/class="card-footer"/,/Tuvākās izrādes|Radošā komanda|<\/section>\s*<section[^>]*id=/,max);
export const describeHanza=(html,max=300)=>shorten(paragraphs(between(html,/class="ct-span oxy-stock-content-styles"/,/<footer|id="[^"]*footer/)).filter(p=>!/nopērkamas|Vairāk informācijas drīzumā|biļešu cena|partnerībā|^Ieeja pasākumā|^Pirmās \d+/i.test(p)),max);
// The summary of an item: what the list says of it, then the text of its page (html null: no such page).
export function aboutShow(site,item,html){
 return [item.about,html?site.describe(html,300-item.about.length-1):''].filter(Boolean).join(' ')||null;
}

// Theatres write their titles in capitals. The page of the show spells the same words in its text, so the
// title takes that spelling ("PUSNAKTS ŠOVS AR JŪDU ISKARIOTU" -> "Pusnakts šovs ar Jūdu Iskariotu"); a part
// whose words the text does not have stays as it is.
export function spelledTitle(title,html){
 const spellings=new Map();
 for(const m of oneLine(html).matchAll(/\p{L}+/gu)){
  if(upper(m[0])&&m[0].length>1)continue;
  const k=m[0].toLocaleLowerCase('lv');
  if(!spellings.has(k))spellings.set(k,new Set());
  spellings.get(k).add(m[0]);
 }
 return oneLine(title).split(/((?:\s[|–-]\s)|[“”„"«»:.!?]+\s*)/).map((part,i)=>{
  if(i%2||!upper(part)||part.replace(/[^\p{L}]/gu,'').length<3)return part;
  let ok=true;
  const out=part.replace(/\p{L}+/gu,w=>{
   const k=w.toLocaleLowerCase('lv'),seen=spellings.get(k);
   if(seen)return seen.has(k)?k:[...seen][0];
   if(w.length>3)ok=false;
   return /^(?:UN|AR|PA|NO|UZ|PAR|PĒC|KAS|KĀ|VAI|TU|ES|IR)$/.test(w)?k:w;
  });
  return ok?out.replace(/^(\P{L}*)(\p{L})/u,(_,a,b)=>a+b.toLocaleUpperCase('lv')):part;
 }).join('').trim();
}

// One event a day for each show, as with Fienta: the hours stand in time_text_raw and at the start of the
// summary. The site takes an event without a known end as over three hours after its start
// (lib/catalog-list.js), so where performances start further apart and their ends are not known, each one
// stays an event of its own. Whether they do is read from all performances of the day, sold out or not, so
// that the import key stays the same when one of them sells out.
export function showDays(items){
 const days=new Map(),out=[];
 for(const i of items){
  const k=[i.dateFrom,slug(i.title),i.venue].join('|');
  if(!days.has(k))days.set(k,[]);
  days.get(k).push(i);
 }
 for(const day of days.values()){
  day.sort((a,b)=>String(a.timeFrom||'').localeCompare(String(b.timeFrom||''))||a.soldOut-b.soldOut);
  const hour=day.filter((i,n)=>day.findIndex(o=>o.timeFrom===i.timeFrom)===n),first=hour[0],last=hour[hour.length-1];
  if(hour.length>1&&!hour.every(i=>i.timeTo)&&first.timeFrom&&minutes(last.timeFrom)-minutes(first.timeFrom)>180){
   out.push(...hour.map(i=>({...i,key:first.key+'T'+i.timeFrom,times:[i.timeFrom],timeText:null})));
   continue;
  }
  const open=hour.filter(i=>!i.soldOut&&!i.cancelled),of=open[0]||first,times=open.map(i=>i.timeFrom).filter(Boolean);
  const prices=open.flatMap(i=>[i.price_min,i.price_max]).filter(v=>v!=null);
  out.push({...of,key:first.key,soldOut:!open.length&&hour.some(i=>i.soldOut),cancelled:hour.every(i=>i.cancelled),times,
   ...(open.length>1&&prices.length?from(amounts(prices),open.some(i=>/^no /.test(i.price_text||''))):{}),timeTo:open.length>1?(open.every(i=>i.timeTo)?open.map(i=>i.timeTo).sort().pop():null):of.timeTo,
   timeText:times.length>1?'Laiki: '+times.join(', '):null});
 }
 return out.sort((a,b)=>(a.dateFrom+(a.timeFrom||'')).localeCompare(b.dateFrom+(b.timeFrom||''))||a.key.localeCompare(b.key));
}
const HOURS=/^Sākums \d{2}:\d{2}(?:, \d{2}:\d{2})* un \d{2}:\d{2}\.\s*/;
export const withoutHours=description=>String(description||'').replace(HOURS,'').trim();
export function withHours(item,description){
 const t=item.times||[];
 return [t.length>1?'Sākums '+t.slice(0,-1).join(', ')+' un '+t[t.length-1]+'.':'',description||''].filter(Boolean).join(' ')||null;
}

// What differs from the stored event. A title spelled from the page ("Sidharta") is the same title, the text
// of the page is read once, and a list without a price leaves the saved one alone.
const letters=v=>plain(v).replace(/[^a-z0-9]+/g,'');
export const sameLetters=(a,b)=>letters(a)===letters(b);
const same=(a,b)=>(a??null)===(b??null);
const hm=v=>v?String(v).slice(0,5):null;
export const placeOf=stored=>(Array.isArray(stored?.event_locations)?stored.event_locations[0]:stored?.event_locations)||null;
export function placeDiffers(item,stored){
 const loc=placeOf(stored);
 return !loc||(!loc.verified_at&&(!same(loc.venue_name,item.venue)||!same(loc.address_raw,item.address)));
}
export function differs(item,stored){
 return !sameLetters(stored.title,item.title)||!same(stored.date_from,item.dateFrom)||!same(stored.date_to,item.dateTo)
  ||!same(hm(stored.time_from),item.timeFrom)||!same(hm(stored.time_to),item.timeTo)||!same(stored.time_text_raw,item.timeText)
  ||(item.category!==null&&!same(stored.primary_category_raw??stored.primary_category,item.category))
  ||(item.price_status!=='unknown'&&(!same(stored.price_status,item.price_status)||!same(stored.price_text,item.price_text)))
  ||!same(stored.description||null,withHours(item,withoutHours(stored.description)))||placeDiffers(item,stored);
}

// What a run does with the list of a site and the stored events of the same site from today on.
// domain: the prefix of the keys; partial: the list has only the next few events, so those from the day of its last one on are not missing.
export function planRun(items,stored,{domain,today,windowTo,partial=false}){
 const list=showDays(items.filter(i=>i.dateTo>=today&&i.dateFrom<=windowTo));
 const by=new Map(stored.map(s=>[s.import_key,s])),at=i=>by.get(domain+':'+i.key);
 const live=s=>s&&!['archived','cancelled'].includes(s.status);
 const out={create:[],update:[],restore:[],unchanged:[],kept:[],unread:[]};
 for(const i of list.filter(i=>!i.soldOut&&!i.cancelled)){
  const s=at(i);
  if(i.unread)out.unread.push(i); // its page, which has the hours, did not answer: left as it is until the next run
  else if(!s)out.create.push(i);
  else if(hiddenByImport(s))out.restore.push(i);
  else if(!live(s))out.kept.push(i); // archived or cancelled by an admin
  else (differs(i,s)?out.update:out.unchanged).push(i);
 }
 // A performance of today leaves the list when it begins, so only later days can be missing.
 const lastListed=items.map(i=>i.dateFrom).sort().pop()||today;
 const missing=missingEvents(stored.filter(s=>s.date_from>today&&s.date_from<=windowTo&&!(partial&&s.date_from>=lastListed)),list.map(i=>domain+':'+i.key),{today});
 return {...out,soldOut:list.filter(i=>i.soldOut&&live(at(i))).map(at),cancelled:list.filter(i=>i.cancelled&&live(at(i))).map(at),
  gone:missing.trusted?missing.gone:[],goneUntrusted:missing.trusted?0:missing.gone.length,
  listed:list.length,listedSoldOut:list.filter(i=>i.soldOut).length,listedCancelled:list.filter(i=>i.cancelled).length};
}

// A month whose page came back empty while events of that month are stored: a broken page, not an empty stage.
export function brokenMonth(emptyMonths,stored,today){
 return emptyMonths.find(m=>stored.some(s=>String(s.date_from).startsWith(m)&&s.date_from>today&&!['archived','cancelled'].includes(s.status)))||null;
}

// The path of the show in a stored import key ("opera.lv:/lv/izrade/karmena:2027-01-08"): its text and the
// spelling of its title are read once and then taken from the events of the same show.
export const showOf=(importKey,domain)=>String(importKey||'').slice(domain.length+1).replace(/:\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/,'');

// The same performance from another source: that day at one of its hours (an hour apart at most), most words
// of the titles and a word of the place. "Riekstkodis" at the opera and in VEF Kultūras pils are two, and so
// are the premiere and a company's evening around it ("Theatre Night at Dailes Theatre: …").
const PLACE_NOISE=new Set(['teatris','teatra','kulturas','muzikas','nams','pils','centrs','zale','liela','maza','jauna','riga','rigas','latvijas','iela','bulvaris','gatve','baznica','koncertzale','krisjana',
 // In Estonian and Lithuanian.
 'rahvamaja','kultuurimaja','kultuurikeskus','kogukonnamaja','kontserdimaja','teatrimaja','muusika','kirik','klubi','kool','muuseum','raamatukogu','keskraamatukogu','spordihall','spordihoone','vald','linn','kula','mnt',
 'kulturos','centras','namai','bendruomenes','biblioteka','muziejus','miesto','aikste','baznycia','teatras']);
const wordsOf=(v,min)=>new Set(plain(v).split(/[^a-z0-9]+/).filter(w=>w.length>=min));
function sameShow(a,b){
 const x=wordsOf(a,4),y=wordsOf(b,4),shared=[...x].filter(w=>y.has(w)).length;
 return shared>0&&shared/Math.min(x.size,y.size)>=0.6&&shared/Math.max(x.size,y.size)>=0.4;
}
// All hours of a day that is one event ("Laiki: 13:00, 19:00"), or its start.
const hoursOf=o=>/^Laiki:/.test(o.time_text_raw||'')?clocks(o.time_text_raw):[o.time_from];
export function twinOf(item,others){
 const places=v=>[...wordsOf(v,3)].filter(w=>!/^\d/.test(w)&&!PLACE_NOISE.has(w)),mine=new Set(places(item.venue+' '+(item.address||'')));
 // A tournament of another source may span the day; its hour is that of the first day.
 return others.find(o=>(o.date_from===item.dateFrom||(o.date_from<item.dateFrom&&o.date_to>=item.dateFrom))&&sameShow(item.title,o.title)
  &&(o.date_from<item.dateFrom||!item.times?.length||item.times.some(t=>hoursOf(o).some(h=>nearTime(t,h,60))))&&(!o.venue_name||places(o.venue_name).some(w=>mine.has(w))))||null;
}

// domain (sources.domain and, unless there is a prefix, that of import keys), the requests of the list (html is the page `start`,
// when they need one; month marks the pages of one month), the parser and the page of a show; spelled: the
// site writes titles in capitals; next: the next page of the list; delayMs: the pause robots.txt asks for
// (Crawl-delay); price: the fee, where only the page of the event has it.
const page=url=>()=>[{url}];
export const STAGE_SITES={
 dailes:{domain:'dailesteatris.lv',calendar:'https://dailesteatris.lv/lv/kalendars',municipality:RIGA,
  requests:page('https://dailesteatris.lv/lv/kalendars'),parse:parseDailes,describe:describeDailes,spelled:true},
 opera:{domain:'opera.lv',calendar:'https://opera.lv/lv/kalendars/',municipality:RIGA,
  requests:(today,to)=>monthly(today,to,(y,m)=>({url:'https://opera.lv/lv/kalendars/'+y+'/'+m+'/0/list'})),parse:parseOpera,describe:describeOpera},
 jrt:{domain:'jrt.lv',calendar:'https://www.jrt.lv/repertuars/',municipality:RIGA,
  requests:page('https://www.jrt.lv/repertuars/'),parse:parseJrt,describe:describeJrt,spelled:true},
 cehova:{domain:'mct.lv',calendar:'https://www.mct.lv/lv/kalendars',municipality:RIGA,
  requests:(today,to)=>monthly(today,to,(y,m)=>({url:'https://www.mct.lv/lv/kalendars?year='+y+'&month='+m})),parse:parseMct,describe:describeMct},
 lelles:{domain:'lelluteatris.lv',calendar:'https://www.lelluteatris.lv/lv/repertuars',municipality:RIGA,
  requests:page('https://www.lelluteatris.lv/lv/repertuars'),parse:parseLelles,describe:describeLelles},
 vefkp:{domain:'vefkp.lv',calendar:'https://www.vefkp.lv/pasakumi/',municipality:RIGA,
  start:'https://www.vefkp.lv/pasakumi/',requests:vefRequests,parse:parseVef,describe:describeVef,spelled:true},
 koncerti:{domain:'latvijaskoncerti.lv',calendar:'https://latvijaskoncerti.lv/lv/kalendars/',municipality:RIGA,
  requests:page('https://latvijaskoncerti.lv/lv/kalendars/'),parse:parseKoncerti,describe:describeKoncerti},
 valmiera:{domain:'valmierasteatris.lv',calendar:VALMIERA+'/kalendars/',municipality:VALMIERA_MUNICIPALITY,
  start:VALMIERA+'/wp-admin/admin-ajax.php?action=calendarCondition',requests:valmieraRequests,parse:parseValmiera,describe:describeValmiera,spelled:true},
 gertrudes:{domain:'git.lv',calendar:'https://git.lv/lv/events/program',municipality:RIGA,
  requests:page('https://git.lv/lv/events/program'),parse:parseGertrude,describe:describeGertrude,spelled:true},
 dirtydeal:{domain:'dirtydealteatro.lv',calendar:'https://dirtydealteatro.lv/lv/repertuars',municipality:RIGA,
  requests:(today,to)=>monthly(today,to,(y,m)=>({url:'https://dirtydealteatro.lv/lv/repertuars?y='+y+'&m='+pad(m)})),parse:parseDirty,describe:describeDirty},
 hanza:{domain:'hanzasperons.lv',calendar:'https://hanzasperons.lv/visi-pasakumi/',municipality:RIGA,
  requests:page('https://hanzasperons.lv/visi-pasakumi/'),parse:parseHanza,describe:describeHanza},
 dzintari:{domain:'dzintarukoncertzale.lv',calendar:'https://dzintarukoncertzale.lv/kalendars/',municipality:DZINTARI.municipality,
  requests:(today,to)=>[{url:tribeUrl('https://dzintarukoncertzale.lv',today,to)}],next:tribeNext,parse:parseDzintari},
 cirks:{domain:'cirks.lv',calendar:'https://cirks.lv/kalendars/',municipality:RIGA,
  requests:page('https://cirks.lv/kalendars/'),parse:parseCirks},
 // Four events of the arena were entered by hand under the keys "xiaomi-arena.com:…": those of the import
 // have a prefix of their own, so that they are compared with them as with any other source.
 arena:{domain:'xiaomi-arena.com',prefix:'xiaomi-arena.com/pasakums',calendar:'https://xiaomi-arena.com/lv',municipality:RIGA,
  requests:page('https://xiaomi-arena.com/lv'),parse:parseArena,detail:arenaDetail},
 gors:{domain:'latgalesgors.lv',calendar:GORS+'/lv/notikumi',municipality:'Rēzeknes valstspilsēta',delayMs:10000,
  requests:page(GORS+'/lv/notikumi'),next:gorsNext,parse:parseGors},
 muzejs:{domain:'lnmm.gov.lv',calendar:LNMM+'/pasakumi',municipality:RIGA,delayMs:5000,
  requests:page(LNMM+'/pasakumi'),next:lnmmNext,parse:parseLnmm,describe:describeLnmm,price:priceLnmm}
};
export const keysOf=site=>site.prefix||site.domain;
