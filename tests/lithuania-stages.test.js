import test from 'node:test';
import assert from 'node:assert/strict';
import {LITHUANIA_STAGES,druskPlace,priceDruskininkai,priceKfilh} from '../supabase/functions/_shared/lithuania-stages.js';
import {LITHUANIA_SITES} from '../supabase/functions/_shared/lithuania-events.js';
import {ABROAD_SITES} from '../supabase/functions/_shared/abroad-events.js';
import {FAMILY_TAG,STAGE_SITES,planRun,showDays} from '../supabase/functions/_shared/stage-events.js';

// Cards as the sites sent them on 25.12.2026, shortened.
const TODAY='2026-12-25',TO='2027-03-25',S=LITHUANIA_STAGES;

test('Klaipėda musical theatre: the season is named on the front page; halls are one house, tours abroad left out',()=>{
 assert.deepEqual(S.klaipedamuz.requests(TODAY,TO,'<a href="https://klaipedosmuzikinis.lt/sezonai/sezonas-2025-2026/"></a><a href="https://klaipedosmuzikinis.lt/sezonai/sezonas-2026-2027/"></a><a href="https://klaipedosmuzikinis.lt/sezonai/sezonas-2026-2027/"></a>'),[{url:'https://klaipedosmuzikinis.lt/sezonai/sezonas-2026-2027/'}]);
 const card=(day,hour,title,path,hall,genre,mark='')=>'<div\n class="col-12 col-md-6 mb-30 mb-md-40 event cat-0 loc-30"\n data-date="'+day+'"\n data-type="12 "><div class="home-events__card"><a class="home-events__image" href="https://klaipedosmuzikinis.lt/repertuaras/'+path+'/"><div class="home-events__image-types"><span> '+mark+'</span></div></a>'
  +'<div\n class="d-flex justify-content-between fs-14 fw-semi-bold"> <div class=""> '+hall+' </div> <div class="text-lowercase text-right"> 03 06, Šeštadienis, '+hour+' </div> </div><a class="h2 mb-5 home-events__title d-block text-uppercase"\n href="https://klaipedosmuzikinis.lt/repertuaras/'+path+'/"\n role="button"> '+title+' </a><div class="home-events__genre"> '+genre+'&nbsp </div><a href="https://klaipedosmuzikinis.koobin.com/lt/x">Pirkti</a></div></div>';
 const list=S.klaipedamuz.parse(card('2027 03 06','18:00','G. BIZET opera &#8222;KARMEN&#8221;','karmen','Salė „Jūra“','Opera','Premjera')+card('2026 12 29','18:30','MAMMA MIA!','mamma-mia','Salė „Jūra“','Miuziklas','Išparduotas')+card('2027 01 24','14:00','K. JENKINS koncertas','jenkins','Kretingos kultūros centro didžioji salė','Koncertas','Gastrolės')
  +card('2027 01 02','10:30','MAŽYLIS MOCARTAS','mazylis','I aukšto fojė','Vaikams')+card('2027 02 01','18:00','Karmen','k','Pernu koncertų salė','Opera','Gastrolės'));
 assert.deepEqual(list.map(i=>[i.key,i.title,i.timeFrom,i.venue,i.category,i.soldOut,i.tags]),[
  ['/repertuaras/karmen:2027-03-06','G. BIZET opera „KARMEN”','18:00','Klaipėdos valstybinis muzikinis teatras','Izrāde',false,[]],['/repertuaras/mamma-mia:2026-12-29','MAMMA MIA!','18:30','Klaipėdos valstybinis muzikinis teatras','Izrāde',true,[]],
  ['/repertuaras/jenkins:2027-01-24','K. JENKINS koncertas','14:00','Kretingos kultūros centras','Koncerts',false,[]],['/repertuaras/mazylis:2027-01-02','MAŽYLIS MOCARTAS','10:30','Klaipėdos valstybinis muzikinis teatras','Teātris',false,[FAMILY_TAG]]]);
});

