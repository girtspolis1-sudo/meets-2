// Manual check of supabase/migrations/20261213200000_public_catalog_light.sql on an
// in-memory Postgres (PGlite) with stub catalogue objects. Not part of npm test.
// Run from the repo root: npm i --no-save @electric-sql/pglite && node database/light-catalogue-check.mjs .
// Applies the PR #209 migration and the new light-catalogue migration to an in-memory
// Postgres (PGlite) with stub catalogue objects, and checks the functions.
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
for(let i=1;i<=30;i++)await put(ev(i));
await q(`insert into public.sports_competitions(competition_key,name) values ('ohl','Optibet hokeja līga')`);
await ex(`insert into meets_private.public_catalog_snapshot(id,data,built_at) values (1, meets_private.build_public_catalog(), now())`);
// PR #209, then the new migration.
await ex(fs.readFileSync(repo+'/supabase/migrations/20261205054820_public_catalog_compact.sql','utf8'));
await ex(fs.readFileSync(repo+'/supabase/migrations/20261213200000_public_catalog_light.sql','utf8'));

const snap=async()=>(await q(`select built_at::text b, checked_at::text c, light::text l, data from meets_private.public_catalog_snapshot where id=1`)).rows[0];
let s=await snap();
const light=JSON.parse(s.l);
assert.equal(light.v,1);
assert.equal(light.rows.length,30);
assert.equal(light.fields.length,45);
for(const r of light.rows)assert.equal(r.length,45,'row length = fields');
const objs=light.rows.map(r=>Object.fromEntries(light.fields.map((f,i)=>[f,r[i]])));
const full=s.data.events;
assert.deepEqual(objs.map(o=>o.id),full.map(e=>e.id),'same events, same order');
for(const [i,o] of objs.entries()){
 const e=full[i];
 for(const f of light.fields){
  if(f==='description'||f==='sources')continue;
  assert.deepEqual(o[f]??null,e[f]??null,f+' of '+e.id);
 }
 const clean=String(e.description||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
 assert.equal(o.description,clean?clean.slice(0,320):null,'description of '+e.id);
 const seen=new Set();const want=(e.sources||[]).filter(x=>{const n=String(x?.source||'');if(seen.has(n))return false;seen.add(n);return true;});
 assert.deepEqual(o.sources,want,'sources of '+e.id);
 for(const gone of ['terms','location_note','source_match_id','timezone','competition_season','record_type','schedule_type','currency','online_url'])assert.ok(!(gone in o));
}
assert.equal(JSON.stringify(light.fetchedAt),JSON.stringify(s.data.fetchedAt));
console.log('light form ok:',s.l.length,'chars vs full',JSON.stringify(s.data).length);

// Versions: the current one is listed.
const v0=s.b;
assert.equal((await q(`select count(*)::int n from meets_private.public_catalog_versions where built_at=$1::timestamptz`,[v0])).rows[0].n,1);

// A rebuild with identical content keeps the version; only checked_at moves.
await ex(`update meets_private.public_catalog_snapshot set checked_at = now() - interval '2 hours' where id=1`);
await ex(`select meets_private.refresh_public_catalog()`);
s=await snap();
assert.equal(s.b,v0,'same version after an identical rebuild');
assert.notEqual(s.c,null);
console.log('identical rebuild keeps version ok');

// No change rows and a recent check: nothing happens.
const before=s.c;
await ex(`select meets_private.refresh_public_catalog()`);
assert.equal((await snap()).c,before);

// One event changes, one leaves, one arrives.
await new Promise(r=>setTimeout(r,5));
await put(ev(4,{title:'Jauns nosaukums'}));
await q(`delete from meets_private.public_catalog_events where id=$1`,[ev(5).id]);await q(`insert into meets_private.public_catalog_changes default values`);
await put(ev(31));
await ex(`select meets_private.refresh_public_catalog()`);
s=await snap();
const v1=s.b;
assert.notEqual(v1,v0,'a real change makes a new version');
const row=(await q(`select changed_ids, removed_ids, competitions_changed from meets_private.public_catalog_versions where built_at=$1::timestamptz`,[v1])).rows[0];
assert.deepEqual([...row.changed_ids].sort(),[ev(31).id,ev(4).id].sort());
assert.deepEqual(row.removed_ids,[ev(5).id]);
assert.equal(row.competitions_changed,false);

// The delta since v0 brings exactly those rows; the light form of v1 equals v0 + delta.
const delta=JSON.parse((await q(`select public.meets_public_catalog_light_since($1::timestamptz)::text d`,[v0])).rows[0].d);
assert.equal(delta.v,1);
assert.equal(Date.parse(delta.since),Date.parse(v0));
assert.equal(delta.competitions,null);
assert.deepEqual(delta.rows.map(r=>r[delta.fields.indexOf('id')]).sort(),[ev(31).id,ev(4).id].sort());
assert.deepEqual(delta.removed,[ev(5).id]);
const lightNow=JSON.parse(s.l);
const merged=new Map(light.rows.map(r=>[r[20],r]));
for(const r of delta.rows)merged.set(r[20],r);
for(const id of delta.removed)merged.delete(id);
const sortKey=r=>[r[light.fields.indexOf('date_from')]??'￿',r[20]];
const ordered=[...merged.values()].sort((a,b)=>{const [x1,x2]=sortKey(a),[y1,y2]=sortKey(b);return x1<y1?-1:x1>y1?1:x2<y2?-1:x2>y2?1:0;});
assert.deepEqual(ordered,lightNow.rows,'v0 + delta = v1, in catalogue order');
console.log('delta ok:',JSON.stringify(delta).length,'chars');

// Since the newest version: an empty delta. Unknown version: null. Future: null.
const empty=JSON.parse((await q(`select public.meets_public_catalog_light_since($1::timestamptz)::text d`,[v1])).rows[0].d);
assert.deepEqual([empty.rows,empty.removed],[[],[]]);
assert.equal((await q(`select public.meets_public_catalog_light_since('2020-01-01T00:00:00Z')::text d`)).rows[0].d,null);
assert.equal((await q(`select public.meets_public_catalog_light_since(now() + interval '1 day')::text d`)).rows[0].d,null);

// Competitions change: flagged and sent.
await new Promise(r=>setTimeout(r,5));
await q(`insert into public.sports_competitions(competition_key,name) values ('lbl','Basketbola līga')`);await q(`insert into meets_private.public_catalog_changes default values`);
await ex(`select meets_private.refresh_public_catalog()`);
const d2=JSON.parse((await q(`select public.meets_public_catalog_light_since($1::timestamptz)::text d`,[v0])).rows[0].d);
assert.equal(d2.competitions.length,2);
assert.equal(d2.rows.length,2);

// One full record.
const one=(await q(`select public.meets_public_catalog_event($1) e`,[ev(4).id.toUpperCase()])).rows[0].e;
assert.equal(one.title,'Jauns nosaukums');
assert.equal(one.location_note,'Piezīme 4');
assert.equal((await q(`select public.meets_public_catalog_event('nav') e`)).rows[0].e,null);
assert.equal((await q(`select public.meets_public_catalog_event($1) e`,[ev(5).id])).rows[0].e,null);

// Grants: the public functions for anon and service_role, the builders for nobody.
const acl=(await q(`select proname, proacl::text a from pg_proc where proname in ('meets_public_catalog_light','meets_public_catalog_light_since','meets_public_catalog_event','light_public_catalog','light_catalog_rows')`)).rows;
for(const r of acl){
 if(r.proname.startsWith('meets_public'))assert.match(r.a,/anon=X/),assert.match(r.a,/service_role=X/),assert.doesNotMatch(r.a,/authenticated=X|=X\/postgres,=X|\{=X/);
 else assert.doesNotMatch(r.a||'',/anon=X|authenticated=X/);
}
// Applying the migration twice is harmless.
await ex(fs.readFileSync(repo+'/supabase/migrations/20261213200000_public_catalog_light.sql','utf8'));
console.log('all migration checks passed');
