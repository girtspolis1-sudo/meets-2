import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {EN_PLACES,EN_PLACE_PATTERN,enEventPath,enPath,isEnPath,languageAlternates,lvPath} from '../lib/en/paths.js';
import {EN,TOPICS} from '../lib/en/texts.js';
import {chip,dateRange,dayHeading,hours,langOf,longDate,monthShort,priceText,whenLine} from '../lib/en/format.js';
import {enItem,enListable,enTitle,homeList,pickDay,placeLine,placeList,weekendList} from '../lib/en/events.js';
import {pageMeta} from '../lib/page-meta.js';
import {HOME_GROUP_KEYS} from '../lib/home-category-filters.js';
import {municipalitySlug} from '../lib/seo.js';

const ID='bbbc0627-1111-4111-8111-111111111111';
const event=(more={})=>({id:ID,title:'Džeza vakars',date_from:'2026-12-26',time_from:'19:00:00',municipality:'Rīgas valstspilsēta',settlement:'Rīga',country_code:'LV',
 primary_category:'Koncerts',event_type:'concert',venue_name:'VEF Kultūras pils',address_raw:'Ropažu iela 2, Rīga',location_precision:'verified',latitude:56.97,longitude:24.16,...more});
const uuid=n=>String(n).padStart(8,'0')+'-1111-4111-8111-111111111111';

test('every address has its page in the other language',()=>{
 assert.equal(Object.keys(EN_PLACES).length,11);
 for(const [slug,[name]] of Object.entries(EN_PLACES)){
  const lv='/pasakumi/'+municipalitySlug(name);
  assert.equal(enPath(lv),'/en/'+slug);
  assert.equal(lvPath('/en/'+slug),lv);
  // The inner addresses of the stored pages answer the same (server and browser agree).
  assert.equal(enPath('/pasakumi/novads/'+municipalitySlug(name)),'/en/'+slug);
  assert.equal(lvPath('/en/places/'+slug),lv);
  assert.match(slug,new RegExp('^('+EN_PLACE_PATTERN+')$'));
 }
 assert.equal(enPath('/'),'/en');
 assert.equal(enPath('/karte'),'/en');
 assert.equal(enPath('/pasakumi'),'/en');
 assert.equal(enPath('/pasakumi/adazu-novads'),'/en');
 assert.equal(enPath('/pasakumi/riga/brivdienas'),'/en/riga');
 assert.equal(enPath('/pasakumi/k/muzika'),'/en');
 assert.equal(enPath('/pasakumi/dzeza-vakars-riga-bbbc0627'),'/en/events/dzeza-vakars-riga-bbbc0627');
 assert.equal(lvPath('/en/events/dzeza-vakars-riga-bbbc0627'),'/pasakumi/dzeza-vakars-riga-bbbc0627');
 assert.equal(lvPath('/en'),'/');
 assert.equal(lvPath('/en/weekend'),'/pasakumi?period=weekend');
 assert.equal(lvPath('/en/wp-login.php'),'/');
 assert.equal(enPath('/pasakumi/%E0%A4%A'),'/en');
 assert.deepEqual([isEnPath('/en'),isEnPath('/en/riga'),isEnPath('/energija'),isEnPath('/')],[true,true,false,false]);
 assert.equal(enEventPath(event()),'/en/events/dzeza-vakars-riga-bbbc0627');
});

test('hreflang is the same from both pages and only where both exist',()=>{
 const riga={lv:'/pasakumi/riga',en:'/en/riga','x-default':'/pasakumi/riga'};
 assert.deepEqual(languageAlternates('/pasakumi/riga'),riga);
 assert.deepEqual(languageAlternates('/en/riga'),riga);
 assert.deepEqual(languageAlternates('/'),{lv:'/',en:'/en','x-default':'/'});
 assert.deepEqual(languageAlternates('/en'),languageAlternates('/'));
 for(const path of ['/en/weekend','/pasakumi','/pasakumi/riga/rit','/pasakumi/adazu-novads','/en/events/x-bbbc0627','/karte'])assert.equal(languageAlternates(path),null,path);
 assert.deepEqual(pageMeta('/en/riga').alternates,{canonical:'/en/riga',languages:riga});
 assert.deepEqual(pageMeta('/karte').alternates,{canonical:'/karte'});
 assert.equal(pageMeta('/en').openGraph.locale,'en_GB');
 assert.equal(pageMeta('/').openGraph.locale,'lv_LV');
});

