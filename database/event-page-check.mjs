// Manual check of supabase/migrations/20261215111940_event_page_context.sql on an
// in-memory Postgres (PGlite) with stub catalogue objects. Not part of npm test.
// Run from the repo root: npm i --no-save @electric-sql/pglite && node database/event-page-check.mjs .
// Applies the catalogue migrations (PR #209, #211) and the new one, then checks for every
// event that meets_public_event_page finds the event the site finds and returns every row
// the page could list (lib/event-page-data.js gives the same lists from them as from the
// catalogue), and that meets_public_event_neighbours gives a municipality's first events.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const repo=process.argv[2]||'.';
const db=new PGlite();
const q=(s,p)=>db.query(s,p);
const ex=s=>db.exec(s);
await ex(`create role anon; create role authenticated; create role service_role;
create schema meets_private;
create table meets_private.public_catalog_snapshot(id smallint primary key, data jsonb not null, built_at timestamptz not null);
create table meets_private.public_catalog_changes(id bigserial primary key, at timestamptz default now());
create table meets_private.public_catalog_events(id uuid primary key, date_from date, end_date date, map_visible boolean, event jsonb);
create table public.sports_competitions(id serial primary key, competition_key text, name text, season text, governing_body text, sport_format text, competition_type text, source_url text, active boolean default true);
create or replace function meets_private.build_public_catalog() returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('fetchedAt', now(), 'competitions', '[]'::jsonb,
    'events', (select coalesce(jsonb_agg(pe.event order by pe.date_from, pe.id), '[]'::jsonb) from meets_private.public_catalog_events pe where pe.end_date >= (now() at time zone 'Europe/Riga')::date))
$f$;
-- Stand-in: ended events are kept in this table (the real function reads public.events).
create table meets_private.ended_stub(key text primary key, event jsonb);
create or replace function public.meets_public_ended_event(p_key text) returns jsonb language sql stable security definer set search_path to '' as $f$
  select event from meets_private.ended_stub where key = p_key $f$;
create or replace function public.meets_public_catalog() returns jsonb language sql stable security definer set search_path to '' as $f$
  select coalesce((select data from meets_private.public_catalog_snapshot where id = 1), meets_private.build_public_catalog()) $f$;
`);
const today=(await q(`select (now() at time zone 'Europe/Riga')::date::text d`)).rows[0].d;
const add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
let seed=11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const pick=a=>a[Math.floor(rnd()*a.length)];
const towns=['Rīgas valstspilsēta','Siguldas novads','Cēsu novads',null];
const teams=Array.from({length:6},(_,i)=>'Komanda '+i);
const events=[];
for(let i=0;i<900;i++){
 // Every 40th event shares its first 8 characters with the one before (an id prefix clash).
 const head=i%40===1?events[i-1].id.slice(0,8):((i*2654435761)>>>0).toString(16).padStart(8,'0');
 const id=`${head}-0000-4000-8000-${String(i).padStart(12,'0')}`;
 const match=rnd()<0.5,from=add(today,Math.floor(rnd()*130)-3);
 events.push({id,title:'Pasākums '+i,date_from:from,date_to:rnd()<0.1?add(from,12):from,time_from:pick(['10:00:00','18:00:00',null]),
  status:rnd()<0.03?'cancelled':'published',map_visible:rnd()<0.05?false:true,event_type:match?'sports_match':'concert',
  municipality:pick(towns),home_team:match?pick(teams):null,away_team:match?pick(teams):null,terms:i%9===0?'Noteikumi':null,
  sources:[{source:'example.lv',url:'https://example.lv/'+i}]});
}
for(const e of events)await q(`insert into meets_private.public_catalog_events(id,date_from,end_date,map_visible,event) values ($1,$2,$3,$4,$5)`,
 [e.id,e.date_from,e.date_to||e.date_from,e.map_visible,JSON.stringify(e)]);
await ex(`insert into meets_private.public_catalog_snapshot(id,data,built_at) values (1, meets_private.build_public_catalog(), now())`);
for(const f of ['20261205054820_public_catalog_compact.sql','20261214044226_public_catalog_light.sql','20261215111940_event_page_context.sql'])
 await ex(fs.readFileSync(repo+'/supabase/migrations/'+f,'utf8'));

