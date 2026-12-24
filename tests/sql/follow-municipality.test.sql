-- Rules of supabase/migrations/20261224201958_follow_municipality.sql, in an empty Postgres:
--   psql -d scratch -f tests/sql/follow-team-stub.sql
--   psql -d scratch -c "create table public.municipalities(id bigint primary key, name text)"
--   psql -d scratch -f supabase/migrations/20261224201958_follow_municipality.sql
--   psql -d scratch -f tests/sql/follow-municipality.test.sql
\set ON_ERROR_STOP on
begin;
insert into public.municipalities values(1,'Siguldas novads'),(2,'Rīgas valstspilsēta'),(3,'Vairākas pašvaldības'),(4,'Ārpus Latvijas (Igaunija)');
insert into auth.users values('00000000-0000-0000-0000-0000000000aa'),('00000000-0000-0000-0000-0000000000bb');
create or replace function pg_temp.fails(p_sql text, p_like text) returns void language plpgsql as $$
begin
 begin execute p_sql; exception when others then
  if sqlerrm not like p_like then raise exception 'wrong error for %: %',p_sql,sqlerrm; end if; return; end;
 raise exception 'did not fail: %',p_sql;
end $$;
set local role authenticated;
set local request.uid='00000000-0000-0000-0000-0000000000aa';
insert into public.meets_user_municipality_follows(user_id,municipality) values(auth.uid(),'Siguldas novads'),(auth.uid(),'Rīgas valstspilsēta');
select pg_temp.fails(format('insert into public.meets_user_municipality_follows(user_id,municipality) values(auth.uid(),%L)',x),'%row-level security%')
  from unnest(array['Vairākas pašvaldības','Ārpus Latvijas (Igaunija)','Izdomātais novads','Siguldas novads ','rīgas valstspilsēta']) x;
select pg_temp.fails($q$insert into public.meets_user_municipality_follows(user_id,municipality) values('00000000-0000-0000-0000-0000000000bb','Siguldas novads')$q$,'%row-level security%');
select pg_temp.fails($q$update public.meets_user_municipality_follows set municipality='Vairākas pašvaldības'$q$,'permission denied%');
-- Another account sees and removes nothing of it.
set local request.uid='00000000-0000-0000-0000-0000000000bb';
do $$ begin if exists(select 1 from public.meets_user_municipality_follows) then raise exception 'foreign rows are visible'; end if; end $$;
delete from public.meets_user_municipality_follows;
set local request.uid='00000000-0000-0000-0000-0000000000aa';
do $$ begin if (select count(*) from public.meets_user_municipality_follows)<>2 then raise exception 'own rows'; end if; end $$;
delete from public.meets_user_municipality_follows where municipality='Siguldas novads';
reset role;
set local role anon;
select pg_temp.fails('select * from public.meets_user_municipality_follows','permission denied%');
select pg_temp.fails($q$select public.meets_municipality_follow_valid('Siguldas novads')$q$,'permission denied%');
reset role;
-- Deleting the account deletes its follows.
delete from auth.users where id='00000000-0000-0000-0000-0000000000aa';
do $$ begin if exists(select 1 from public.meets_user_municipality_follows) then raise exception 'cascade'; end if; end $$;
rollback;
\echo follow-municipality: OK
