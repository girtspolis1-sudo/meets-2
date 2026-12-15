// Manual check of supabase/migrations/20261215140000_public_catalog_records.sql on an
// in-memory Postgres (PGlite) with stub catalogue objects. Not part of npm test.
// Run from the repo root: npm i --no-save @electric-sql/pglite && node database/catalog-records-check.mjs .
// Applies PR #209 and #211 and the records migration, then checks that
// meets_public_catalog_event gives the same record as unpacking the stored catalogue,
// through new versions, removed and returning events, rebuilds without changes and a
// stale table, and how long one read takes.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const repo=process.argv[2];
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
  select jsonb_build_object('fetchedAt', now(),
    'competitions', (select coalesce(jsonb_agg(jsonb_build_object('competition_key', sc.competition_key,'name', sc.name,'season', sc.season,'governing_body', sc.governing_body,'sport_format', sc.sport_format,'competition_type', sc.competition_type,'source_url', sc.source_url) order by sc.name), '[]'::jsonb) from public.sports_competitions sc where sc.active = true),
    'events', (select coalesce(jsonb_agg(pe.event order by pe.date_from, pe.id), '[]'::jsonb) from meets_private.public_catalog_events pe where pe.end_date >= (now() at time zone 'Europe/Riga')::date))
$f$;
create or replace function public.meets_public_catalog() returns jsonb language sql stable security definer set search_path to '' as $f$
  select coalesce((select data from meets_private.public_catalog_snapshot where id = 1), meets_private.build_public_catalog()) $f$;
