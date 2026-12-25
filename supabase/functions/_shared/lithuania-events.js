// Houses of culture, halls and a municipality in Lithuania, read by sync-stage-events with the rules of
// _shared/stage-events.js: three houses in Šiauliai (45 km from the border), the theatre of Panevėžys, the
// culture centres of Pasvalys and Plungė and the calendar of Kaišiadorys. The halls of one house are one place
// on the map; the hall stands in the summary. Pure functions, tested in tests/lithuania-events.test.js.
//
// Not read (25.12.2026): most Lithuanian municipalities ask whether the visitor is a robot (23 of 29 tried).
// kulturosuostas.lt (Klaipėda) lists every exhibition again for each day, 2.5 MB a month, and its feed gives
// the wrong last day.
import {CHILDREN,MEETING,hourInText,kindAbroad,span,tidy} from './abroad-events.js';
import {FAMILY_TAG,FREE,between,entry,from,oneLine,pad,paragraphs,priceRange,shorten} from './stage-events.js';

const MONTHS={saus:1,vasa:2,kovo:3,bala:4,gegu:5,birz:6,liep:7,rugp:8,rugs:9,spal:10,lapk:11,gruo:12};
export const monthOf=word=>MONTHS[oneLine(word).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').slice(0,4)]||null;
export const iso=(y,m,d)=>m&&d>=1&&d<=31?y+'-'+pad(m)+'-'+pad(d):null;
// "2027 m. sausio 2 d.", "2027 m. Sausio 02 d.", "2027 m. gegužės 13–16 d."
export function datesOf(text){
 const m=oneLine(text).match(/(20\d{2})\s*m\.\s*(\p{L}+)\s+(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?\s*d\./iu),first=m&&iso(m[1],monthOf(m[2]),Number(m[3]));
 return first?[first,(m[4]&&Number(m[4])>Number(m[3])&&iso(m[1],monthOf(m[2]),Number(m[4])))||first]:null;
}
// A day without a year: this year, or the next one when it is more than two months back.
export function nearYear(day,month,today){
 const m=monthOf(month),d=Number(day),back=new Date(today+'T12:00:00Z');
 back.setUTCMonth(back.getUTCMonth()-2);
 const y=Number(today.slice(0,4)),own=iso(y,m,d);
 return own&&own<back.toISOString().slice(0,10)?iso(y+1,m,d):own;
}
// "18 val.", "18.30 val.", "18 val. ir 20.30 val." (an hour without minutes, or with a dot).
export const hoursOf=text=>[...oneLine(text).matchAll(/(?<![\d.:])(\d{1,2})(?:[.:](\d{2}))?\s*val/gi)].filter(m=>Number(m[1])<24&&Number(m[2]||0)<60).map(m=>pad(m[1])+':'+(m[2]||'00'));

const RULES=[[/ekskursij/i,'Ekskursija'],[/sudeginti tiltai/i,'Stāvizrāde'],[/filmas|kino |animacin/i,'Kino'],[/koncert|tribute|orchestra|symphony/i,'Koncerts'],[/balet|opera(?!t)|operet|miuzikl|šokio (?:spektakl|teatr)/i,'Izrāde'],[/\b(?:LKL|LMKL|KMT|EuroCup|EUROCUP|Eurolyga)\b/,'Basketbols'],[/imtyn|čempionat/i,'Sports'],
 [/varžytuv|konkurs|festival/i,'Festivāls'],[/(?<!\p{L})mugė/iu,'Tirgus'],[/edukacin|užsiėmim/i,'Radošās darbnīcas'],[/šokių vakar|vakaron/i,'Balle'],[/paskait/i,'Lekcija'],[/stand\s?-?up|humor/i,'Stāvizrāde'],[/(?<!\p{L})šou(?!\p{L})|\bshow\b/iu,'Izklaide'],
 [/spektakl|komedij|teatr|(?<!\p{L})pasaka(?!\p{L})/iu,'Teātris'],[/dain[aų]|muzik|balad/i,'Koncerts'],[/(?<!\p{L})šventė(?!\p{L})|eityn/iu,'Svētki']];
// Strip shows are left out.
export const ADULT=/erotin|vyrų šou|\bsquirt\b|\+\s?18|\b18\s?\+/i;
export const kindLt=(title,other=null)=>RULES.find(([word])=>word.test(title))?.[1]||kindAbroad(title)||other;
const SOLD=/i[sš]parduot/i,GONE=/(?:^|\P{L})(?:atšauk|perkel|neįvyks)/iu;
const tags=(title,more='')=>CHILDREN.test(title)||/vaikams|visai šeimai|family/i.test(title+' '+more)?[FAMILY_TAG]:[];
export const flags=(title,more='')=>({tags:tags(title,more),soldOut:SOLD.test(title),cancelled:GONE.test(title)});
export const TICKETS={price_status:'paid',price_text:null,price_min:null,price_max:null};
// "29.90–39.90 Eur", "Nuo 34,59 €", "30-34 EUR", "Renginys nemokamas"
export function priceLt(text){
 const v=oneLine(text);
 if(/^(?:renginys |įėjimas )?(?:yra )?nemokam/i.test(v)||/įėjimas (?:laisvas|nemokamas)/i.test(v))return FREE;
 const sum=v.match(/(?:\d+(?:[.,]\d{1,2})?[\s–;-]*)+(?=\s*(?:€|eur))/i)?.[0];
 return sum?from(priceRange(sum),/(?:^|\s)nuo\s/i.test(v)):{};
}
// Notes for visitors, organisers and tickets are no summary.
const NOTES=/^(?:Mieli lankytojai|Renginio|Bilieta[is]|Bilietus|Organizatori|Pertrauka|Nemokamai|Nuolaidos|Durys|Kasos|Data|Vieta|Laikas|Kaina|Trukm|Režisier|Vaidina|Programoje|Premjera|Amžiaus|Papildoma|Projektą|[–—-]+$|#)|NEDIRBA/i;
// "Jaunasis – Karolis Vilkas": the cast, line by line.
const CAST=/^[^.!?]{2,45}\s[–-]\s\p{Lu}[^.!?]{2,70}$/u;
export const about=(html,max=300)=>shorten(paragraphs(String(html||'').replace(/<br\s*\/?>/gi,'</p><p>')).filter(p=>!NOTES.test(p)&&!CAST.test(p)&&!/https?:|:$/.test(p)),max);

// saule.lt: sixteen events a page with the day; the hour, the price and the text stand on the page of each.
// A sold-out one has a picture named "bilietai-isparduoti".
const SAULE='https://www.saule.lt/renginiai/renginiai/',SAULE_HALL={venue:'Koncertų salė „Saulė“',address:'Koncertų salė „Saulė“, Tilžės g. 140, Šiauliai'};
const ending=title=>title.replace(/\s*\|\s*(?:N-?\d+|\+\d+|Šiauliai)\s*$/iu,'').replace(/\u00ad/g,'').trim();
export function parseSaule(html){
 const items=[];
 for(const m of String(html||'').matchAll(/<a href="https:\/\/www\.saule\.lt(\/renginys\/[^"?]+)[^"]*" class="event-item">([\s\S]*?)<\/a>/g)){
  const full=tidy(m[2].match(/class="event-title">([\s\S]*?)<\/div>/)?.[1]),title=ending(ending(full)),days=datesOf(m[2].match(/class="event-info">([\s\S]*)/)?.[1]);
  if(!title||!days||ADULT.test(full))continue;
  items.push(entry({...SAULE_HALL,path:m[1],url:'https://www.saule.lt'+m[1],title,dateFrom:days[0],category:kindLt(title,'Koncerts'),...TICKETS,...flags(title),soldOut:SOLD.test(m[2])}));
 }
 return items;
}
export function sauleNext(html,url){
 const now=Number(String(url).match(/cntnt01page=(\d+)/)?.[1]||1),more=[...String(html||'').matchAll(/cntnt01page=(\d+)/g)].map(m=>Number(m[1])).filter(n=>n>now);
 return more.length?SAULE+'?cntnt01page='+Math.min(...more):null;
}
export function sauleDetail(item,html){
 const info=between(html,/class="events-inner-info"/,/class="events-inner-text-block"/),start=hoursOf(info.match(/Renginio pradžia<\/span>([\s\S]*?)<\/div>/)?.[1])[0]||null;
 if(!info)return null;
 return {...item,page:false,timeFrom:start,...priceLt(oneLine(info).match(/Bilieto kaina:([^|]*)/i)?.[1]),about:about(between(html,/class="events-inner-text-block"/,/Mieli lankytojai|<h2|class="section|<\/section/))};
}

// siauliukc.lt/renginiai/: a card has the hall with its street, "2026 m. gruodžio 31 d. 18 val. ir 20.30 val."
// and the price. The cards stand once more under the tab of their hall.
const SKC='https://www.siauliukc.lt';
function skcPlace(place){
 const m=place.match(/^(.*?)\s*\(([^)]+)\)$/),name=m?m[1]:place,street=m?.[2]||null,hall=street==='Aušros al. 31'?name.replace(/^Šiaulių kultūros centro\s*/i,''):'';
 const venue=street==='Aušros al. 31'?'Šiaulių kultūros centras':name||'Šiauliai';
 return {venue,address:[...new Set([venue,street,'Šiauliai'].filter(Boolean))].join(', '),hall};
}
export function parseSkc(html){
 const items=new Map();
 for(const part of String(html||'').split('class="simple-events-list-item"').slice(1)){
  const card=part.split('</a>')[0],link=card.match(/href="https:\/\/www\.siauliukc\.lt(\/news\/\d+\/\d+)(\/[^"]*)"/),title=tidy(card.match(/class="title">([\s\S]*?)<\/strong>/)?.[1]);
  const facts=[...card.matchAll(/<div>([\s\S]*?)<\/div>/g)].map(m=>oneLine(m[1])),when=facts.find(f=>datesOf(f)),days=when&&datesOf(when);
  if(!link||!title||!days||MEETING.test(title))continue;
  const {hall,...place}=skcPlace(facts.indexOf(when)>0?facts[0]:''),price=facts.slice(facts.indexOf(when)+1).join(' ');
  const hours=days[1]>days[0]?[null]:hoursOf(when.replace(/^.*?\sd\.\s*/,''));
  for(const timeFrom of hours.length?hours:[null]){
   const item=entry({...place,path:link[1],url:SKC+link[1]+link[2],title,dateFrom:days[0],dateTo:days[1],timeFrom,category:kindLt(title),about:hall?hall+'.':'',...priceLt(price),...flags(title,price)});
   if(!items.has(item.key+timeFrom))items.set(item.key+timeFrom,{...item,soldOut:SOLD.test(title+' '+price)});
  }
 }
 return [...items.values()];
}
export const describeSkc=(html,max=300)=>about(between(html,/class="descr">/,/Mieli lankytojai|class="section|<\/section/),max);

// miltinioteatras.lt/repertuaras/: a line a performance with the month, the day, "Sekmadienis", the hour, the
// show, the hall, the director and what it is. The year is the one in which that day is that day of the week.
const MILTINIS={venue:'Juozo Miltinio dramos teatras',address:'Juozo Miltinio dramos teatras, Laisvės a. 5, Panevėžys'};
const WEEKDAYS=['sekmad','pirmad','antrad','treči','ketvir','penkta','šešta'];
export function parseMiltinis(html,today){
 const items=[];
 for(const part of String(html||'').split('class="performance-search-line-item"').slice(1)){
  const of=name=>oneLine(part.match(new RegExp('class="'+name+'">([\\s\\S]*?)</div>'))?.[1]),near=nearYear(of('week_day'),of('month'),today);
  const link=part.match(/<a href="https:\/\/www\.miltinioteatras\.lt(\/[^"]+)" class="title">([\s\S]*?)<\/a>/),title=tidy(link?.[2]).replace(/\s*\/\s*(?:Premjera|Įvertintas|Vaikams).*$/i,'');
  if(!near||!title)continue;
  const name=of('week_day_name').toLowerCase(),day=WEEKDAYS.findIndex(w=>name.startsWith(w));
  const date=[0,1].map(n=>Number(near.slice(0,4))+n+near.slice(4)).find(d=>new Date(d+'T12:00:00Z').getUTCDay()===day)||near;
  const extra=paragraphs('<p>'+(part.match(/class="extra-info">([\s\S]*?)<\/div>/)?.[1]||'').replace(/<br\s*\/?>/gi,'</p><p>')+'</p>'),kids=/>\s*Vaikams\s*</.test(part);
  items.push(entry({...MILTINIS,path:link[1],url:'https://www.miltinioteatras.lt'+link[1],title,dateFrom:date,timeFrom:of('week_day_name').match(/\d{2}:\d{2}/)?.[0]||null,
   category:/ekskursij/i.test(title)?'Ekskursija':/koncert/i.test(extra.join(' ')+title)?'Koncerts':'Teātris',about:extra.map(v=>v.replace(/\.?$/,'.')).join(' ').slice(0,150),
   ...(/Pirkti bilietą/.test(part)?TICKETS:{}),...flags(title),tags:kids?[FAMILY_TAG]:tags(title),soldOut:SOLD.test(part)}));
 }
 return items;
}
// The text of the show stands after the days it is played; the first paragraph of the page's description is the same.
export const describeMiltinis=(html,max=300)=>shorten([oneLine(String(html||'').match(/property="og:description" content="([^"]*)"/)?.[1])].filter(Boolean),max);

// siauliuarena.lt/renginiai/: cards with a kind but no day; the day, the hour and the lowest price stand on the
// page of each event, which is read every night. Parking places and private events are left out. The key has no
// day: until its page answers the event stays as it is.
const ARENA={venue:'Šiaulių arena',address:'Šiaulių arena, J. Jablonskio g. 16, Šiauliai'};
export function parseSiauliuArena(html,today){
 const items=[];
 for(const m of String(html||'').matchAll(/<a href="https:\/\/siauliuarena\.lt(\/event\/[^"]+)" class="event-wrapper" data-cat="([\d,]*)">([\s\S]*?)<\/a>/g)){
  const title=tidy(m[3].match(/class="eventTitle">([\s\S]*?)<\/div>/)?.[1]),kinds=m[2].split(',');
  if(!title||ADULT.test(title)||['42','44'].some(k=>kinds.includes(k)))continue;
  items.push({...entry({...ARENA,path:m[1],url:'https://siauliuarena.lt'+m[1],title,dateFrom:today,...TICKETS,...flags(title)}),key:m[1].replace(/\/+$/,''),category:kinds.includes('15')?'Sports':kinds.includes('16')?'Tirgus':null});
 }
 return items;
}
export function siauliuArenaDetail(item,html){
 const facts=new Map([...between(html,/class="sa-event-hero__title"/,/class="sa-event__description|<\/dl>\s*<\/div>\s*<\/div>/).matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map(m=>[oneLine(m[1]).replace(/:$/,''),oneLine(m[2])]));
 const date=facts.get('Renginio data')?.match(/20\d{2}-\d{2}-\d{2}/)?.[0],title=tidy(String(html||'').match(/class="sa-event-hero__title">([\s\S]*?)<\/h1>/)?.[1])||item.title;
 if(!date)return null;
 return {...item,page:false,title,dateFrom:date,dateTo:date,timeFrom:hoursOf(facts.get('Laikas'))[0]||null,category:kindLt(title,item.category==='Sports'?'Sports':item.category||'Izklaide'),
  ...priceLt(facts.get('Bilietai')),...flags(title,facts.get('Bilietai')),soldOut:SOLD.test(title+' '+(facts.get('Bilietai')||'')),about:item.category==='Sports'?'':about(between(html,/class="sa-event__description/,/Mieli lankytojai|<\/section|<footer/))};
}

// Pasvalys and Plungė have the same calendar (the plugin "Tobalt renginiai"): ten cards a page. The next ones
// come only as the answer to the request its button "Rodyti daugiau" sends, with a number from the page.
export function tobaltRequests(host){
 return (today,windowTo,html)=>{
  const page=String(html||''),nonce=page.match(/tcvData = \{[^<]*?"nonce":"(\w+)"/)?.[1],pages=Math.min(10,Number(page.match(/class="tcv-pagination" data-max-pages="(\d+)"/)?.[1]||1));
  const root=page.match(/<div class="[^"]*tcv-wrapper[^>]*>/)?.[0]||'',of=name=>root.match(new RegExp('data-'+name+'="([^"]*)"'))?.[1]||'';
  if(!nonce||!root)return [];
  return Array.from({length:pages},(_,n)=>{
   const body=new URLSearchParams({action:'tcv_filter_trainings',nonce,search:'',date:'',month:'',page:String(n+1),per_page:of('per-page')||'10'});
   if(of('scope-categories')==='1')body.set('scope_categories','1');
   for(const [k,v] of Object.entries(JSON.parse(of('card-atts').replace(/&quot;/g,'"')||'{}')))body.set('card_atts['+k+']',v);
   return {url:'https://'+host+'/wp-admin/admin-ajax.php',init:{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'},body:body.toString()}};
  });
 };
}
export const parseTobalt=({home,halls,region})=>body=>{
 let html=String(body||'');
 if(html.trimStart().startsWith('{')){const answer=JSON.parse(html);if(!answer.success)throw new Error('kalendārs neatbild uz saraksta pieprasījumu');html=answer.data?.html||'';}
 const items=[];
 for(const part of html.split('class="tcv-card__content"').slice(1)){
  const card=part.split('class="tcv-card__actions"')[0],link=card.match(/<h3 class="tcv-card__title">\s*<a href="(https:\/\/[^"/]+(\/[^"]+))">([\s\S]*?)<\/a>/),date=card.match(/<time datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
  // A film: „Tėvas“ (Filmas lietuvių kalba) is its language, not its title.
  const title=tidy(link?.[3]).replace(/\s*\(?\s*film\p{L}+ [^()„“”]*\)?\s*$/iu,m=>/kalb|dubliuot/i.test(m)?'':m).trim();
  if(!date||!title||MEETING.test(title))continue;
  const kinds=[...card.matchAll(/class="tcv-card__category-pill"[^>]*>([^<]*)</g)].map(m=>oneLine(m[1])).join(', '),meta=card.split('class="tcv-card__meta"')[1]||'';
  const facts=[...meta.matchAll(/<span class="tcv-card__meta-item([^"]*)">([\s\S]*?)<\/span>/g)].map(m=>[m[1],oneLine(m[2])]),of=name=>facts.find(f=>f[0].includes('--'+name))?.[1]||'';
  const [start=null,end=null]=[...of('time').matchAll(/\d{2}:\d{2}/g)].map(m=>m[0]),at=of('location'),own=!at||halls.test(at);
  const sums=facts.filter(f=>!/--(?:date|time|location)/.test(f[0])).map(f=>f[1]),sum=sums.find(v=>/^\d+(?:[.,]\d{2})?(?:\s*€|\s*eur)?$/i.test(v));
  items.push(entry({...(own?home:{venue:at,address:at+', '+region}),path:link[2],url:link[1],title,...span(date,date,start,end),category:/kinas/i.test(kinds)?'Kino':kindLt(title,/koncert/i.test(kinds)?'Koncerts':/spektakl/i.test(kinds)?'Teātris':/parod/i.test(kinds)?'Izstāde':null),
   ...(sum?priceRange(sum):sums.some(v=>/^nemokam/i.test(v))?FREE:{}),...flags(title,sums.join(' '))}));
 }
 return items;
};
export const describeTobalt=(html,max=300)=>about(String(html||'').split(/<h1\b[\s\S]*?<\/h1>/)[1]?.split(/Visi renginiai|<footer/)[0],max);

// kaisiadorys.lt/renginiai/25: a calendar of villages on one page. A day has no year; an exhibition has two
// ("Spalio 30 - Gruodžio 31 d.", "Gruodžio 04 - 31 d.") and the hour 00:00.
export function parseKaisiadorys(html,today){
 const items=[];
 for(const part of String(html||'').split('<div class="item">').slice(1)){
  const link=part.match(/<a class="title" href="(\/renginiai\/25\/[^"]*?\/(event-\d+))">([\s\S]*?)<\/a>/),title=tidy(link?.[3]),day=(part.match(/class="date">([\s\S]*?)class="content"/)?.[1]||'').split('class="day_to"');
  const read=v=>[oneLine(v?.match(/class="oth">\s*<span>([^<]*)/)?.[1]),v?.match(/class="day">(\d{1,2})/)?.[1]],[month,number]=read(day[0]),[lastMonth,last]=read(day[1]);
  if(!title||!number||MEETING.test(title))continue;
  const dateTo=nearYear(last||number,lastMonth||month,today),dateFrom=last?[0,1].map(n=>iso(Number(dateTo?.slice(0,4))-n,monthOf(month),Number(number))).find(d=>d<=dateTo):dateTo;
  if(!dateTo||!dateFrom)continue;
  const venue=oneLine(part.match(/class="loca">([\s\S]*?)<\/span>/)?.[1])||'Kaišiadorys',words=oneLine(part.match(/class="description">([\s\S]*?)<\/span>/)?.[1]),start=oneLine(part.match(/icon-clock"><\/span>([^<]*)/)?.[1]);
  const m=venue.match(/^(.*?)\s*\(([^)]+)\)$/);
  items.push(entry({venue:m?m[1]:venue,address:m?m[1]+', '+m[2]:venue+(/kaišiadorys$/i.test(venue)?'':', Kaišiadorių r.'),path:'/'+link[2],url:'https://www.kaisiadorys.lt'+link[1],title,
   ...span(dateFrom,dateTo,/^00:00$|^$/.test(start)?hourInText(words):start,null),category:kindLt(title),...flags(title),...(/renginys nemokamas|įėjimas (?:laisvas|nemokamas)/i.test(words)?FREE:{})}));
 }
 return items;
}
export const describeKaisiadorys=(html,max=300)=>about(between(html,/class="content_template"/,/>\s*Atgal\s*</),max);

const page=url=>()=>[{url}];
const lt=o=>({country:'LT',...o});
const tobalt=(host,path,at)=>lt({domain:host,calendar:'https://'+host+path,start:'https://'+host+path,requests:tobaltRequests(host),parse:parseTobalt(at),describe:describeTobalt});
// delayMs: saule.lt refuses many requests at once (seen 25.12.2026); both read a page for every event.
export const LITHUANIA_SITES={
 saule:lt({domain:'saule.lt',calendar:SAULE,delayMs:2000,requests:page(SAULE),next:sauleNext,parse:parseSaule,detail:sauleDetail}),
 siauliukc:lt({domain:'siauliukc.lt',calendar:SKC+'/renginiai/',requests:page(SKC+'/renginiai/'),parse:parseSkc,describe:describeSkc}),
 siauliuarena:lt({domain:'siauliuarena.lt',calendar:'https://siauliuarena.lt/renginiai/',delayMs:1500,requests:page('https://siauliuarena.lt/renginiai/'),parse:parseSiauliuArena,detail:siauliuArenaDetail}),
 miltinis:lt({domain:'miltinioteatras.lt',calendar:'https://www.miltinioteatras.lt/repertuaras/',requests:page('https://www.miltinioteatras.lt/repertuaras/'),parse:parseMiltinis,describe:describeMiltinis,spelled:true}),
 pasvalys:tobalt('pasvaliokc.lt','/renginiai/',{home:{venue:'Pasvalio kultūros centras',address:'Pasvalio kultūros centras, Vytauto Didžiojo a. 3, Pasvalys'},halls:/^(?:Kino|Didžioji|Mažoji|Parodų) salė$|Pasvalio kultūros centr/i,region:'Pasvalio r.'}),
 plunge:tobalt('plungeskc.lt','/renginiu-kalendorius/',{home:{venue:'Plungės kultūros centras',address:'Plungės kultūros centras, Senamiesčio a. 3, Plungė'},halls:/^(?:Kino|Didžioji|Mažoji|Parodų) salė$|Plungės kultūros centr/i,region:'Plungės r.'}),
 kaisiadorys:lt({domain:'kaisiadorys.lt',calendar:'https://www.kaisiadorys.lt/renginiai/25',requests:page('https://www.kaisiadorys.lt/renginiai/25'),parse:parseKaisiadorys,describe:describeKaisiadorys})
};
