import test from 'node:test';
import assert from 'node:assert/strict';
import {LITHUANIA_SITES,datesOf,hoursOf,kindLt,priceLt,sauleNext} from '../supabase/functions/_shared/lithuania-events.js';
import {ABROAD_SITES} from '../supabase/functions/_shared/abroad-events.js';
import {FAMILY_TAG,STAGE_SITES,planRun,showDays} from '../supabase/functions/_shared/stage-events.js';

// Cards as the sites sent them on 25.12.2026, shortened.
const TODAY='2026-12-25',TO='2027-03-25',L=LITHUANIA_SITES;

test('dates, hours and prices as Lithuanian sites write them',()=>{
 assert.deepEqual([datesOf('2027 m. Sausio 02 d.'),datesOf('2027 m. gegužės 13–16 d.'),datesOf('2027 m. rugsėjo 5 d. 18 val.'),datesOf('Kaštonų alėja')],[['2027-01-02','2027-01-02'],['2027-05-13','2027-05-16'],['2027-09-05','2027-09-05'],null]);
 assert.deepEqual([hoursOf('18 val. ir 20.30 val.'),hoursOf('16:50 val.'),hoursOf('1 val. iki'),hoursOf('nuo ryto')],[['18:00','20:30'],['16:50'],['01:00'],[]]);
 assert.deepEqual(['29.90–39.90 Eur','Nuo 34,59 €','5 EUR','Renginys nemokamas','Narystė/Bilietai'].map(v=>{const p=priceLt(v);return p.price_text??p.price_status??null;}),['29,90–39,90 €','no 34,59 €','5 €','Bezmaksas',null]);
 assert.deepEqual(['Ekskursija teatre','Klasikinis baletas „Spragtukas“','LKL: Šiauliai-Žalgiris','Muzikinis spektaklis „Žvaigždė“','Šokių vakaras','Trijų karalių šventė','Šventinis koncertas','Stalo žaidimų vakaras'].map(t=>kindLt(t)),
  ['Ekskursija','Izrāde','Basketbols','Teātris','Balle','Svētki','Koncerts',null]);
});

test('Saulė: the list has the day, the page the hour, the price and the text; sold out by its picture',()=>{
 const card=(slug,title,day,img='a.png')=>'<a href="https://www.saule.lt/renginys/renginiai/'+slug+'/?cntnt01page=2" class="event-item"><div class="event-photo"><img src="/Image.php?p=/1/'+img+'"></div><div class="event-title"> '+title+' </div><div class="event-info"><span>'+day+'</span><span>Koncertų salė „Saulė“</span></div></a>';
 const list=L.saule.parse(card('gala','GALA koncertas','2026 m. Gruodžio 29 d.','bilietai-isparduoti-3.png')+card('madinga-pora','NIJOLĖ ir ARNAS „MADINGA PORA“ | N16','2027 m. Sausio 02 d.')+card('show','SQUIRT Show | +18','2027 m. Vasario 07 d.'));
 assert.deepEqual(list.map(i=>[i.key,i.title,i.soldOut,i.address]),[['/renginys/renginiai/gala:2026-12-29','GALA koncertas',true,'Koncertų salė „Saulė“, Tilžės g. 140, Šiauliai'],
  ['/renginys/renginiai/madinga-pora:2027-01-02','NIJOLĖ ir ARNAS „MADINGA PORA“',false,'Koncertų salė „Saulė“, Tilžės g. 140, Šiauliai']],'an erotic show is left out');
 const one=L.saule.detail(list[1],'<div class="events-inner-info"><div><span><img alt="time">Renginio pradžia</span> 17.00 val. </div></div><div class="events-inner-text">Bilieto kaina: 30-34 EUR<br> Bilietus platina: Saulė</div><div class="events-inner-text-block"><p>Viskas apie vyrus ir moteris.</p><p>Renginio trukmė: 1 val. 40 min.</p><p>Mieli lankytojai, būsite filmuojami.</p></div></section>');
 assert.deepEqual([one.timeFrom,one.price_text,one.about,one.page],['17:00','30–34 €','Viskas apie vyrus ir moteris.',false]);
 assert.equal(L.saule.detail(list[1],'<html></html>'),null);
 assert.equal(sauleNext('<a href="?cntnt01page=1"></a><a href="?cntnt01page=2"></a><a href="?cntnt01page=3"></a>','https://www.saule.lt/renginiai/renginiai/'),'https://www.saule.lt/renginiai/renginiai/?cntnt01page=2');
 assert.equal(sauleNext('<a href="?cntnt01page=2"></a>','https://www.saule.lt/renginiai/renginiai/?cntnt01page=3'),null);
});

