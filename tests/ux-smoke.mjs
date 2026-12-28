import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {eventPath} from '../lib/seo.js';
const base='http://127.0.0.1:3000';
await mkdir('ux-screenshots',{recursive:true});
const realLaunch=await chromium.launch({headless:true,args:['--no-sandbox']});
// The map's base style and tiles come from openfreemap.org; the smoke test does not
// depend on it: every page gets an empty style (no tiles), so pins and panels still render.
const EMPTY_STYLE=JSON.stringify({version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#eef1f4'}}]});
const browser={
 newPage:async options=>{
  const page=await realLaunch.newPage(options);
  await page.route(/^https:\/\/tiles\.openfreemap\.org\//,route=>route.request().url().includes('/styles/')
   ?route.fulfill({status:200,contentType:'application/json',body:EMPTY_STYLE}):route.fulfill({status:204,body:''}));
  return page;
 },
 close:()=>realLaunch.close()
};
const cases=[360,390];
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const mockEvent={
 id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',
 title:'MEETS pārbaudes koncerts',description:'Aktuāls testa pasākums ar detalizētu aprakstu mobilā paneļa pārbaudei.',
 date_from:today,date_to:today,time_from:'16:00:00',time_to:'23:59:00',
 event_type:'concert',primary_category:'Koncerts',price_status:'free',status:'published',
 venue_name:'Rīgas centrs',address_raw:'Rīga, Latvija',
 municipality:'Rīga',settlement:'Rīga',country_code:'LV',
 latitude:56.9496,longitude:24.1052,location_precision:'verified',
 sources:[{source:'test.example',url:'https://example.com/events/test'}],tags:[]
};
const sharedPath=encodeURIComponent(eventPath(mockEvent));
const mockedCatalog={events:[mockEvent],window:{from:today,to:today},fetchedAt:new Date().toISOString(),competitions:[]};
let fails=0;
async function assertLayout(page,name,width){
 const metrics=await page.evaluate(()=>({
  viewport:window.innerWidth,
  body:document.body.scrollWidth,
  doc:document.documentElement.scrollWidth,
  height:window.innerHeight
 }));
 if(metrics.doc>metrics.viewport+2){
  fails++; console.error('Horizontal overflow',name,width,metrics);
 }else console.log('PASS viewport',name,width,metrics);
}
for(const width of cases){
 const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 // React reports errors caught by an error boundary on the console, not as page errors.
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push('console: '+m.text().slice(0,400));});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});});
 await page.route('**/api/events*',route=>{console.log('Mock event request:',route.request().url());return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(mockedCatalog)});});
 try{
  // Home (phones): the hero, then the nearest events as short rows (compact-event-row.jsx).
  await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.hb-hero').waitFor({timeout:30000});
  if(await page.locator('.meets-location-overlay').count())throw Error('Forced location dialog on homepage');
  const homeRow=page.locator('.meets-discovery-home .cev-row').filter({hasText:mockEvent.title}).first();
  try{await homeRow.waitFor({timeout:9000});}
  catch{fails++;console.error('Missing home event rows',width,{body:(await page.locator('body').innerText()).slice(0,800),errors:errors.slice(0,3)});}
  // The row title opens the event page; the heart saves it.
  if(!await homeRow.locator('a.cev-link[href^="/pasakumi/"]').count()){fails++;console.error('Home row link missing',width);}
  if(!await homeRow.getByRole('button',{name:'Saglabāt pasākumu'}).count()){fails++;console.error('Home row favorite missing',width);}
  // The heart is in the middle of the row's height, and the hero has the search and the place.
  const heartOff=await homeRow.evaluate(row=>{const r=row.getBoundingClientRect(),h=row.querySelector('.meets-card-favorite').getBoundingClientRect();return h.top+h.height/2-r.top-r.height/2;});
  if(Math.abs(heartOff)>1){fails++;console.error('Home row heart is off the middle',width,heartOff);}
  if(!await page.locator('.hb-hero form[action="/pasakumi"] input[name="q"]').isVisible()||!await page.locator('.hb-hero .loc-pill').isVisible()){fails++;console.error('Home hero lacks the search or the place',width);}
  if(!await page.getByRole('navigation',{name:'Galvenā izvēlne'}).isVisible()){fails++;console.error('Mobile bottom navigation missing',width);}
  // On phones the hero has no buttons; the near list ends in "Skatīt visus".
  if(!(await page.getByRole('link',{name:/Skatīt pasākumus|Skatīt visus/}).count())){fails++;console.error('Missing link to the event list',width);}
  await assertLayout(page,'home',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-home.png',fullPage:true});

  // Map: first visit asks where to look; "Visa Latvija" keeps the whole map.
  await page.goto(base+'/karte?period=week',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.map-controls-overlay').waitFor({timeout:30000});
  const prompt=page.locator('.map-location-prompt');
  await prompt.waitFor({timeout:15000});
  if(!(await prompt.getByRole('button',{name:'Mana atrašanās vieta'}).count())){fails++;console.error('Location prompt lacks the locate button',width);}
  await prompt.getByRole('button',{name:'Rādīt visu Latviju'}).click();
  // The list fills once the catalogue has loaded.
  await page.locator('.nearby-panel .erow').filter({hasText:mockEvent.title}).first().waitFor({state:'attached',timeout:15000})
   .catch(()=>{fails++;console.error('Nearby list does not show the event',width);});
  await page.locator('.msearch-filters').click();
  await page.locator('.msearch-panel-what').waitFor();
  const panelBounds=await page.locator('.msearch-panel-what').boundingBox();
  if(!panelBounds||panelBounds.x<-3||panelBounds.x+panelBounds.width>width+3){fails++;console.error('Filter panel clips viewport',width,panelBounds);}
  await page.getByRole('button',{name:'Aizvērt filtrus'}).click();
  // A pin opens the place's sheet with the map cards (event-detail-card.jsx).
  const marker=page.locator('.c3-pin-wrap').first();
  await marker.waitFor({timeout:15000});
  await marker.click({force:true});
  await page.locator('.meets-mobile-event-sheet').waitFor({timeout:10000});
  // Following the place is in the sheet's head only, not on every card.
  const venueFollow=page.locator('.meets-mobile-sheet-title .meets-sheet-venue-follow').getByRole('button',{name:/Sekot norises vietai/});
  if(!(await venueFollow.count())){fails++;console.error('Missing venue follow next to location title',width);}
  if(await page.locator('.meets-mobile-sheet-event .meets-place-favorite').count()){fails++;console.error('Venue follow duplicated on the event card',width);}
  const sheet=await page.locator('.meets-mobile-event-sheet').boundingBox();
  if(!sheet||sheet.x<0||sheet.x+sheet.width>width+2||sheet.y+sheet.height>844+2){fails++;console.error('Mobile event sheet outside viewport',width,sheet);}
  const sheetEvent=page.locator('.meets-mobile-sheet-event').first();
  if(!(await sheetEvent.locator('.ec-title a[href^="/pasakumi/"]').count())||!(await sheetEvent.getByRole('link',{name:/Atvērt pasākuma lapu/}).count())){
   fails++;console.error('Map card lacks its links to the event page',width);
  }
  const actions=sheetEvent.locator('.meets-event-action-grid');
  await actions.waitFor();
  const layout=await actions.evaluate(el=>{
   const tiles=[...el.children],rects=tiles.map(x=>x.getBoundingClientRect());
   const wrap=el.getBoundingClientRect();
   return {count:rects.length,widths:rects.map(r=>r.width),heights:rects.map(r=>r.height),
    tops:rects.map(r=>r.top),right:Math.max(...rects.map(r=>r.right)),parentRight:wrap.right};
  });
  // The heart sits on the card picture; the row has four actions: Kalendārs,
  // Norādes, Rīkotāja lapa, Dalīties (icons only on phones). Equal, one row, 44 px.
  if(layout.count!==4||Math.max(...layout.widths)-Math.min(...layout.widths)>1||
   Math.max(...layout.heights)-Math.min(...layout.heights)>1||Math.max(...layout.tops)-Math.min(...layout.tops)>1||
   layout.right>layout.parentRight+1||Math.min(...layout.widths)<44||Math.min(...layout.heights)<44){
   fails++;console.error('Four card actions do not fit a single row',width,layout);
  }else console.log('PASS four card actions',width,layout.widths);
  await actions.getByRole('button',{name:'Norādes uz norises vietu'}).click();
  const navigationChoices=await sheetEvent.locator('.meets-circle-options a').allTextContents();
  if(!navigationChoices.some(x=>x.includes('Google Maps'))||!navigationChoices.some(x=>x.includes('Waze'))){fails++;console.error('Missing route links',width,navigationChoices);}
  await actions.getByRole('button',{name:'Norādes uz norises vietu'}).click();
  await actions.getByRole('button',{name:'Dalīties ar pasākumu'}).click();
  const sharing=sheetEvent.locator('.meets-circle-options');
  await sharing.waitFor();
  const names=await sharing.locator('a').allTextContents();
  if(!['WhatsApp','Messenger','Telegram','Facebook','X'].every(n=>names.includes(n))||!(await sharing.getByRole('button',{name:/Kopēt saiti/}).count())){
   fails++;console.error('Missing social sharing targets',width,names);
  }
  const whatsapp=await sharing.getByRole('link',{name:'WhatsApp'}).getAttribute('href');
  if(!whatsapp?.includes(sharedPath)){fails++;console.error('Share URL missing event address',width,whatsapp);}
  await actions.getByRole('button',{name:'Dalīties ar pasākumu'}).click();
  await sheetEvent.getByRole('button',{name:'Saglabāt pasākumu'}).click();
  if((await sheetEvent.getByRole('button',{name:'Noņemt no saglabātajiem'}).count())!==1){fails++;console.error('Favorite save state not reflected',width);}
  await page.getByRole('button',{name:'Aizvērt pasākumu informāciju'}).click();
  await assertLayout(page,'map',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-map.png',fullPage:true});

  // Catalogue: the calendar opens first (a week on phones), its events listed as rows under it.
  await page.goto(base+'/pasakumi',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.catalog-search').waitFor({timeout:30000});
  // The server first draws the calendar's outline (calendar-skeleton.jsx) with the same classes and
  // 14 day cells, half of them hidden on phones: only the real calendar is measured.
  const calendar=page.locator('.event-calendar:not(.is-skeleton)');
  await calendar.locator('.event-calendar-grid').waitFor({timeout:15000});
  const calendarDays=await calendar.locator('.event-calendar-day').count();
  if(calendarDays!==7){fails++;console.error('Calendar shows wrong number of days',width,calendarDays);}
  await calendar.locator('.event-calendar-list .cev-row').filter({hasText:mockEvent.title}).first().waitFor({timeout:10000})
   .catch(()=>{fails++;console.error('Calendar does not list the day\'s event',width);});
  await assertLayout(page,'events-calendar',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-events-calendar.png',fullPage:true});
  // The list: ?view=list, with the "Kad" chip and the day headings.
  await page.goto(base+'/pasakumi?view=list',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.catalog-card-grid .cev-row').filter({hasText:mockEvent.title}).first().waitFor({timeout:15000});
  if(!(await page.locator('.mcat-bar').getByRole('button',{name:/^Kad/}).count())){fails++;console.error('Catalog period chip missing',width);}
  if(!(await page.locator('.catalog-day-heading').count())){fails++;console.error('Catalog day headings missing',width);}
  await assertLayout(page,'catalog',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-catalog.png',fullPage:true});
  // The old catalogue deep link (?event=) leads to the event's own page. (The page
  // itself reads the database on the server, which CI does not have: the visitor sees the
  // site's error page, app/error.jsx, and React reports that failed render as error #441.)
  const errorsBefore=errors.length;
  await page.goto(base+'/pasakumi?event='+mockEvent.id,{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForURL(/\/pasakumi\/[a-z0-9-]+-9847198c/,{timeout:20000})
   .catch(()=>{fails++;console.error('Catalogue deep link does not open the event page',width,page.url());});
  await page.locator('h1').first().waitFor({timeout:15000})
   .catch(()=>{fails++;console.error('The event page shows neither the event nor the error page',width);});
  await page.waitForTimeout(300);
  errors.push(...errors.splice(errorsBefore).filter(text=>!/React error #441\b/.test(text)));

  // Following a place, without touching real user records: the account API is mocked.
  let followed=[];
  await page.route('**/api/account',async route=>{
   const body=route.request().postDataJSON()||{};
   if(body.action==='locationFollows')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({locations:followed})});
   if(body.action==='followLocation'){
    if(body.enabled)followed=[{location_key:body.locationKey,location_name:body.locationName,municipality:body.municipality}];
    else followed=followed.filter(x=>x.location_key!==body.locationKey);
    return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
   }
   if(body.action==='list')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({favorites:[mockEvent.id],plans:[],visits:[]})});
   if(body.action==='getProfile')return route.fulfill({status:200,contentType:'application/json',body:'{"avatar_data_url":null}'});
   if(body.action==='dashboard')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
    interests:[],reminders:[],notices:[],follows:[],shared:null,
    directory:{organizations:[],venues:[],sources:[]},followedEvents:[],savedDetails:[],locationFollows:followed
   })});
   return route.fulfill({status:200,contentType:'application/json',body:'{}'});
  });
  await page.route('**/api/registries',route=>route.fulfill({status:200,contentType:'application/json',body:'{"registries":[],"profile":{"display_name":""}}'}));
  await page.evaluate(()=>localStorage.setItem('meets_user_session_v1',JSON.stringify({
   access_token:'test-token',refresh_token:'test-refresh',expires_in:3600,
   expires_at:Date.now()+3600000,user:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',email:'test@example.com'}
  })));
  await page.goto(base+'/karte?period=week',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.map-location-prompt').getByRole('button',{name:'Rādīt visu Latviju'}).click({timeout:15000}).catch(()=>{});
  await page.locator('.c3-pin-wrap').first().click({force:true,timeout:15000});
  const followButton=page.locator('.meets-mobile-sheet-title .meets-sheet-venue-follow button').first();
  await followButton.waitFor({timeout:15000});
  await followButton.click();
  await page.waitForFunction(()=>document.querySelector('.meets-mobile-sheet-title .meets-sheet-venue-follow button')?.getAttribute('aria-pressed')==='true',null,{timeout:10000})
   .catch(()=>{fails++;console.error('Venue follow state was not updated',width);});
  const place=followed[0];
  if(!place?.location_key){fails++;console.error('Venue follow did not persist',width);}
  else{
   // The followed place's events in the catalogue (?place=, as /sekosana links it).
   await page.goto(base+'/pasakumi?view=list&place='+encodeURIComponent(place.location_key),{waitUntil:'domcontentloaded',timeout:45000});
   await page.locator('.catalog-card-grid .cev-row').filter({hasText:mockEvent.title}).first().waitFor({timeout:15000})
    .catch(()=>{fails++;console.error('Place filtering hides its own events',width);});
  }
  // Followed places are listed on the following page linked from the catalogue.
  await page.goto(base+'/sekosana',{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.following-page').waitFor({timeout:30000});
  if(place?.location_name)await page.locator('.following-page .org-row strong',{hasText:place.location_name}).first().waitFor({timeout:15000});
  await page.goto(base+'/mani-pasakumi',{waitUntil:'domcontentloaded',timeout:45000});
  const accountActions=page.locator('.meets-personal-event .meets-circle-actions').first();
  if(await accountActions.count()){
   const stats=await accountActions.evaluate(element=>{
    const rects=[...element.children].map(child=>child.getBoundingClientRect());
    return {count:rects.length,widths:rects.map(r=>r.width),tops:rects.map(r=>r.top),right:Math.max(...rects.map(r=>r.right)),max:element.getBoundingClientRect().right};
   });
   if(stats.count!==5||Math.min(...stats.widths)<43.5||Math.max(...stats.widths)-Math.min(...stats.widths)>1||
     Math.max(...stats.tops)-Math.min(...stats.tops)>1||stats.right>stats.max+1){
    fails++;console.error('Personal event buttons not equal in one row',width,stats);
   }
  }
  await assertLayout(page,'personal',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-personal.png',fullPage:true});
  // "Cik tālu" by the place in the search bar: the panel stays on the screen, on tablets too.
  for(const size of [width,820]){
   await page.setViewportSize({width:size,height:844});
   await page.goto(base+'/karte?lat=56.9496&lon=24.1052&radius=0&period=week',{waitUntil:'domcontentloaded',timeout:45000});
   await page.locator('.msearch-radius').click({timeout:15000});
   const radiusBounds=await page.locator('.mradius').boundingBox({timeout:5000});
   if(!radiusBounds||radiusBounds.x<0||radiusBounds.x+radiusBounds.width>size){fails++;console.error('Radius panel clips viewport',size,radiusBounds);}
   if(size===width)await page.screenshot({path:'ux-screenshots/'+width+'-map-radius.png'});
  }
  if(errors.length){fails++;console.error('Client errors',width,errors.slice(0,3));}
 }catch(error){fails++;console.error('Smoke test failed',width,error.message,errors.slice(0,3));try{console.error('Body:',(await page.locator('body').innerText()).slice(0,1000));await page.screenshot({path:'ux-screenshots/'+width+'-failure.png',fullPage:true});}catch{}}
 await page.close();
}
// Desktop Leaflet popups are generated as HTML, so test them separately from React panels.
const desktop=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
await desktop.addInitScript(()=>{
 Object.defineProperty(navigator,'share',{value:undefined,configurable:true});
 localStorage.setItem('meets_user_session_v1',JSON.stringify({access_token:'desktop-test-token',user:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51'},expires_at:Date.now()+3600000}));
});
await desktop.route('**/api/events*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(mockedCatalog)}));
try{
 await desktop.goto(base+'/karte?period=week',{waitUntil:'domcontentloaded',timeout:45000});
 // The glass dock is the main menu on wide screens too (design G2).
 const dock=desktop.getByRole('navigation',{name:'Galvenā izvēlne'});
 if(!await dock.isVisible()||!await dock.getByRole('link',{name:'Pasākumi'}).count()){fails++;console.error('Desktop dock missing');}
 await desktop.locator('.map-location-prompt').getByRole('button',{name:'Rīga'}).click();
 const head=await desktop.locator('.nearby-head').innerText();
 if(!/1 pasākums/.test(head)||!/līdz 30 km no: Rīga/.test(head)){fails++;console.error('Nearby summary wrong after choosing a city',head);}
 const marker=desktop.locator('.c3-pin-wrap').first();
 await marker.waitFor({timeout:20000});
 await marker.click({force:true});
 // A marker opens its place in the side panel, with the same cards as on phones.
 const popup=desktop.locator('.nearby-place .meets-circle-actions').first();
 await popup.waitFor({timeout:15000});
 const count=await popup.locator(':scope > *').count();
 if(count!==4){fails++;console.error('Desktop popup requires four action icons, got',count);}
 const icons=await popup.locator('svg').count();
 if(icons!==4){fails++;console.error('Desktop popup requires four SVG icons, got',icons);}
 await popup.getByRole('button',{name:'Dalīties ar pasākumu'}).click();
 const panel=desktop.locator('.nearby-place .meets-circle-options').first();
 if(await panel.isHidden()){fails++;console.error('Desktop sharing fallback did not open');}
 const telegram=await panel.getByRole('link',{name:'Telegram'}).getAttribute('href');
 if(!telegram?.includes(sharedPath)){fails++;console.error('Desktop sharing URL wrong',telegram);}
 if(await popup.locator('.popup-add-list').count()){fails++;console.error('Desktop popup still shows the removed list action');}
 await desktop.screenshot({path:'ux-screenshots/desktop-map-actions.png',fullPage:true});
 await assertLayout(desktop,'desktop-map',1440);
}catch(error){fails++;console.error('Desktop popup failed',error.message);}
await desktop.close();
// Organizer workspace and scoped venue/event editors on compact phones.
for(const width of [360,390]){
 const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const orgId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';
 const venueId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb52';
 await page.addInitScript(()=>localStorage.setItem('meets_user_session_v1',JSON.stringify({
  access_token:'organizer-test',refresh_token:'organizer-refresh',
  user:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',email:'organizer@example.com'}
 })));
 await page.route('**/api/organizer',route=>{
  const body=route.request().postDataJSON()||{};
  if(body.action==='list')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   organizations:[{id:orgId,name:'MEETS Testa organizācija',kind:'organizer',owner_id:orgId,role:'owner',description:'Testa organizators',is_public:false}],
   venues:[{id:venueId,organization_id:orgId,name:'MEETS Sporta halle',address:'Sporta iela 1, Rīga',latitude:56.9496,longitude:24.1052,directions:'',description:'',is_public:true}],
   publicVenues:[],venueLinks:[{organization_id:orgId,venue_id:venueId,relation_type:'managed'}],submissions:[]
  })});
  if(body.action==='saveEvent')return route.fulfill({status:200,contentType:'application/json',body:'{"item":{"id":"9847198c-66d5-4bd1-8f2e-3b2f3a86bb59","status":"draft"}}'});
  return route.fulfill({status:200,contentType:'application/json',body:'{"item":{}}'});
 });
 await page.route('**/api/registries',route=>route.fulfill({status:200,contentType:'application/json',body:'{"registries":[],"profile":{"display_name":""}}'}));
 await page.route('**/api/venue-catalog*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
  locations:[{id:'public:1',name:'Rīgas koncertzāle',address:'Koncertu iela 2, Rīga',latitude:56.96,longitude:24.12}]})}));
 await page.route('**/api/geocode',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({address:'Rīga, Latvija',results:[]})}));
 try{
  await page.goto(base+'/organizators?org='+orgId+'&panel=venues',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByRole('heading',{name:'MEETS Testa organizācija'}).waitFor({timeout:15000});
  await page.getByRole('link',{name:/Pievienot vietu/}).first().waitFor();
  await assertLayout(page,'organizer-venues',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-organizer-venues.png',fullPage:true});

  await page.goto(base+'/registre-vietu?org='+orgId,{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('.meets-location-picker').waitFor({timeout:15000});
  await page.locator('.venue-editor').getByText('MEETS Testa organizācija',{exact:false}).first().waitFor();
  await assertLayout(page,'venue-editor',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-venue-editor.png',fullPage:true});

  await page.goto(base+'/registre-pasakumu/vienkarsi?org='+orgId,{waitUntil:'domcontentloaded',timeout:45000});
  const editor=page.locator('.unified-event-editor');
  await editor.waitFor({timeout:15000});
  await editor.getByLabel('Pasākuma nosaukums').fill('MEETS testa koncerts');
  await editor.getByText('MEETS Testa organizācija',{exact:false}).first().waitFor();
  await assertLayout(page,'event-editor',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-event-editor.png',fullPage:true});
 }catch(error){
  fails++;console.error('Organizer UX smoke failed',width,error.message);
  try{await page.screenshot({path:'ux-screenshots/'+width+'-organizer-failure.png',fullPage:true});}catch{}
 }
 await page.close();
}

// Organizer quick entry: a saved place is required for public events, which go to
// moderation; a private online event needs no place and gets a link and a flyer.
for(const width of [360,390]){
 const p=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga'}).format(new Date(Date.now()+86400000));
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const orgId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';
 const venueId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb52';
 let submitted=null;
 await p.addInitScript(()=>localStorage.setItem('meets_user_session_v1',JSON.stringify({
  access_token:'quick-flow-test',refresh_token:'quick-flow-refresh',expires_in:3600,expires_at:Date.now()+3600000,
  user:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',email:'organizer@example.com'}
 })));
 await p.route('**/api/venue-catalog*',r=>r.fulfill({status:200,contentType:'application/json',body:'{"locations":[]}'}));
 await p.route('**/api/organizer',route=>{
  const body=route.request().postDataJSON()||{};
  if(body.action==='list')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   organizations:[{id:orgId,name:'Testa organizators',kind:'organizer',owner_id:orgId,role:'owner',is_public:false}],
   venues:[{id:venueId,organization_id:orgId,name:'MEETS Sporta zāle',address:'Sporta iela 1, Rīga',latitude:56.9496,longitude:24.1052,is_public:false}],
   publicVenues:[],venueLinks:[{organization_id:orgId,venue_id:venueId,relation_type:'managed'}],submissions:[]})});
  if(body.action==='saveEvent'){
   submitted=body;
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({item:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb59',status:body.status,visibility:body.visibility,share_token:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb60'}})});
  }
  return route.fulfill({status:200,contentType:'application/json',body:'{"item":{}}'});
 });
 try{
  await p.goto(base+'/registre-pasakumu',{waitUntil:'domcontentloaded'});
  if(!(await p.getByRole('link',{name:/Pievienot pasākumu/}).count())||!(await p.getByRole('link',{name:/Pievienot vietu/}).count())){
   fails++;console.error('Entry choice missing on phone',width);
  }
  await p.getByRole('link',{name:/Pievienot pasākumu/}).first().click();
  const form=p.locator('.ev-form');
  await form.getByLabel('Pasākuma nosaukums').fill('MEETS mobilais pasākums');
  await form.getByLabel('Sākuma datums').fill(day);
  await form.getByRole('button',{name:/Pievienot norises vietu/}).click();
  await form.getByLabel('Pasākuma norises adrese').selectOption(venueId);
  await assertLayout(p,'quick-event',width);
  await p.screenshot({path:'ux-screenshots/'+width+'-quick-event.png',fullPage:true});
  await form.getByRole('button',{name:/Iesniegt izvērtēšanai/}).click();
  // Public or private is confirmed once more before anything is sent.
  const confirm=p.getByRole('dialog',{name:'Iesniegt publisku pasākumu?'});
  await confirm.waitFor({timeout:5000});
  if(submitted){fails++;console.error('Event sent before confirmation',width);}
  await assertLayout(p,'event-confirm',width);
  await confirm.getByRole('button',{name:'Jā, iesniegt pārbaudei'}).click();
  await p.getByRole('heading',{name:'Pasākums iesniegts izvērtēšanai'}).waitFor({timeout:12000});
  if(submitted?.venue_id!==venueId||submitted?.status!=='pending_review'||submitted?.visibility!=='public'||submitted?.date_from!==day){
   fails++;console.error('Event submission lost data',width,submitted);
  }
  if(width===390){
   // Weekly schedule + EUR price should persist as one series to moderation.
   await p.getByRole('button',{name:/Vēl viens pasākums/}).click();
   const next=p.locator('.ev-form');
   await next.getByLabel('Pasākuma nosaukums').fill('Regulārās sporta nodarbības');
   await next.getByText('Katru nedēļu',{exact:true}).click();
   const end=new Date(day+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+15);
   await next.getByLabel('Grafika sākuma datums').fill(day);
   await next.getByLabel('Grafika beigu datums').fill(end.toISOString().slice(0,10));
   await next.getByRole('button',{name:'+ Laiks'}).first().click();
   await next.getByLabel('Dalības maksa').selectOption('paid');
   await next.locator('.ev-price input').nth(0).fill('9.50');
   await next.locator('.ev-price input').nth(1).fill('15.00');
   await next.getByRole('button',{name:/Pievienot norises vietu/}).click();
   await next.getByLabel('Pasākuma norises adrese').selectOption(venueId);
   await next.getByRole('button',{name:/Iesniegt izvērtēšanai/}).click();
   await p.getByRole('button',{name:'Jā, iesniegt pārbaudei'}).click();
   await p.getByRole('heading',{name:'Pasākums iesniegts izvērtēšanai'}).waitFor({timeout:10000});
   if(submitted?.schedule_kind!=='recurring'||submitted?.price_min!=='9.50'||
     submitted?.price_max!=='15.00'||submitted?.recurrence_slots?.length!==1){
     fails++;console.error('Recurring paid event payload is invalid',submitted);
   }
   // A private online event: no place, no review, a link and a flyer at once.
   await p.getByRole('button',{name:/Vēl viens pasākums/}).click();
   const own=p.locator('.ev-form');
   await own.getByLabel('Redzamība').selectOption('private');
   await own.getByLabel('Pasākuma nosaukums').fill('Privāta tikšanās');
   await own.getByLabel('Sākuma datums').fill(day);
   await own.getByRole('button',{name:/Pievienot norises vietu/}).click();
   await own.getByText('Tiešsaistē',{exact:true}).click();
   await own.getByLabel(/Saite uz zvanu/).fill('https://meet.example.com/abc');
   await own.getByRole('button',{name:/Izveidot privātu pasākumu/}).click();
   await p.getByRole('dialog',{name:'Izveidot privātu pasākumu?'}).getByRole('button',{name:'Jā, izveidot privātu'}).click();
   await p.getByRole('heading',{name:'Privāts pasākums izveidots'}).waitFor({timeout:10000});
   const flyer=await p.locator('a.ev-flyer').getAttribute('href');
   if(submitted?.status!=='private'||submitted?.visibility!=='private'||submitted?.venue_id!==null||!flyer?.startsWith('/sludinajums/')){
    fails++;console.error('Private event payload or result is invalid',submitted,flyer);
   }
   await assertLayout(p,'private-event-done',width);
   await p.screenshot({path:'ux-screenshots/'+width+'-private-event-done.png',fullPage:true});
  }
  await p.goto(base+'/registre-vietu',{waitUntil:'domcontentloaded'});
  await p.locator('.meets-location-picker').waitFor({timeout:12000});
  await assertLayout(p,'quick-venue',width);
  await p.screenshot({path:'ux-screenshots/'+width+'-quick-venue.png',fullPage:true});
  if(errors.length){fails++;console.error('Quick entry JS errors',width,errors.slice(0,3));}
 }catch(e){fails++;console.error('Quick flow mobile smoke failed',width,e.message,errors.slice(0,3));try{await p.screenshot({path:'ux-screenshots/'+width+'-quick-failure.png',fullPage:true});}catch{}}
 await p.close();
}