test('Švyturys arena: one or two days, the lowest price, marks',()=>{
 const card=(when,title,slug,sum,mark='')=>'<div class="events-item col"><div class="events-item-inner">'+(mark?'<div class="event-tag" style="x"> '+mark+' </div>':'')+'<div class="date-text"><div class="date"><div class="h5"> '+when+' </div></div><div class="text"><div class="h4"> '+title+' </div>'+(sum?'<div class="h5"> Bilietai nuo: '+sum+' € </div>':'')+'<a href="https://www.svyturioarena.lt/events/'+slug+'/">Plačiau</a></div></div></div></div>';
 const list=S.svyturio.parse(card('2027 02 06 / 08:00 &#8211; 2027 02 07 / 17:00','Tarptautinė mugė „Sentimentai“','sentimentai','1.00')+card('2027 01 16 / 16:30','Betsson-LKL: „Neptūnas” – „Rytas”','lkl','17.00')+card('2027 01 18 / 19:00','Klaipėdos Mados savaitė','mada','50.30','Atšauktas')+card('2027 01 02 / 20:00','Real McCoy','real','39.00','Prekyba sustabdyta'));
 assert.deepEqual(list.map(i=>[i.key,i.dateTo,i.timeFrom,i.category,i.price_text,i.soldOut,i.cancelled]),[['/events/sentimentai','2027-02-07',null,'Tirgus','no 1 €',false,false],['/events/lkl:2027-01-16','2027-01-16','16:30','Basketbols','no 17 €',false,false],
  ['/events/mada:2027-01-18','2027-01-18','19:00','Koncerts','no 50,30 €',false,true],['/events/real:2027-01-02','2027-01-02','20:00','Koncerts','no 39 €',true,false]]);
});

test('Kaunas musical theatre: sold out in the place of the ticket link; pages as far as the window',()=>{
 const card=(day,title,slug,tag,sold)=>'<li class="product type-product post-1"><span class="product__tag">'+tag+'</span><h3 class="product__title">'+title+'</h3><div class="product__event-info product__event-info--date">'+day+', sekmadienis</div><div class="product__event-info product__event-info--time">18:00</div>'
  +(sold?'<span class="button product__event-info--sold">Išparduota</span>':'')+'<a href="https://www.muzikinisteatras.lt/shows/'+slug+'/">Daugiau</a></li>',next='<a href="https://www.muzikinisteatras.lt/repertuaras/page/2/">2</a>';
 const html=card('2026-12-26','KARMEN_','karmen','Šokio spektaklis',true)+card('2027-01-10','Sniego karalienė','sniego','Vaikams',false);
 assert.deepEqual(S.kaunasmuz.parse(html).map(i=>[i.key,i.title,i.timeFrom,i.category,i.soldOut,i.tags]),[['/shows/karmen:2026-12-26','KARMEN','18:00','Izrāde',true,[]],['/shows/sniego:2027-01-10','Sniego karalienė','18:00','Teātris',false,[FAMILY_TAG]]]);
 const url='https://www.muzikinisteatras.lt/repertuaras/';
 assert.deepEqual([S.kaunasmuz.next(html+next,url,TO),S.kaunasmuz.next(html,url,TO),S.kaunasmuz.next(html+next+card('2027-04-01','X','x','Opera'),url,TO)],[url+'page/2/',null,null]);
});

test('Kaunas philharmonic: days without a year, "Išparduota!", season tickets, the price on the page',()=>{
 const card=(month,day,title,slug,kinds)=>'<div class="event wow fadeInUp"><a href="https://kakava.lt/x" class="ticket-link">Bilietai</a><div class="event-date-month">'+month+'</div><div class="event-date-day"> <span>'+day+'</span></div><h2 class="event-title"><a href="https://kaunofilharmonija.lt/'+slug+'/">'+title+'</a></h2></div><div class="event-additional-meta-container"> <strong>Sekmadienis, 12:00</strong> / <a href="#">'+kinds+'</a> </div>';
 const list=S.kaunasfilh.parse(card('gruodžio','27','Išparduota! KONCERTŲ CIKLAS „NUO ŠV. KALĖDŲ“. KALĖDŲ DŽIAZAS','dziazas','Pramoginė muzika')+card('sausio','29','2027 m. PAVASARIO KONCERTŲ ABONEMENTAS','abonementas','Abonementas')+card('vasario','07','MUZIKINĖ POPIETĖ „MOZARTO MUZIKOS EFEKTAS“','popiete','Koncertas šeimai')+card('kovo','08','Ekskursija „Rūmų istorija“','eks','Ekskursija'),TODAY);
 assert.deepEqual(list.map(i=>[i.key,i.title,i.timeFrom,i.category,i.soldOut,i.tags,i.price_status]),[['/dziazas:2026-12-27','KALĖDŲ DŽIAZAS','12:00','Koncerts',true,[],'unknown'],['/popiete:2027-02-07','MUZIKINĖ POPIETĖ „MOZARTO MUZIKOS EFEKTAS“','12:00','Koncerts',false,[FAMILY_TAG],'unknown'],['/eks:2027-03-08','Ekskursija „Rūmų istorija“','12:00','Ekskursija',false,[],'unknown']],
  'the list says nothing of the price, so the one read from the page stays');
 assert.deepEqual(['<p>Bilietai : 30, 40 Eur, riboto matomumo vieta – 15 Eur. Nuolaidos netaikomos.</p>','<p>Bilietai: 12,50 Eur</p>','<p>x</p>'].map(h=>[priceKfilh(h).price_status,priceKfilh(h).price_text]),[['paid','15–40 €'],['paid','12,50 €'],['paid',null]]);
});

