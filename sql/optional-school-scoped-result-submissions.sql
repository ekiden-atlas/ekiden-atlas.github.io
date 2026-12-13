-- Proposed only. See docs/SCHOOL-SCOPED-RESULT-SUBMISSIONS.md before applying.
begin;
set local lock_timeout = '5s';

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.wsd_atlas_result_submissions'::regclass
      and tgname = 'publish_submission' and tgenabled = 'O'
      and tgfoid = 'atlas_review.publish_submission()'::regprocedure
  ) then raise exception 'Unexpected result publication trigger'; end if;
end;
$$;

alter table public.wsd_atlas_result_submissions
  add column team text not null default 'waseda'
    constraint atlas_submission_team_check check (team in ('waseda','chuo')),
  add constraint atlas_submission_target_team_check check (
    target_key is null or ((left(target_key,5) = 'chuo:') = (team = 'chuo'))
  );

grant select (team), insert (team) on public.wsd_atlas_result_submissions to authenticated;

-- The existing RLS and private moderation trigger still authorize all writes.
create or replace function atlas_review.publish_submission()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  result_key text := coalesce(old.target_key, (case old.team when 'chuo' then 'chuo:' else '' end) || 'submission-' || old.id::text);
  result_data jsonb := jsonb_build_object('id',result_key,'time',new.mark,'pb',false);
  affected integer;
begin
  if tg_relid <> 'public.wsd_atlas_result_submissions'::regclass
     or old.status <> 'pending' or not public.wsd_atlas_can_review()
     or new.id is distinct from old.id or new.author_id is distinct from old.author_id
     or new.target_key is distinct from old.target_key or new.team is distinct from old.team then
    raise exception 'Review not authorized' using errcode = '42501';
  end if;
  if new.status = 'published' and old.target_key is not null
     and not public.wsd_atlas_is_google_admin() then
    raise exception 'Correction requires a content administrator' using errcode = '42501';
  end if;
  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  if new.status <> 'published' then return new; end if;

  if new.finish_rank is not null then
    result_data := result_data || jsonb_build_object('rank', new.finish_rank);
  end if;
  if new.race_division is not null then
    result_data := result_data || jsonb_build_object(
      'status', case left(new.race_division,1)
        when 'm' then 'middleSchool' when 'h' then 'highSchool' else 'student' end,
      'gradeAtRace', right(new.race_division,1)::integer
    );
  end if;

  if old.target_key is null then
    result_data := result_data || jsonb_build_object(
      'name',new.athlete_name,'meet',new.meet,'event',new.event,'date',new.race_date,
      'year',extract(year from new.race_date)::integer
    );
    if old.team = 'chuo' then
      result_data := result_data || jsonb_build_object('unit','中央大学');
    end if;
  end if;

  if new.expected_version is null then
    insert into public.wsd_public_content (kind,record_key,payload,source_url)
      values ('result',result_key,result_data,new.source_url)
      on conflict (kind,record_key) do nothing;
  elsif old.target_key is not null then
    update public.wsd_public_content set payload = payload || result_data, source_url = new.source_url
      where kind = 'result' and record_key = result_key and not is_deleted and updated_at = new.expected_version;
  else
    raise exception 'Invalid publication version';
  end if;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'The public result changed. Refresh and review again.' using errcode = '40001'; end if;
  return new;
end;
$$;
revoke all on function atlas_review.publish_submission() from public, anon, authenticated;

create function public.wsd_atlas_school_submissions_ready()
returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.wsd_atlas_school_submissions_ready() from public;
grant execute on function public.wsd_atlas_school_submissions_ready() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