test('dates are British and do not depend on today until the browser says it',()=>{
 assert.equal(longDate('2026-12-25'),'Friday 25 December');
 assert.equal(monthShort('2026-09-01'),'Sep');
 assert.equal(dateRange('2026-12-26','2026-12-27'),'26–27 December');
 assert.equal(dateRange('2026-12-31','2027-01-02',{year:true}),'31 December 2026 – 2 January 2027');
 assert.equal(hours('18:00:00','20:00:00'),'18:00–20:00');
 assert.equal(whenLine(event({time_to:'21:00'}),'2026-12-24'),'Saturday 26 December 2026, 19:00–21:00');
 const show=event({date_from:'2026-12-04',date_to:'2027-02-28',time_from:null});
 assert.equal(whenLine(show,'2026-12-24'),'On until 28 February 2027');
 assert.equal(chip(event(),null).label,'Sat 26 Dec 19:00');
 assert.deepEqual(chip(event(),'2026-12-26'),{label:'Today 19:00',tone:'today'});
 assert.equal(chip(event(),'2026-12-25').label,'Tomorrow 19:00');
 assert.equal(chip(show,null).label,'4 Dec – 28 Feb');
 assert.deepEqual(chip(show,'2026-12-24'),{label:'Until 28 February',tone:'long'});
 assert.equal(dayHeading('2026-12-25',null),'Friday 25 December');
 assert.equal(dayHeading('2026-12-25','2026-12-25'),'Today, 25 December');
 assert.equal(dayHeading('2026-12-25','2026-12-24'),'Tomorrow, 25 December');
});

test('prices say only what is known',()=>{
 assert.equal(priceText({price_status:'free'}),'Free');
 assert.equal(priceText({price_min:15,price_max:60}),'from €15');
 assert.equal(priceText({price_min:8.5,price_max:8.5}),'€8.50');
 assert.equal(priceText({price_min:0,price_max:35}),'Free or from €35');
 assert.equal(priceText({price_text:'no 12,50 EUR'}),'from €12.50');
 assert.equal(priceText({price_status:'paid'}),'Paid');
 assert.equal(priceText({price_status:'unknown'}),'');
 assert.equal(priceText({}),'');
});

test('Latvian words are marked as Latvian',()=>{
 assert.equal(langOf('Džeza vakars'),'lv');
 assert.equal(langOf('Winter Jazz Night'),undefined);
 assert.equal(langOf(''),undefined);
});

test('league rounds, youth games, council meetings and events abroad are left out',()=>{
 assert.equal(enListable(event()),true);
 const game=more=>event({event_type:'sports_match',primary_category:'Sports',title:'VEF Rīga – BK Ventspils',home_team:'VEF Rīga',away_team:'BK Ventspils',sport_format:'basketball',...more});
 assert.equal(enListable(game()),false);
 assert.equal(enListable(game({competition_stage:'Fināls'})),true);
 const national=game({title:'LATVIA – FRANCE',home_team:'LATVIA',away_team:'FRANCE'});
 assert.equal(enListable(national),true);
 assert.equal(enTitle(national),'Latvia – France');
 assert.equal(enTitle(game({title:'Latvija U20 – Vācija U20',home_team:'Latvija U20',away_team:'Vācija U20'})),'Latvia U20 – Germany U20');
 assert.equal(enListable(game({title:'Latvija U16 – Igaunija U16',home_team:'Latvija U16',away_team:'Igaunija U16',sport_level:'youth'})),false);
 assert.equal(enListable(event({primary_category:'Domes sēde',event_type:'government',title:'Domes sēde'})),false);
 assert.equal(enListable(event({country_code:'EE',municipality:'Ārpus Latvijas (Igaunija)'})),false);
});