test('Žalgiris arena: no page of its own, the price from the notes, a game has no text',()=>{
 const card=(day,time,name,kind,notes,text)=>'<div role="listitem" class="events_item w-dyn-item"><p fs-cmsfilter-field="date">'+day+'</p><p fs-cmsfilter-field="time">'+time+'</p><p fs-cmsfilter-field="location">Žalgirio arena</p><p fs-cmsfilter-field="category">'+kind+'</p><p fs-cmsfilter-field="name" class="x">'+name+'</p>'
  +notes.map(n=>'<div class="event-detail no-caps"><img src="a.svg"/><p>'+n+'</p></div>').join('')+'<div class="text-rich-text w-richtext"><p>'+text+'</p></div></div>';
 const html=card('2026-12-28','19:00','2 METRAI | Linksmiausias Kalėdinis Šou','Koncertas',['Trukmė: ~2 val.','Nuo 39,00 EUR; arenos mokestis: 4,00 EUR'],'Po sėkmingo turo projektas grįžta į didžiausią šalies sceną.')+card('2027-01-07','20:00','Kauno „Žalgiris“ – „Paris Basketball“','Eurolyga',[],'Durys 18:00 val.');
 assert.deepEqual(S.zalgirio.parse(html).map(i=>[i.key,i.timeFrom,i.category,i.price_text,i.about,i.page]),[['/renginiai/2-metrai-linksmiausias-kaledinis-sou:2026-12-28','19:00','Koncerts','no 39 €','Po sėkmingo turo projektas grįžta į didžiausią šalies sceną.',false],
  ['/renginiai/kauno-zalgiris-paris-basketball:2027-01-07','20:00','Basketbols',null,'Eirolīgas spēle.',false]]);
 const next='<a href="?b9c41bb1_page=2" aria-label="Next" class="w-pagination-next button"></a>';
 assert.deepEqual([S.zalgirio.next(html+next,'',TO),S.zalgirio.next(html+next,'','2027-01-01'),S.zalgirio.next(html,'',TO)],['https://www.zalgirioarena.lt/renginiai?b9c41bb1_page=2',null,null]);
});

test('Lithuanian National Opera: JSON in the page, two hours of a day are one event',()=>{
 const show=(title,path,d,h,hall,genre)=>({view_url:'/-repertuaras/'+path,title,category_title:genre,location_title:hall,date_time:{y:'2026',m:'12',d,h24:h,i:'00'},ticket:{status:'buynow',status_title:'Pirkti'}});
 const list=S.lnobt.parse('<script>var calendarEvent={"calendar":{"min":"2026-12-27"},"shows":'+JSON.stringify([show('Muzika mažoms nosytėms','muzika-e62','30','10','LNOBT Raudonoji fojė','Spektaklis vaikams'),show('Muzika mažoms nosytėms','muzika-e62','30','12','LNOBT Raudonoji fojė','Spektaklis vaikams'),show('Traviata','traviata-e73','30','18','LNOBT  Didžioji salė','Opera'),show('Už scenos ribų: kur gimsta spektakliai','uz-e241','5','11',null,'Kiti'),show('Žizel','zizel-e1','29','18','Nidos bažnyčia','Baletas')])+'}; var months=["Sausio"];</script>');
 assert.deepEqual(showDays(list).map(i=>[i.key,i.times,i.venue,i.category,i.tags]),[['/-repertuaras/uz-e241:2026-12-05',['11:00'],'Lietuvos nacionalinis operos ir baleto teatras','Ekskursija',[]],
  ['/-repertuaras/muzika-e62:2026-12-30',['10:00','12:00'],'Lietuvos nacionalinis operos ir baleto teatras','Izrāde',[FAMILY_TAG]],['/-repertuaras/traviata-e73:2026-12-30',['18:00'],'Lietuvos nacionalinis operos ir baleto teatras','Izrāde',[]]]);
});

