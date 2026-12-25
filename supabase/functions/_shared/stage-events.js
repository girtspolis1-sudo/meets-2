// Programmes of Riga's theatres and concert organisers from their own sites: Dailes teātris, the National
// Opera, Jaunais Rīgas teātris, the Čehova theatre, the puppet theatre, VEF Kultūras pils and VSIA
// "Latvijas Koncerti". Each parser turns one fetched page into plain items, one a performance;
// sync-stage-events writes only what is new or changed. Pure functions, tested in tests/stage-events.test.js.
//
// As with Fienta (decisions of 30.11.2026): the window is three months, the performances of one show on one
// day are one event, and sold-out ones are not shown: a new one is not added, one already shown is hidden and
// comes back when there are tickets again. Tours abroad, halls let to others and cancelled performances are
// left out.
import {dayMonth,nearTime,placeName,sameTitle,sentences,text,withoutContacts} from './city-events.js';
import {hiddenByImport,missingEvents} from './fienta.js';

const oneLine=v=>text(v).replace(/\s+/g,' ').trim();
const plain=v=>oneLine(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const slug=v=>plain(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const pad=n=>String(n).padStart(2,'0');
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
const RIGA='Rīgas valstspilsēta';
// The audience "Ģimenēm ar bērniem" reads this label (lib/home-category-filters.js).
export const FAMILY_TAG='Pasākums bērniem';
const SOLD_OUT=/izpārdot/i;
const CANCELLED=/(?<!\p{L})(?:atcelt|pārcelt)(?:s|a|i|as)?(?!\p{L})/iu;

const clocks=value=>[...oneLine(value).matchAll(/(?<!\d)(\d{1,2}):(\d{2})(?!\d)/g)].filter(m=>Number(m[1])<24).map(m=>pad(m[1])+':'+m[2]);
// "2h 45min", "1h" or "50min" after 13:00 -> 15:45; nothing when the show would end after midnight.
export function endTime(start,length){
 const h=Number(String(length||'').match(/(\d+)\s*h/)?.[1]||0),m=Number(String(length||'').match(/(\d+)\s*min/)?.[1]||0);
 if(!start||!(h||m))return null;
 const end=minutes(start)+h*60+m;
 return end<1440?pad(Math.floor(end/60))+':'+pad(end%60):null;
}

const NO_PRICE={price_status:'unknown',price_text:null,price_min:null,price_max:null};
const TICKETS={...NO_PRICE,price_status:'paid'}; // tickets are sold, the list gives no amount
const FREE={...NO_PRICE,price_status:'free',price_text:'Bezmaksas'};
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
const entry=({path,dateTo,...o})=>({key:path.replace(/\/+$/,'')+(dateTo&&dateTo>o.dateFrom?'':':'+o.dateFrom),dateTo:dateTo||o.dateFrom,timeFrom:null,timeTo:null,
 category:'Teātris',tags:[],about:'',page:true,...NO_PRICE,soldOut:false,cancelled:false,municipality:null,...o});
const kindOf=title=>/koncert/i.test(title)?'Koncerts':/ekskursij/i.test(title)?'Ekskursija':'Teātris';

// dailesteatris.lv/lv/kalendars: the whole season on one page. A row has the show with its page, the hall,
// the length and the price, and a schema.org Event with the day and the hour. "Izbraukuma izrāde" in
// "Citi spēles laukumi" is a tour (Finland, Australia); "NOMAS PASĀKUMS" has no page: the hall is let.
const DAILES={venue:'Dailes teātris',address:'Dailes teātris, Brīvības iela 75, Rīga'};
export function parseDailes(html){
 const items=[];
 for(const part of String(html||'').split('<div class="izrade ').slice(1)){
  const start=part.match(/"startDate":\s*"(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  const link=part.match(/<h3 class="title">\s*<a\b[^>]*href="(\/lv\/izrades\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if(!start||!link||/Izbraukuma izrāde|Citi spēles laukumi/i.test(part))continue;
  const facts=[...(part.match(/<div class="column3">([\s\S]*?)<div class="column4"/)?.[1]||'').matchAll(/<div>([\s\S]*?)<\/div>/g)].map(m=>oneLine(m[1]));
  const title=oneLine(link[2]);
  items.push(entry({...DAILES,path:link[1],url:'https://dailesteatris.lv'+link[1],title,dateFrom:start[1],timeFrom:start[2],
   timeTo:endTime(start[2],facts.find(f=>/^(?:\d+\s*h)?\s*(?:\d+\s*min)?$/.test(f))),category:kindOf(title),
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
const paragraphs=html=>[...String(html||'').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>oneLine(m[1])).filter(Boolean);
function between(html,from,to){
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
function shorten(paragraphs,max){
 const kept=[];
 let quoted=false;
 for(const p of paragraphs){
  if(QUOTATION.test(p)){quoted=true;continue;}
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
   ...(prices.length?amounts(prices):{}),timeTo:open.length>1?(open.every(i=>i.timeTo)?open.map(i=>i.timeTo).sort().pop():null):of.timeTo,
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
export function planRun(items,stored,{domain,today,windowTo}){
 const list=showDays(items.filter(i=>i.dateTo>=today&&i.dateFrom<=windowTo));
 const by=new Map(stored.map(s=>[s.import_key,s])),at=i=>by.get(domain+':'+i.key);
 const live=s=>s&&!['archived','cancelled'].includes(s.status);
 const out={create:[],update:[],restore:[],unchanged:[],kept:[]};
 for(const i of list.filter(i=>!i.soldOut&&!i.cancelled)){
  const s=at(i);
  if(!s)out.create.push(i);
  else if(hiddenByImport(s))out.restore.push(i);
  else if(!live(s))out.kept.push(i); // archived or cancelled by an admin
  else (differs(i,s)?out.update:out.unchanged).push(i);
 }
 // A performance of today leaves the list when it begins, so only later days can be missing.
 const missing=missingEvents(stored.filter(s=>s.date_from>today&&s.date_from<=windowTo),list.map(i=>domain+':'+i.key),{today});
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
const PLACE_NOISE=new Set(['teatris','teatra','kulturas','muzikas','nams','pils','centrs','zale','liela','maza','jauna','riga','rigas','latvijas','iela','bulvaris','gatve','baznica','koncertzale','krisjana']);
const wordsOf=(v,min)=>new Set(plain(v).split(/[^a-z0-9]+/).filter(w=>w.length>=min));
function sameShow(a,b){
 const x=wordsOf(a,4),y=wordsOf(b,4),shared=[...x].filter(w=>y.has(w)).length;
 return shared>0&&shared/Math.min(x.size,y.size)>=0.6&&shared/Math.max(x.size,y.size)>=0.4;
}
export function twinOf(item,others){
 const places=v=>[...wordsOf(v,3)].filter(w=>!/^\d/.test(w)&&!PLACE_NOISE.has(w)),mine=new Set(places(item.venue+' '+(item.address||'')));
 return others.find(o=>o.date_from===item.dateFrom&&sameShow(item.title,o.title)
  &&(!item.times?.length||item.times.some(t=>nearTime(t,o.time_from,60)))&&(!o.venue_name||places(o.venue_name).some(w=>mine.has(w))))||null;
}

// domain (sources.domain and the prefix of import keys), the requests of the list (html is the page `start`,
// when they need one; month marks the pages of one month), the parser and the page of a show; spelled: the
// site writes titles in capitals.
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
  requests:page('https://latvijaskoncerti.lv/lv/kalendars/'),parse:parseKoncerti,describe:describeKoncerti}
};
