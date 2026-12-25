// Theatres, concert halls and arenas of Klaipėda, Kaunas and Vilnius, the culture centre of Utena and the
// calendar of Druskininkai, read by sync-stage-events with the rules of _shared/stage-events.js. As in
// _shared/lithuania-events.js, the halls of one house are one place on the map. Tours abroad are left out.
// Pure functions, tested in tests/lithuania-stages.test.js.
import {hourInText,span,tidy} from './abroad-events.js';
import {FAMILY_TAG,FREE,between,clocks,entry,from,oneLine,pad,paragraphs,priceRange} from './stage-events.js';
import {ADULT,TICKETS,about,flags,iso,kindLt,nearYear} from './lithuania-events.js';

const KINDS=[[/ekskursij/i,'Ekskursija'],[/stand-?up|komedijos vakar/i,'Stāvizrāde'],[/eurolyga|\blkl\b|\bkmt\b/i,'Basketbols'],[/miuzikl|oper|šokis|šokio|balet|muzikinis spektakl/i,'Izrāde'],[/koncert|muzik/i,'Koncerts'],
 [/spektakl/i,'Teātris'],[/šou/i,'Izklaide'],[/kinas/i,'Kino'],[/parod/i,'Izstāde'],[/edukac/i,'Radošās darbnīcas'],[/vakarėl/i,'Balle'],[/festival/i,'Festivāls'],[/sport/i,'Sports'],[/švent/i,'Svētki']];