// The catalogue as the site reads it (lib/events-server.js): shown, in the window, in order.
const catalogue=(await q(`select data from meets_private.public_catalog_snapshot where id=1`)).rows[0].data.events;
const addMonths=(iso,m)=>{const [y,mo,d]=iso.split('-').map(Number);const t=new Date(Date.UTC(y,mo-1+m,1,12));const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0,12)).getUTCDate();t.setUTCDate(Math.min(d,last));return t.toISOString().slice(0,10);};
const windowTo=addMonths(today,3);
const shown=e=>e.status==='published'&&e.map_visible!==false&&Boolean(e.date_from);
const end=e=>e.date_to||e.date_from;
const site=catalogue.filter(e=>shown(e)&&e.date_from<=windowTo&&end(e)>=today);
assert.ok(site.length>400&&site.length<catalogue.length,`${site.length} of ${catalogue.length}`);
const page=async key=>(await q(`select public.meets_public_event_page($1,$2::date)::text t`,[key,today])).rows[0].t;
const objects=r=>r.day!==undefined?{day:r.day.map(x=>Object.fromEntries(r.fields.map((f,i)=>[f,x[i]]))),teams:r.teams.map(x=>Object.fromEntries(r.fields.map((f,i)=>[f,x[i]])))}:null;
const ids=list=>list.map(e=>e.id);
let checked=0,withTeams=0,ties=0;
for(const event of catalogue){
 for(const key of [event.id,event.id.slice(0,8)]){
  const want=site.find(e=>key.length===8?e.id.startsWith(key):e.id===key)||null;
  const r=JSON.parse(await page(key));
  assert.equal(r.v,1);
  assert.equal(r.event?.id??null,want?.id??null,'event for '+key);
  if(!want)continue;
  assert.equal(r.event.terms??null,want.terms??null,'full record');
  const {day,teams:games}=objects(r);
  // Same day: every shown, current event of the municipality on the event's day (today
  // when it has started), in catalogue order.
  const d=want.date_from<today?today:want.date_from;
  const dayWant=site.filter(e=>e.municipality===want.municipality&&e.date_from<=d&&end(e)>=d);
  assert.deepEqual(ids(day.filter(e=>e.date_from<=windowTo)),ids(dayWant),'day rows of '+key);
  // Team games: all games up to the eighth earliest start date among them.
  const t=[want.home_team,want.away_team].filter(Boolean);
  const all=site.filter(e=>t.includes(e.home_team)||t.includes(e.away_team));
  const got=games.filter(e=>e.date_from<=windowTo);
  if(t.length){
   withTeams++;
   const dates=all.map(e=>e.date_from).sort();
   const cut=dates[7]||'9999-12-31';
   assert.deepEqual(ids(got),ids(all.filter(e=>e.date_from<=cut)),'team rows of '+key);
   if(dates.filter(x=>x===cut).length>1)ties++;
   // The page shows the five nearest besides the event: all of them are here.
   const near=all.filter(e=>e.id!==want.id).sort((a,b)=>a.date_from.localeCompare(b.date_from)).slice(0,5);
   for(const e of near)assert.ok(got.some(x=>x.id===e.id),'near game '+e.id);
  }else assert.deepEqual(games,[]);
  checked++;
 }
}
assert.equal(JSON.parse(await page('nav-id')),null);
assert.deepEqual(JSON.parse(await page('ffffffff')),JSON.parse(`{"v":1,"fetchedAt":${JSON.stringify((await q(`select data->'fetchedAt' f from meets_private.public_catalog_snapshot`)).rows[0].f)},"event":null,"ended":null}`));
// Not current: the ended event comes in the same answer.
await q(`insert into meets_private.ended_stub values ('eeeeeeee', '{"id":"eeeeeeee-0000-4000-8000-000000000000","title":"Beidzies"}')`);
assert.equal(JSON.parse(await page('EEEEEEEE ')).ended.title,'Beidzies');
console.log(`event page ok: ${checked} lookups, ${withTeams} with teams (${ties} cut on a shared date)`);

// Neighbours: the first shown events of a municipality in catalogue order, and whether more follow.
for(const town of towns){
 const all=catalogue.filter(e=>shown(e)&&e.municipality===town);
 for(const limit of [0,5,150,10000]){
  const r=JSON.parse((await q(`select public.meets_public_event_neighbours($1,$2)::text t`,[town,limit])).rows[0].t);
  const n=Math.min(limit,500);
  assert.deepEqual(r.town.map(x=>x[r.fields.indexOf('id')]),ids(all.slice(0,n)),`${town} ${limit}`);
  assert.equal(r.more,all.length>n);
 }
}
console.log('neighbours ok');

// Time per call on this catalogue (PGlite, one core).
const t0=performance.now();
for(const e of site.slice(0,50))await page(e.id.slice(0,8));
console.log('meets_public_event_page:',((performance.now()-t0)/50).toFixed(1),'ms per call,',catalogue.length,'events');
const size=(await page(site.find(e=>e.municipality==='Rīgas valstspilsēta'&&e.home_team).id)).length;
console.log('answer size for a Rīga game:',size,'chars');

// Applying the migration again changes nothing.
const before=await page(site[0].id);
await ex(fs.readFileSync(repo+'/supabase/migrations/20261215111940_event_page_context.sql','utf8'));
assert.equal(await page(site[0].id),before);
const grants=(await q(`select p.proname, array_agg(distinct r.rolname order by r.rolname) roles from pg_proc p, aclexplode(p.proacl) a join pg_roles r on r.oid=a.grantee
 where p.proname in ('meets_public_event_page','meets_public_event_neighbours') group by p.proname order by 1`)).rows;
for(const g of grants)assert.deepEqual(g.roles.filter(r=>r!=='postgres'),['anon','service_role'],g.proname);
console.log('second application ok, execute only for anon and service_role');
