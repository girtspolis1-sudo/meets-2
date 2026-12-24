-- A tournament on the map is an ordinary event it is linked to (meets_tournaments.submission_id).
-- 1. meets_tournament_link_event links the two without saving the whole tournament again.
-- 2. The organizer's event has no sports data of its own, so a youth tournament counted as an
--    adult competition and showed by default. While a tournament is linked, the event's row in
--    event_sports_metadata says its sport and "Jaunieši" (metadata_note 'turnīrs'). Rows that
--    came from an import are never touched.
-- Changes no existing rows: on 24.12.2026 no tournament is linked to an event.

create or replace function meets_private.sync_tournament_sports(p_submission uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare
  v_sport text;
  v_youth boolean;
begin
  if p_submission is null then return; end if;
  -- One event may have several tournaments: one youth tournament makes the event a youth one
  -- (youth competitions are never shown without choosing them), and the sport is told only
  -- when all of them are of the same one.
  select case when count(distinct t.sport) = 1 then nullif(public.meets_team_sport(min(t.sport)), 'other') end,
         coalesce(bool_or(t.youth), false)
    into v_sport, v_youth
    from public.meets_tournaments t where t.submission_id = p_submission;

  if v_sport is null and not v_youth then
    delete from public.event_sports_metadata m
     using public.meets_published_occurrences o
     where o.submission_id = p_submission and m.event_id = o.event_id and m.metadata_note = 'turnīrs';
    return;
  end if;

  insert into public.event_sports_metadata as m (event_id, sport_format, age_group, metadata_note)
  select o.event_id, v_sport, case when v_youth then 'Jaunieši' end, 'turnīrs'
    from public.meets_published_occurrences o where o.submission_id = p_submission
  on conflict (event_id) do update
    set sport_format = excluded.sport_format, age_group = excluded.age_group, updated_at = now()
    where m.metadata_note = 'turnīrs'
      and (m.sport_format, m.age_group) is distinct from (excluded.sport_format, excluded.age_group);
end
$function$;
revoke all on function meets_private.sync_tournament_sports(uuid) from public, anon, authenticated;

create or replace function meets_private.tournament_sports_after_write()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
  if tg_table_name = 'meets_published_occurrences' then
    perform meets_private.sync_tournament_sports(new.submission_id);
    return null;
  end if;
  if tg_op <> 'INSERT' then
    perform meets_private.sync_tournament_sports(old.submission_id);
  end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.submission_id is distinct from old.submission_id) then
    perform meets_private.sync_tournament_sports(new.submission_id);
  end if;
  return null;
end
$function$;
revoke all on function meets_private.tournament_sports_after_write() from public, anon, authenticated;

drop trigger if exists tournament_sports_after_publish on public.meets_published_occurrences;
create trigger tournament_sports_after_publish
 after insert or update on public.meets_published_occurrences
 for each row execute function meets_private.tournament_sports_after_write();

drop trigger if exists tournament_sports_after_change on public.meets_tournaments;
create trigger tournament_sports_after_change
 after insert or delete or update of submission_id, sport, youth on public.meets_tournaments
 for each row execute function meets_private.tournament_sports_after_write();

-- Links a tournament to an event of the same organizer (null takes the link away).
create or replace function public.meets_tournament_link_event(p_tournament uuid, p_submission uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare
  v_org uuid;
begin
  select t.organization_id into v_org from public.meets_tournaments t where t.id = p_tournament;
  if v_org is null or not public.meets_can_edit_item('tournament', p_tournament, v_org) then
    raise exception 'Nav tiesību labot šo turnīru' using errcode = '42501';
  end if;
  if p_submission is not null then
    if not exists (select 1 from public.meets_submissions s where s.id = p_submission and s.organization_id = v_org) then
      raise exception 'Šim rīkotājam nav šāda pasākuma' using errcode = 'P0002';
    end if;
    if not public.meets_can_edit_item('event', p_submission, v_org) then
      raise exception 'Nav tiesību labot šo pasākumu' using errcode = '42501';
    end if;
  end if;
  update public.meets_tournaments t set submission_id = p_submission, updated_at = now()
   where t.id = p_tournament and t.submission_id is distinct from p_submission;
end
$function$;
revoke all on function public.meets_tournament_link_event(uuid, uuid) from public, anon;
grant execute on function public.meets_tournament_link_event(uuid, uuid) to authenticated;
