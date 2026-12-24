// Manual check of supabase/migrations/20261224065100_keep_events_updated_at_when_unchanged.sql
// on an in-memory Postgres (PGlite). Not part of npm test.
// Run from the repo root: npm i --no-save @electric-sql/pglite && node database/updated-at-check.mjs .
// public.events with the production columns and its two BEFORE triggers as in production
// (normalize_event_category with its alias table, enforce_publish_quality), then the
// migration. Checks the daily LJBL upsert (import_sportradar_basketball's ON CONFLICT
// clause, copied as it is) on unchanged and changed games, and the other writers' shapes.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const repo=process.argv[2]||'.';
const db=new PGlite();
const q=(s,p)=>db.query(s,p);
const ex=s=>db.exec(s);

await ex(`create role anon; create role authenticated; create role service_role;
create schema meets_private;
create table public.events(
 id uuid primary key default gen_random_uuid(), import_key text not null unique, title text not null, description text,
 date_from date not null, date_to date, time_from time, time_to time, timezone text not null default 'Europe/Riga',
 date_period daterange generated always as (daterange(date_from, date_to, '[]')) stored,
 schedule_type text not null, time_type text not null, attendance_mode text not null, record_type text not null,
 event_type text, primary_category text, status text not null default 'pending_review', price_status text not null,
 price_text text, price_min numeric, price_max numeric, currency text default 'EUR', date_text_raw text, time_text_raw text,
 terms text, notes text, review_status text not null default 'needs_review', quality_flags text[] not null default '{}',
 import_run_id uuid not null, created_at timestamptz default now(), updated_at timestamptz default now(),
 comment text not null default '', last_change_summary text, primary_category_raw text, online_url text,
 image_path text, image_width integer, image_height integer, image_source text, image_source_url text, image_checked_at timestamptz);
create table meets_private.category_alias_mappings(alias_normalized text, canonical_category text, active boolean default true);
insert into meets_private.category_alias_mappings values ('basketbols','Sports',true);
create table public.municipalities(name text); create table public.settlements(name text);
create function meets_private.normalize_category_alias(t text) returns text language sql immutable as $f$ select lower(trim(t)) $f$;
-- As in production (pg_get_functiondef, 24.12.).
create function meets_private.normalize_event_category() returns trigger language plpgsql security definer set search_path to '' as $f$
declare v_raw text; v_norm text; v_canonical text; v_is_place boolean;
begin
  v_raw:=nullif(trim(new.primary_category),'');
  if v_raw is null then return new; end if;
  if tg_op='INSERT' or new.primary_category_raw is null or new.primary_category is distinct from old.primary_category then
    new.primary_category_raw:=v_raw;
  end if;
  v_norm:=meets_private.normalize_category_alias(v_raw);
  select canonical_category into v_canonical from meets_private.category_alias_mappings where alias_normalized=v_norm and active limit 1;
  if v_canonical is not null then new.primary_category:=v_canonical; return new; end if;
  select (exists(select 1 from public.municipalities m where meets_private.normalize_category_alias(m.name)=v_norm)
    or exists(select 1 from public.settlements s where meets_private.normalize_category_alias(s.name)=v_norm)) into v_is_place;
  if v_is_place then
    new.primary_category:=null;
    if not ('category_review_required'=any(coalesce(new.quality_flags,'{}'::text[]))) then
      new.quality_flags:=array_append(coalesce(new.quality_flags,'{}'::text[]),'category_review_required');
    end if;
  end if;
  return new;
end $f$;
-- Publishing checks are not what this is about: this one only lets rows through.
create function meets_private.enforce_publish_quality() returns trigger language plpgsql as $f$ begin return new; end $f$;
create trigger enforce_publish_quality_before_write before insert or update of status on public.events for each row execute function meets_private.enforce_publish_quality();
create trigger normalize_event_category_before_write before insert or update of primary_category on public.events for each row execute function meets_private.normalize_event_category();
`);
const file=fs.readdirSync(path.join(repo,'supabase/migrations')).find(f=>f.endsWith('_keep_events_updated_at_when_unchanged.sql'));
assert.ok(file,'migration file');
await ex(fs.readFileSync(path.join(repo,'supabase/migrations',file),'utf8'));
// Applying it twice is harmless.
await ex(fs.readFileSync(path.join(repo,'supabase/migrations',file),'utf8'));

// The daily LJBL upsert, as in meets_private.import_sportradar_basketball (24.12.).
const ljbl=(item,run)=>q(`insert into public.events(
  import_key,title,description,date_from,date_to,time_from,timezone,
  schedule_type,time_type,attendance_mode,record_type,event_type,
  primary_category,status,price_status,review_status,quality_flags,
  import_run_id,last_change_summary)
 values($1,$2,nullif($3,''),$4::date,$4::date,$5::time,'Europe/Riga',
  'single_day','start_only','in_person','event','sports_match',
  'Basketbols','pending_review','unknown','needs_review',ARRAY[]::text[],
  $6::uuid,'Official LBS/Sportradar fixture sync')
 on conflict(import_key) do update set
  title=excluded.title, description=excluded.description, date_from=excluded.date_from, date_to=excluded.date_to,
  time_from=excluded.time_from, timezone=excluded.timezone, schedule_type=excluded.schedule_type, time_type=excluded.time_type,
  attendance_mode=excluded.attendance_mode, record_type=excluded.record_type, event_type=excluded.event_type,
  primary_category=excluded.primary_category, status=public.events.status, review_status=public.events.review_status,
  import_run_id=excluded.import_run_id, updated_at=now(), last_change_summary='Official LBS/Sportradar fixture sync'
 returning id`,[item.key,item.title,item.description||'',item.date,item.time,run]);
