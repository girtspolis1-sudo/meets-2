// Manual check of supabase/migrations/20261215112149_public_catalog_light_v2.sql on an
// in-memory Postgres (PGlite) with stub catalogue objects. Not part of npm test.
// Run from the repo root:
//   npm i --no-save @electric-sql/pglite && node --conditions=react-server database/light-v2-check.mjs .
// Applies PR #209 and #211 and the v2 migration, then checks that form v2 gives the same
// events as form v1 (decoded by lib/events-server.js), for the whole catalogue and for the
// changes since a version, that the cron keeps it built, and its size.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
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
// Many events with the repeats and the odd values the catalogue has.
const towns=['Rīga','Siguldas novads','Cēsu novads',null];
const extras=i=>({
 municipality:towns[i%4],settlement:i%5?null:'Ciems '+(i%7),address_raw:'Iela '+(i%37)+', '+(towns[i%4]||'Latvija'),venue_name:'Vieta '+(i%41),
 description:i%11===0?null:(i%3===0?long:'Apraksts '+(i%17)),tags:i%6===0?[]:(i%6===1?['Koncerts','Sports']:['Koncerts']),
 map_visible:i%53===0?false:true,price_min:i%9===0?0:(i%9===1?5.5:null),cover_width:i%13===0?1200:null,cover_height:i%13===0?630:null,
 cover_image_path:i%13===0?'imports/'+(i%5)+'.jpg':null,competition_name:i%2?'Optibet hokeja līga':null,competition_key:i%2?'ohl':null,
 updated_at:'2026-12-1'+(i%3)+'T10:00:00.123456+00:00',time_from:i%4?'18:00:00':null,price_text:i%8===0?'':(i%8===1?'Bez maksas':null),
 latitude:i%29===0?null:56.95+(i%10)/1000,longitude:i%29===0?null:24.1+(i%10)/1000,
 sources:i%19===0?'nav':i%23===0?[{source:'x.lv',url:'https://x.lv/'+i,extra:true},'teksts',null,{url:'https://bez.lv'}]
  :i%4===0?[{source:'lff.lv',url:'https://lff.lv/a'},{source:'lff.lv',url:'https://lff.lv/b'},{source:'x.lv',url:'https://x.lv/c'}]
  :[{source:'riga.lv',url:'https://riga.lv/'+i}]
});
for(let i=1;i<=300;i++)await put(ev(i,extras(i)));
await q(`insert into public.sports_competitions(competition_key,name) values ('ohl','Optibet hokeja līga')`);
await ex(`insert into meets_private.public_catalog_snapshot(id,data,built_at) values (1, meets_private.build_public_catalog(), now())`);
const v2file=repo+'/supabase/migrations/20261215112149_public_catalog_light_v2.sql';
for(const f of ['20261205054820_public_catalog_compact.sql','20261214044226_public_catalog_light.sql'])
 await ex(fs.readFileSync(repo+'/supabase/migrations/'+f,'utf8'));
await ex(`select meets_private.refresh_public_catalog()`);
await ex(fs.readFileSync(v2file,'utf8'));
const {expandCompactCatalog,applyCatalogDelta}=await import(path.resolve(repo,'lib/events-server.js'));
const read=async sql=>JSON.parse((await q(sql)).rows[0].t);
const same=(a,b,label)=>assert.equal(JSON.stringify(a),JSON.stringify(b),label);

// The whole catalogue: same version, same events.
let one=await read(`select public.meets_public_catalog_light()::text t`);
let two=await read(`select public.meets_public_catalog_light_v2()::text t`);
assert.equal(two.v,2);
assert.equal(two.fetchedAt,one.fetchedAt,'the migration builds v2 for the stored version');
assert.deepEqual(two.fields,one.fields);
same(expandCompactCatalog(two),expandCompactCatalog(one),'v2 = v1');
const s1=JSON.stringify(one).length,s2=JSON.stringify(two).length;
console.log(`whole catalogue: ${one.rows.length} events, v1 ${s1} chars, v2 ${s2} (${Math.round(100*(s2-s1)/s1)}%)`);
assert.ok(s2<s1);

