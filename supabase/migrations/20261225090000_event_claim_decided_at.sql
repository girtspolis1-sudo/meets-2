-- An organizer's claims ("Tas ir mans pasākums") also say when they were answered, so the
-- organizer workspace can show an answer for 30 days (lib/organizer-workspace.js, claimRows).
-- Only the returned object changes; rights stay as in 20261112101556_event_claims.sql.
create or replace function public.meets_org_event_claims(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.meets_org_can_read(p_org) then raise exception 'Nav piekļuves.' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'event_id',c.event_id,'title',e.title,'date_from',e.date_from,
            'status',c.status,'admin_note',c.admin_note,'submission_id',c.submission_id,'created_at',c.created_at,
            'decided_at',c.decided_at) order by c.created_at desc),'[]'::jsonb)
            from public.meets_event_claims c join public.events e on e.id=c.event_id where c.organization_id=p_org);
end
$$;
