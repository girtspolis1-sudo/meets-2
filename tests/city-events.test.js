import test from 'node:test';
import assert from 'node:assert/strict';
import {dayMonth,splitPlace,parseDaugavpils,parseJelgava,parseValmiera,parseCesis,parseLiepaja,groupRunning,sameGame,parseKuldiga,kuldigaRequest,shortText,parseJelgavaDescription,uniqueItems,parseRezekne,parseRezekneEvent,priceOf,parseOlaineMonth,olaineMonthPage,parseOlaineEvent,mergeDetail,parseVentspils,parseVentspilsEvent,nearTime,parseMadona,madonaMonthPage,parseMadonaEvent,
 parseAluksne,aluksneIndex,mergeOpenRuns,readWhen,placeName,titleFrom,sentences,withoutContacts,parseKoncertzale,parseKoncertzaleDescription,sameTitle,nightTails,endsAfterMidnight,isOpeningHours,SITES} from '../supabase/functions/_shared/city-events.js';

test('dayMonth picks the year nearest after today',()=>{
 assert.equal(dayMonth('12','Nov','2026-11-12'),'2026-11-12');
 assert.equal(dayMonth('3','Jan','2026-11-12'),'2027-01-03');
 assert.equal(dayMonth('20','Okt','2026-11-12'),'2026-10-20');
 assert.equal(dayMonth('5','Xyz','2026-11-12'),null);
});

test('splitPlace keeps the venue name and the full address',()=>{
 assert.deepEqual(splitPlace('Kultūras nams, Lielā zāle, Kr. Barona iela 6, Jelgava'),{venue:'Kultūras nams',address:'Kultūras nams, Lielā zāle, Kr. Barona iela 6, Jelgava'});
 assert.deepEqual(splitPlace('18. novembra iela 8, Daugavpils'),{venue:'18. novembra iela 8, Daugavpils',address:'18. novembra iela 8, Daugavpils'});
 assert.deepEqual(splitPlace(''),{venue:null,address:null});
});

test('Daugavpils cards',()=>{
 const html='<div class="col-xs-6 col-sm-4 col-md-4 col-lg-3"> <a href="https://www.daugavpils.lv/afisa/koncerts-1" title="x"> <div class="event-date pink"> <span class="date">14</span> <span class="month">Nov</span> <span class="time">19:00</span> </div> <div class="event-text"> <h3>Koncerts &#8220;Rudens&#8221;</h3> <p class="place">Vienības nams, Rīgas iela 22a, Daugavpils</p> </div> </a> </div>'
  +'<div class="col-xs-6 col-sm-4 col-md-4 col-lg-3"> <a href="https://www.daugavpils.lv/afisa/bez-datuma"><h3>Bez datuma</h3></a></div>';
 const [e,...rest]=parseDaugavpils(html,'2026-11-12');
 assert.equal(rest.length,0,'a card without a date is skipped');
 assert.equal(e.title,'Koncerts “Rudens”');
 assert.equal(e.dateFrom,'2026-11-14');
 assert.equal(e.timeFrom,'19:00');
 assert.equal(e.venue,'Vienības nams');
 assert.equal(e.address,'Vienības nams, Rīgas iela 22a, Daugavpils');
 assert.equal(e.key,'/afisa/koncerts-1');
});

test('Jelgava cards, with the "changed" prefix removed and a date range',()=>{
 const html='<div class="events-wrap col-24"> <div class="events-dates"> <i></i> 13.11.2026 - 15.11.2026 </div> <div class="events-times"> <i></i> 12:00 - 14:30 </div>'
  +'<div class="events-title"> <a href="https://www.jelgava.lv/pasakumi/dzeja/"> MAINĪTS PASĀKUMA NORISES LAIKS! Dzejas konkurss</a> </div>'
  +'<div class="events-places"> <i></i> Muzejs, Akadēmijas iela 10, Jelgava </div> <div class="events-price"> Bez maksas </div></div>';
 const [e]=parseJelgava(html);
 assert.equal(e.title,'Dzejas konkurss');
 assert.equal(e.dateFrom,'2026-11-13');
 assert.equal(e.dateTo,'2026-11-15');
 assert.equal(e.timeFrom,'12:00');
 assert.equal(e.timeTo,'14:30');
 assert.equal(e.venue,'Muzejs');
 assert.equal(e.price_status,'free');
 const [agreed]=parseJelgava(html.replace('12:00 - 14:30','00:00'));
 assert.deepEqual([agreed.timeFrom,agreed.timeTo],[null,null],'midnight is no hour');
});

test('Valmiera JSON',()=>{
 const items=parseValmiera([
  {summary:'Grupas koncerts',content:'<p><strong>14. novembrī</strong> koncerts.</p>',startDate:'2026-11-14',endDate:'2026-11-14',
   link:'https://www.valmierasnovads.lv/events/koncerts/',timeFrom:'19:00',place:'Valmieras Kultūras centrā'},
  {summary:'Svešs',startDate:'2026-11-14',link:'https://example.lv/x'},
  {summary:'Bez datuma',link:'https://www.valmierasnovads.lv/events/y/'}]);
 assert.equal(items.length,1);
 assert.equal(items[0].venue,'Valmieras Kultūras centrā');
 assert.equal(items[0].description,'14. novembrī koncerts.');
 assert.equal(items[0].key,'/events/koncerts');
});

test('Cēsis rows with price',()=>{
 const html='<div class="row results-event"> <span class="date">12.11.2026</span> <span class="time">18:00</span> <a class="title" href="https://pasakumi.cesis.lv/pasakums/filma/">Filma</a> <span class="location">Jaunpiebalgas Kultūras centrs</span> <span class="price">3€</span></div>'
  +'<div class="row results-event"> <span class="date">12.11.2026</span> <span class="time"></span> <a class="title" href="https://pasakumi.cesis.lv/pasakums/stunda/">Stunda</a> <span class="location">Bibliotēka</span> <span class="price">Bez maksas</span></div>';
 const [a,b]=parseCesis(html);
 assert.equal(a.price_status,'paid');
 assert.equal(a.timeFrom,'18:00');
 assert.equal(b.timeFrom,null);
 assert.equal(b.price_status,'free');
});

test('uniqueItems drops a repeated key and date',()=>{
 const a={key:'/x',dateFrom:'2026-11-12'};
 assert.equal(uniqueItems([a,{...a},{key:'/x',dateFrom:'2026-11-13'}]).length,2);
});

const liepajaRow=(date,id,day,title,when,place,fee)=>'<li >\n<a href="https://kalendars.liepaja.lv/lv/'+date+':'+id+':'+day+'/"><span class="img"></span></a>\n'
 +'<a class="title" href="https://kalendars.liepaja.lv/lv/'+date+':'+id+':'+day+'/">\n<h3>'+title+'</h3>\n</a>\n'
 +'<div class="event-date">'+when+'</div>\n<div class="event-place">'+place+'</div>\n<div class="event-fee"> '+fee+' </div>\n</li>';