test('National philharmonic: Vilnius time, towns, concerts abroad left out, sold out',()=>{
 const c=(id,o)=>({title:'Koncertas '+id,date:'1798477200',location_title:'Filharmonijos Didžioji salė',city_title:'Vilnius',genre_title:'Kamerinės muzikos koncertas',categories_titles:'',price:'21',is_ended:'0',is_tickets:'1',view_url:'/koncertai/437/x-y.-z/event-'+id,full_text:'<p>Gražiausias metų šventes kviečia švęsti ansamblis „Grand Trio Vilnius“.</p>',...o});
 const list=S.filharmonija.parse(JSON.stringify({success:true,list:{'2026-12':{list:[c(1),c(2,{is_tickets:'0'}),c(3,{location_title:'Šv. Jonų bažnyčia',price:'',is_ended:'1',is_tickets:'0'}),c(4,{city_title:'Varšuva, Lenkija'}),c(5,{genre_title:'Koncertas kūdikiams'})]}}}));
 assert.deepEqual(list.map(i=>[i.key,i.timeFrom,i.address,i.price_text,i.soldOut,i.tags]),[['/koncertai/event-1:2026-12-28','19:00','Lietuvos nacionalinė filharmonija, Aušros Vartų g. 5, Vilnius','no 21 €',false,[]],['/koncertai/event-2:2026-12-28','19:00','Lietuvos nacionalinė filharmonija, Aušros Vartų g. 5, Vilnius','no 21 €',true,[]],
  ['/koncertai/event-3:2026-12-28','19:00','Šv. Jonų bažnyčia, Vilnius',null,false,[]],['/koncertai/event-5:2026-12-28','19:00','Lietuvos nacionalinė filharmonija, Aušros Vartų g. 5, Vilnius','no 21 €',false,[FAMILY_TAG]]]);
 assert.equal(list[0].about,'Gražiausias metų šventes kviečia švęsti ansamblis „Grand Trio Vilnius“.');
});

test('National drama theatre and the small theatre of Vilnius: attributes, guests elsewhere, a moved evening',()=>{
 const item=(title,slug,hour,hall,buy=true)=>'<div class="item clearfix" tooltip="'+title+'" tooltip_uri="https://www.teatras.lt/lt/spektakliai/'+slug+'/"'+(buy?' tooltip_uribuy="https://www.bilietai.lt/x"':'')+' tooltip_hall="'+hall+'"><strong>'+hour+'</strong><p class="details">x</p></div>';
 const drama=S.lndt.parse('<div style="display:none" date="2027-01-12"><p><strong>Sausis 12</strong></p>'+item('SKAITYMAI REGIONUOSE: ŽEMĖ DEGA','skaitymai','18:00','Ruklos kultūros centras',false)+item('Moli&egrave;re. TARTIUFAS','tartiufas','18:30','Didžioji salė')+'</div><div style="display:none" date="2027-01-13">'+item('Šokio spektaklis „Glow“','glow','19:30','Mažoji salė')+'</div>');
 assert.deepEqual(drama.map(i=>[i.key,i.title,i.timeFrom,i.venue,i.category,i.price_status]),[['/lt/spektakliai/skaitymai:2027-01-12','SKAITYMAI REGIONUOSE: ŽEMĖ DEGA','18:00','Ruklos kultūros centras','Teātris','unknown'],['/lt/spektakliai/tartiufas:2027-01-12','Molière. TARTIUFAS','18:30','Lietuvos nacionalinis dramos teatras','Teātris','paid'],['/lt/spektakliai/glow:2027-01-13','Šokio spektaklis „Glow“','19:30','Lietuvos nacionalinis dramos teatras','Izrāde','paid']]);
 const event=(day,name,slug,when,tag)=>'<div class="event" data-event-date="'+day+'" data-event-category=""><div class="top"><a class="sh" href="https://www.vmt.lt/spektakliai/'+slug+'"></a><div class="name"> '+name+' </div></div><div class="row-cta"><div class="name"> '+when+' </div><span class="tag">'+tag+'</span><a href="https://www.bilietai.lt/x" class="tag small ticket"></a></div></div>';
 const small=S.vmt.parse(event('2027-01-28','Maskaradas | Kauno kultūros centre „Girstutis“','maskaradas','Sausio 28 d. (ketvirtadienis) 18:30','')+event('2027-02-05','PERKELTAS IŠ SPALIO 29 d. | Kantas','kantas','Vasario 5 d. (penktadienis) 18:00','Spektaklis')+event('2027-01-10','Mano batai buvo du','batai','Sausio 10 d. (sekmadienis) 13:00','Vaikams')+event('2027-03-01','Maskaradas | Alytaus teatre','maskaradas','Kovo 1 d. (pirmadienis) 18:30',''));
 assert.deepEqual(small.map(i=>[i.key,i.title,i.timeFrom,i.venue,i.cancelled,i.tags]),[['/spektakliai/maskaradas:2027-01-28','Maskaradas','18:30','Kauno kultūros centras „Girstutis“',false,[]],['/spektakliai/kantas:2027-02-05','Kantas','18:00','Valstybinis Vilniaus mažasis teatras',false,[]],['/spektakliai/batai:2027-01-10','Mano batai buvo du','13:00','Valstybinis Vilniaus mažasis teatras',false,[FAMILY_TAG]]],
  'a place that is not known yet waits');
});

