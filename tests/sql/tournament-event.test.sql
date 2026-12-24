-- Linking a tournament to an event: who may, and what the event's sports row says.
insert into public.meets_organizations values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000002');
insert into public.meets_submissions values
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','Mārupes ziemas kauss'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a2','Cita rīkotāja pasākums'),
 ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000a1','Pilsētas svētki');
insert into public.events values
 ('00000000-0000-0000-0000-0000000000e1','Mārupes ziemas kauss'),('00000000-0000-0000-0000-0000000000e2','Otrā diena'),
 ('00000000-0000-0000-0000-0000000000e3','Pilsētas svētki');
insert into public.meets_tournaments(id,organization_id,sport,youth) values
 ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000a1','football',true),
 ('00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000a1','other',false);
-- 3: a viewer of the organizer; 4: may edit only this tournament.
insert into public.meets_organization_members values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000003','viewer');
insert into public.meets_item_access values ('00000000-0000-0000-0000-000000000004','tournament','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000a1');

create function pg_temp.sports(p uuid) returns text language sql as
 $$ select coalesce((select concat_ws('|',coalesce(sport_format,'-'),coalesce(age_group,'-'),coalesce(metadata_note,'-')) from public.event_sports_metadata where event_id=p),'none') $$;
create function pg_temp.refused(p_user text, p_tournament uuid, p_submission uuid) returns text language plpgsql as $$
begin
 perform set_config('request.uid',p_user,true);
 perform public.meets_tournament_link_event(p_tournament,p_submission);
 return 'allowed';
exception when others then return sqlerrm; end $$;

do $$
declare
 e1 uuid:='00000000-0000-0000-0000-0000000000e1'; e2 uuid:='00000000-0000-0000-0000-0000000000e2'; e3 uuid:='00000000-0000-0000-0000-0000000000e3';
 c1 uuid:='00000000-0000-0000-0000-0000000000c1'; c2 uuid:='00000000-0000-0000-0000-0000000000c2';
 b1 uuid:='00000000-0000-0000-0000-0000000000b1'; b2 uuid:='00000000-0000-0000-0000-0000000000b2'; b3 uuid:='00000000-0000-0000-0000-0000000000b3';
 own text:='00000000-0000-0000-0000-000000000001'; r text;
begin
 -- Who may link.
 r:=pg_temp.refused('',c1,b1); assert r='Nav tiesību labot šo turnīru', 'nobody signed in: '||r;
 r:=pg_temp.refused('00000000-0000-0000-0000-000000000002',c1,b2); assert r='Nav tiesību labot šo turnīru', 'another organizer: '||r;
 r:=pg_temp.refused('00000000-0000-0000-0000-000000000003',c1,b1); assert r='Nav tiesību labot šo turnīru', 'viewer: '||r;
 r:=pg_temp.refused('00000000-0000-0000-0000-000000000004',c1,b1); assert r='Nav tiesību labot šo pasākumu', 'only the tournament was given: '||r;
 r:=pg_temp.refused(own,c1,b2); assert r='Šim rīkotājam nav šāda pasākuma', 'an event of another organizer: '||r;
 assert (select submission_id is null from public.meets_tournaments where id=c1), 'nothing is linked after a refusal';

 -- Linked before publishing: the row appears when the event is published.
 r:=pg_temp.refused(own,c1,b1); assert r='allowed', r;
 assert pg_temp.sports(e1)='none', 'not published yet';
 insert into public.meets_published_occurrences values (b1,e1,null),(b1,e2,null);
 assert pg_temp.sports(e1)='football|Jaunieši|turnīrs', pg_temp.sports(e1);
 assert pg_temp.sports(e2)='football|Jaunieši|turnīrs', 'every occurrence has it';

 -- The tournament changes: so does the event, also after a second publication.
 update public.meets_tournaments set youth=false, sport='hockey' where id=c1;
 assert pg_temp.sports(e1)='ice_hockey|-|turnīrs', pg_temp.sports(e1);
 update public.meets_published_occurrences set venue_id=null where event_id=e1;
 assert pg_temp.sports(e1)='ice_hockey|-|turnīrs', 'publishing again keeps it';
 update public.meets_tournaments set youth=true, sport='basket3x3' where id=c1;
 assert pg_temp.sports(e1)='basketball|Jaunieši|turnīrs', pg_temp.sports(e1);

 -- A second, adult tournament of another sport: still a youth event, no one sport.
 update public.meets_tournaments set submission_id=b1 where id=c2;
 assert pg_temp.sports(e1)='-|Jaunieši|turnīrs', pg_temp.sports(e1);
 update public.meets_tournaments set submission_id=null where id=c2;
 assert pg_temp.sports(e1)='basketball|Jaunieši|turnīrs', pg_temp.sports(e1);

 -- An imported row is never touched.
 insert into public.event_sports_metadata(event_id,sport_format,age_group,metadata_note) values (e3,'basketball','U16','imports');
 insert into public.meets_published_occurrences values (b3,e3,null);
 r:=pg_temp.refused(own,c1,b3); assert r='allowed', r;
 assert pg_temp.sports(e3)='basketball|U16|imports', pg_temp.sports(e3);
 assert pg_temp.sports(e1)='none' and pg_temp.sports(e2)='none', 'the event it was moved from loses it';
 r:=pg_temp.refused(own,c1,null); assert r='allowed', r;
 assert pg_temp.sports(e3)='basketball|U16|imports', 'unlinking keeps the imported row';

 -- "Cits" sport of adults needs no row; deleting the tournament takes the row away.
 r:=pg_temp.refused(own,c2,b1); assert pg_temp.sports(e1)='none', pg_temp.sports(e1);
 r:=pg_temp.refused(own,c1,b1); assert pg_temp.sports(e1)<>'none', 'linked again';
 delete from public.meets_tournaments where id=c1;
 assert pg_temp.sports(e1)='none', 'deleted tournament';
end $$;

do $$ begin
 assert not has_function_privilege('anon','public.meets_tournament_link_event(uuid,uuid)','execute');
 assert has_function_privilege('authenticated','public.meets_tournament_link_event(uuid,uuid)','execute');
 assert not has_function_privilege('authenticated','meets_private.sync_tournament_sports(uuid)','execute');
end $$;
select 'OK tournament event' as result;