test('Liepāja rows: date from the address, time, place and price',()=>{
 const html='<ul class="special-offers"><li><a href="https://kalendars.liepaja.lv/lv/2026-12-08:51255" title="Top"><span class="title">Top</span></a></li></ul><ul>'
  +liepajaRow('2026-12-09','50668','211095','Mariači Ziemassvētki | Liepājas teātra mazā zāle','Trešdiena, 9. decembris, 14.00','Koncertzāle &quot;Lielais dzintars&quot;',
   '<a href="https://www.bilesuparadize.lv/lv/event/178694"> 15 &euro; <img src="x.svg"></a>')
  +liepajaRow('2026-12-12','51080','213101','Saulgriežu mistērijas','Sestdiena, 12. decembris, 9.00','Ventspils ielas parks','<a href="x"> Bezmaksas <img src="x.svg"></a>')
  +liepajaRow('2026-12-13','1','2','','Svētdiena, 13. decembris, 10.00','Bez nosaukuma','')
  +liepajaRow('2027-01-23','3','4','Izstāde','Sestdiena, 23. janvāris, 0.00','Liepājas muzejs','')+'</ul>';
 const [a,b,c,...rest]=parseLiepaja(html);
 assert.equal(rest.length,0,'the top slider and a row without a title are skipped');
 assert.equal(c.timeFrom,null,'0.00 is no hour');
 assert.equal(a.key,'/e/50668');
 assert.equal(a.url,'https://kalendars.liepaja.lv/lv/2026-12-09:50668:211095/');
 assert.equal(a.title,'Mariači Ziemassvētki | Liepājas teātra mazā zāle');
 assert.equal(a.dateFrom,'2026-12-09');
 assert.equal(a.dateTo,'2026-12-09');
 assert.equal(a.timeFrom,'14:00');
 assert.equal(a.venue,'Koncertzāle "Lielais dzintars"');
 assert.equal(a.price_status,'paid');
 assert.equal(a.price_text,'15 €');
 assert.equal(b.timeFrom,'09:00');
 assert.equal(b.price_status,'free');
});

test('Liepāja pages ask for the import window from the day before',()=>{
 assert.equal(SITES.liepaja.pages(3,'2026-12-07','2027-03-07'),'https://kalendars.liepaja.lv/lv/page:3,date_from:2026-12-06,date_until:2027-03-07,a:f');
 assert.match(SITES.liepaja.pages(1,'2027-01-01','2027-04-01'),/date_from:2026-12-31,/);
});

test('Liepāja: which rows may be the second day of a night out',()=>{
 const row=(key,date,time='22:00')=>({key,dateFrom:date,dateTo:date,timeFrom:time});
 const tails=nightTails([
  row('/e/1','2026-12-31'),row('/e/1','2027-01-01'),
  // Two nights in a row and the morning after: only the last row can be a second day.
  row('/e/2','2027-01-08'),row('/e/2','2027-01-09'),row('/e/2','2027-01-10'),
  // Every Friday, two days each time.
  row('/e/3','2027-01-15'),row('/e/3','2027-01-16'),row('/e/3','2027-01-22'),row('/e/3','2027-01-23'),
  // Not in the evening, another hour, no hour, another event, a single day.
  row('/e/4','2027-02-27','09:00'),row('/e/4','2027-02-28','09:00'),
  row('/e/5','2027-02-01','18:00'),row('/e/5','2027-02-02','19:00'),
  row('/e/6','2027-02-01',null),row('/e/6','2027-02-02',null),
  row('/e/7','2027-01-02'),row('/e/8','2027-01-03')]);
 assert.deepEqual(tails.map(t=>[t.key,t.dateFrom]),[['/e/1','2027-01-01'],['/e/2','2027-01-10'],['/e/3','2027-01-16'],['/e/3','2027-01-23']]);
});

test('Liepāja: the opening hours of a place are not an event',()=>{
 const row=(key,title,venue)=>({key,title,venue,dateFrom:'2026-12-30',dateTo:'2026-12-30',timeFrom:'13:00'});
 const hours=row('/e/51696','Pneimatiska šautuve "Lodīte"','Pneimatiskā šautuve "Lodīte"');
 const cup=row('/e/51697','Amatieru šaušanas turnīrs','Pneimatiskā šautuve "Lodīte"');
 assert.deepEqual(SITES.liepaja.group([hours,cup],new Set()).map(i=>i.key),['/e/51697']);
 assert.equal(isOpeningHours(row('/e/1','Koncerts Lodītē','Lodīte')),false);
 assert.equal(isOpeningHours(row('/e/2','Koncerts',null)),false);
});

test('Liepāja event page: does the evening end after midnight',()=>{
 const page=when=>'<h1>Svinam</h1><ul><li class="date"><strong>'+when+'</strong></li></ul><h2>Jums varētu interesēt</h2><p>01.01.2027. 23.00–05.00 Cits klubs</p>';
 assert.equal(endsAfterMidnight(page('01.01.2027. 22.00–03.00'),'2027-01-01'),true);
 assert.equal(endsAfterMidnight(page('01.01.2027.</strong> <span>22.00 &ndash; 3.00</span><strong>'),'2027-01-01'),true);
 assert.equal(endsAfterMidnight(page('01.01.2027. 18.00–20.00'),'2027-01-01'),false,'a second performance');
 assert.equal(endsAfterMidnight(page('01.01.2027. 19.00'),'2027-01-01'),false,'no end; the listing under the event does not count');
 assert.equal(endsAfterMidnight(page('31.12.2026. 22.00–03.00'),'2027-01-02'),null,'the day is not on the page');
 assert.equal(endsAfterMidnight('<p>11.01.2027. 22.00–03.00</p>','2027-01-01'),null,'11.01. is not 1.01.');
});

test('groupRunning joins an exhibition listed every day and keeps performances apart',()=>{
 const row=(key,date,time='10:00')=>({key,dateFrom:date,dateTo:date,timeFrom:time,timeTo:null,title:key,url:'u'+date});
 const items=[
  ...['2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-15'].map(d=>row('/e/1',d)),
  row('/e/2','2026-12-10','19:00'),row('/e/2','2026-12-20','19:00'),row('/e/2','2027-01-15','18:00'),
  row('/e/3','2026-12-10'),row('/e/3','2026-12-17'),row('/e/3','2026-12-24'),row('/e/3','2026-12-31'),
  row('/e/4','2026-12-30','12:00'),row('/e/4','2026-12-31','15:00'),
  row('/e/5','2026-12-11','12:00'),row('/e/5','2026-12-11','17:00')];
 const out=groupRunning(items,new Set(['/e/4']));
 const one=out.filter(i=>i.key==='/e/1');
 assert.equal(one.length,1,'five opening days in a week become one item');
 assert.deepEqual([one[0].dateFrom,one[0].dateTo,one[0].timeFrom,one[0].importKey],['2026-12-09','2026-12-15','10:00','/e/1']);
 assert.equal(out.filter(i=>i.key==='/e/2').length,3,'three performances stay three events');
 assert.equal(out.filter(i=>i.key==='/e/3').length,4,'a weekly meeting is not dense enough to join');
 const four=out.filter(i=>i.key==='/e/4');
 assert.equal(four.length,1,'an event stored as running stays one item');
 assert.equal(four[0].timeFrom,null,'different times give no common time');
 const five=out.filter(i=>i.key==='/e/5');
 assert.equal(five.length,1,'two sessions on one day give one item');
 assert.equal(five[0].timeFrom,'12:00');
 assert.equal(five[0].importKey,undefined);
});