test('Compensa: each event once, the title without the town',()=>{
 const card=(when,title,slug,kind)=>'<p aria-label="post-category" class="renginio-data-ir-laikas">'+when+'</p><p class="rengio-tipas">'+kind+'</p><a aria-label="post" href="/renginiai/'+slug+'" class="renginio-pavadinimas">'+title+'</a>';
 const one=card('2027-02-03 19:00','PAPILDOMAS. PREMJERA. Komedija ,,DRAMMA ITALIANO” / VILNIUS','dramma','Spektakliai'),list=S.compensa.parse(one+card('2027-02-10 9:00','HR sėkmės formulė 2027','hr','Kitos paslaugos')+card('2027-01-15 20:00','SOLO ANSAMBLIS on tour | COMPENSA, VILNIUS','solo','Koncertai')+card('2027-02-13 19:00','SQUIRT: The Las Vegas Show','s','Šou pasirodymai')+one);
 assert.deepEqual(list.map(i=>[i.key,i.title,i.timeFrom,i.category]),[['/renginiai/dramma:2027-02-03','Komedija „DRAMMA ITALIANO”','19:00','Teātris'],['/renginiai/hr:2027-02-10','HR sėkmės formulė 2027','09:00',null],['/renginiai/solo:2027-01-15','SOLO ANSAMBLIS on tour','20:00','Koncerts']]);
});

test('Utena: the place is on the page; an event after the last of the short list is not missing',()=>{
 const card=(day,hour,title,slug)=>'<div class="brxe-kggael"><div class="brxe-hgueey">'+day+'</div><div class="brxe-tveevx">'+hour+'</div></div><h5 class="brxe-heading"><a href="https://utenoskc.lt/renginiai/'+slug+'/">'+title+'</a></h5>';
 const [senior,oak]=S.utena.parse(card('2026-12-30','18:00','SENJORAI','senjorai')+card('2027-01-09','17:00','Klykių ąžuolo legenda','klykiu'));
 const page=(place,text)=>'<h2 id="a" class="brxe-heading">X</h2><h5 id="b" class="brxe-heading">'+place+'</h5><div id="c" class="brxe-text"><p>'+text+'</p></div><footer></footer>';
 const at=S.utena.detail(oak,page('Klykių kaimas, Utenos rajonas','Pačioje Klykių širdyje šis ąžuolas ošia jau apie 350 metų.')),home=S.utena.detail(senior,page('Utenos kultūros centras, Aušros g. 49, Utena, Lietuva','Spektaklis pagal italų dramaturgo pjesę „Geležinė karta“, kurią režisavo Rolandas Kazlas.'));
 assert.deepEqual([at.venue,at.address,at.page,home.address,home.category,S.utena.detail(oak,'<html></html>')],['Klykių kaimas','Klykių kaimas, Utenos rajonas',false,'Utenos kultūros centras, Aušros g. 49, Utena','Teātris',null]);
 const stored=['2027-01-05','2027-01-09','2027-01-15'].map((d,n)=>({id:n,import_key:'utenoskc.lt:/renginiai/kitas'+n+':'+d,status:'published',date_from:d,date_to:d,title:'x'}));
 assert.deepEqual(planRun([home,at],stored,{domain:'utenoskc.lt',today:TODAY,windowTo:TO,partial:true}).gone.map(s=>s.date_from),['2027-01-05']);
 assert.equal(planRun([home,at],stored,{domain:'utenoskc.lt',today:TODAY,windowTo:TO}).gone.length,3);
});