`);
const today=(await q(`select (now() at time zone 'Europe/Riga')::date::text d`)).rows[0].d;
const add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const long='<p>Garš   apraksts</p>\n'+'vārds '.repeat(120);
function ev(i,extra={}){
 const id=`${String(i).padStart(8,'0')}-0000-4000-8000-000000000000`;
 return {id,title:'Pasākums '+i,description:i%3===0?long:(i%3===1?'Īss apraksts '+i:null),date_from:add(today,i%5),date_to:add(today,i%5),
  time_from:'18:00:00',time_to:null,timezone:'Europe/Riga',schedule_type:'single_day',time_type:'start_only',attendance_mode:'in_person',record_type:'event',
  event_type:i%2?'sports_match':'concert',primary_category:'Koncerts',status:'published',price_status:'paid',price_text:'5 €',price_min:5,price_max:null,currency:'EUR',
  terms:i%7===0?'Noteikumi':null,venue_name:'Vieta',address_raw:'Iela 1, Rīga',alternative_address:null,location_precision:'verified',location_note:'Piezīme '+i,
  municipality:'Rīga',settlement:null,country_code:'LV',latitude:56.95,longitude:24.1,updated_at:'2026-12-13T10:00:00.123456+00:00',
  governing_body:null,competition_key:null,competition_name:null,competition_season:null,competition_type:null,sport_format:null,competition_stage:null,competition_group:null,
  age_group:null,sport_level:null,home_team:i%2?'A':null,away_team:i%2?'B':null,source_match_id:i%2?'m'+i:null,cover_image_path:null,cover_width:null,cover_height:null,
  organization_id:null,organizer_name:null,online_url:null,map_visible:true,tags:['Koncerts'],
  sources:i%4===0?[{source:'lff.lv',url:'https://lff.lv/a'},{source:'lff.lv',url:'https://lff.lv/b'},{source:'x.lv',url:'https://x.lv/c'}]:[{source:'riga.lv',url:'https://riga.lv/'+i}],...extra};
}
async function put(e){await q(`insert into meets_private.public_catalog_events(id,date_from,end_date,map_visible,event) values ($1,$2,$3,true,$4)
 on conflict (id) do update set date_from=excluded.date_from,end_date=excluded.end_date,event=excluded.event`,[e.id,e.date_from,e.date_to||e.date_from,JSON.stringify(e)]);
 await q(`insert into meets_private.public_catalog_changes default values`);}
for(let i=1;i<=400;i++)await put(ev(i,{title:'Pasākums '+i,terms:i%5?null:'Noteikumi '+i}));
await q(`insert into public.sports_competitions(competition_key,name) values ('ohl','Optibet hokeja līga')`);
await ex(`insert into meets_private.public_catalog_snapshot(id,data,built_at) values (1, meets_private.build_public_catalog(), now())`);
for(const f of ['20261205054820_public_catalog_compact.sql','20261214044226_public_catalog_light.sql'])
 await ex(fs.readFileSync(repo+'/supabase/migrations/'+f,'utf8'));
await ex(`select meets_private.refresh_public_catalog()`);
const file=repo+'/supabase/migrations/20261215140000_public_catalog_records.sql';
await ex(fs.readFileSync(file,'utf8'));

// The reference: the stored catalogue unpacked, as the function did before.
const scan=async id=>(await q(`select x.e from meets_private.public_catalog_snapshot s, jsonb_array_elements(s.data->'events') x(e)
 where s.id = 1 and x.e->>'id' = lower(btrim(coalesce($1, ''))) limit 1`,[id])).rows[0]?.e??null;
const read=async id=>(await q(`select public.meets_public_catalog_event($1) e`,[id])).rows[0].e;
const meta=async()=>(await q(`select (select built_at::text from meets_private.public_catalog_records_meta) m, (select built_at::text from meets_private.public_catalog_snapshot) s,
 (select count(*)::int from meets_private.public_catalog_records) n, (select jsonb_array_length(data->'events') from meets_private.public_catalog_snapshot) e`)).rows[0];
async function same(label,extra=[]){
 const ids=(await q(`select x.e->>'id' id from meets_private.public_catalog_snapshot s, jsonb_array_elements(s.data->'events') x(e)`)).rows.map(r=>r.id);
 for(const id of [...ids,...extra,ids[0].toUpperCase(),' '+ids[1]+' ','nav',null])assert.deepEqual(await read(id),await scan(id),label+' '+id);
 const m=await meta();
 assert.equal(m.m,m.s,label+': the rows hold the stored version');
 assert.equal(m.n,m.e,label+': one row per event');
}
await same('after the migration');

// A new version: changed, removed and new events.
await new Promise(r=>setTimeout(r,5));
await put(ev(4,{title:'Jauns nosaukums'}));
const gone=ev(5).id;
await q(`delete from meets_private.public_catalog_events where id=$1`,[gone]);await q(`insert into meets_private.public_catalog_changes default values`);
await put(ev(401));
await ex(`select meets_private.refresh_public_catalog()`);
assert.equal((await read(ev(4).id)).title,'Jauns nosaukums');
assert.equal(await read(gone),null);
await same('after a change',[gone]);

// The event comes back in a later version.
await new Promise(r=>setTimeout(r,5));
await put(ev(5,{title:'Atkal klāt'}));
await ex(`select meets_private.refresh_public_catalog()`);
assert.equal((await read(gone)).title,'Atkal klāt');
await same('after a return');

// A rebuild with the same content keeps the version: nothing to do.
const before=await meta();
await ex(`update meets_private.public_catalog_snapshot set checked_at = now() - interval '2 hours'`);
await ex(`select meets_private.refresh_public_catalog()`);
assert.deepEqual(await meta(),before);

// Rows that do not hold the stored version (as after a restore): the function unpacks the
// catalogue as before, and the next new version builds all rows again.
await ex(`update meets_private.public_catalog_records_meta set built_at = '2020-01-01'`);
await ex(`delete from meets_private.public_catalog_records where id = '${ev(7).id}'`);
assert.deepEqual(await read(ev(7).id),await scan(ev(7).id));
await new Promise(r=>setTimeout(r,5));
await put(ev(8,{title:'Vēl viena izmaiņa'}));
await ex(`select meets_private.refresh_public_catalog()`);
await same('after a full rebuild');

// Grants: the tables and builders for nobody, the reader for anon and service_role.
const acl=(await q(`select c.relname n, coalesce(c.relacl::text,'') a from pg_class c where c.relname in ('public_catalog_records','public_catalog_records_meta')
 union all select p.proname, coalesce(p.proacl::text,'') from pg_proc p where p.proname in ('rebuild_public_catalog_records','sync_public_catalog_records','meets_public_catalog_event')`)).rows;
assert.equal(acl.length,5);
for(const r of acl){
 if(r.n==='meets_public_catalog_event')assert.match(r.a,/anon=X/),assert.match(r.a,/service_role=X/),assert.doesNotMatch(r.a,/authenticated=X/);
 else assert.doesNotMatch(r.a,/anon=|authenticated=/,r.n);
}
// Applying the migration twice is harmless.
await ex(fs.readFileSync(file,'utf8'));
await same('after a second application');

// One read on a catalogue of production size (4 450 events): table row against unpacking.
for(let i=402;i<=4450;i++)await put(ev(i,{title:'Pasākums '+i}));
await ex(`select meets_private.refresh_public_catalog()`);
await same('at 4 450 events');
const ids=(await q(`select x.e->>'id' id from meets_private.public_catalog_snapshot s, jsonb_array_elements(s.data->'events') x(e)`)).rows.map(r=>r.id).filter((_,i)=>i%89===0);
for(const [label,fn] of [['unpacking (before)',scan],['table row (now)',read]]){
 const t0=performance.now();for(const id of ids)await fn(id);
 console.log(`${label}: ${((performance.now()-t0)/ids.length).toFixed(2)} ms per read (PGlite)`);
}
const t1=performance.now();
await new Promise(r=>setTimeout(r,5));
for(let i=1;i<=99;i++)await put(ev(i*40,{title:'Mainīts '+i}));
const t2=performance.now();
await ex(`select meets_private.refresh_public_catalog()`);
console.log(`a version with 99 changed events: refresh ${Math.round(performance.now()-t2)} ms (PGlite, with the rows)`);
await same('after 99 changes');
console.log('all record checks passed');