test('a row carries only what it shows',()=>{
 assert.deepEqual(enItem(event({price_min:15,price_max:20})),{h:'dzeza-vakars-riga-bbbc0627',t:'Džeza vakars',date_from:'2026-12-26',time_from:'19:00',p:'VEF Kultūras pils, Rīga',c:'from €15',g:'music'});
 assert.equal(placeLine(event(),{town:false}),'VEF Kultūras pils');
 assert.equal(placeLine(event({venue_name:'Rīga'})),'Rīga');
 assert.equal(placeLine(event({venue_name:'',settlement:'',municipality:'Cēsu novads'})),'Cēsis');
});

test('a town page: what is coming, and what is running in its own list',()=>{
 const today='2026-12-24';
 const events=[event(),event({id:uuid(2),title:'Izstāde',event_type:'exhibition',primary_category:'Izstāde',date_from:'2026-12-04',date_to:'2027-02-28',time_from:null}),
  event({id:uuid(3),date_from:'2026-12-20'}),event({id:uuid(4),municipality:'Cēsu novads',settlement:'Cēsis'}),
  ...Array.from({length:70},(_,i)=>event({id:uuid(100+i),date_from:'2027-01-05'}))];
 const list=placeList(events,'riga',today);
 assert.equal(list.items.length,60);assert.equal(list.cut,true);
 assert.equal(list.items[0].t,'Džeza vakars');
 assert.deepEqual(list.running.map(e=>e.t),['Izstāde']);
 assert.equal(placeList(events,'cesis',today).items.length,1);
 assert.equal(placeList(events,'nav',today).items.length,0);
});

test('the start page shares each day between towns; the weekend is by town',()=>{
 const today='2026-12-24';
 const many=Array.from({length:30},(_,i)=>event({id:uuid(i+1),title:'Rīga '+String(i).padStart(2,'0')}));
 const other=event({id:uuid(90),title:'Cēsu koncerts',municipality:'Cēsu novads',settlement:'Cēsis'});
 const rural=event({id:uuid(91),title:'Balle',municipality:'Limbažu novads',settlement:'Limbaži',date_from:'2026-12-27'});
 const picked=pickDay([...many,other],5);
 assert.equal(picked.length,5);assert(picked.includes(other));
 const home=homeList([...many,other,rural],today);
 assert.equal(home.items.length,15);
 assert(home.items.every(e=>e.date_from>=today&&e.date_from<='2026-12-30'));
 const weekend=weekendList([...many,other,rural],today);
 assert.deepEqual(weekend.window,{from:'2026-12-26',to:'2026-12-27'});
 assert.deepEqual(weekend.groups.map(g=>[g.slug,g.items.length]),[['riga',8],['cesis',1]]);
 assert.deepEqual(weekend.other.map(e=>e.t),['Balle']);
});

test('the texts are English, British and calm',()=>{
 assert.deepEqual(Object.keys(TOPICS).sort(),[...HOME_GROUP_KEYS].filter(k=>k!=='family').sort());
 const strings=[];
 const walk=v=>{if(typeof v==='function')strings.push(v('Riga'));else if(typeof v==='string')strings.push(v);else if(v&&typeof v==='object')Object.values(v).forEach(walk);};
 walk({EN:{...EN,switchToLv:''},TOPICS});
 for(const s of strings){assert.doesNotMatch(s,/[āčēģīķļņšūž!]/i,s);assert.doesNotMatch(s,/\b(organizer|theater|color|center)\b/i,s);}
});

// Words written into the pages themselves would miss lib/en/texts.js and its reader.
test('the English pages keep their words in lib/en/texts.js',()=>{
 const files=readdirSync('app/en',{recursive:true}).filter(f=>String(f).endsWith('.jsx'));
 assert(files.length>=9);
 for(const f of files){
  const code=readFileSync('app/en/'+f,'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm,'');
  assert.doesNotMatch(code,/>[^<>{}=]*[A-Za-z]{3,}[^<>{}=]*<\/(p|h1|h2|a|button|span|label)>/,f);
  assert.doesNotMatch(code,/[āčēģīķļņšūž]/i,f);
 }
});
