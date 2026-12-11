-- Release candidate only: apply through a reviewed Supabase migration after staging validation.
-- Existing verified pass: pro_pass_90d. No catalogue prices or recurring plans changed.
-- Canonical reads remain in user_subscriptions; legacy subscriptions retain the payment audit FK.
begin;

-- Fail closed if unexpected historic grants require reconciliation. No implicit backfill.
do $$
begin
  if exists (
    select 1 from public.subscriptions s
    join public.plans p on p.id=s.plan_id and p.kind='pass'
    left join public.user_subscriptions u on u.id=s.id and u.user_id=s.user_id
    where u.id is null
  ) then
    raise exception 'Historical pass grants require explicit reconciliation before applying this change';
  end if;
end;
$$;

alter table public.user_subscriptions drop constraint user_subscriptions_plan_code_check;
alter table public.user_subscriptions add constraint user_subscriptions_plan_code_check
  check (plan_code in ('pro_monthly','pro_annual','business_monthly','business_annual','pro_pass_90d'));

create or replace function public.grant_pass(
  p_user uuid, p_plan_id text, p_payment_id text, p_source text
) returns boolean
language plpgsql security definer set search_path=''
as $$
declare
  v_days integer;
  v_horizon timestamptz;
  v_sub uuid;
  v_end timestamptz;
  v_existing_user uuid;
  v_existing_plan text;
begin
  if p_user is null or p_payment_id is null or btrim(p_payment_id)='' or p_plan_id is distinct from 'pro_pass_90d' then
    raise exception 'Unsupported or invalid pass grant';
  end if;
  select pass_days into v_days from public.plans where id=p_plan_id and kind='pass';
  if v_days is null or v_days<=0 then raise exception 'Invalid pass duration'; end if;
  -- Serialize grants for one payment and one user; distinct purchases stack without lost time.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('orbitboard:pass-payment:'||p_payment_id,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('orbitboard:pass-user:'||p_user::text,0));
  select e.user_id,s.plan_id into v_existing_user,v_existing_plan
    from public.entitlement_events e
    left join public.subscriptions s on s.id=e.subscription_id
    where e.external_id=p_payment_id and e.event='granted';
  if found then
    if v_existing_user is distinct from p_user or v_existing_plan is distinct from p_plan_id then
      raise exception 'Pass payment identity mismatch';
    end if;
    return false;
  end if;
  select max(current_period_end) into v_horizon
    from public.subscriptions where user_id=p_user and plan_id=p_plan_id
    and status='active' and current_period_end>now();
  v_end:=greatest(coalesce(v_horizon,now()),now())+make_interval(days=>v_days);
  insert into public.subscriptions(user_id,plan_id,status,current_period_start,current_period_end)
    values(p_user,p_plan_id,'active',now(),v_end) returning id into v_sub;
  -- Both records and the audit event commit atomically; failure never acknowledges a partial grant.
  insert into public.user_subscriptions(id,user_id,plan_code,status,current_period_start,current_period_end,cancel_at_period_end,notes)
    values(v_sub,p_user,p_plan_id,'active',now(),v_end,false,jsonb_build_object('source','one_time_pass'));
  insert into public.entitlement_events(user_id,subscription_id,event,source,external_id)
    values(p_user,v_sub,'granted',p_source,p_payment_id);
  return true;
end;
$$;

revoke all on function public.grant_pass(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.grant_pass(uuid,text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