test('shortText keeps whole sentences or cuts at a word',()=>{
 assert.equal(shortText('Īss teksts.'),'Īss teksts.');
 assert.equal(shortText('Pirmais teikums ir garš. Otrais teikums ir vēl garāks un neietilpst.',40),'Pirmais teikums ir garš.');
 assert.equal(shortText('vārds '.repeat(20).trim(),30),'vārds vārds vārds vārds vārds…');
});

test('Jelgava event page gives a summary without ticket links',()=>{
 const html='<div class="block-article-open"><p>Koncerts &quot;Ziema&quot; notiks kultūras namā.</p><p><a href="https://bilesuserviss.lv">Biļetes</a></p>'
  +'<p>Ieeja bez maksas.</p><div class="event-organizer-title">Rīkotājs</div><p>Rīkotāja teksts</p></div>';
 assert.equal(parseJelgavaDescription(html),'Koncerts "Ziema" notiks kultūras namā. Ieeja bez maksas.');
 assert.equal(parseJelgavaDescription('<p>bez raksta</p>'),'');
});

test('sameGame finds one game written two ways and not a concert at the same hour',()=>{
 assert.equal(sameGame('Liepājas HK pret Prizma/RTU','Liepājas hokeja komanda – HK Prizma/RTU'),true);
 assert.equal(sameGame('BK &quot;Liepāja&quot; - BK &quot;Ventspils&quot;','BK Liepaja – BK Ventspils'),true);
 assert.equal(sameGame('V1: FK Kurši FSS - Masters Ulbroka','FK Kurši FSS – Masters Ulbroka'),true);
 assert.equal(sameGame('Liepājas Simfoniskā orķestra koncerts','BK Liepaja – BK Ventspils',SITES.liepaja.homeWords),false);
 assert.equal(sameGame('BK Liepāja - BK Ventspils','BK Liepaja – BK Ventspils',SITES.liepaja.homeWords),true,'the away town is a team word');
 assert.equal(sameGame('Ziemassvētku tirdziņš','Liepājas hokeja komanda – HC Panter'),false);
});

const kuldigaCard=(slug,cat,title,childs,place,euro,day)=>'<div class="ovaev-content">\n<div class="type1"><div class="desc"><div class="image-wrap">'
 +'<div class="event-thumbnail"><a href="https://kalendars.kuldigasnovads.lv/event/'+slug+'/"><img src="x.jpg"></a></div>'
 +'<div class="date-event" >'+(day?'<span class="date second_font"> '+day[0]+'. </span>':'')
 +'<span class="month-year second_font"> <span class="month"> '+(day?day[1]:'jūnijs')+' </span> <span class="year"> '+(day?day[2]:'2026')+' </span> </span></div></div>'
 +'<div class="event_post"><div class="post_cat">\n\t<a class="event_type" href="https://kalendars.kuldigasnovads.lv/event_category/'+cat+'/">'+cat+'</a></div>'
 +'<h2 class="second_font event_title">\n\t<a href="https://kalendars.kuldigasnovads.lv/event/'+slug+'/">\n\t\t'+title+'\t</a>\n</h2>'
 +'<div class="time-event">'+childs.map(c=>'<div class="time equal-date"><span class="time-date-child"><span class="date-child">\n\t'+c+'\t</span></span></div>').join('')
 +'<div class="venue"><i class="fas"></i><span class="number">\n\t'+place+'\t</span></div>'
 +(euro?'<div class="venue"><span class="number number--euro">\n\t'+euro+'\t\n</span></div>':'')+'</div></div></div></div>\n</div>';

test('Kuldīga cards: exhibitions with a range, events with an hour and price, council sittings left out',()=>{
 const html=kuldigaCard('izstade-apturet-laiku','izstades','Izstāde &#8220;Apturēt laiku&#8221;',['','12.06.2026 - 10.01.2027'],'Kuldīgas novada muzejs')
  +kuldigaCard('kino-krancitis-2','kino','Kino: Krancītis',['17:20 - 18:45'],'Kuldīgas kultūras centrs','4.20',['08','decembris','2026'])
  +kuldigaCard('egle','Gudenieku pagasts','Egles iedegšana',['17:00'],'Gudenieku pagasts','0',['3','janvāris','2027'])
  +kuldigaCard('domes-sede','sedes','Domes sēde',['10:00'],'Baznīcas iela 1',null,['10','decembris','2026'])
  +kuldigaCard('bez-datuma','kino','Bez datuma',['19:00'],'Kuldīga');
 const [a,b,c,...rest]=parseKuldiga({result:html});
 assert.equal(rest.length,0,'a sitting and a card without a date are skipped');
 assert.deepEqual([a.key,a.title,a.dateFrom,a.dateTo,a.timeFrom,a.venue,a.category],
  ['/event/izstade-apturet-laiku','Izstāde “Apturēt laiku”','2026-06-12','2027-01-10',null,'Kuldīgas novada muzejs','izstades']);
 assert.deepEqual([b.dateFrom,b.dateTo,b.timeFrom,b.timeTo,b.price_status,b.price_text],['2026-12-08','2026-12-08','17:20','18:45','paid','4,20 €']);
 assert.equal(c.price_status,'free');
 assert.equal(c.dateFrom,'2027-01-03','a one-day date from the highlight');
 assert.equal(c.category,null,'a parish is a place, not a category');
 assert.equal(parseKuldiga(html).length,3,'an archive page as HTML');
});

test('Kuldīga requests ask for 50 upcoming cards a page',()=>{
 const first=kuldigaRequest(1),third=kuldigaRequest(3);
 const a=new URLSearchParams(first.init.body),b=new URLSearchParams(third.init.body);
 assert.equal(first.url,'https://kalendars.kuldigasnovads.lv/wp-admin/admin-ajax.php');
 assert.equal(first.init.method,'POST');
 assert.deepEqual([a.get('action'),a.get('layout'),a.get('per_page'),a.get('time_event'),a.get('offset')],['search_ajax_events','1','50','upcoming',null]);
 assert.deepEqual([b.get('action'),b.get('offset')],['search_ajax_events_pagination','3']);
});

const SVG='<svg version="1.1" viewBox="0 0 1024 1024"><path d="M507.422 343.040c0-33.267 26.968-60.235"></path></svg>';
const rezekneCard=(slug,title,parish,place,time,date)=>'<article class="pdg-event relative loaded">\n <div class="pdg-event__inner">\n'
 +' <h3 class="pdg-event__title h3">'+title+'</h3>\n <div class="pdg-event__data flex align-items-center">\n'
 +(parish?' <!-- Category -->\n <p class="c-primary semibold">'+parish+'</p>\n':'')
 +(place?' <p class="pdg-event__meta">\n <span class="icon ic ic-marker"></span>\n '+place+' </p>\n':'')
 +(time?' <p class="pdg-event__meta">\n '+SVG+'\n\n '+time+' </p>\n':'')
 +' <p class="pdg-event__meta">\n '+SVG+'\n '+date+' </p>\n </div>\n </div>\n'
 +' <a class="post-overlay" href="https://rezeknesnovads.lv/iedzivotajiem/kalendars/'+slug+'/"></a>\n</article>\n';

