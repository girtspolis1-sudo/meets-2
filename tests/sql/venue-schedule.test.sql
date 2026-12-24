-- Tests of the venue schedule (migration 20261224081951_venue_schedule.sql).
-- Runs in a scratch database prepared with tests/sql/venue-schedule-stub.sql; everything
-- is rolled back at the end. A failed check stops the script with an exception.
\set ON_ERROR_STOP 1
begin;

create function pg_temp.eq(p_what text, p_got anyelement, p_want anyelement) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'FAILED: % — got %, expected %',p_what,coalesce(p_got::text,'null'),coalesce(p_want::text,'null');
  end if;
end $$;
-- Runs a query that returns one json value as a role and a user; an error comes back as {"error": sqlstate}.
create function pg_temp.run(p_role text, p_uid text, p_sql text) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  perform set_config('request.uid', p_uid, true);
  execute 'set local role '||p_role;
  begin
    execute p_sql into v;
  exception when others then
    v := jsonb_build_object('error', sqlstate);
  end;
  reset role;
  return v;
end $$;

-- Owner 1, editor 2, viewer 3, contributor 4; 9 is a stranger.
insert into public.meets_organizations values ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');
insert into public.meets_organization_members values
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','editor'),
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','viewer'),
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000004','contributor');
insert into public.meets_venues values
 ('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','Sporta klubs',true),
 ('b0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','Noliktava',false);

create temp table doc as select '{
 "step":30,"days":[1,2,3,4,5,6],"hours":{"mode":"all","all":["08:00","21:00"],"each":{}},"holidays":true,"closed":["2027-01-02"],
 "secret":"never public",
 "halls":[{"key":"h1","name":"Lielā zāle","note":"private"}],
 "people":[
  {"key":"p1","name":"Dace","phone":"+371 20000001","email":"dace@example.lv","phone_public":true,"email_public":false},
  {"key":"p2","name":"Linda","phone":"+371 20000002","email":"linda@example.lv","phone_public":false,"email_public":true},
  {"key":"p3","name":"Unused","phone":"+371 20000003","email":"","phone_public":true,"email_public":false},
  {"key":"p4","name":"Renter","phone":"+371 20000004","email":"","phone_public":true,"email_public":false}],
 "items":[
  {"key":"i1","hall":"h1","days":[2],"from":"10:00","to":"12:00","title":"Mazuļu rīts","description":"Līdz 3 gadiem","person":"p1","reserved":false},
  {"key":"i2","hall":"h1","days":[1,3],"from":"17:00","to":"18:00","title":"Hip-Hop","description":"","person":"p2","reserved":false},
  {"key":"i3","hall":"h1","days":[5],"from":"12:00","to":"13:00","title":"Skolas grupa","description":"Rēķins","person":"p4","reserved":true}]}'::jsonb as d;
grant select on doc to anon, authenticated;

\set v1 '''b0000000-0000-0000-0000-000000000001'''
select set_config('t.save', 'select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000001'', (select d from doc), 0)', true);

