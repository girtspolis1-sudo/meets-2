import test from 'node:test';
import assert from 'node:assert/strict';
import {dayMonth,splitPlace,parseDaugavpils,parseJelgava,parseValmiera,parseCesis,parseLiepaja,groupRunning,sameGame,parseKuldiga,kuldigaRequest,shortText,parseJelgavaDescription,uniqueItems,SITES} from '../supabase/functions/_shared/city-events.js';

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

test('Liepāja pages ask for the import window',()=>{
 assert.equal(SITES.liepaja.pages(3,'2026-12-07','2027-03-07'),'https://kalendars.liepaja.lv/lv/page:3,date_from:2026-12-07,date_until:2027-03-07,a:f');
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
 assert.equal(sameGame('Liepājas Simfoniskā orķestra koncerts','BK Liepaja – BK Ventspils'),false);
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