test('Rēzeknes novads cards: hours, dates and the parish in the address',()=>{
 const html='<h3 class="events-list__title h3 c-primary">Šodienas pasākumi</h3>'
  +rezekneCard('lekcija','Informatīvi izglītojoša lekcija','Nautrēnu pagasts','Nautrēnu vidusskola','08:30 - 11:35','08.12.2026')
  +'<h3 class="events-list__title h3 c-primary">Drīzumā</h3>'
  +rezekneCard('atskanu-koncerts','Atskaņu koncerts &#8220;Kam savu dziesmu es dziedu?&#8221;','Dricānu pagasts','Dricānu pagasta kultūras nams','19:00','10.12.2026')
  +rezekneCard('gadatirgus','Gadatirgus',null,null,null,'12.12.2026 - 13.12.2026')
  +rezekneCard('bez-datuma','Bez datuma','Maltas pagasts','Maltas kultūras nams','18:00','');
 const [a,b,c,...rest]=parseRezekne(html);
 assert.equal(rest.length,0,'a card without a date is skipped');
 assert.deepEqual([a.key,a.dateFrom,a.dateTo,a.timeFrom,a.timeTo,a.venue,a.address,a.category],
  ['/iedzivotajiem/kalendars/lekcija','2026-12-08','2026-12-08','08:30','11:35','Nautrēnu vidusskola','Nautrēnu vidusskola, Nautrēnu pagasts, Rēzeknes novads',null]);
 assert.deepEqual([b.title,b.timeFrom,b.timeTo,b.url],['Atskaņu koncerts “Kam savu dziesmu es dziedu?”','19:00',null,'https://rezeknesnovads.lv/iedzivotajiem/kalendars/atskanu-koncerts/']);
 assert.equal('price_status' in b,false,'the list has no price, so a saved one stays');
 assert.deepEqual([c.dateFrom,c.dateTo,c.timeFrom,c.venue,c.address],['2026-12-12','2026-12-13',null,null,'Rēzeknes novads']);
 assert.equal(SITES.rezekne.pages(1),'https://rezeknesnovads.lv/iedzivotajiem/kalendars/');
 assert.equal(SITES.rezekne.pages(3),'https://rezeknesnovads.lv/iedzivotajiem/kalendars/?pno=3');
});

test('Rēzeknes novads event page gives a summary and the entry fee',()=>{
 const page='<div class="meta"><div class="item flex"> <div class="meta-col-1 p semibold">Datums</div> <div class="meta-col-2">10.12.2026</div> </div>'
  +'<div class="item flex"> <div class="meta-col-1 p semibold">Ieejas maksa</div> <div class="meta-col-2">Bezmaksas</div> </div></div>'
  +'<div class="em pixelbones em-item em-item-single em-event em-event-single em-event-10681 " id="em-event-6"><p>Dricānu kultūras nams aicina uz koncertu.<br /> Piedalās koris &#8220;Ezerzeme&#8221;.</p>'
  +'<p><a href="https://bilesuserviss.lv">Biļetes</a></p><div class="gsp_post_data"><p>Dalīties</p></div></div>';
 assert.deepEqual(parseRezekneEvent(page),{description:'Dricānu kultūras nams aicina uz koncertu. Piedalās koris “Ezerzeme”.',price_status:'free',price_text:'Bezmaksas'});
 const paid=page.replace('Bezmaksas','5 EUR');
 assert.deepEqual([parseRezekneEvent(paid).price_status,parseRezekneEvent(paid).price_text],['paid','5 EUR']);
 assert.deepEqual(parseRezekneEvent('<p>nekas</p>'),{description:''});
});

test('priceOf tells free, paid and a free concert with a paid ball apart',()=>{
 assert.equal(priceOf('Bezmaksas').price_status,'free');
 assert.equal(priceOf('Ieeja brīva, sākums 19:00').price_status,'free','an hour is not a price');
 assert.equal(priceOf('Ieeja koncertā - bezmaksas; Ieejas maksa ballē: 5 EUR').price_status,'mixed');
 assert.equal(priceOf('Bērniem bez maksas, pieaugušajiem 3 €').price_status,'mixed');
 assert.equal(priceOf('10,00 EUR').price_status,'paid');
 assert.equal(priceOf('Pēc ziedojuma').price_status,'unknown');
 assert.deepEqual(priceOf(''),{price_status:'unknown',price_text:null});
});

const olaineChecks=(y,m)=>'<input class="dropdown__input" type="radio" id="year-9-1"\n   name="year"\n   value="'+y+'" checked>'
 +'<input class="dropdown__input" type="radio" id="month-1-1"\n   name="month"\n   value="'+m+'" checked>';
const olaineDay=(cls,d,links)=>'<div class="day '+cls+'">\n <p>'+d+'</p>\n'+(links.length?' <div class="day-events">\n'
 +links.map(([slug,t])=>'  <a href="/lv/pasakumi/'+slug+'" class="item" style=\'border: 1px solid rgba(38, 62, 15, 0.5); background: #263e0f;\'>'+t+'</a>\n').join('')+' </div>\n':'')+'</div>\n';

test('Olaine month grid: days of the month, the month before and after, one item per day',()=>{
 // January 2027 as the site sends it: no "this-month", starting with 28–31 December.
 const html=olaineChecks(2027,1)+'<div class="days">'
  +olaineDay('',28,[['aiziet-lidz-jurai','Aiziet līdz jūrai...']])+olaineDay('',29,[])+olaineDay('',30,[])+olaineDay('',31,[])
  +olaineDay('',1,[])+olaineDay('',9,[['zoles-turnira-4-posms','Zoles turnīra 4. posms (2026-2027)'],['olaines-alpinisma-sacensibas','Olaines alpīnisma sacensības &quot;Winter open 2027&quot;']])
  +olaineDay('',31,[]) +olaineDay('',1,[['ziemas-balle','Ziemas balle']])
  +'</div><a href="/lv/pasakumi/kartite" class="card-event card-event__green">x</a>';
 const items=parseOlaineMonth(html);
 assert.deepEqual(items.map(i=>[i.key,i.dateFrom]),[
  ['/lv/pasakumi/aiziet-lidz-jurai','2026-12-28'],['/lv/pasakumi/zoles-turnira-4-posms','2027-01-09'],
  ['/lv/pasakumi/olaines-alpinisma-sacensibas','2027-01-09'],['/lv/pasakumi/ziemas-balle','2027-02-01']]);
 assert.equal(items[2].title,'Olaines alpīnisma sacensības "Winter open 2027"');
 assert.equal(items[1].url,'https://www.olaine.lv/lv/pasakumi/zoles-turnira-4-posms');
 const dec=olaineChecks(2026,12)+olaineDay('this-month',1,[['a','A']])+olaineDay('today this-month',8,[['a','A'],['b','B']]);
 assert.deepEqual(parseOlaineMonth(dec).map(i=>i.dateFrom),['2026-12-01','2026-12-08','2026-12-08'],'a month starting on Monday');
 assert.deepEqual(parseOlaineMonth('<p>nav</p>'),[]);
});