// What the site itself calls it, then what the title says.
const kindOf=(genre,title,other=null)=>/ekskursij/i.test(title)?'Ekskursija':/(?<!\p{L})mugė/iu.test(title)?'Tirgus':KINDS.find(([word])=>word.test(genre))?.[1]||kindLt(title,other);
const family=(item,yes)=>yes&&!item.tags.includes(FAMILY_TAG)?{...item,tags:[...item.tags,FAMILY_TAG]}:item;
const SOLD=/i[sš]parduot/i;
// "Išparduota! KALĖDŲ DŽIAZAS", "PERKELTAS IŠ SPALIO 29 d. Kantas": the first is sold out, the second is played on its new day.
const LETTERS={agrave:'à',aacute:'á',acirc:'â',auml:'ä',ccedil:'ç',egrave:'è',eacute:'é',ecirc:'ê',euml:'ë',iacute:'í',ntilde:'ñ',oacute:'ó',ocirc:'ô',ouml:'ö',oslash:'ø',uacute:'ú',uuml:'ü'};
const letters=html=>String(html||'').replace(/&([a-z]+);/gi,(m,name)=>LETTERS[name]||m);
const bare=title=>tidy(oneLine(letters(title)).replace(/''([^']+)''/g,'„$1“')).replace(/^i[sš]parduot[aio]s?\s*!?\s*/i,'').replace(/^perkelt[ao]s? iš \p{L}+ \d+ d\.\s*/iu,'');
// Without the lines of the authors, the length and the first night.
const prose=(html,max=300)=>about(paragraphs(letters(html).replace(/<br\s*\/?>/gi,'</p><p>')).filter(p=>(p.length>=60&&!/,$/.test(p)||/[.!?…]$/.test(p))&&!/susitarus su|^Pagal kino/i.test(p)).map(p=>'<p>'+p+'</p>').join(''),max);
// The next page of a list, while the last day of this one is within the window.
const goesOn=(days,windowTo)=>days.length>0&&days.sort()[days.length-1]<=windowTo;

// klaipedosmuzikinis.lt: the whole season on one page, whose address the front page names. A card has the day
// as an attribute, "12 29, Antradienis, 18:30", the hall, the kind and marks ("Išparduotas", "Gastrolės").
const KLMT='https://klaipedosmuzikinis.lt',KLMT_HOUSE={venue:'Klaipėdos valstybinis muzikinis teatras',address:'Klaipėdos valstybinis muzikinis teatras, Danės g. 19, Klaipėda'};
const LNOBT={venue:'Lietuvos nacionalinis operos ir baleto teatras',address:'Lietuvos nacionalinis operos ir baleto teatras, A. Vienuolio g. 1, Vilnius'};
export const klmtSeasons=(today,windowTo,html)=>[...new Set([...String(html||'').matchAll(/https:\/\/klaipedosmuzikinis\.lt\/sezonai\/sezonas-(\d{4})-\d{4}\//g)].filter(m=>m[1]+'-08-01'<=windowTo&&Number(m[1])+1+'-08-31'>=today).map(m=>m[0]))].map(url=>({url}));
function klmtPlace(hall){
 if(!hall||/^Salė „|fojė/i.test(hall))return KLMT_HOUSE;
 if(/LNOBT/.test(hall))return LNOBT;
 const venue=hall.replace(/\s+centro\s+didžioji salė$/i,' centras');
 return {venue,address:venue};
}
export function parseKlmt(html){
 const items=[];
 for(const part of String(html||'').split(/<div\s+class="col-12 col-md-6[^"]*\bevent\b/).slice(1)){
  const day=part.match(/data-date="(\d{4}) (\d{2}) (\d{2})"/),link=part.match(/class="[^"]*home-events__title[^"]*"\s*href="https:\/\/klaipedosmuzikinis\.lt(\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/),title=bare(link?.[2]);
  const facts=oneLine(part.match(/fw-semi-bold">\s*<div[^>]*>([\s\S]*?)<\/div>/)?.[1]),when=oneLine(part.match(/text-lowercase text-right">([\s\S]*?)<\/div>/)?.[1]);
  if(!day||!title||/vanemui|vanemuinės|pernu|gdansk/i.test(facts))continue;
  const genre=oneLine(part.match(/__genre">([\s\S]*?)<\/div>/)?.[1]),marks=oneLine(part.match(/image-types">([\s\S]*?)<\/div>/)?.[1]);
  items.push(family(entry({...klmtPlace(facts),path:link[1],url:KLMT+link[1],title,dateFrom:day.slice(1).join('-'),timeFrom:clocks(when)[0]||null,category:kindOf(genre,title,'Teātris'),
   ...(/koobin\.com/.test(part)?TICKETS:/nemokam/i.test(marks)?FREE:{}),...flags(title,marks),soldOut:SOLD.test(marks+' '+oneLine(link[2])),cancelled:/atšauk|perkelt/i.test(marks)}),/vaikams/i.test(genre)));
 }
 return items;
}
export const describeKlmt=(html,max=300)=>prose(between(html,/id="tab-about"/,/Generalinis rėmėjas|id="tab-(?!about)/),max);

// svyturioarena.lt/renginiai/: "2027 02 06 / 08:00 – 2027 02 07 / 17:00", the title, the lowest price and a
// mark ("Atšauktas"; "Prekyba sustabdyta" sells no tickets).
const SVYT={venue:'Švyturio arena',address:'Švyturio arena, Dubysos g. 10, Klaipėda'};
export function parseSvyturio(html){
 const items=[];
 for(const part of String(html||'').split('class="events-item col"').slice(1)){
  const days=[...oneLine(part.match(/class="date">([\s\S]*?)class="text"/)?.[1]).matchAll(/(\d{4}) (\d{2}) (\d{2}) \/ (\d{2}:\d{2})/g)].map(m=>[m.slice(1,4).join('-'),m[4]]),title=bare(part.match(/class="h4">([\s\S]*?)<\/div>/)?.[1]);
  const link=part.match(/href="https:\/\/www\.svyturioarena\.lt(\/events\/[^"]+)"/)?.[1],mark=oneLine(part.match(/class="event-tag"[^>]*>([\s\S]*?)<\/div>/)?.[1]),sum=oneLine(part).match(/Bilietai nuo:\s*(\d+(?:\.\d+)?)\s*€/)?.[1];
  if(!days.length||!title||!link||ADULT.test(title))continue;
  const [first,last=first]=days;
  items.push(entry({...SVYT,path:link,url:'https://www.svyturioarena.lt'+link,title,...span(first[0],last[0],first[1],last===first?null:last[1]),category:kindLt(title,'Koncerts'),
   ...(sum?from(priceRange(sum),true):{}),...flags(title),soldOut:/sustabdyt/i.test(mark)||SOLD.test(mark),cancelled:/atšauk|perkel/i.test(mark+' '+title)}));
 }
 return items;
}
export const describeSvyturio=(html,max=300)=>prose(between(html,/class="[^"]*(?:event-content|entry-content|text-content)[^"]*"/,/<footer|class="[^"]*(?:related|share)/),max);

// muzikinisteatras.lt/repertuaras/, /page/2/, …: sixteen performances a page with the day, the hour, the kind
// and "Išparduota" in the place of the ticket link.
const KMT={venue:'Kauno valstybinis muzikinis teatras',address:'Kauno valstybinis muzikinis teatras, Laisvės al. 91, Kaunas'};
export function parseKmt(html){
 const items=[];
 for(const part of String(html||'').split('<li class="product type-product').slice(1)){
  const of=name=>oneLine(part.match(new RegExp('product__'+name+'">([\\s\\S]*?)</(?:div|h3|span)>'))?.[1]),day=of('event-info--date').match(/^\d{4}-\d{2}-\d{2}/)?.[0],title=bare(of('title')).replace(/_+$/,'');
  const link=part.match(/href="https:\/\/www\.muzikinisteatras\.lt(\/shows\/[^"]+)"/)?.[1],genre=of('tag');
  if(!day||!title||!link)continue;
  items.push(family(entry({...KMT,path:link,url:'https://www.muzikinisteatras.lt'+link,title,dateFrom:day,timeFrom:clocks(of('event-info--time'))[0]||null,category:kindOf(genre,title,'Teātris'),...TICKETS,...flags(title),soldOut:/product__event-info--sold/.test(part)}),/vaikams/i.test(genre)));
 }
 return items;
}
export function kmtNext(html,url,windowTo){
 const next=Number(String(url).match(/\/page\/(\d+)\//)?.[1]||1)+1,link='https://www.muzikinisteatras.lt/repertuaras/page/'+next+'/';
 return String(html||'').includes(link)&&goesOn([...html.matchAll(/event-info--date">(\d{4}-\d{2}-\d{2})/g)].map(m=>m[1]),windowTo)?link:null;
}
export const describeKmt=(html,max=300)=>prose(between(html,/class="main__content"/,/Statytojai|class="(?:performers|creators)|<footer/),max);

// kaunofilharmonija.lt/repertuaras/: the coming concerts on one page: "gruodžio", "26", "Šeštadienis, 16:00",
// the title (with "Išparduota!") and the kinds. Season tickets stand among them. The price is only on the page of each concert.
const KFILH={venue:'Kauno valstybinė filharmonija',address:'Kauno valstybinė filharmonija, L. Sapiegos g. 5, Kaunas'};
export function parseKfilh(html,today){
 const items=[];
 for(const part of String(html||'').split(/<div class="event wow/).slice(1)){
  const link=part.match(/class="event-title"><a href="https:\/\/kaunofilharmonija\.lt(\/[^"]+)">([\s\S]*?)<\/a>/),full=oneLine(link?.[2]),title=bare(full).replace(/^KONCERTŲ CIKLAS „[^“”]+[“”]\s*\.\s*(?=\S)/i,''),more=part.split('class="event-additional-meta-container"')[1]||'';
  const day=nearYear(part.match(/event-date-day">\s*<span>(\d{1,2})</)?.[1],part.match(/event-date-month">([^<]*)</)?.[1],today),kinds=oneLine(more.split('</strong>')[1]?.split('</div>')[0]);
  if(!day||!title||/abonement[au]/i.test(title))continue;
  items.push(family(entry({...KFILH,path:link[1],url:'https://kaunofilharmonija.lt'+link[1],title,dateFrom:day,timeFrom:clocks(more.match(/<strong>([\s\S]*?)<\/strong>/)?.[1])[0]||null,category:kindOf(kinds,title,'Koncerts'),...flags(title,kinds),soldOut:SOLD.test(full)}),/šeimai/i.test(kinds)));
 }
 return items;
}
const kfilhText=html=>between(html,/class="single-page-content"/,/class="[^"]*sidebar|<footer/);
export const describeKfilh=(html,max=300)=>prose(kfilhText(html).replace(/<p\b[^>]*>(?:\s|<[^>]+>)*Bilietai[\s\S]*?<\/p>/i,''),max);
// "Bilietai: 30, 40 Eur, riboto matomumo vieta – 15 Eur. Nuolaidos netaikomos."
export function priceKfilh(html){
 const line=oneLine(html).match(/Bilietai\s*:\s*([\s\S]{0,160})/i)?.[1]?.split(/Nuolaid|Renginys/)[0]||'';
 const sums=[...line.matchAll(/((?:\d+(?:[.,]\d{2})?[\s,;/–-]*)+)(?:eur|€)/gi)].map(m=>m[1].replace(/,\s/g,'; ')).join(' ');
 return sums?priceRange(sums):/nemokam/i.test(line)?FREE:TICKETS;
}

// zalgirioarena.lt/renginiai, ?…_page=2, …: twenty-four events a page; each has its text and prices in a window
// of its own, but no page. A VIP box and parking are sold apart.
const ZALG='https://www.zalgirioarena.lt/renginiai',ZALG_HOUSE={venue:'Žalgirio arena',address:'Žalgirio arena, Karaliaus Mindaugo pr. 50, Kaunas'};
const slug=v=>oneLine(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
export function parseZalgirio(html){
 const items=[];
 for(const part of String(html||'').split(/class="events_item\b/).slice(1)){
  const of=name=>oneLine(part.match(new RegExp('fs-cmsfilter-field="'+name+'"[^>]*>([\\s\\S]*?)</p>'))?.[1]),title=bare(of('name')),day=of('date').match(/^\d{4}-\d{2}-\d{2}$/)?.[0],kind=of('category');
  if(!day||!title||ADULT.test(title))continue;
  const facts=[...part.matchAll(/event-detail no-caps"[^>]*>(?:\s*<img[^>]*>)?\s*<p[^>]*>([\s\S]*?)<\/p>/g)].map(m=>oneLine(m[1])),sum=facts.map(f=>f.match(/^Nuo (\d+(?:[.,]\d{1,2})?) ?(?:EUR|€)/i)?.[1]).find(Boolean),at=of('location');
  const game=/eurolyga|lkl|kmt/i.test(kind);
  items.push(entry({...(!at||/^Žalgirio arena/i.test(at)?ZALG_HOUSE:{venue:at,address:at+', Kaunas'}),path:'/renginiai/'+slug(title),url:ZALG,page:false,title,dateFrom:day,timeFrom:clocks(of('time'))[0]||null,category:kindOf(kind,title,'Izklaide'),
   ...(sum?from(priceRange(sum),true):TICKETS),...flags(title),about:game?(/eurolyga/i.test(kind)?'Eirolīgas spēle.':''):prose(part.match(/class="text-rich-text w-richtext">([\s\S]*?)<\/div>/)?.[1])}));
 }
 return items;
}
export function zalgirioNext(html,url,windowTo){
 const link=String(html||'').match(/<a href="(\?[0-9a-z]+_page=\d+)"[^>]*class="w-pagination-next/)?.[1];
 return link&&goesOn([...html.matchAll(/fs-cmsfilter-field="date"[^>]*>(\d{4}-\d{2}-\d{2})/g)].map(m=>m[1]),windowTo)?ZALG+link:null;
}

// opera.lt/repertuaras/kalendorius/11: every performance of two seasons as JSON in the page.
export function parseLnobt(html){
 const json=String(html||'').match(/calendarEvent\s*=\s*(\{[\s\S]*?\});\s*var months/)?.[1],items=[];
 for(const s of json?JSON.parse(json).shows||[]:[]){
  const title=bare(s.title),t=s.date_time||{},hall=oneLine(s.location_title),path=String(s.view_url||'');
  if(!title||!t.y||!path.startsWith('/')||(hall&&!/LNOBT/.test(hall)))continue;
  const genre=oneLine(s.category_title),status=oneLine(s.ticket?.status+' '+s.ticket?.status_title);
  items.push(family(entry({...LNOBT,path,url:'https://www.opera.lt'+path,title,dateFrom:t.y+'-'+pad(Number(t.m))+'-'+pad(Number(t.d)),timeFrom:t.h24?pad(Number(t.h24))+':'+pad(Number(t.i)):null,
   category:/užkulisi|scenos ribų/i.test(title)?'Ekskursija':/koncert/i.test(genre)?'Koncerts':'Izrāde',...TICKETS,...flags(title),soldOut:/sold|parduot|išpirkt/i.test(status)}),/vaikams/i.test(genre)));
 }
 return items;
}
export const describeLnobt=(html,max=300)=>prose(between(html,/class="oe_description"/,/class="[^"]*oe_[a-z]+_section|◴/),max);

// filharmonija.lt/koncertai/437/data: the coming concerts by month as JSON, with the whole text of each. The
// concerts are in many towns, some abroad ("Varšuva, Lenkija"). is_tickets 0 stands for "Bilietai išpirkti",
// unless there are no tickets at all (is_ended).
const FILH_HOUSE={venue:'Lietuvos nacionalinė filharmonija',address:'Lietuvos nacionalinė filharmonija, Aušros Vartų g. 5, Vilnius'};
const vilnius=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vilnius',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
export function parseFilh(body){
 const items=[];
 let answer;
 try{answer=JSON.parse(body);}catch{return items;}
 for(const month of Object.values(answer.list||{}))for(const c of month.list||[]){
  const title=bare(c.title),city=oneLine(c.city_title),place=oneLine(c.location_title),at=Number(c.date),path=String(c.view_url||'');
  if(!title||!at||!path.startsWith('/')||city.includes(','))continue;
  const [day,hour]=vilnius.format(new Date(at*1000)).split(' '),home=!place||/^Filharmonijos /i.test(place),kids=/kūdiki|vaik|šeim/i.test(c.genre_title+' '+c.categories_titles);
  items.push(family(entry({...(home?FILH_HOUSE:{venue:place,address:[place,city].filter(Boolean).join(', ')}),path:path.replace(/^.*\/(event-\d+)$/,'/koncertai/$1'),url:'https://www.filharmonija.lt'+path,page:false,title,dateFrom:day,timeFrom:hour==='00:00'?null:hour,
   category:kindOf(/koncert/i.test(c.genre_title)?'koncertas':c.genre_title||'',title,'Koncerts'),...(Number(c.price)>0?from(priceRange(String(c.price)),true):{}),...flags(title),soldOut:Number(c.is_ended)===0&&Number(c.is_tickets)<1,
   about:prose(String(c.full_text||''))}),kids));
 }
 return items;
}

// teatras.lt: the calendar on the front page holds a window for each day until summer: the hour, the author and
// the show in the attributes, the hall. "Svečiai" are guests in the house.
const LNDT={venue:'Lietuvos nacionalinis dramos teatras',address:'Lietuvos nacionalinis dramos teatras, Gedimino pr. 4, Vilnius'};
export function parseLndt(html){
 const items=[];
 for(const day of String(html||'').split(/<div\b[^>]*\sdate="(?=20\d{2}-)/).slice(1))for(const m of day.matchAll(/class="item clearfix" tooltip="([^"]*)" tooltip_uri="https:\/\/www\.teatras\.lt(\/[^"]+)"([^>]*)>([\s\S]*?)(?=class="item clearfix"|$)/g)){
  const title=bare(m[1]),hall=oneLine(m[3].match(/tooltip_hall="([^"]*)"/)?.[1]);
  if(!title)continue;
  items.push(entry({...(!hall||/^(?:Didžioji|Mažoji|Naujoji) salė$/i.test(hall)?LNDT:{venue:hall,address:hall}),path:m[2],url:'https://www.teatras.lt'+m[2],title,dateFrom:day.slice(0,10),timeFrom:clocks(m[4].match(/<strong>([^<]*)/)?.[1])[0]||null,
   category:/šokio|new baltic dance/i.test(title)?'Izrāde':/ekskursij/i.test(title)?'Ekskursija':'Teātris',...(/tooltip_uribuy=/.test(m[3])?TICKETS:{}),...flags(title),soldOut:SOLD.test(m[4])}));
 }
 return items;
}
export const describeLndt=(html,max=300)=>prose(between(html,/<h2>Apie<\/h2>/,/<h2|class="col col-1of4/),max);

// vmt.lt/repertuaras: the day as an attribute, "Gruodžio 27 d. (sekmadienis) 16:00", the kind. A show played
// elsewhere has the place after its title ("Maskaradas | Kauno kultūros centre „Girstutis“").
const VMT={venue:'Valstybinis Vilniaus mažasis teatras',address:'Valstybinis Vilniaus mažasis teatras, Gedimino pr. 22, Vilnius'};
const VMT_AWAY=[[/girstut/i,{venue:'Kauno kultūros centras „Girstutis“',address:'Kauno kultūros centras „Girstutis“, Kaunas'}],[/senajame teatre/i,{venue:'Vilniaus senasis teatras',address:'Vilniaus senasis teatras, Vilnius'}]];
export function parseVmt(html){
 const items=[];
 for(const part of String(html||'').split(/<div class="event" (?=data-event-date=")/).slice(1)){
  const day=part.match(/^data-event-date="(\d{4}-\d{2}-\d{2})"/)?.[1],link=part.match(/<a class="sh" href="https:\/\/www\.vmt\.lt(\/[^"]+)"/)?.[1],[top,row='']=part.split('class="row-cta"'),names=(top.match(/<div class="name">([\s\S]*?)<\/div>/)?.[1]||'').split(/\||<br\s*\/?>|<\/?p\b[^>]*>/).map(oneLine).filter(Boolean);
  const moved=/^perkelt/i.test(names[0]||'')&&names.length>1,[first,...more]=moved?names.slice(1):names,title=bare(first),kind=oneLine(row.match(/class="tag">([\s\S]*?)<\/span>/)?.[1]),note=more.join(' ');
  if(!day||!title||!link)continue;
  const away=VMT_AWAY.find(([word])=>word.test(note))?.[1]||null;
  if(note&&!away&&/centr|teatr|salė/i.test(note))continue; // a place that is not known yet
  items.push(family(entry({...(away||VMT),path:link,url:'https://www.vmt.lt'+link,title,dateFrom:day,timeFrom:clocks(row.match(/class="name">([\s\S]*?)<\/div>/)?.[1])[0]||null,category:/ekskursij/i.test(kind+title)?'Ekskursija':'Teātris',
   ...(/class="tag small ticket"/.test(row)?TICKETS:{}),...flags(title),soldOut:SOLD.test(row)}),/vaikams/i.test(kind+' '+title)));
 }
 return items;
}
export const describeVmt=(html,max=300)=>prose(between(String(html||'').split(/<h2>Komanda<\/h2>/)[1]||html,/class="description"/,/<\/section|<h2|<footer/),max);

// compensakoncertusale.lt/renginiai: all coming events ("2026-12-26 18:00"), then the same once more by kind.
const COMP={venue:'„Compensa“ koncertų salė',address:'„Compensa“ koncertų salė, Kernavės g. 84, Vilnius'};
const town=title=>title.replace(/^\(Vilnius\)\s*/i,'').replace(/\s*[|/]\s*(?:compensa(?: koncertų salė)?,?\s*)?(?:vilnius)?\s*$/i,'').replace(/^(?:papildomas|premjera)\.\s*/i,'').replace(/^(?:papildomas|premjera)\.\s*/i,'').trim();
export function parseCompensa(html){
 const items=new Map();
 for(const part of String(html||'').split('class="renginio-data-ir-laikas"').slice(1)){
  const when=part.match(/^>(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):(\d{2})/),link=part.match(/href="(\/renginiai\/[^"]+)" class="renginio-pavadinimas">([\s\S]*?)<\/a>/),title=town(bare(link?.[2])),kind=oneLine(part.match(/class="rengio-tipas">([^<]*)/)?.[1]);
  if(!when||!title||ADULT.test(title))continue;
  const item=entry({...COMP,path:link[1],url:'https://www.compensakoncertusale.lt'+link[1],title,dateFrom:when[1],timeFrom:pad(when[2])+':'+when[3],category:kindOf(kind,title),...TICKETS,...flags(title)});
  if(!items.has(item.key+item.timeFrom))items.set(item.key+item.timeFrom,item);
 }
 return [...items.values()];
}
export const describeCompensa=(html,max=300)=>prose(between(html,/class="top-description"/,/Renginio organizatoriai|<footer/),max);

// utenoskc.lt: the front page has the next eight events with the day and the hour; the place and the text
// stand on the page of each. robots.txt asks for ten seconds between the pages.
const UKC={venue:'Utenos kultūros centras',address:'Utenos kultūros centras, Aušros g. 49, Utena'};
export function parseUtena(html){
 const items=[];
 for(const m of String(html||'').matchAll(/>(\d{4}-\d{2}-\d{2})<\/div>\s*<div\b[^>]*>(\d{1,2}:\d{2})<\/div>\s*<\/div>\s*<h5\b[^>]*>\s*<a href="https:\/\/utenoskc\.lt(\/renginiai\/[^"]+)">([\s\S]*?)<\/a>/g)){
  const title=bare(m[4]);
  if(title&&!ADULT.test(title))items.push(entry({...UKC,path:m[3],url:'https://utenoskc.lt'+m[3],title,dateFrom:m[1],timeFrom:clocks(m[2])[0]||null,category:kindLt(title),...flags(title)}));
 }
 return items;
}
export function utenaDetail(item,html){
 const place=oneLine(String(html||'').match(/<h5\b[^>]*class="brxe-heading"[^>]*>([\s\S]*?)<\/h5>/)?.[1]).replace(/,\s*Lietuva$/,''),text=between(html,/<div id="[^"]*" class="brxe-text"/,/<footer|class="brxe-(?:button|section)/);
 if(!/<h2\b[^>]*class="brxe-heading"/.test(String(html||'')))return null;
 return {...item,...(!place||/Aušros g\. 49/i.test(place)?UKC:{venue:place.split(',')[0],address:place}),page:false,category:item.category||kindLt(oneLine(text).slice(0,200)),about:prose(text),timeFrom:item.timeFrom||hourInText(oneLine(text))};
}

// renginiai.druskininkai.lt/renginiai/paieska/…&page=2: thirty events a page: "2027 sausio 02", "19:00", the
// kinds and the place with its street in one line. What goes on now has no days in the list and is left out.
const DRUSK='https://renginiai.druskininkai.lt/renginiai/paieska/visos-kategorijos/visos-dienos?free=';
const druskDay=(text,today)=>{const m=oneLine(text).match(/(?:(20\d{2})\s+)?(\p{L}+)\s+(\d{1,2})$/u),near=m&&nearYear(m[3],m[2],today);return near&&m[1]?m[1]+near.slice(4):near;};
export function druskPlace(value){
 const v=oneLine(value).replace(/,(?=\S)/g,', '),m=v.match(/^(.+?)\s+((?:Šv\.\s*|(?:\p{Lu}\.\s*)+)?\p{Lu}\p{L}+\s+(?:(?:g|al|pr)\.|kelias)?\s*\d+\p{Lu}?)(?:,.*)?$/u);
 const venue=m?m[1]:v.replace(/\s+Druskininkai$/,'')||'Druskininkai';
 return {venue,address:[venue,m?.[2],'Druskininkai'].filter(Boolean).join(', ')};
}
const quoted=title=>slug(title.match(/[„"]([^“”"]+)[“”"]/)?.[1]);
export function parseDruskininkai(html,today){
 const items=[];
 for(const part of String(html||'').split(/<div class="[^"]*\blist-item"/).slice(1)){
  const link=part.match(/<a href="https:\/\/renginiai\.druskininkai\.lt(\/renginys\/\d+)(\/[^"]*)" class="card-title">([\s\S]*?)<\/a>/),title=bare(link?.[3]),day=druskDay(part.match(/date-duration'>([^<]*)</)?.[1],today);
  const kinds=oneLine(part.match(/class="place-title">([\s\S]*?)<\/div>/)?.[1]);
  if(!title||!day||ADULT.test(title))continue;
  const item=family(entry({...druskPlace(part.match(/icon-vieta blue"><\/i>\s*<span>([\s\S]*?)<\/span>/)?.[1]),path:link[1],url:'https://renginiai.druskininkai.lt'+link[1]+link[2],title,dateFrom:day,timeFrom:clocks(part.match(/time-duration'>([^<]*)</)?.[1])[0]||null,
   category:kindLt(title)||kindOf(kinds,title),...flags(title)}),/vaikams/i.test(kinds)),name=quoted(title);
  // Entered twice under two titles ("DOMINO teatras premjera „KLINIKA“").
  if(!name||!items.some(i=>i.dateFrom===day&&i.timeFrom===item.timeFrom&&i.venue===item.venue&&i.title!==title&&quoted(i.title)===name))items.push(item);
 }
 return items;
}
export function druskNext(html,url,windowTo,today){
 const days=[...String(html||'').matchAll(/date-duration'>([^<]*)</g)].map(m=>druskDay(m[1],today)).filter(Boolean);
 return goesOn(days,windowTo)?DRUSK+'&page='+(Number(String(url).match(/page=(\d+)/)?.[1]||1)+1):null;
}
export const describeDruskininkai=(html,max=300)=>prose(between(html,/class="container event-page"/,/class="auditoria|event-summary/),max);
export function priceDruskininkai(html){
 const foot=between(html,/class="card-footer (?:free|paid)/,/class="card mt-4"/),sum=oneLine(foot.match(/class="price">([^<]*)/)?.[1]);
 return /nemokam/i.test(foot)?FREE:/\d/.test(sum)?from(priceRange(sum),false):/class="card-footer paid/.test(foot)||/Pirkti/.test(foot)?TICKETS:{...TICKETS,price_status:'unknown'};
}

const page=url=>()=>[{url}];
const lt=o=>({country:'LT',...o});
// partial: the list shows only the next few events, so one after the last of them is not missing.
export const LITHUANIA_STAGES={
 klaipedamuz:lt({domain:'klaipedosmuzikinis.lt',calendar:KLMT+'/',start:KLMT+'/',requests:klmtSeasons,parse:parseKlmt,describe:describeKlmt,spelled:true}),
 svyturio:lt({domain:'svyturioarena.lt',calendar:'https://www.svyturioarena.lt/renginiai/',requests:page('https://www.svyturioarena.lt/renginiai/'),parse:parseSvyturio,describe:describeSvyturio}),
 kaunasmuz:lt({domain:'muzikinisteatras.lt',calendar:'https://www.muzikinisteatras.lt/repertuaras/',requests:page('https://www.muzikinisteatras.lt/repertuaras/'),next:kmtNext,parse:parseKmt,describe:describeKmt}),
 kaunasfilh:lt({domain:'kaunofilharmonija.lt',calendar:'https://kaunofilharmonija.lt/repertuaras/',requests:page('https://kaunofilharmonija.lt/repertuaras/'),parse:parseKfilh,describe:describeKfilh,price:priceKfilh,spelled:true}),
 zalgirio:lt({domain:'zalgirioarena.lt',calendar:ZALG,requests:page(ZALG),next:zalgirioNext,parse:parseZalgirio}),
 lnobt:lt({domain:'opera.lt',calendar:'https://www.opera.lt/-repertuaras',requests:page('https://www.opera.lt/repertuaras/kalendorius/11'),parse:parseLnobt,describe:describeLnobt}),
 filharmonija:lt({domain:'filharmonija.lt',calendar:'https://www.filharmonija.lt/koncertai/437',requests:page('https://www.filharmonija.lt/koncertai/437/data'),parse:parseFilh}),
 lndt:lt({domain:'teatras.lt',calendar:'https://www.teatras.lt/lt/kalendorius/',requests:page('https://www.teatras.lt/'),parse:parseLndt,describe:describeLndt,spelled:true}),
 vmt:lt({domain:'vmt.lt',calendar:'https://www.vmt.lt/repertuaras',requests:page('https://www.vmt.lt/repertuaras'),parse:parseVmt,describe:describeVmt}),
 compensa:lt({domain:'compensakoncertusale.lt',calendar:'https://www.compensakoncertusale.lt/renginiai',requests:page('https://www.compensakoncertusale.lt/renginiai'),parse:parseCompensa,describe:describeCompensa}),
 utena:lt({domain:'utenoskc.lt',calendar:'https://utenoskc.lt/',delayMs:10000,partial:true,requests:page('https://utenoskc.lt/'),parse:parseUtena,detail:utenaDetail}),
 druskininkai:lt({domain:'renginiai.druskininkai.lt',calendar:'https://renginiai.druskininkai.lt/',requests:page(DRUSK),next:druskNext,parse:parseDruskininkai,describe:describeDruskininkai,price:priceDruskininkai})
};
