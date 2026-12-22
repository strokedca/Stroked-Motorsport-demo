-- Count sign-up forms sent after a visitor opened an event. Daily totals only: no name, email or account is linked.
alter table stroked_analytics.action_daily drop constraint action_daily_action_check;
alter table stroked_analytics.action_daily add constraint action_daily_action_check
  check (action in ('event_open','share_click','account_setup','rsvp_save','signup_submit'));
create or replace function public.stroked_record_event_action(
  p_event_id uuid,p_visitor_id uuid,p_network_hash text,p_source text,
  p_action text,p_target_id uuid,p_campaign text default '',p_user_id uuid default null
) returns boolean language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=now(); today date:=(stamp at time zone 'America/Halifax')::date;
  limits stroked_analytics.rate_limits%rowtype; changed integer;
begin
  if p_event_id is null or p_visitor_id is null or p_target_id is null
    or p_network_hash is null or p_network_hash !~ '^[a-f0-9]{64}$'
    or p_action is null or p_action not in ('event_open','share_click','signup_submit')
    or p_source is null or p_source not in ('direct','facebook','instagram','google','bing','other','internal')
    or p_campaign is null or p_campaign not in ('','facebook-launch','ark-clubs','peisa','atvans','quad-nb','snowmobile-nb','moto-canada','cma','event-share','other') then
    raise exception 'Invalid event action' using errcode='22023';
  end if;
  if exists(select 1 from public.event_admins where user_id=p_user_id) then return false;end if;
  if not exists(select 1 from public.stroked_v5_events where id=p_target_id and status='approved') then return false;end if;
  insert into stroked_analytics.rate_limits as current_limit(network_hash,minute,minute_hits,day_hits,updated_at)
  values(p_network_hash,date_trunc('minute',stamp),1,1,stamp)
  on conflict(network_hash) do update set minute=excluded.minute,
    minute_hits=case when current_limit.minute=excluded.minute then current_limit.minute_hits+1 else 1 end,
    day_hits=current_limit.day_hits+1,updated_at=stamp returning * into limits;
  if limits.minute_hits>120 or limits.day_hits>2000 then return false;end if;
  insert into stroked_analytics.receipts(event_id) values(p_event_id) on conflict do nothing;
  get diagnostics changed=row_count;
  if changed=0 then return false;end if;
  insert into stroked_analytics.action_daily(day,action,target_key,source,campaign,total)
  values(today,p_action,p_target_id::text,p_source,p_campaign,1)
  on conflict(day,action,target_key,source,campaign) do update set total=stroked_analytics.action_daily.total+1;
  return true;
end $$;