test('Olaine reads the months of the window',()=>{
 assert.equal(olaineMonthPage(1,'2026-12-08','2027-03-08'),'https://www.olaine.lv/lv/pasakumi?year=2026&month=12');
 assert.equal(olaineMonthPage(2,'2026-12-08','2027-03-08'),'https://www.olaine.lv/lv/pasakumi?year=2027&month=1');
 assert.equal(olaineMonthPage(4,'2026-12-08','2027-03-08'),'https://www.olaine.lv/lv/pasakumi?year=2027&month=3');
 assert.equal(olaineMonthPage(5,'2026-12-08','2027-03-08'),null);
});

const olainePage=(cat,when,place,text)=>'<h1 class="article-head__heading heading-3">X</h1><p class="article-head__category">'+cat+'</p>'
 +'<div class="event-head"><p class="icon-text"><svg class="icon"><use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="/dist/icons-sprite.svg#calendar"></use> </svg>'
 +' <span class="icon-text__text">'+when+'</span></p><p class="icon-text"><svg class="icon"><use xlink:href="/dist/icons-sprite.svg#place"></use> </svg>'
 +' <span class="icon-text__text">'+place+'</span></p></div><div class="text">'+text+'</div><div class="width-100 margin-bottom-80"></div>'
 +'<footer><p>Olaines novada pa&scaron;valdība</p></footer>';

test('Olaine event page: hours, place, kind, text and entry',()=>{
 const talk=parseOlaineEvent(olainePage('Kultūra','09.12.2026 19:00','Olaines bibliotēka',
  '<p>9. decembrī plkst. 19.00 Olaines bibliotēkā notiks tik&scaron;anās ar autoru.&nbsp;</p><p>Ieeja brīva</p><p><img src="x.jpg" /></p>'));
 assert.deepEqual(talk,{timeFrom:'19:00',timeTo:null,venue:'Olaines bibliotēka',address:'Olaines bibliotēka, Olaines novads',category:'Kultūra',
  description:'9. decembrī plkst. 19.00 Olaines bibliotēkā notiks tikšanās ar autoru. Ieeja brīva',price_status:'free',price_text:'Ieeja brīva'});
 const walk=parseOlaineEvent(olainePage('Sports','07.12.2026 10:00 - 13.12.2026 18:00','Olaine','<p>Soļo!</p>'));
 assert.deepEqual([walk.timeFrom,walk.timeTo,'price_status' in walk],['10:00','18:00',false]);
 const show=parseOlaineEvent(olainePage('Muzejs','01.12.2026  - 30.12.2026 ','Olaines Vēstures un mākslas muzejā ',''));
 assert.deepEqual([show.timeFrom,show.venue,show.description],[null,'Olaines Vēstures un mākslas muzejā','']);
 assert.equal(parseOlaineEvent('<h1>Lapa nav atrasta</h1>'),null);
});

test('mergeDetail: the page gives place and text, the hours fill only an item without them',()=>{
 const item={key:'/a',dateFrom:'2026-12-09',timeFrom:null,timeTo:null,venue:null,address:null,category:null,description:''};
 const merged=mergeDetail(item,{timeFrom:'20:15',timeTo:null,venue:'Olaines Slidotava',address:'Olaines Slidotava, Olaines novads',category:'Sports',description:'Spēle',price_status:'free',price_text:'Bezmaksas'});
 assert.deepEqual([merged.dateFrom,merged.timeFrom,merged.venue,merged.category,merged.price_status],['2026-12-09','20:15','Olaines Slidotava','Sports','free']);
 assert.equal(mergeDetail({...item,timeFrom:'10:00'},{timeFrom:'20:15'}).timeFrom,'10:00');
 assert.equal(mergeDetail(item,null),item,'a page that could not be read changes nothing');
});

test('Latvian letters written as HTML entities are read',()=>{
 const [item]=parseRezekne(rezekneCard('x','Tik&scaron;anās &Scaron;eit, &Zcaron;agarē','Maltas pagasts','Kultūras nams','18:00','10.12.2026'));
 assert.equal(item.title,'Tikšanās Šeit, Žagarē');
});

const ventspilsCard=(theme,slug,title,date)=>'<div class="col col-33 col-m-50 col-s-full"> <article class="post-item post-item--small"> <div class="post-item__wrap">'
 +' <p class="post-item__event-date">'+date+'</p> <a class="post-item__image" href="https://www.ventspils.lv/notikumi/'+theme+'/'+slug+'/"> <img src="x.jpg" alt=""> </a> </div>'
 +' <div class="post-item__content"> <div class="post-item__meta"> <div class="post-item__meta-sep"></div> </div>'
 +' <h2 class="post-item__title"><a href="https://www.ventspils.lv/notikumi/'+theme+'/'+slug+'/">'+title+'</a> </h2> </div> </article> </div>';

test('Ventspils cards: date with the month name, title and address',()=>{
 const html=ventspilsCard('izklaide','seminars-uzkrajumi','Seminārs “Uzkrājumi drošai šodienai”','09.decembris, 2026')
  +ventspilsCard('sports','jurmalas-kauss','Jūrmalas kauss','07.augusts, 2027')+ventspilsCard('sports','bez','Bez datuma','drīzumā');
 const items=parseVentspils(html);
 assert.deepEqual(items.map(i=>[i.key,i.dateFrom,i.title]),[
  ['/notikumi/izklaide/seminars-uzkrajumi','2026-12-09','Seminārs “Uzkrājumi drošai šodienai”'],['/notikumi/sports/jurmalas-kauss','2027-08-07','Jūrmalas kauss']]);
 assert.equal(SITES.ventspils.pages(1),'https://www.ventspils.lv/notikumi/?view=all');
 assert.equal(SITES.ventspils.pages(2),'https://www.ventspils.lv/notikumi/page/2/?view=all');
});

const ventspilsPage=(event,text)=>'<head><script type="application/ld+json" class="rank-math-schema-pro">'+JSON.stringify({'@context':'https://schema.org','@graph':[
 {'@type':'Place','@id':'https://www.ventspils.lv/#place','address':{'streetAddress':'Jūras iela 36'}},{...event,'@type':'Event'}]})+'</script></head>'
 +'<h1 class="h2 text-blue">X</h1><div class="post-meta"> <div class="post-meta__item"> <div> <p>Gāliņciema bibliotēka</p> <a href="https://www.google.com/maps/search/?api=1&amp;query=57.37,21.57">Apskatīt Google maps</a> </div> </div> </div>'
 +'<div class="post-meta post-meta--footer"> <p>Tēma:</p> <p class="post-meta__cat">Izklaide un kultūra</p> </div>'
 +'<div class="entry-content"> <div class="entry-content"> '+text+' </div> </div> <div class="entry-content"> <div class="post-gallery" data-ids="1"><p>Galerija</p></div></div>';