-- Who may save.
select pg_temp.eq('a stranger cannot save', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000009',current_setting('t.save'))->>'error', '42501');
select pg_temp.eq('a viewer cannot save', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000003',current_setting('t.save'))->>'error', '42501');
select pg_temp.eq('a contributor cannot save', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000004',current_setting('t.save'))->>'error', '42501');
select pg_temp.eq('without an account the function is closed', pg_temp.run('anon','',current_setting('t.save'))->>'error', '42501');
select pg_temp.eq('an unknown venue', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000001','select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000009'', (select d from doc), 0)')->>'error', '42501');
select pg_temp.eq('an editor saves', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002',current_setting('t.save')), '{"revision":1}'::jsonb);
select pg_temp.eq('a second first save is a conflict', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000001',current_setting('t.save'))->>'error', 'PT409');
select pg_temp.eq('the next save', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000001','select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000001'', (select d from doc), 1)'), '{"revision":2}'::jsonb);
select pg_temp.eq('an old copy does not overwrite', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000001'', (select d from doc), 1)')->>'error', 'PT409');
select pg_temp.eq('an incomplete document', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000001'', ''{"halls":[]}'', 2)')->>'error', '22023');

-- Who may read the draft, and nobody writes to the table directly.
select pg_temp.eq('a viewer of the team reads the draft', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000003','select to_jsonb(count(*)) from public.meets_venue_schedules'), '1'::jsonb);
select pg_temp.eq('a stranger sees no draft', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000009','select to_jsonb(count(*)) from public.meets_venue_schedules'), '0'::jsonb);
select pg_temp.eq('no public access to the table', pg_temp.run('anon','','select to_jsonb(count(*)) from public.meets_venue_schedules')->>'error', '42501');
select pg_temp.eq('no direct write', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000001','with x as (update public.meets_venue_schedules set published = draft returning 1) select to_jsonb(count(*)) from x')->>'error', '42501');
select pg_temp.eq('the filter function is closed', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000001','select meets_private.venue_schedule_public((select d from doc))')->>'error', '42501');

-- Publishing.
select pg_temp.eq('nothing public before publishing', pg_temp.run('anon','','select public.meets_public_venue_schedule(''b0000000-0000-0000-0000-000000000001'')'), null::jsonb);
select pg_temp.eq('a viewer cannot publish', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000003','select public.meets_venue_schedule_publish(''b0000000-0000-0000-0000-000000000001'', 2)')->>'error', '42501');
select pg_temp.eq('an old revision is not published', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_publish(''b0000000-0000-0000-0000-000000000001'', 1)')->>'error', 'PT409');
select pg_temp.eq('an editor publishes', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_publish(''b0000000-0000-0000-0000-000000000001'', 2)')->>'published_revision', '2');

create temp table pub as select pg_temp.run('anon','','select public.meets_public_venue_schedule(''b0000000-0000-0000-0000-000000000001'')') as p;
select pg_temp.eq('people: only those of public entries, only ticked contacts', (select p->'people' from pub), '[
 {"key":"p1","name":"Dace","phone":"+371 20000001","email":""},
 {"key":"p2","name":"Linda","phone":"","email":"linda@example.lv"}]'::jsonb);
select pg_temp.eq('a reserved time has no name, note or person', (select p->'items'->2 from pub), '{"key":"i3","hall":"h1","days":[5],"from":"12:00","to":"13:00","title":"","description":"","person":"","reserved":true}'::jsonb);
select pg_temp.eq('other entries stay whole', (select p->'items'->0 from pub), (select (d->'items'->0) from doc));
select pg_temp.eq('unknown fields stay private', (select (p ? 'secret') or (p->'halls'->0 ? 'note') from pub), false);
select pg_temp.eq('nothing private is left anywhere in the public copy', (select p::text ~ 'Skolas|Rēķins|Renter|Unused|dace@|20000002|20000003|20000004|never public' from pub), false);

-- A later draft is not public until it is published again.
select pg_temp.eq('save after publishing', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000001'', (select jsonb_set(d,''{items,0,title}'',''"Jauns"'') from doc), 2)'), '{"revision":3}'::jsonb);
select pg_temp.eq('visitors still see the published one', pg_temp.run('anon','','select public.meets_public_venue_schedule(''b0000000-0000-0000-0000-000000000001'')')->'items'->0->>'title', 'Mazuļu rīts');

-- A venue without a public page shows nothing, also with a published schedule.
select pg_temp.eq('private venue: save', pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_save(''b0000000-0000-0000-0000-000000000002'', (select d from doc), 0)'), '{"revision":1}'::jsonb);
select pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_publish(''b0000000-0000-0000-0000-000000000002'', 1)');
select pg_temp.eq('private venue: not public', pg_temp.run('anon','','select public.meets_public_venue_schedule(''b0000000-0000-0000-0000-000000000002'')'), null::jsonb);

-- Taking it off the page keeps the draft.
select pg_temp.run('authenticated','10000000-0000-0000-0000-000000000002','select public.meets_venue_schedule_publish(''b0000000-0000-0000-0000-000000000001'', 3, false)');
select pg_temp.eq('taken off the page', pg_temp.run('anon','','select public.meets_public_venue_schedule(''b0000000-0000-0000-0000-000000000001'')'), null::jsonb);
select pg_temp.eq('the draft stays', (select revision from public.meets_venue_schedules where venue_id = :v1), 3);

rollback;
\echo venue schedule: all checks passed
