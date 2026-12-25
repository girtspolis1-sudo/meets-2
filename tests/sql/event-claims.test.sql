-- Claiming an imported event: the organizer's name must be visible after approval.
\set owner '11111111-1111-4111-8111-111111111111'
\set other '22222222-2222-4222-8222-222222222222'
insert into auth.users values(:'owner','a@example.test'),(:'other','b@example.test');
insert into public.meets_organizations(id,name,owner_id,is_public) values
 ('aaaaaaaa-0000-4000-8000-000000000001','Jauns nams',:'owner',false),('aaaaaaaa-0000-4000-8000-000000000002','Publisks nams',:'owner',true);
insert into public.events(id,import_key,title,date_from) select ('e0000000-0000-4000-8000-00000000000'||n)::uuid,'src:'||n,'Koncerts '||n,current_date+5 from generate_series(1,5) n;
insert into public.event_locations select id,'Kultūras nams','Iela 1',point(24.1,56.9)::extensions.geometry from public.events;
-- Runs a statement that must fail with this text.
create function pg_temp.fails(p_sql text, p_like text) returns void language plpgsql as $$
begin
 begin execute p_sql; exception when others then
  if sqlerrm like p_like then return; end if; raise exception 'Wrong error: %', sqlerrm; end;
 raise exception 'Expected an error like %', p_like;
end $$;
create function pg_temp.ok(p boolean, p_text text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FAILED: %', p_text; end if; end $$;

select set_config('request.uid',:'owner',false);
-- A non-public organizer has to agree; three arguments (the site before this change) still work for a public one.
select pg_temp.fails($q$select public.meets_claim_event('e0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001','x')$q$,'Atļauj rādīt%');
select public.meets_claim_event('e0000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000002','x');
select public.meets_claim_event(p_event=>'e0000000-0000-4000-8000-000000000001',p_org=>'aaaaaaaa-0000-4000-8000-000000000001',p_message=>'x',p_publish_profile=>true);
select pg_temp.ok((select publish_profile from public.meets_event_claims where event_id='e0000000-0000-4000-8000-000000000001'),'consent kept');
select pg_temp.ok((select not is_public from public.meets_organizations where name='Jauns nams'),'asking alone publishes nothing');
-- Someone without rights cannot claim or publish for the organizer.
select set_config('request.uid',:'other',false);
select pg_temp.fails($q$select public.meets_claim_event('e0000000-0000-4000-8000-000000000003','aaaaaaaa-0000-4000-8000-000000000001','x',true)$q$,'Pieteikt pasākumu var tikai%');
select pg_temp.fails($q$select public.meets_admin_decide_event_claim('nope',(select id from public.meets_event_claims limit 1),true)$q$,'Unauthorized');

-- A refusal keeps the profile private and sends nothing.
select set_config('request.uid',:'owner',false);
select public.meets_claim_event('e0000000-0000-4000-8000-000000000003','aaaaaaaa-0000-4000-8000-000000000001','x',true);
select public.meets_admin_decide_event_claim('admin',(select id from public.meets_event_claims where event_id='e0000000-0000-4000-8000-000000000003'),false,'Nē');
select pg_temp.ok((select not is_public from public.meets_organizations where name='Jauns nams'),'a refusal publishes nothing');
select pg_temp.ok((select count(*)=0 from meets_private.email_outbox),'a refusal sends nothing');

select pg_temp.ok((select (x->>'publish_profile')::boolean and not (x->>'organization_public')::boolean from jsonb_array_elements(public.meets_admin_event_claims('admin')) x where x->>'title'='Koncerts 1'),'the admin sees that approving publishes the profile');
select public.meets_admin_decide_event_claim('admin',(select id from public.meets_event_claims where event_id='e0000000-0000-4000-8000-000000000001'),true);
select pg_temp.ok((select is_public from public.meets_organizations where name='Jauns nams'),'approval publishes the profile');
select pg_temp.ok((select count(*)=1 from public.meets_published_occurrences o join public.meets_submissions s on s.id=o.submission_id where o.event_id='e0000000-0000-4000-8000-000000000001' and s.status='published' and round(s.latitude::numeric,1)=56.9),'the event belongs to the organizer');
select pg_temp.ok((select count(*)=1 from meets_private.email_outbox),'the one e-mail there was before, no more');
select pg_temp.fails($q$select public.meets_claim_event('e0000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000002','x')$q$,'Šo pasākumu nevar pieteikt%');

-- A claim from before this change, without consent: approval stops instead of changing nothing.
insert into public.meets_organizations(id,name,owner_id) values('aaaaaaaa-0000-4000-8000-000000000003','Vecs nams',:'owner');
insert into public.meets_event_claims(event_id,organization_id,user_id) values('e0000000-0000-4000-8000-000000000004','aaaaaaaa-0000-4000-8000-000000000003',:'owner');
select pg_temp.fails($q$select public.meets_admin_decide_event_claim('admin',(select id from public.meets_event_claims where event_id='e0000000-0000-4000-8000-000000000004'),true)$q$,'Rīkotāja profils nav publisks%');
select pg_temp.ok((select status='pending' from public.meets_event_claims where event_id='e0000000-0000-4000-8000-000000000004'),'the stopped claim waits');
-- Asking again with consent settles it; asking once more without it does not take it back.
select public.meets_claim_event('e0000000-0000-4000-8000-000000000004','aaaaaaaa-0000-4000-8000-000000000003','y',true);
select pg_temp.fails($q$select public.meets_claim_event('e0000000-0000-4000-8000-000000000004','aaaaaaaa-0000-4000-8000-000000000003','z')$q$,'Atļauj rādīt%');
select public.meets_admin_decide_event_claim('admin',(select id from public.meets_event_claims where event_id='e0000000-0000-4000-8000-000000000004'),true);
select pg_temp.ok((select is_public from public.meets_organizations where name='Vecs nams'),'approved after asking again');
select pg_temp.ok(not has_function_privilege('anon','public.meets_claim_event(uuid,uuid,text,boolean)','execute'),'closed to visitors');
select pg_temp.ok(to_regprocedure('public.meets_claim_event(uuid,uuid,text)') is null,'one function, not two');
\echo 'event claims: ok'