test('Ventspils event page: dates and hours from schema.org, place, theme, text and entry',()=>{
 const one=parseVentspilsEvent(ventspilsPage({startDate:'2026-12-09T17:30:00+02:00',endDate:'2026-12-09T17:30:00+02:00',location:{'@type':'Place',name:'Gāliņciema bibliotēka'}},
  '9. decembrī plkst. 17.30 Gāliņciema bibliotēkā notiks seminārs. Ieeja brīva.'));
 assert.deepEqual(one,{dateFrom:'2026-12-09',dateTo:'2026-12-09',timeFrom:'17:30',timeTo:null,venue:'Gāliņciema bibliotēka',address:'Gāliņciema bibliotēka, Ventspils',
  category:'Izklaide un kultūra',description:'9. decembrī plkst. 17.30 Gāliņciema bibliotēkā notiks seminārs. Ieeja brīva.',price_status:'free',price_text:'Ieeja brīva.'});
 const fest=parseVentspilsEvent(ventspilsPage({startDate:'2027-08-07T00:00:00+03:00',endDate:'2027-08-08T00:00:00+03:00'},'Svētki. Biļetes 15 EUR.'));
 assert.deepEqual([fest.dateFrom,fest.dateTo,fest.timeFrom,fest.timeTo,fest.venue,fest.price_status],['2027-08-07','2027-08-08',null,null,'Gāliņciema bibliotēka','paid']);
 const show=parseVentspilsEvent(ventspilsPage({startDate:'2026-12-20T18:00:00+02:00',endDate:'2026-12-20T20:00:00+02:00'},'Koncerts.'));
 assert.deepEqual([show.timeFrom,show.timeTo],['18:00','20:00']);
 assert.equal(parseVentspilsEvent('<h1>Nav</h1>'),null);
 const item={key:'/notikumi/x',dateFrom:'2026-12-09',dateTo:'2026-12-09',timeFrom:null,timeTo:null,venue:null};
 assert.deepEqual([mergeDetail(item,fest).dateFrom,mergeDetail(item,fest).dateTo],['2027-08-07','2027-08-08'],'the page gives the dates');
});

test('a ticket button is no price, and Ventspils is not a team word',()=>{
 const page=ventspilsPage({startDate:'2026-12-09T19:00:00+02:00'},'Koncerts zālē. Pirkt biļeti');
 assert.equal('price_status' in parseVentspilsEvent(page),false);
 assert.equal(sameGame('Ventspils “Spars” – BK Jelgava-BJSS','Ventspils Spars - BK Jelgava/BJSS',SITES.ventspils.homeWords),true);
 assert.equal(sameGame('Ventspils kamerorķestra koncerts','BK Ventspils – VEF Rīga',SITES.ventspils.homeWords),false);
});

test('one game at two hours in two lists, and two Spars games apart',()=>{
 assert.equal(nearTime('12:30','11:00:00'),true);
 assert.equal(nearTime('19:00','11:00:00'),false);
 assert.equal(nearTime('15:30',null),true,'a league game without an hour');
 const home=SITES.ventspils.homeWords;
 assert.equal(sameGame('Latvijas Jaunatnes basketbola līgas spēle meitenēm Ventspils “Spars” – Mārupes NSS (U-19 vec.gr.)','Ventspils Spars U19S – Mārupes NSS U19S',home),true);
 assert.equal(sameGame('Latvijas Jaunatnes basketbola līgas spēle zēniem Ventspils “Spars” – Kandavas BJSS (U-16 vec. gr.)','Spars U-17 – BK Tērauds',home),false);
});

const madonaCard=(id,title,when,tag='')=>'<article class="box"><div><img src="box/a.jpg"><h3>'+tag+'<a href="pasakumi?fu=read&amp;id='+id+'">'+title+'</a></h3><div>'+when+'</div><div>Teksts</div></div><div>iesūtīts: 25.09.2026 <a href="pasakumi?fu=read&amp;id='+id+'">lasīt tālāk</a></div></article>';

test('Madona month page: years from the line, exhibitions over the new year, a party past midnight',()=>{
 const html='<div>29. decembris 19:00 <a href="pasakumi?fu=kal&&fu=read&id=1">režģis</a></div>'
  +madonaCard(9327,'Koncerts SNIEGAM VIENALGA','29. decembris 19:00 - 20:30','<span>Iesakām</span> ')
  +madonaCard(9265,'Muzikantu ģimenes izstāde Madonā','28. novembris 12:00 - 17. janvāris 16:00')
  +madonaCard(9372,'Diskotēka &quot;Bīstamā Zona&quot; Madonā','25. decembris 21:00 - 26. decembris 03:00')
  +madonaCard(9119,'Aizmirstā ekspozīcija','1. jūlijs 09:00 - 09:00')
  +'<article><h3><a href="pasakumi?fu=read&id=5">Bez datuma</a></h3></article>';
 assert.deepEqual(parseMadona(html,'2026-12-24').map(e=>[e.key,e.title,e.dateFrom,e.dateTo,e.timeFrom,e.timeTo]),[
  ['/e/9327','Koncerts SNIEGAM VIENALGA','2026-12-29','2026-12-29','19:00','20:30'],
  ['/e/9265','Muzikantu ģimenes izstāde Madonā','2026-11-28','2027-01-17',null,null],
  ['/e/9372','Diskotēka "Bīstamā Zona" Madonā','2026-12-25','2026-12-25','21:00',null],
  ['/e/9119','Aizmirstā ekspozīcija','2027-07-01','2027-07-01','09:00',null]]);
 assert.equal(madonaMonthPage(1,'2026-12-24','2027-03-24'),'https://madona.lv/lat/pasakumi?fu=kal&y=2026&m=12');
 assert.equal(madonaMonthPage(4,'2026-12-24','2027-03-24'),'https://madona.lv/lat/pasakumi?fu=kal&y=2027&m=3');
 assert.equal(madonaMonthPage(5,'2026-12-24','2027-03-24'),null);
});

test('Madona event page: place, price, and no contacts or signature',()=>{
 const page=(when,place,body)=>'<h1>X</h1><div><strong>Notiek: '+when+'</strong><br>'+place+'<br><a href="https://www.bilesuparadize.lv/lv/event/1">Pirkt biļeti</a></div>'+body+'<a href="#">« atpakaļ</a><p>Cits teksts</p>';
 const e=parseMadonaEvent(page('29. decembris 19:00 - 20:30','Madona; Madonas novada kultūras centrs',
  '<p>Aicinām uz svētku vakaru.</p><p><b>Biļetes - 12, 15 EUR kasēs.</b> Galdiņi pa tālr. 26332213 (Ilze). Darbosies kafejnīca.<br>Informāciju ievietoja: Ilze Paraudziņa<br>speciāliste</p>'));
 assert.deepEqual([e.venue,e.address],['Madonas novada kultūras centrs','Madonas novada kultūras centrs, Madona, Madonas novads']);
 assert.equal(e.price_status,'paid');
 assert.equal(e.description,'Aicinām uz svētku vakaru. Biļetes - 12, 15 EUR kasēs. Darbosies kafejnīca.');
 const c=parseMadonaEvent(page('27. novembris 16:00 - 1. marts 17:00','Cesvaine; Cesvaines pils','<p>Izstāde.</p>'));
 assert.equal(c.address,'Cesvaines pils, Cesvaine, Madonas novads');
 assert.equal('price_status' in c,false,'a ticket button is no price');
 assert.equal(parseMadonaEvent('<h1>Nav</h1>'),null);
});