test('Šiauliai culture centre: halls of the house are one place, two hours one event, a card once',()=>{
 const card=(id,title,...facts)=>'<div class="simple-events-list-item"><a href="https://www.siauliukc.lt/news/'+id+'/64/Pavadinimas/"><strong class="title">'+title+'</strong><span>'+facts.map(f=>'<div>'+f+'</div>').join('')+'</span></a></div>';
 const two=card(4501,'Koncertas „Kabaretas“','Šiaulių kultūros centro Didžioji koncertų salė (Aušros al. 31)','2026 m. gruodžio 31 d. 18 val. ir 20.30 val.','49–69 Eur');
 const days=showDays(L.siauliukc.parse(two+card(4896,'Koncertas „I Naujuosius“','Šiaulių kultūros centro galerija „Laiptai“ (Žemaitės g. 83)','2026 m. gruodžio 30 d. 18 val.','5 Eur')+card(4911,'Šokio festivalis','Šiaulių kultūros centro Didžioji koncertų salė (Aušros al. 31)','2027 m. gegužės 13–16 d.','Renginys nemokamas')+two));
 assert.deepEqual(days.map(i=>[i.key,i.times,i.dateTo,i.venue,i.address,i.about,i.price_text]),[
  ['/news/4896/64:2026-12-30',['18:00'],'2026-12-30','Šiaulių kultūros centro galerija „Laiptai“','Šiaulių kultūros centro galerija „Laiptai“, Žemaitės g. 83, Šiauliai','','5 €'],
  ['/news/4501/64:2026-12-31',['18:00','20:30'],'2026-12-31','Šiaulių kultūros centras','Šiaulių kultūros centras, Aušros al. 31, Šiauliai','Didžioji koncertų salė.','49–69 €'],
  ['/news/4911/64',[],'2027-05-16','Šiaulių kultūros centras','Šiaulių kultūros centras, Aušros al. 31, Šiauliai','Didžioji koncertų salė.','Bezmaksas']]);
});

test('Šiauliai arena: the day is on the page of the event, its key does not depend on it; parking is no event',()=>{
 const card=(slug,title,cat)=>'<a href="https://siauliuarena.lt/event/'+slug+'/" class="event-wrapper" data-cat="'+cat+'"><div class="eventTitle">'+title+'</div></a>';
 const list=L.siauliuarena.parse(card('spragtukas-3','Klasikinis baletas…','39')+card('vip-parkingas','VIP PARKINGAS: Spragtukas','44')+card('privatus','Privatus renginys','42')+card('vyrai','Vyrų erotinis šou','41')+card('lkl','LKL: Šiauliai-Žalgiris','15'),TODAY);
 assert.deepEqual(list.map(i=>i.key),['/event/spragtukas-3','/event/lkl']);
 const page=(title,date,price)=>'<h1 class="sa-event-hero__title">'+title+'</h1><dl><div><dt>Renginio data:</dt><dd>'+date+'</dd></div><div><dt>Laikas:</dt><dd>18:00 val.</dd></div><div><dt>Bilietai:</dt><dd>'+price+'</dd></div></dl></div><div class="sa-event__description eventContent"><p>Legendinis baletas kviečia.</p></div></section>';
 const one=L.siauliuarena.detail(list[0],page('Klasikinis baletas „Spragtukas“','2026-12-30','Nuo 34,59 €')),game=L.siauliuarena.detail(list[1],page('LKL: Šiauliai-Žalgiris','2027-01-24','Narystė/Bilietai'));
 assert.deepEqual([one.key,one.title,one.dateFrom,one.timeFrom,one.price_text,one.category,one.about],['/event/spragtukas-3','Klasikinis baletas „Spragtukas“','2026-12-30','18:00','no 34,59 €','Izrāde','Legendinis baletas kviečia.']);
 assert.deepEqual([game.category,game.price_status,game.about],['Basketbols','paid','']);
 // Its page does not answer: the stored event is neither moved nor taken for gone.
 const stored=[{id:1,import_key:'siauliuarena.lt:/event/spragtukas-3',status:'published',date_from:'2026-12-30',title:one.title}];
 const plan=planRun([{...list[0],unread:true}],stored,{domain:'siauliuarena.lt',today:TODAY,windowTo:TO});
 assert.deepEqual([plan.unread.length,plan.create.length,plan.update.length,plan.gone.length],[1,0,0,0]);
});

