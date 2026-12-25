// Open calendars of towns and culture centres in Lithuania and Estonia, read by sync-stage-events with the
// rules of _shared/stage-events.js (three months, nothing sold out, a performance of another source once).
// Seven give the JSON of The Events Calendar (WordPress), Biržai a list in pages. Events abroad have a country
// and no municipality, and wait for a point on the map like those of Fienta. Pure functions, tested in
// tests/abroad-events.test.js.
//
// Not read (25.12.2026): Pakruojis, Marijampolė and Akmenė ask whether the visitor is a robot, and the
// Estonian municipal platform (/sundmused of kov.torva.ee, pparnumaa.ee, …) answers only its own pages.
import {CANCELLED,FAMILY_TAG,FREE,SOLD_OUT,between,clocks,entry,minutes,oneLine,pad,paragraphs,priceRange,shorten,tribeNext,tribeUrl} from './stage-events.js';

// Councils, committees and plans on display are not events for visitors.
export const MEETING=/volikog|vallavalits|istung|eelnõu|jäätmekava|planeering|avalik arutelu|koosolek|posėd|taryb|komitet|viešas svarstym/i;
const KINDS=[
 [/film(?!imuusika)|kino(?!teater)|kinas/i,'Kino'],[/stand-?\s?up|humoro/i,'Stāvizrāde'],[/näitus|parod/i,'Izstāde'],[/kontsert|koncert|muusika(?!-)|muzik|\bdainos\b|albumo|dainomis|kapel/i,'Koncerts'],
 [/etendus|teat(?:er|ri(?!maj)|ro)|komöödia|spektakl|komedij|miuzikl|playback/i,'Teātris'],[/jumalateenistus|pamald|\bmiša|mišios/i,'Dievkalpojums'],[/mälestus|aktus|lipuheisk|minėjim|gynėj|atmint/i,'Piemiņas pasākums'],
 [/õpituba|töötuba|käsitöö|edukac|dirbtuv|mokym/i,'Radošās darbnīcas'],[/pidu|peoõhtu|disko|šoki/i,'Balle'],[/matk|spor[dt]|krepšin|batuudi|sörk/i,'Sports'],[/mälumäng|viktorin|protmūš/i,'Viktorīna'],[/kohtu|dialoog|susitikim/i,'Tikšanās']
];
export const kindAbroad=(title,kinds='')=>(KINDS.find(([word])=>word.test(title))||KINDS.find(([word])=>word.test(kinds)))?.[1]||null;
export const CHILDREN=/^(?!.*N-?1[368]).*(?:laste|vaikams|vaikų|mažiesiems|šeimai|kakė makė|perele)/i;
export const tidy=title=>oneLine(title).replace(/,,|„„/g,'„').replace(/[‘’']{2}/g,'“').replace(/\s*[.–-]?\s*info tulekul!?$/i,'').replace(/\s+([.,!?])/g,'$1').trim();

// "kell 19.00", "kell 19", "18 val.", "16:00 val.": the hour in the text of an event entered as a whole day.
export function hourInText(text){
 const m=String(text||'').match(/(?:^|\P{L})[kl]ell\s*(\d{1,2})(?:[.:](\d{2}))?(?!\d|\.\d)/iu)||String(text||'').match(/(?<![\d.:])(\d{1,2})(?:[.:](\d{2}))?\s*val(?:\.|\P{L}|$)/iu);
 return m&&Number(m[1])<24&&Number(m[2]||0)<60?pad(m[1])+':'+(m[2]||'00'):null;
}
// An evening that ends in the small hours is one day; a longer one has days and no hours.
const shiftDay=(iso,n)=>new Date(Date.parse(iso+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function span(from,to,start,end){
 if(to>from&&end<='06:00')to=shiftDay(to,-1);
 if(!(to>from))return {dateFrom:from,dateTo:from,timeFrom:start,timeTo:start&&end&&end>start?end:null};
 return {dateFrom:from,dateTo:to,timeFrom:null,timeTo:null};
}
function priceAbroad(cost,text){
 if(cost)return /tasuta|nemokam|^0\s*€?$/i.test(cost)?FREE:priceRange(cost);
 const ticket=text.match(/pilet(?:i hind|id|)\s*:?\s*((?:\d+(?:[.,]\d{2})?\s*(?:€|eur\p{L}*)[\s\/–-]*)+)/iu)?.[1];
 if(ticket)return priceRange(ticket);
 return /(?:sissepääs|osalemine|üritus|kontsert) (?:on )?tasuta|tasuta sissepääs|įėjimas (?:yra )?(?:laisvas|nemokamas)|renginys nemokamas/i.test(text)?FREE:{};
}

// place: the house of a calendar that names none (Telšiai); city: the town its addresses leave out.
const placeAbroad=(at,{home,city},homeless)=>{
 const v=at&&!Array.isArray(at)?at:{},venue=oneLine(v.venue),town=oneLine(v.city)||city,parts=[venue,oneLine(v.address).replace(/\s+,/g,',')].filter(Boolean);
 if(!venue)return home&&!homeless?home:{venue:city,address:city};
 // The town always stands at the end: "Pärnu tn 18" is a street in Paide.
 if(!parts.some(p=>p.toLowerCase()===town.toLowerCase()))parts.push(town);
 return {venue,address:parts.filter((p,i)=>parts.indexOf(p)===i).join(', ')};
};
export const parseTribe=site=>body=>{
 let events=[];
 try{events=JSON.parse(body).events||[];}catch{return [];}
 const items=[];
 for(const e of events){
  const title=tidy(e.title),from=String(e.start_date||'').match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/),to=String(e.end_date||'').match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/)||from;
  const path=String(e.url||'').replace(/^https?:\/\/[^/]+/,'').replace(/[?#].*$/,'');
  if(!from||!path||!title||MEETING.test(title))continue;
  const kinds=(e.categories||[]).map(c=>oneLine(c.name)).join(', '),text=oneLine(e.description);
  const words=paragraphs(String(e.description||'').replace(/<br\s*\/?>/gi,' ')).filter(p=>!/Šiuo metu nėra artimiausių seansų|^info tulekul!?$/i.test(p));
  items.push(entry({...placeAbroad(e.venue,site,e.all_day),path,url:String(e.url),title,...span(from[1],to[1],e.all_day?hourInText(text):from[2],e.all_day?(to[2]<='06:00'?to[2]:null):to[2]),
   category:kindAbroad(title,kinds),tags:CHILDREN.test(title)?[FAMILY_TAG]:[],page:false,about:shorten(words,300),...priceAbroad(oneLine(e.cost),text),
   soldOut:SOLD_OUT.test(title)||/välja müüdud|parduot/i.test(title+' '+(e.cost||'')),cancelled:CANCELLED.test(title)||/(?:^|\P{L})(?:tühistatud|ära jäetud|edasi lükatud|atšauk|perkel|neįvyks)/iu.test(title)||/cancel|postpone/i.test(e.status||'')}));
 }
 return items;
};

// birzai.lt …/renginiu-kalendorius/36/eventssearch, /p20, …: twenty coming events a page with the days, the
// place, "Nuo 14:00 iki 15:30" and the title. An exhibition stands with "Nuo 08:00 iki 08:00".
const BIRZAI='https://www.birzai.lt/gyventojams/renginiu-kalendorius/36/eventssearch';
export function birzaiNext(html,url){
 const now=Number(String(url).match(/\/p(\d+)$/)?.[1]||0),more=[...String(html||'').matchAll(/\/eventssearch\/p(\d+)"/g)].map(m=>Number(m[1])).filter(n=>n>now);
 return more.length?BIRZAI+'/p'+Math.min(...more):null;
}
export function parseBirzai(html){
 const items=[];
 for(const m of String(html||'').matchAll(/<a class="item_container event_item[^"]*" href="([^"]+\/(event-\d+))">([\s\S]*?)<\/a>/g)){
  const facts=[...m[3].matchAll(/<span class="info_item[^"]*">([\s\S]*?)<\/span>\s*(?=<span class="info_item|<\/span>)/g)].map(x=>oneLine(x[1])),days=facts.join(' ').match(/(\d{4}-\d{2}-\d{2}) - (\d{4}-\d{2}-\d{2})/);
  const title=tidy(m[3].match(/<span class="title">([\s\S]*?)<\/span>/)?.[1]),venue=oneLine(m[3].match(/icon-pin"><\/span>([\s\S]*?)<\/span>/)?.[1]);
  if(!days||!title||MEETING.test(title))continue;
  const [start=null,end=null]=clocks(m[3].match(/icon-clock">([\s\S]*?)<span class="title">/)?.[1]);
  items.push(entry({venue:venue||'Biržai',address:!venue||/birž/i.test(venue)&&/\d/.test(venue)?venue||'Biržai':venue+', Biržų r.',path:'/'+m[2],url:'https://www.birzai.lt'+m[1],title,...span(days[1],days[2],start===end?null:start,end),
   category:kindAbroad(title),tags:CHILDREN.test(title)?[FAMILY_TAG]:[],soldOut:/parduot/i.test(title),cancelled:/(?:^|\P{L})(?:atšauk|perkel|neįvyks)/iu.test(title)}));
 }
 return items;
}
export const describeBirzai=(html,max=300)=>shorten(paragraphs(between(html,/class="formatted_text"/,/class="clear"/).replace(/<br\s*\/?>/gi,'</p><p>')).filter(p=>!/:$|^(?:Durys|Pradžia|Amžiaus|Aprangos|Bilieta|Sveiki)/i.test(p)),max);

const tribe=(domain,country,site,host=domain)=>({domain,country,calendar:'https://'+host+(country==='LT'?'/renginiai/':'/'),
 requests:(today,to)=>[{url:tribeUrl('https://'+host,today,to)}],next:tribeNext,parse:parseTribe(site)});
export const ABROAD_SITES={
 telsiai:tribe('telsiukultura.lt','LT',{city:'Telšiai',home:{venue:'Telšių kultūros centras',address:'Telšių kultūros centras, Respublikos g. 18, Telšiai'}},'www.telsiukultura.lt'),
 birzai:{domain:'birzai.lt',country:'LT',calendar:BIRZAI,requests:()=>[{url:BIRZAI}],next:birzaiNext,parse:parseBirzai,describe:describeBirzai},
 kihnu:tribe('kihnu.ee','EE',{city:'Kihnu'}),
 paide:tribe('paide.ee','EE',{city:'Paide'}),
 lyganuse:tribe('lyganuse.ee','EE',{city:'Lüganuse vald'}),
 johvi:tribe('johvi.ee','EE',{city:'Jõhvi'},'www.johvi.ee'),
 kohtlajarve:tribe('kohtla-jarve.ee','EE',{city:'Kohtla-Järve'}),
 vinni:tribe('vinnivald.ee','EE',{city:'Vinni vald'})
};