test('Madona: a street in the place, a town named twice, a moved and a cancelled event',()=>{
 const place=p=>{const e=parseMadonaEvent('<h1>X</h1><div><b>Notiek: 29. decembris 19:00 - 20:30</b><br>'+p+'</div><p>Teksts.</p>');return [e.venue,e.address];};
 assert.deepEqual(place('Lazdona; Lazdonas pagasta bibliotēka, Meža ielā 2'),['Lazdonas pagasta bibliotēka','Lazdonas pagasta bibliotēka, Meža iela 2, Lazdona, Madonas novads']);
 assert.deepEqual(place('Madona; kinoteātris „Vidzeme” Tirgus ielā 5'),['kinoteātris „Vidzeme”','kinoteātris „Vidzeme”, Tirgus iela 5, Madona, Madonas novads']);
 assert.deepEqual(place('Cesvaine; Cesvaines kultūras nams, Cesvaine'),['Cesvaines kultūras nams','Cesvaines kultūras nams, Cesvaine, Madonas novads']);
 assert.deepEqual(place('Madona'),['Madona','Madona, Madonas novads']);
 assert.deepEqual(place('Madonas novads; Meirānu tautas nams'),['Meirānu tautas nams','Meirānu tautas nams, Madonas novads']);
 const html=madonaCard(1,'PĀRCELTS NO 18.12.2026. UZ 23.01.2027. - RIHARDS SAULE | “Ceļā uz brīnumu”','23. janvāris 19:00 - 20:30')+madonaCard(2,'ATCELTS Koncerts','24. janvāris 19:00 - 20:30');
 assert.deepEqual(parseMadona(html,'2026-12-24').map(e=>[e.title,e.dateFrom]),[['RIHARDS SAULE | “Ceļā uz brīnumu”','2027-01-23']]);
});

test('dates at the start of a line of the Alūksne list',()=>{
 const at=v=>{const w=readWhen(v,'2026-12-24','2027-01-01');return w&&[w.days,w.timeFrom,w.timeTo,w.rest];};
 assert.deepEqual(at('27. janvārī 19.00 koncerts'),[[['2027-01-27','2027-01-27']],'19:00',null,'koncerts']);
 assert.deepEqual(at('7., 14. janvārī 10.00–13.00 tikšanās'),[[['2027-01-07','2027-01-07'],['2027-01-14','2027-01-14']],'10:00','13:00','tikšanās']);
 assert.deepEqual(at('9. un 10. janvārī 10.00 mačs')[0],[['2027-01-09','2027-01-09'],['2027-01-10','2027-01-10']]);
 assert.deepEqual(at('22. un 23. janvārī rallijs')[0],[['2027-01-22','2027-01-23']],'two days in a row without an hour are one event');
 assert.deepEqual(at('2.–15. janvārī izstāde')[0],[['2027-01-02','2027-01-15']]);
 assert.deepEqual(at('No 4. līdz 16. janvārim izstāde')[0],[['2027-01-04','2027-01-16']]);
 assert.deepEqual(at('No 4. decembra līdz 4. janvārim izstāde')[0],[['2026-12-04','2027-01-04']]);
 assert.deepEqual(at('Līdz 20. janvārim izstāde')[0],[['2027-01-01','2027-01-20']]);
 assert.deepEqual(at('31. decembrī no 23.00 pie pils'),[[['2026-12-31','2026-12-31']],'23:00',null,'pie pils']);
 assert.equal(at('Alsviķu bibliotēkā izstāde'),null);
});

test('names of places, titles and sentences from running text',()=>{
 assert.equal(placeName('Alsviķu kultūras namā'),'Alsviķu kultūras nams');
 assert.equal(placeName('Viktora Ķirpa Ates muzejā “Vidzemes lauku sēta”'),'Viktora Ķirpa Ates muzejs “Vidzemes lauku sēta”');
 assert.equal(placeName('Jaunannas tautas nama Mazajā zālē'),'Jaunannas tautas nama Mazā zāle');
 assert.deepEqual(sentences('Izrāde – V. Pumpure “Tobiass”. Barikāžu 36. gadadiena. Ieeja: 4,00 EUR.'),['Izrāde – V. Pumpure “Tobiass”.','Barikāžu 36. gadadiena.','Ieeja: 4,00 EUR.']);
 assert.equal(titleFrom('“Slēpošanas seriāls 2027”. Neatbilstošu laikapstākļu gadījumā datums mainās.'),'“Slēpošanas seriāls 2027”');
 assert.equal(titleFrom('ziemas rallijs RALLY ALŪKSNE 2027. Biļetes www.bilesuparadize.lv.'),'Ziemas rallijs RALLY ALŪKSNE 2027');
 assert.equal(titleFrom('Ernsta Glika Alūksnes Valsts ģimnāzijas audzēkņu Evelīnas Miķelsones un Stefānijas Svaras radošo darbu izstāde “Redzēt skaņu, sajust pilsētu” (lasītavā);'),'Izstāde “Redzēt skaņu, sajust pilsētu”');
 assert.equal(titleFrom('Jaunannas, Mālupes, Malienas un Liepnas pagastu jauniešu saliedēšanās pasākums “Satiec. Pamēģini. Piedalies.”. Jauniešu klubs aicina!'),'Jaunannas, Mālupes, Malienas un Liepnas pagastu jauniešu saliedēšanās pasākums “Satiec. Pamēģini. Piedalies.”');
 assert.equal(titleFrom('Mazo rūķu skrējiens apkārt Alūksnes Sporta centram. 10.00 no Alūksnes Sporta centra “Ziemassvētku paskrējiens”.'),'Mazo rūķu skrējiens apkārt Alūksnes Sporta centram');
 assert.equal(withoutContacts('Balle. Galdiņi pa tālruni 28330421 (Marina). Raksti uz a.b@aluksne.lv. Ieeja: 7,00 EUR.'),'Balle. Ieeja: 7,00 EUR.');
});