test('Panevėžys theatre: the year from the day of the week, shows for children',()=>{
 const line=(month,day,name,hour,title,mark='')=>'<div class="performance-search-line-item"><div class="date"><div class="month">'+month+'</div><div class="week_day">'+day+'</div><div class="week_day_name"> '+name+' <span class="hour">'+hour+'</span></div></div>'
  +'<a href="https://www.miltinioteatras.lt/spektaklis/spektakliai/x'+day+'/" class="title"> '+title+' </a>'+mark+'<div class="extra-info">Režisierius Aidas Giniotis<br>Dviejų dalių drama</div><a href="https://kakava.lt/1">Pirkti bilietą</a></div>';
 const list=L.miltinis.parse(line('gruodžio','27','Sekmadienis','16:00','ŠV. SPEIGAS')+line('sausio','31','Sekmadienis','12:00','LOPŠINĖ ŽEMEI','<span>Vaikams</span>')+line('sausio','05','Antradienis','18:00','Ekskursija teatre'),TODAY);
 assert.deepEqual(list.map(i=>[i.title,i.dateFrom,i.timeFrom,i.category,i.tags,i.price_status]),[['ŠV. SPEIGAS','2026-12-27','16:00','Teātris',[],'paid'],['LOPŠINĖ ŽEMEI','2027-01-31','12:00','Teātris',[FAMILY_TAG],'paid'],['Ekskursija teatre','2027-01-05','18:00','Ekskursija',[],'paid']]);
 assert.equal(list[0].about,'Režisierius Aidas Giniotis. Dviejų dalių drama.');
});

test('Pasvalys and Plungė: ten cards a page, the next ones as the button asks for them',()=>{
 const start='<script>var tcvData = {"ajaxUrl":"https://pasvaliokc.lt/wp-admin/admin-ajax.php","nonce":"932714681e"}</script><div class="tr-root tcv-wrapper tcv-skin--klasikinis" data-per-page="10" data-scope-categories="1" data-card-atts="{&quot;show_time&quot;:&quot;true&quot;}"><div class="tcv-pagination" data-max-pages="3">';
 const asked=L.pasvalys.requests(TODAY,TO,start),form=new URLSearchParams(asked[2].init.body);
 assert.equal(asked.length,3);
 assert.deepEqual(['action','nonce','page','per_page','scope_categories','card_atts[show_time]'].map(k=>form.get(k)),['tcv_filter_trainings','932714681e','3','10','1','true']);
 assert.deepEqual(L.pasvalys.requests(TODAY,TO,'<html></html>'),[],'a page without its calendar fails the run');
 const card=(title,kind,...meta)=>'<div class="tcv-card__content"> <h3 class="tcv-card__title"> <a href="https://pasvaliokc.lt/renginiu-kalendorius/x/">'+title+'</a> </h3><button type="button" class="tcv-card__category-pill" data-slug="k">'+kind+'</button><div class="tcv-card__meta">'
  +meta.map(([k,v])=>'<span class="tcv-card__meta-item'+(k?' tcv-card__meta-item--'+k:'')+'"><svg></svg> '+v+' </span>').join('')+'</div><div class="tcv-card__actions"></div></div>';
 const day=['date','<time datetime="2027-01-03">3 Sausio</time>'],html=card('Kino filmas &#8222;Tėvas&#8220; (Filmas anglų kalba su lietuviškais subtitrais)','Kinas',day,['time','14:00 – 15:35'],['location','Kino salė'],['','96 min.'],['','6,50'])+card('Muzikinė pasaka „Pelytė“','Koncertas',day,['time','18:00'],['location','Vaškų kultūros namai'],['','Nemokamas']);
 const list=L.pasvalys.parse(JSON.stringify({success:true,data:{html}}));
 assert.deepEqual(list.map(i=>[i.title,i.timeFrom,i.timeTo,i.address,i.category,i.price_text]),[['Kino filmas „Tėvas“','14:00','15:35','Pasvalio kultūros centras, Vytauto Didžiojo a. 3, Pasvalys','Kino','6,50 €'],['Muzikinė pasaka „Pelytė“','18:00',null,'Vaškų kultūros namai, Pasvalio r.','Teātris','Bezmaksas']]);
 assert.throws(()=>L.pasvalys.parse('{"success":false}'));
 assert.equal(L.plunge.describe('<h1>X</h1><p>Kaina 5 Eur</p><p>Jaunasis – Karolis Vilkas</p><p>Nauja situacijų komedija kviečia.</p>Visi renginiai<p>Kitas.</p>'),'Nauja situacijų komedija kviečia.');
});