// Unified logged-in profile, shared navigation and real data-backed dashboard.
for(const width of [360,390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:width<761,hasTouch:width<761});
 const faults=[];page.on('pageerror',error=>faults.push(error.message));
 const ownerId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';
 const venueId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb52';
 await page.addInitScript(()=>localStorage.setItem('meets_user_session_v1',JSON.stringify({
  access_token:'mock-profile-access',refresh_token:'mock-profile-refresh',
  user:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',email:'organizer@example.com'}
 })));
 await page.route('**/api/account',route=>{
  const b=route.request().postDataJSON()||{};
  if(b.action==='list')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   favorites:[mockEvent.id],plans:[mockEvent.id],visits:[],email:'organizer@example.com'})});
  if(b.action==='dashboard')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   interests:[],reminders:[],notices:[],follows:[],locationFollows:[],shared:null,
   directory:{organizations:[],venues:[],sources:[]},followedEvents:[],savedDetails:[]})});
  return route.fulfill({status:200,contentType:'application/json',body:'{}'});
 });
 await page.route('**/api/organizer',route=>{
  const b=route.request().postDataJSON()||{};
  if(b.action==='list')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   organizations:[{id:ownerId,name:'MEETS Testa komanda',owner_id:ownerId,kind:'organizer',role:'owner',description:'Testa organizators',is_public:false}],
   venues:[{id:venueId,name:'MEETS Sporta zāle',organization_id:ownerId,address:'Sporta iela 1, Rīga',is_public:true,latitude:56.9496,longitude:24.1052}],
   publicVenues:[],venueLinks:[{organization_id:ownerId,venue_id:venueId,relation_type:'managed'}],
   submissions:[{id:ownerId,title:'Ģimeņu sporta diena',organization_id:ownerId,venue_name:'MEETS Sporta zāle',date_from:today,status:'pending_review'}]})});
  return route.fulfill({status:200,contentType:'application/json',body:'{"item":{}}'});
 });
 const collectionId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb57';
 let privateCollections=[{
   id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb53',title:'Ģimeņu pasākumi',
   description:'Atlasīti pasākumi',filters:{period:'month'},is_published:true,
   included_event_ids:[],excluded_event_ids:[],organization_id:null
 }];
 await page.route('**/api/registries',route=>{
  const b=route.request().postDataJSON()||{};
  const json=(value,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(value)});
  if(b.action==='list')return json({profile:{display_name:'Mārupes pasākumi'},registries:privateCollections});
  if(b.action==='profile')return json({profile:{display_name:b.display_name}});
  if(b.action==='save'){
   const item={...b,id:b.id||collectionId};
   privateCollections=[item,...privateCollections.filter(x=>x.id!==item.id)];
   return json({registry:item});
  }
  if(b.action==='toggleEvent'){
   const item=privateCollections.find(x=>x.id===b.id);
   if(!item)return json({error:'Missing list'},404);
   const included=new Set(item.included_event_ids||[]);
   b.enabled?included.add(b.event_id):included.delete(b.event_id);
   const next={...item,included_event_ids:[...included]};
   privateCollections=privateCollections.map(x=>x.id===item.id?next:x);
   return json({registry:next});
  }
  return json({error:'Unsupported'},400);
 });
 await page.route('**/api/events*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(mockedCatalog)}));
 try{
  await page.goto(base+'/profils',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByRole('heading',{name:'Pārskats'}).waitFor({timeout:15000});
  const stats=page.locator('.meets-profile-summary-stats');
  await stats.waitFor({timeout:12000});
  if((await stats.locator('.meets-profile-stat').count())!==3){fails++;console.error('Profile stats count wrong',width);}
  if(width<768){
   if(!(await page.locator('.meets-profile-mobile-tabs').isVisible())){fails++;console.error('Mobile profile navigation not visible',width);}
  }else if(!(await page.locator('.meets-profile-aside').isVisible())){fails++;console.error('Desktop profile sidebar not visible',width);}
  // Phones: the account mark in the header opens a menu with the exit.
  if(width<761){
   await page.locator('.meets-mobile-account>summary').click();
   if(!await page.getByRole('button',{name:'Iziet no meets.lv konta'}).isVisible()){fails++;console.error('Mobile logout action not visible',width);}
   await page.locator('.meets-mobile-account>summary').click();
  }
  await assertLayout(page,'signed-profile',width);
  await page.screenshot({path:'ux-screenshots/'+width+'-signed-profile.png',fullPage:true});
  // Personal lists are hidden; saved events live on one page.
  await page.goto(base+'/mani-pasakumi',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByRole('heading',{name:'Saglabātie pasākumi'}).waitFor({timeout:15000});
  await assertLayout(page,'saved-favorites',width);
  await page.goto(base+'/organizators?panel=venues',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByRole('heading',{name:'MEETS Testa komanda'}).waitFor({timeout:12000});
  await assertLayout(page,'signed-organizer',width);
  if(faults.length){fails++;console.error('Profile JS errors',width,faults.slice(0,3));}
 }catch(error){
  fails++;console.error('Signed-in profile smoke failed',width,error.message,faults.slice(0,3));
  try{console.error('Profile HTML:',(await page.locator('body').innerText()).slice(0,1500));}catch{}
 }
 await page.close();
}

// Sign-in, password reset request and reset page run against the browser auth client.
{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const faults=[];page.on('pageerror',e=>faults.push(e.message));
 const userId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';
 const authCalls=[];
 const token={access_token:'browser-auth-access-token',refresh_token:'browser-auth-refresh',expires_in:3600,user:{id:userId,email:'test@example.com'}};
 await page.route('**/api/auth-config',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({url:'https://auth.example.test',key:'publishable-test-key'})}));
 await page.route('https://auth.example.test/auth/v1/**',route=>{
  const url=new URL(route.request().url()),method=route.request().method();
  authCalls.push(method+' '+url.pathname+url.search);
  const json=(value,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'},body:JSON.stringify(value)});
  if(method==='OPTIONS')return json({});
  if(url.pathname==='/auth/v1/token')return json(token);
  if(url.pathname==='/auth/v1/recover')return json({});
  if(url.pathname==='/auth/v1/user')return json({id:userId,email:'test@example.com'});
  return json({msg:'unexpected'},400);
 });
 await page.route('**/api/account',r=>{const b=r.request().postDataJSON()||{};
  const body={list:{favorites:[],plans:[],visits:[]},dashboard:{interests:[],reminders:[],notices:[],follows:[],locationFollows:[],shared:null,directory:{organizations:[],venues:[],sources:[]},followedEvents:[],savedDetails:[]},getProfile:{avatar_url:null}}[b.action]||{};
  return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
 await page.route('**/api/registries',r=>r.fulfill({status:200,contentType:'application/json',body:'{"registries":[],"profile":{"display_name":""}}'}));
 try{
  await page.goto(base+'/profils',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByRole('textbox',{name:'E-pasts'}).fill('test@example.com');
  await page.getByRole('button',{name:'Turpināt →'}).click();
  await page.getByRole('button',{name:'Aizmirsi paroli?'}).click();
  await page.getByRole('button',{name:'Nosūtīt saiti'}).click();
  await page.getByText('nosūtījām saiti paroles atjaunošanai',{exact:false}).waitFor({timeout:10000});
  if(!authCalls.some(x=>x.startsWith('POST /auth/v1/recover?redirect_to='))){fails++;console.error('Password reset did not call recover',authCalls);}
  await page.getByRole('button',{name:/Atpakaļ uz pieslēgšanos/}).click();
  await page.getByLabel('Parole',{exact:true}).fill('example-password');
  await page.getByRole('button',{name:'Pieslēgties →'}).click();
  await page.getByRole('heading',{name:'Pārskats'}).waitFor({timeout:12000});
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('meets_user_session_v1')||'null'));
  if(stored?.access_token!==token.access_token||stored?.user?.id!==userId){fails++;console.error('Browser sign-in did not store the session',stored);}
  if(!authCalls.some(x=>x.startsWith('POST /auth/v1/token?grant_type=password'))){fails++;console.error('Sign-in did not go to Supabase Auth from the browser',authCalls);}
  await assertLayout(page,'signed-in-from-browser',390);

  await page.evaluate(()=>localStorage.removeItem('meets_user_session_v1'));
  await page.goto(base+'/atjaunot-paroli#access_token=recovery-access-token&refresh_token=recovery-refresh&expires_in=3600&type=recovery',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByLabel('Jaunā parole').fill('new-example-password');
  await page.getByLabel('Atkārtot paroli').fill('new-example-password');
  await page.getByRole('button',{name:'Saglabāt jauno paroli'}).click();
  await page.getByRole('heading',{name:'Parole nomainīta'}).waitFor({timeout:10000});
  if(!authCalls.some(x=>x==='PUT /auth/v1/user')){fails++;console.error('Password update did not call Supabase Auth',authCalls);}
  if(await page.evaluate(()=>window.location.hash)){fails++;console.error('Recovery tokens left in the address bar');}
  await assertLayout(page,'password-reset',390);
  await page.screenshot({path:'ux-screenshots/390-password-reset.png',fullPage:true});
  if(faults.length){fails++;console.error('Auth JS errors',faults.slice(0,3));}
 }catch(error){fails++;console.error('Auth smoke failed',error.message,authCalls,faults.slice(0,3));try{await page.screenshot({path:'ux-screenshots/auth-failure.png',fullPage:true});}catch{}}
 await page.close();
}

// Tournament wizard on phones: teams pasted, split into groups, a schedule made.
for(const width of [360,390]){
 const p=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const orgId='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';
 await p.addInitScript(()=>localStorage.setItem('meets_user_session_v1',JSON.stringify({
  access_token:'tournament-test',refresh_token:'tournament-refresh',expires_in:3600,expires_at:Date.now()+3600000,
  user:{id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',email:'organizer@example.com'}
 })));
 await p.route('**/api/organizer',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
  organizations:[{id:orgId,name:'MEETS Sporta skola',kind:'organizer',owner_id:orgId,role:'owner'}],venues:[],publicVenues:[],venueLinks:[],submissions:[]})}));
 await p.route('**/api/tournaments',route=>route.fulfill({status:200,contentType:'application/json',body:'{"tournaments":[]}'}));
 try{
  await p.goto(base+'/registre-turnira?org='+orgId,{waitUntil:'domcontentloaded',timeout:45000});
  // Step 1 is the format, as pictures; the rest is entered after it.
  await p.locator('.tn-format-card',{hasText:'Grupa un spēles par vietām'}).click();
  await assertLayout(p,'tournament-format',width);
  await p.locator('.tn-steps button',{hasText:'Pamati'}).click();
  await p.getByLabel('Turnīra nosaukums').fill('MEETS kauss');
  await assertLayout(p,'tournament-basics',width);
  await p.locator('.tn-steps button',{hasText:'Komandas'}).click();
  await p.getByLabel('Ielīmē komandas').fill('Lūši, Anna\nVilki, Pēteris\nĒrgļi\nDelfīni, Anna\nBebri\nHaizivis\nLāči\nLapsas');
  await p.getByRole('button',{name:'Pievienot sarakstam'}).click();
  // Teams are split into groups at once; changing the count splits them again.
  await p.getByLabel('Grupu skaits').selectOption('2');
  const groups=await p.locator('.tn-group-summary strong').count();
  if(groups!==2){fails++;console.error('Tournament teams in',groups,'groups instead of 2');}
  await assertLayout(p,'tournament-teams',width);
  await p.locator('.tn-steps button',{hasText:'Grafiks'}).click();
  await p.getByRole('button',{name:'Sastādīt grafiku'}).click();
  // The schedule is the day plan: times down, courts across, games as buttons.
  await p.locator('.tn-day').waitFor({timeout:10000});
  const games=await p.locator('button.tn-day-cell:not(.is-free)').count();
  if(games!==16){fails++;console.error('Tournament schedule has',games,'games instead of 16');}
  if(await p.locator('.tn-problems').count()){fails++;console.error('Tournament schedule problems',await p.locator('.tn-problems').innerText());}
  await assertLayout(p,'tournament-schedule',width);
  await p.screenshot({path:'ux-screenshots/'+width+'-tournament-schedule.png',fullPage:true});
  if(errors.length){fails++;console.error('Tournament wizard JS errors',errors.slice(0,3));}
 }catch(error){
  fails++;console.error('Tournament wizard smoke failed',width,error.message);
  try{await p.screenshot({path:'ux-screenshots/'+width+'-tournament-failure.png',fullPage:true});}catch{}
 }
 await p.close();
}

// The wizard without an account: kept in the browser, and saving asks to sign in on the page.
{
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 try{
  await p.goto(base+'/registre-turnira',{waitUntil:'domcontentloaded',timeout:45000});
  await p.locator('.tn-steps button',{hasText:'Pamati'}).click();
  await p.getByLabel('Turnīra nosaukums').fill('Pagalma kauss');
  await p.locator('.tn-steps button',{hasText:'Komandas'}).click();
  await p.getByLabel('Ielīmē komandas').fill('Lūši\nVilki\nĒrgļi\nBebri');
  await p.getByRole('button',{name:'Pievienot sarakstam'}).click();
  await p.locator('.tn-wizard-foot').getByRole('button',{name:'Saglabāt'}).click();
  await p.getByRole('heading',{name:'Pieslēdzies, lai saglabātu'}).waitFor({timeout:10000});
  await assertLayout(p,'tournament-guest-sign-in',390);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.locator('.tn-steps button',{hasText:'Komandas'}).click();
  const kept=await p.locator('.tn-team-row[data-team-key]').count();
  if(kept!==4){fails++;console.error('Guest tournament kept',kept,'teams instead of 4');}
  if(errors.length){fails++;console.error('Guest wizard JS errors',errors.slice(0,3));}
 }catch(error){fails++;console.error('Guest wizard smoke failed',error.message);try{await p.screenshot({path:'ux-screenshots/390-guest-wizard-failure.png',fullPage:true});}catch{}}
 await p.close();
}

// Pages shown in an iframe on other websites: no menu over the content and no question about
// statistics (the address alone decides, so an unknown id is enough here).
for(const width of [390,860]){
 const page=await browser.newPage({viewport:{width,height:700}});
 for(const path of ['/iegult/parbaude','/iegult-vietu/parbaude']){
  await page.goto(base+path,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(300);
  for(const part of ['.meets-mobile-bottom-nav','.meets-consent'])
   if(await page.locator(part).count())throw new Error(path+' at '+width+' px shows '+part);
 }
 await page.close();
}

// UX audit 24.12. (round 2): the event page header keeps its chips clear of the category chip
// and the heart with a long title; listing pages show their H1 on phones; the skip link and
// every focused element are visible above the header and the bottom dock.
for(const width of [360,390]){
 const p=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,locale:'lv-LV',timezoneId:'Europe/Riga'});
 await p.route('**/api/events*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(mockedCatalog)}));
 try{
  // event-card.css comes with the map's event card; the header is built here as the event page renders it.
  await p.goto(base+'/karte?period=week',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>[...document.styleSheets].some(sheet=>{try{return [...sheet.cssRules].some(r=>String(r.selectorText||'').includes('ec-page-media'));}catch{return false;}}),{timeout:20000});
  const header=await p.evaluate(()=>{
   const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:5000;background:#fff;padding:8px;overflow:auto';
   host.innerHTML='<div class="ec-media ec-page-media"><div class="ec-fallback"></div><div class="ec-top"><span class="ec-category"><span>Mūzika un dejas</span></span>'
    +'<button class="meets-card-favorite-button" style="width:40px;height:40px">♡</button></div><div class="ec-band"><div class="ec-chips"><span class="ec-when event-facts-when">C 25.12. 15:00</span>'
    +'<span class="ec-price free">Bezmaksas</span></div><h1 class="ec-title">Ziemassvētku koncerts “Klusā nakts, svētā nakts” ar Latvijas Radio kori, Sinfonietta Rīga un viesmākslinieku no Lietuvas Kauņas Valsts filharmonijas</h1></div></div>';
   document.body.appendChild(host);
   const box=el=>el.getBoundingClientRect();
   const top=[...host.querySelectorAll('.ec-category,.meets-card-favorite-button')].map(box);
   const chips=[...host.querySelectorAll('.ec-chips>*')].map(box);
   const hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
   const title=host.querySelector('h1');
   const r={overlap:chips.some(c=>top.some(t=>hit(c,t))),cut:title.scrollHeight>title.clientHeight+1};
   host.remove();return r;
  });
  if(header.overlap||header.cut){fails++;console.error('Event page header: chips covered or title cut',width,header);}else console.log('PASS event page header',width);

  await p.goto(base+'/pasakumi/sports',{waitUntil:'domcontentloaded',timeout:45000});
  // The page streams (loading.jsx first): wait for the page itself.
  await p.locator('.listing-page:not(.sports-loading)>h1').waitFor({timeout:20000}).catch(()=>{});
  const h1=await p.locator('.listing-page:not(.sports-loading)>h1').boundingBox();
  if(!h1||h1.width<=100){fails++;console.error('Listing page H1 not visible on a phone',width,h1);}else console.log('PASS listing H1',width,Math.round(h1.width));

  await p.keyboard.press('Tab');
  const skip=await p.evaluate(()=>{const el=document.activeElement;if(!el?.classList.contains('skip'))return {focused:el?.className||el?.tagName};
   const r=el.getBoundingClientRect();const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {ok:el===top||el.contains(top),y:Math.round(r.top)};});
  if(!skip.ok){fails++;console.error('"Pāriet uz saturu" is covered or not first',width,skip);}else console.log('PASS skip link',width);
  let covered=0,checked=0;
  for(let i=0;i<40;i++){
   await p.keyboard.press('Tab');await p.waitForTimeout(260);
   const r=await p.evaluate(()=>{const el=document.activeElement;if(!el||el===document.body||!el.closest('main,footer'))return null;
    const b=el.getBoundingClientRect();if(!b.width||!b.height||b.bottom<0||b.top>innerHeight)return null;
    const x=Math.min(innerWidth-1,Math.max(0,b.left+b.width/2)),y=Math.min(innerHeight-1,Math.max(0,b.top+b.height/2));
    const top=document.elementFromPoint(x,y);return {ok:!!top&&(el===top||el.contains(top)||top.contains(el)),name:(el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,40),by:top?.className?.toString().slice(0,40)};});
   if(!r)continue;checked++;
   if(!r.ok){covered++;console.error('Focused element covered',width,r);}
  }
  if(covered){fails++;console.error('Covered focus steps',width,covered,'of',checked);}else console.log('PASS focus never covered',width,checked);
 }catch(error){fails++;console.error('Round 2 checks failed',width,error.message);}
 await p.close();
}

await browser.close();
if(fails){console.error('UX smoke failures:',fails);process.exit(1);}
console.log('PASS: responsive smoke checks include 360px, 390px, 768px and 1440px');