const row=async key=>(await q(`select id,title,date_from::text,status,primary_category,primary_category_raw,quality_flags,import_run_id::text run,
 updated_at::text u,last_change_summary s,date_period::text p from public.events where import_key=$1`,[key])).rows[0];
const run=()=>crypto.randomUUID();
// Each statement in its own transaction, as the import's calls: now() moves between them.
const tick=()=>new Promise(r=>setTimeout(r,15));

const games=[1,2,3].map(i=>({key:'ljbl:'+i,title:'A'+i+' – B'+i,description:'LJBL U14',date:'2027-01-1'+i,time:'18:00'}));
for(const g of games)await ljbl(g,run());
const first=Object.fromEntries(await Promise.all(games.map(async g=>[g.key,await row(g.key)])));
assert.equal(first['ljbl:1'].primary_category,'Sports','alias applied on insert');
assert.equal(first['ljbl:1'].primary_category_raw,'Basketbols');
await tick();

// 1. The same games again (a new run): nothing visible changed, updated_at stays.
const second=run();
for(const g of games)await ljbl(g,second);
for(const g of games){
 const r=await row(g.key);
 assert.equal(r.u,first[g.key].u,g.key+': updated_at kept on an unchanged upsert');
 assert.equal(r.run,second,'the import run is still recorded');
 assert.equal(r.p,first[g.key].p,'date_period');
}
await tick();

// 2. One game moved to another time and one renamed: only those two get a new updated_at.
await ljbl({...games[0],time:'19:30'},run());
await ljbl({...games[1],title:'A2 – C2'},run());
await ljbl(games[2],run());
let r1=await row('ljbl:1'),r2=await row('ljbl:2'),r3=await row('ljbl:3');
assert.notEqual(r1.u,first['ljbl:1'].u,'time change moves updated_at');
assert.notEqual(r2.u,first['ljbl:2'].u,'title change moves updated_at');
assert.equal(r3.u,first['ljbl:3'].u,'the unchanged game keeps it');
await tick();

// 3. A new date: date_period (generated) follows, updated_at moves.
await ljbl({...games[2],date:'2027-01-20'},run());
r3=await row('ljbl:3');
assert.notEqual(r3.u,first['ljbl:3'].u);
assert.equal(r3.p,'[2027-01-20,2027-01-21)');
await tick();

// 4. Other writers' shapes (edge functions and SQL functions).
const id=r3.id,before=(await row('ljbl:3')).u;
const stamp=async(set,params=[])=>{await q(`update public.events set ${set}, updated_at=now() where id=$${params.length+1}`,[...params,id]);await tick();return (await row('ljbl:3')).u;};
assert.equal(await stamp(`status=status`),before,'reconcile PATCH with the same status');
assert.equal(await stamp(`last_change_summary='Import changed data'`),before,'only the summary');
assert.equal(await stamp(`image_checked_at=now()`),before,'an image check that found the same image');
assert.equal(await stamp(`import_run_id=$1`,[run()]),before,'only the run');
const moved=await stamp(`status='archived', last_change_summary='LFF: no longer in the calendar'`);
assert.notEqual(moved,before,'a status change moves updated_at');
assert.notEqual(await stamp(`comment='Pārbaudīts'`),moved,'an admin comment moves it (a real edit)');
const flagged=(await row('ljbl:3')).u;
assert.notEqual(await stamp(`quality_flags=array_append(quality_flags,'possible_duplicate')`),flagged,'quality flags move it');
const priced=(await row('ljbl:3')).u;
assert.notEqual(await stamp(`price_min=5`),priced);
const same=(await row('ljbl:3')).u;
assert.equal(await stamp(`price_min=5.00`),same,'5.00 is the same price as 5');
// A writer that does not set updated_at: as before (the trigger adds no change of its own).
await q(`update public.events set title='Bez laika zīmoga' where id=$1`,[id]);
assert.equal((await row('ljbl:3')).u,same);
// A writer that sets updated_at to an older time on a real change is left alone.
await q(`update public.events set title='Vecs laiks', updated_at='2020-01-01' where id=$1`,[id]);
assert.equal((await row('ljbl:3')).u,'2020-01-01 00:00:00+00');

// 5. A bulk run over many unchanged rows: the cost of the trigger.
for(let i=0;i<1000;i++)await ljbl({key:'bulk:'+i,title:'T'+i,description:'LJBL',date:'2027-02-01',time:'12:00'},run());
const before2=(await q(`select max(updated_at)::text m from public.events where import_key like 'bulk:%'`)).rows[0].m;
await tick();
const runAll=run(),t0=performance.now();
await q(`update public.events set import_run_id=$1, updated_at=now(), last_change_summary='Official LBS/Sportradar fixture sync' where import_key like 'bulk:%'`,[runAll]);
const ms=performance.now()-t0;
const after2=(await q(`select max(updated_at)::text m, count(*) filter (where import_run_id=$1) n from public.events where import_key like 'bulk:%'`,[runAll])).rows[0];
assert.equal(after2.m,before2,'1000 unchanged rows keep updated_at');
assert.equal(Number(after2.n),1000);
console.log(`ok: unchanged upserts keep updated_at, real changes move it; 1000 rows rewritten in ${ms.toFixed(0)} ms (PGlite)`);