test('Kaišiadorys: days without a year, exhibitions with two days, no midnight',()=>{
 const item=(id,title,from,to,start,place,text='')=>'<div class="item"><span class="image_container"><span class="date"><span class="day_from"><span class="oth"><span>'+from[0]+'</span></span><span class="day">'+from[1]+'</span></span>'
  +(to?'<span class="day_to">-<span class="oth">'+(to[0]?'<span>'+to[0]+'</span>':'')+'</span>&nbsp;<span class="day">'+to[1]+'</span></span>':'')+'&nbsp;d.</span></span><span class="content"><a class="title" href="/renginiai/25/x/event-'+id+'">'+title+'</a><span class="start_time"><span class="icon icon-clock"></span>'+start+'</span><span class="loca">'+place+'</span><span class="description">'+text+'</span></span></div>';
 const list=L.kaisiadorys.parse(item(1,'Fotografijų paroda',['Spalio','30'],['Gruodžio','31'],'00:00','Prie Kaišiadorių kultūros centro')+item(2,'Lėlių paroda',['Gruodžio','07'],['Sausio','15'],'00:00','Žaslių amatų centras')+item(3,'Paroda „Žiema“',['Gruodžio','04'],['','31'],'00:00','Bendruomenės namai (Laisvės g. 49, Vilūnai)')
  +item(4,'Trijų karalių šventė',['Sausio','06'],null,'13:00','Paparčiai')+item(5,'Tarybos posėdis',['Sausio','07'],null,'10:00','Savivaldybė'),TODAY);
 assert.deepEqual(list.map(i=>[i.key,i.dateFrom,i.dateTo,i.timeFrom,i.address,i.category]),[['/event-1','2026-10-30','2026-12-31',null,'Prie Kaišiadorių kultūros centro, Kaišiadorių r.','Izstāde'],['/event-2','2026-12-07','2027-01-15',null,'Žaslių amatų centras, Kaišiadorių r.','Izstāde'],
  ['/event-3','2026-12-04','2026-12-31',null,'Bendruomenės namai, Laisvės g. 49, Vilūnai','Izstāde'],['/event-4:2027-01-06','2027-01-06','2027-01-06','13:00','Paparčiai, Kaišiadorių r.','Svētki']]);
});

test('every Lithuanian site has a domain of its own, a text and an answer to an empty page',()=>{
 const domains=[...Object.values(L),...Object.values(ABROAD_SITES),...Object.values(STAGE_SITES)].map(s=>s.domain);
 assert.equal(new Set(domains).size,domains.length);
 for(const s of Object.values(L)){
  assert.ok(s.country==='LT'&&s.calendar.includes(s.domain)&&(typeof s.describe==='function'||typeof s.detail==='function'));
  assert.deepEqual(s.parse('<html></html>',TODAY,s.calendar),[]);
 }
});