// A change: the cron builds v1 and v2; the changes since the old version agree in both forms.
const v0=one.fetchedAt;
await new Promise(r=>setTimeout(r,5));
await put(ev(4,{...extras(4),title:'Jauns nosaukums',venue_name:'Pavisam jauna vieta'}));
await q(`delete from meets_private.public_catalog_events where id=$1`,[ev(5).id]);await q(`insert into meets_private.public_catalog_changes default values`);
await put(ev(301,extras(301)));
await ex(`select meets_private.refresh_public_catalog()`);
one=await read(`select public.meets_public_catalog_light()::text t`);
two=await read(`select public.meets_public_catalog_light_v2()::text t`);
assert.notEqual(one.fetchedAt,v0);
assert.equal(two.fetchedAt,one.fetchedAt,'the cron keeps v2 at the same version');
same(expandCompactCatalog(two),expandCompactCatalog(one),'v2 = v1 after a change');
const d1=await read(`select public.meets_public_catalog_light_since('${v0}'::timestamptz)::text t`);
const d2=await read(`select public.meets_public_catalog_light_since_v2('${v0}'::timestamptz)::text t`);
assert.equal(d2.v,2);
assert.deepEqual(d2.removed,d1.removed);
assert.ok(Object.keys(d2.dicts).length>0&&d2.dicts.venue_name.length<=2,'the dictionaries of the changed rows only');
const base={mode:'light',fetchedAt:v0,fields:one.fields,competitions:[],events:[]};
same(applyCatalogDelta(base,d2),applyCatalogDelta(base,d1),'changes: v2 = v1');
console.log(`changes: v1 ${JSON.stringify(d1).length} chars, v2 ${JSON.stringify(d2).length}`);
const none=await read(`select public.meets_public_catalog_light_since_v2('${one.fetchedAt}'::timestamptz)::text t`);
assert.deepEqual([none.rows,none.removed,none.dicts],[[],[],{}]);
assert.equal((await q(`select public.meets_public_catalog_light_since_v2('2020-01-01T00:00:00Z')::text t`)).rows[0].t,null);

// A stored copy without v2 (as right after a restore): the next cron run builds it, same version.
await ex(`update meets_private.public_catalog_snapshot set light_v2 = null, checked_at = now()`);
await ex(`select meets_private.refresh_public_catalog()`);
const again=await read(`select public.meets_public_catalog_light_v2()::text t`);
assert.equal(again.fetchedAt,one.fetchedAt);
// An identical rebuild keeps the version.
await ex(`update meets_private.public_catalog_snapshot set checked_at = now() - interval '2 hours'`);
await ex(`select meets_private.refresh_public_catalog()`);
assert.equal((await read(`select public.meets_public_catalog_light_v2()::text t`)).fetchedAt,one.fetchedAt);

// Grants: the public functions for anon and service_role, the builders for nobody.
const acl=(await q(`select proname, coalesce(proacl::text,'') a from pg_proc where proname in ('meets_public_catalog_light_v2','meets_public_catalog_light_since_v2','light_catalog_v2','light_public_catalog_v2','light_catalog_dicts')`)).rows;
assert.equal(acl.length,5);
for(const r of acl){
 if(r.proname.startsWith('meets_public'))assert.match(r.a,/anon=X/),assert.match(r.a,/service_role=X/),assert.doesNotMatch(r.a,/authenticated=X/);
 else assert.doesNotMatch(r.a,/anon=X|authenticated=X/);
}
// Applying the migration twice is harmless.
await ex(fs.readFileSync(v2file,'utf8'));
same(expandCompactCatalog(await read(`select public.meets_public_catalog_light_v2()::text t`)),expandCompactCatalog(one),'after a second application');

// Build time of v2 for a catalogue of production size (4 450 events).
for(let i=302;i<=4450;i++)await put(ev(i,extras(i)));
await ex(`select meets_private.refresh_public_catalog()`);
const {data:big,light:bigLight}=(await q(`select data, light::text light from meets_private.public_catalog_snapshot`)).rows[0];
for(const [fn,arg] of [['light_public_catalog',JSON.stringify(big)],['light_public_catalog_v2',bigLight]]){
 const t0=performance.now();
 const r=(await q(`select octet_length(meets_private.${fn}($1::jsonb)::text) n`,[arg])).rows[0].n;
 console.log(`${fn}: ${r} bytes, ${Math.round(performance.now()-t0)} ms (PGlite; v2 from v1)`);
}
same(expandCompactCatalog(await read(`select public.meets_public_catalog_light_v2()::text t`)),expandCompactCatalog(await read(`select public.meets_public_catalog_light()::text t`)),'v2 = v1 at 4 450 events');
console.log('all v2 checks passed');