test('Alūksne monthly list: sections, places, two events in a paragraph, and what is left out',()=>{
 const html='<h1>Kultūras, atpūtas un sporta pasākumi Alūksnes novadā janvārī</h1>'
  +'<h2><strong>ALŪKSNĒ</strong></h2><h3><strong>Alūksnes Kultūras centrā</strong></h3>'
  +'<p><strong>27. janvārī 19.00 </strong>koncerts – marimbu duets. Divi mākslinieki. Ieeja: 12,00 EUR.</p>'
  +'<p><strong>26. janvārī 14.00 Lielajā zālē </strong>koncerts “Lai mirdz”.</p><p><strong>30. janvārī no 23.00 pie Alūksnes Jaunās pils</strong> uguņošana.</p>'
  +'<h3><strong>Alūksnes novada bibliotēkā</strong></h3><p><strong>Literatūras izstādes</strong>:</p><p><strong>2.–15. janvārī</strong> Paldies! (abonementā);</p>'
  +'<p><strong>Pasākumi, izstādes</strong>:</p><p><strong>11.–31.</strong> <strong>janvārī</strong> izstāde “Zeltiņu baznīcai - 200” (lasītavā);</p>'
  +'<h2><strong>Sporta norises Alūksnes novadā</strong></h2>'
  +'<p><strong>3. janvārī 14.00 Alūksnes Sporta centrā</strong> <span>Atklātais čempionāts basketbolā.<br><strong>8. janvārī 20.00 Alūksnes Sporta centrā</strong> <em>Aizdevums.lv</em> Reģionālās basketbola līgas spēle Mežusili/Alūksne – BK Ādaži.</span></p>'
  +'<p><strong>31. janvārī pa Alūksnes ezeru</strong> “Alūksnes slēpojums 2027”. Neatbilstošu laikapstākļu gadījumā datums var mainīties.</p>'
  +'<h2><strong>ALSVIĶU PAGASTĀ</strong></h2><p><strong>6., 20. janvārī 10.00–14.00 Alsviķu</strong> <strong>bibliotēkā </strong>senioru tikšanās.</p>'
  +'<p><strong>Alsviķu bibliotēkā</strong> literatūras izstādes: “Janvāris”.</p>'
  +'<h2><strong>PEDEDZES PAGASTĀ</strong></h2><p><strong>Līdz 20. janvārim Pededzes tautas namā</strong> Ņinas Kokas izstāde “Mana laimes pasaule”. Ieeja: bez maksas.</p>'
  +'<p><strong>19. janvārī 18.30</strong> tiešsaistes lasītāju kluba tikšanās.</p>'
  +'<div>Šī informācija ir publisks paziņojums un neatspoguļo LV portāla viedokli.</div><p><strong>1. janvārī</strong> cits raksts</p>';
 const items=parseAluksne(html,'2026-12-24','https://lvportals.lv/dienaskartiba/1-x');
 assert.deepEqual(items.map(e=>[e.dateFrom,e.dateTo,e.timeFrom,e.title,e.address,e.category]),[
  ['2027-01-27','2027-01-27','19:00','Koncerts – marimbu duets','Alūksnes Kultūras centrs, Alūksne, Alūksnes novads',null],
  ['2027-01-26','2027-01-26','14:00','Koncerts “Lai mirdz”','Alūksnes Kultūras centrs, Alūksne, Alūksnes novads',null],
  ['2027-01-30','2027-01-30','23:00','Uguņošana','Alūksnes Jaunā pils, Alūksne, Alūksnes novads',null],
  ['2027-01-11','2027-01-31',null,'Izstāde “Zeltiņu baznīcai - 200”','Alūksnes novada bibliotēka, Alūksne, Alūksnes novads',null],
  ['2027-01-03','2027-01-03','14:00','Atklātais čempionāts basketbolā','Alūksnes Sporta centrs, Alūksnes novads','Sports'],
  ['2027-01-31','2027-01-31',null,'“Alūksnes slēpojums 2027”','Alūksnes ezers, Alūksnes novads','Sports'],
  ['2027-01-06','2027-01-06','10:00','Senioru tikšanās','Alsviķu bibliotēka, Alsviķu pagasts, Alūksnes novads',null],
  ['2027-01-20','2027-01-20','10:00','Senioru tikšanās','Alsviķu bibliotēka, Alsviķu pagasts, Alūksnes novads',null],
  ['2027-01-01','2027-01-20',null,'Ņinas Kokas izstāde “Mana laimes pasaule”','Pededzes tautas nams, Pededzes pagasts, Alūksnes novads',null]]);
 assert.deepEqual([items[0].price_status,items[0].price_text,items[8].price_status],['paid','Ieeja: 12,00 EUR','free']);
 assert.equal(items[0].url,'https://lvportals.lv/dienaskartiba/1-x');
 // The same open exhibition in the list of the month before is one event, from the earlier day.
 const older={...items[8],dateFrom:'2026-12-01'};
 assert.deepEqual(mergeOpenRuns([items[8],older]).map(e=>e.dateFrom),['2026-12-01']);
});

test('Alūksne lists are found from the index page, newest first',()=>{
 const a=(id,slug)=>'<a href="/dienaskartiba/'+id+'-'+slug+'">x</a>';
 const base='kulturas-atputas-un-sporta-pasakumi-aluksnes-novada-';
 assert.deepEqual(aluksneIndex(a(397474,base+'decembri-2026')+a(398696,base+'janvari-2026')+a(398188,'izsludinats-konkurss-2026')+a(398696,base+'janvari-2026')),
  ['https://lvportals.lv/dienaskartiba/398696-'+base+'janvari-2026','https://lvportals.lv/dienaskartiba/397474-'+base+'decembri-2026']);
 assert.deepEqual(aluksneIndex('<p>nav</p>'),[]);
});

test('concert hall "Latvija": day, hour, price; a season ticket is no event',()=>{
 const card=(wd,d,mo,time,slug,title,price)=>'<div><div><div>'+wd+'</div><div>'+d+'</div><div>'+mo+'</div></div><div>'+(time?'<span>Sākums:'+time+'</span><span>|</span>':'')+'<span>Lielā zāle</span>'
  +'<h2><a href="https://www.koncertzalelatvija.lv/lv/pasakumi/'+slug+'">'+title+'</a></h2></div><div>'+price.map(p=>'<span>'+p+'</span>').join('')+'<a href="https://www.bilesuparadize.lv/lv/event/1">Pirkt biļeti</a></div></div>';
 const html='<h1>Tuvākie pasākumi</h1>'+card('Pirmdiena','28','Dec','','abonements','Koncertzāles “Latvija” abonements 2027',['110.00','€'])
  +card('Sestdiena','09','Jan','18:00','brauns','Brauns. Koncertuzvedums',['20.00','-','45.00','€'])+card('Ceturtdiena','11','Feb','','razs','Jehezkels Razs',['12.50','€']);
 assert.deepEqual(parseKoncertzale(html,'2026-12-24').map(e=>[e.key,e.title,e.dateFrom,e.timeFrom,e.price_text,e.address]),[
  ['/lv/pasakumi/brauns','Brauns. Koncertuzvedums','2027-01-09','18:00','20–45 €','Koncertzāle "Latvija", Ventspils'],
  ['/lv/pasakumi/razs','Jehezkels Razs','2027-02-11',null,'12,50 €','Koncertzāle "Latvija", Ventspils']]);
 assert.equal(parseKoncertzaleDescription('<article><h1>Brauns</h1><p>Mārtiņš Brauns – komponists.</p></article><p>Kase</p>'),'Mārtiņš Brauns – komponists.');
});

test('one concert in two lists of one town',()=>{
 assert.equal(sameTitle('Brauns. Koncertuzvedums','Koncertuzvedums “Brauns” koncertzālē'),true);
 assert.equal(sameTitle('Orķestris “Rīga” un Daumants Kalniņš. Muzikālais “Riču-raču”','Muzikālais Riču Raču. Orķestris "Rīga" un Daumants Kalniņš'),true);
 assert.equal(sameTitle('Saksofonmūzikas svētki','Bērnu svētki'),false);
 assert.equal(sameTitle('Koncerts','Izstāde'),false,'titles without words of their own never match');
 assert.equal(SITES.koncertzale.titleTwins&&SITES.ventspils.titleTwins,true);
});