test('Druskininkai: place and street in one line, what goes on now has no day, an event entered twice',()=>{
 assert.deepEqual(['CITUS Druskininkų kultūros ir kongresų rūmai Maironio g. 7A, Druskininkai','Druskininkų amatų centras „Menų kalvė“ M. K. Čiurlionio g. 27, Druskininkai','Žako Lipšico muziejus Šv. Jokūbo g. 17, Druskininkai','Druskininkų Kolonada V.Kudirkos 22','Snow arena Nemuno kelias 2, Mizarų kaimas,Druskininkų savivaldybė','Įvairios Druskininkų erdvės Druskininkai'].map(v=>druskPlace(v).address),
  ['CITUS Druskininkų kultūros ir kongresų rūmai, Maironio g. 7A, Druskininkai','Druskininkų amatų centras „Menų kalvė“, M. K. Čiurlionio g. 27, Druskininkai','Žako Lipšico muziejus, Šv. Jokūbo g. 17, Druskininkai','Druskininkų Kolonada, V.Kudirkos 22, Druskininkai','Snow arena, Nemuno kelias 2, Druskininkai','Įvairios Druskininkų erdvės, Druskininkai']);
 const card=(id,title,when,hour,kinds)=>'<div class="col-12 col-sm-6 list-item" data-id="1"><div class="place-title">'+kinds+'</div><a href="https://renginiai.druskininkai.lt/renginys/'+id+'/x" class="card-title">'+title+'</a><p class="card-text"><i class="icon-vieta blue"></i> <span>„GRAND SPA Lietuva“ V. Kudirkos g. 45</span></p><i class="icon-kalendorius orange"></i> <span>'
  +(when?"<span class='date-duration'>"+when+" </span> <span class='time-duration'>"+hour+'</span>':'Vyksta dabar')+'</span></div>';
 const html=card(1,'Šilko paroda','','','Parodos')+card(2,'Mono spektaklis „Dar nematomi dalykai“','gruodžio 29','17:00','Spektakliai')+card(3,'DOMINO teatro premjera „Klinika“','2027 sausio 16','17:00','Spektakliai')+card(4,'DOMINO teatras premjera „KLINIKA“','2027 sausio 16','17:00','Spektakliai')+card(5,'Kamanių šilelis','2027 sausio 17','20:00','Koncertai, Vaikams');
 assert.deepEqual(S.druskininkai.parse(html,TODAY).map(i=>[i.key,i.timeFrom,i.category,i.tags]),[['/renginys/2:2026-12-29','17:00','Teātris',[]],['/renginys/3:2027-01-16','17:00','Teātris',[]],['/renginys/5:2027-01-17','20:00','Koncerts',[FAMILY_TAG]]]);
 const first=S.druskininkai.requests()[0].url;
 assert.deepEqual([S.druskininkai.next(html,first,TO,TODAY),S.druskininkai.next(html,first+'&page=2',TO,TODAY),S.druskininkai.next(html,first,'2027-01-01',TODAY),S.druskininkai.next('<html></html>',first,TO,TODAY)],[first+'&page=2',first+'&page=3',null,null]);
 assert.deepEqual(['<div class="card-footer paid d-flex">Pirkti&nbsp;<span class="price">35,00 &euro;</span></div><div class="card mt-4">','<div class="card-footer free d-flex"> Renginys nemokamas</div><div class="card mt-4">','<p>x</p>'].map(h=>{const p=priceDruskininkai(h);return [p.price_status,p.price_text];}),[['paid','35 €'],['free','Bezmaksas'],['unknown',null]]);
});

test('every site has a domain of its own, a text and an answer to an empty page',()=>{
 const all=[STAGE_SITES,ABROAD_SITES,LITHUANIA_SITES,S],domains=all.flatMap(s=>Object.values(s).map(x=>x.domain)),names=all.flatMap(s=>Object.keys(s));
 assert.equal(new Set(domains).size,43);
 assert.deepEqual([domains.length,new Set(names).size],[43,43]);
 for(const s of Object.values(S)){
  assert.ok(s.country==='LT'&&s.calendar.includes(s.domain));
  assert.deepEqual(s.parse('<html></html>',TODAY,s.calendar),[]);
 }
});
