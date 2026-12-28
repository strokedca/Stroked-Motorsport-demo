-- Applied to the live project 2026-12-28 as migration rider_community, with the owner's approval.
-- Adds rider photos and suggestions, bike nights, stories and the monthly newsletter.
-- Nothing here changes or deletes an existing event, member, RSVP or email choice.
begin;
set local lock_timeout='5s';

create schema stroked_community;
revoke all on schema stroked_community from public,anon,authenticated;

create function stroked_community.is_province(p text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(p in ('PEI','Nova Scotia','New Brunswick','Newfoundland and Labrador','Quebec','Ontario','Manitoba','Saskatchewan','Alberta','British Columbia','Yukon','Northwest Territories','Nunavut'),false)$$;
create function stroked_community.today() returns date language sql stable set search_path='' as $$select (now() at time zone 'America/Halifax')::date$$;
create function stroked_community.town_key(p text) returns text language sql immutable set search_path='' as $$
 select regexp_replace(translate(lower(trim(p)),'àâäçéèêëîïôöùûüÿ','aaaceeeeiioouuuy'),'[^a-z0-9]+',' ','g')$$;

-- 1. Tables. Row security is on with no policies, so only the checked functions below can reach them.
create table stroked_community.items(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('photo','wheres-this','shop','stop','ride','story-idea')),
 title text not null check(length(title) between 2 and 120),town text not null default '' check(length(town)<=80),
 province text not null check(stroked_community.is_province(province)),details text not null default '' check(length(details)<=1000),
 credit text not null default '' check(length(credit)<=60),photo_path text,
 status text not null default 'waiting' check(status in ('waiting','approved','declined','removed')),
 created_at timestamptz not null default now(),reviewed_at timestamptz,
 check(kind not in ('photo','wheres-this') or photo_path is not null));
create index on stroked_community.items(status,kind,created_at desc);
create index on stroked_community.items(user_id);
create table stroked_community.bike_nights(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(title) between 2 and 120),town text not null check(length(town) between 2 and 80),
 province text not null check(stroked_community.is_province(province)),address text not null check(length(address) between 3 and 180),
 details text not null default '' check(length(details)<=600),photo_path text,start_time time not null,weekly boolean not null,
 first_choice date not null,backup date,last_date date,booked_date date,
 status text not null default 'waiting' check(status in ('waiting','offered','approved','declined','cancelled')),
 created_at timestamptz not null default now(),reviewed_at timestamptz,
 check(status not in ('offered','approved') or booked_date is not null),check(last_date is null or (weekly and last_date>=first_choice)));
create index on stroked_community.bike_nights(status);
create index on stroked_community.bike_nights(user_id);
create table stroked_community.bike_night_answers(
 night_id uuid references stroked_community.bike_nights(id) on delete cascade,night_date date,user_id uuid references auth.users(id) on delete cascade,
 going boolean not null,updated_at timestamptz not null default now(),primary key(night_id,night_date,user_id));
create index on stroked_community.bike_night_answers(user_id);
create table stroked_community.stories(
 id uuid primary key default gen_random_uuid(),slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=80),
 kind text not null check(kind in ('Club profile','Rider of the month','Rally recap')),title text not null check(length(title) between 3 and 140),
 intro text not null check(length(intro) between 3 and 300),body text not null check(length(body) between 20 and 20000),photo_path text,
 event_id uuid references public.stroked_v5_events(id) on delete set null,published boolean not null default false,published_at timestamptz,updated_at timestamptz not null default now());
create index on stroked_community.stories(event_id);
create table stroked_community.newsletter_choices(
 user_id uuid primary key references auth.users(id) on delete cascade,monthly boolean not null,
 province text not null check(stroked_community.is_province(province)),consent_at timestamptz,
 unsubscribe_token uuid not null unique default gen_random_uuid(),updated_at timestamptz not null default now(),check(not monthly or consent_at is not null));
create table stroked_community.newsletter_issues(month date primary key check(extract(day from month)=1),queued_at timestamptz not null default now(),queued_by uuid references auth.users(id) on delete set null,recipients int not null);
create index on stroked_community.newsletter_issues(queued_by);
create table stroked_community.settings(id boolean primary key default true check(id),mailing_address text not null default '' check(length(mailing_address)<=200));
insert into stroked_community.settings default values;
do $$declare t text;begin for t in select tablename from pg_tables where schemaname='stroked_community' loop
 execute format('alter table stroked_community.%I enable row level security',t);execute format('revoke all on stroked_community.%I from public,anon,authenticated',t);end loop;end$$;

-- 2. Private photo folder. A photo can be opened by its sender and the administrator, and by everyone once approved.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('stroked-rider-photos','stroked-rider-photos',false,3145728,array['image/jpeg']);
create function stroked_live_v55.can_upload_rider_photo(p_name text) returns boolean language plpgsql stable security definer set search_path='' as $$declare u uuid;begin
 u:=stroked_live_v55.verified_uid();
 return p_name ~ ('^riders/'||u::text||'/[a-f0-9-]{36}[.]jpg$') and (select count(*)<100 from storage.objects where bucket_id='stroked-rider-photos' and split_part(name,'/',2)=u::text);
 exception when insufficient_privilege then return false;end$$;
create function stroked_live_v55.can_read_rider_photo(p_name text) returns boolean language sql stable security definer set search_path='' as $$select
 exists(select 1 from stroked_community.items where photo_path=p_name and status='approved')
 or exists(select 1 from stroked_community.bike_nights where photo_path=p_name and status='approved')
 or exists(select 1 from stroked_community.stories where photo_path=p_name and published)
 or (exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) and not exists(select 1 from stroked_live_v55.member_blocks where user_id=auth.uid())
  and (split_part(p_name,'/',2)=auth.uid()::text or stroked_live_v55.is_admin()))$$;
revoke all on function stroked_live_v55.can_upload_rider_photo(text),stroked_live_v55.can_read_rider_photo(text) from public;
grant execute on function stroked_live_v55.can_upload_rider_photo(text) to authenticated;
grant execute on function stroked_live_v55.can_read_rider_photo(text) to anon,authenticated;
create policy stroked_rider_photo_insert on storage.objects for insert to authenticated with check(bucket_id='stroked-rider-photos' and stroked_live_v55.can_upload_rider_photo(name));
create policy stroked_rider_photo_read on storage.objects for select to anon,authenticated using(bucket_id='stroked-rider-photos' and stroked_live_v55.can_read_rider_photo(name));
create function stroked_community.own_photo(p_path text,u uuid) returns text language plpgsql stable set search_path='' as $$begin
 if coalesce(p_path,'')='' then return null;end if;
 if p_path !~ ('^riders/'||u::text||'/[a-f0-9-]{36}[.]jpg$') or not exists(select 1 from storage.objects where bucket_id='stroked-rider-photos' and name=p_path) then raise exception 'Choose a photo you uploaded';end if;
 return p_path;end$$;
create function stroked_community.require_admin() returns uuid language plpgsql stable set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 if not stroked_live_v55.is_admin() then raise exception 'Administrator only' using errcode='42501';end if;return u;end$$;

-- 3. Photos, shops, stops, rides and story ideas.
create function public.stroked_live_v55_submit_rider_item(p_item jsonb) returns uuid language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();v uuid;begin
 if p_item is null or jsonb_typeof(p_item)<>'object' or length(p_item::text)>4000 then raise exception 'Check the form and try again';end if;
 if not stroked_community.is_province(p_item->>'province') then raise exception 'Choose a province or territory';end if;
 perform 1 from auth.users where id=u for update;
 if (select count(*) from stroked_community.items where user_id=u and created_at>now()-interval '1 day')>=10 or (select count(*) from stroked_community.items where user_id=u and status='waiting')>=20 then raise exception 'You have sent a lot today. Please try again tomorrow';end if;
 insert into stroked_community.items(user_id,kind,title,town,province,details,credit,photo_path) values(u,p_item->>'kind',trim(p_item->>'title'),trim(coalesce(p_item->>'town','')),p_item->>'province',trim(coalesce(p_item->>'details','')),trim(coalesce(p_item->>'credit','')),stroked_community.own_photo(p_item->>'photo_path',u)) returning id into v;
 return v;end$$;
create function public.stroked_live_v55_my_rider_items() returns setof jsonb language plpgsql stable security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 return query select to_jsonb(i)-'user_id' from stroked_community.items i where user_id=u order by created_at desc limit 100;end$$;
create function public.stroked_live_v55_remove_rider_item(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 update stroked_community.items set status='removed' where id=p_id and user_id=u;return found;end$$;
create function public.stroked_live_v55_public_rider_items() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'kind',kind,'title',title,'town',town,'province',province,'details',details,'credit',credit,'photo_path',photo_path,'created_at',created_at)
 from stroked_community.items where status='approved' and kind<>'story-idea' and not exists(select 1 from stroked_live_v55.member_blocks b where b.user_id=items.user_id) order by reviewed_at desc limit 500$$;
create function public.stroked_live_v55_admin_review_rider_item(p_id uuid,p_status text) returns boolean language plpgsql security definer set search_path='' as $$begin
 perform stroked_community.require_admin();if p_status is null or p_status not in ('approved','declined','removed') then raise exception 'Choose approve or decline';end if;
 update stroked_community.items set status=p_status,reviewed_at=now() where id=p_id and status<>'removed';return found;end$$;

-- 4. Bike nights. Two nights clash when they share a town, a province and a date.
create function stroked_community.night_dates(n stroked_community.bike_nights,p_start date) returns setof date language sql stable set search_path='' as $$
 select p_start+7*i from generate_series(0,case when n.weekly then 25 else 0 end) i where n.last_date is null or p_start+7*i<=n.last_date$$;
create function stroked_community.uses(n stroked_community.bike_nights,p_day date) returns boolean language sql immutable set search_path='' as $$
 select case when n.weekly then p_day>=n.booked_date and (p_day-n.booked_date)%7=0 and (n.last_date is null or p_day<=n.last_date) else p_day=n.booked_date end$$;
create function stroked_community.clash(n stroked_community.bike_nights,p_start date) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('date',d,'title',o.title) from stroked_community.night_dates(n,p_start) d join stroked_community.bike_nights o on o.id<>n.id and o.status in ('offered','approved')
 and o.province=n.province and stroked_community.town_key(o.town)=stroked_community.town_key(n.town) and stroked_community.uses(o,d) order by d limit 1$$;
create function stroked_community.suggest(n stroked_community.bike_nights) returns date language sql stable set search_path='' as $$
 select day from (select n.first_choice as day,0 as rank union all select n.backup,1 where n.backup is not null union all select n.first_choice+7*i,1+i from generate_series(1,26) i) c
 where day>=stroked_community.today() and (n.last_date is null or day<=n.last_date) and stroked_community.clash(n,day) is null order by rank limit 1$$;
create function stroked_community.next_night(n stroked_community.bike_nights) returns date language sql stable set search_path='' as $$
 select case when d<stroked_community.today() or (n.last_date is not null and d>n.last_date) then null else d end from (select case when n.weekly and n.booked_date<stroked_community.today() then n.booked_date+7*ceil((stroked_community.today()-n.booked_date)/7.0)::int else n.booked_date end d) x$$;
create function stroked_community.nice(d date) returns text language sql immutable set search_path='' as $$select to_char(d,'FMDay, FMMonth FMDD, YYYY')$$;
create function stroked_community.mail_night(n stroked_community.bike_nights,p_step text) returns void language plpgsql set search_path='' as $$declare subject text;body text;facts text;begin
 facts:=concat_ws(E'\n','Where: '||concat_ws(', ',n.title,n.address,n.town,n.province),'Start time: '||to_char(n.start_time,'FMHH12:MI am'),case when n.weekly then 'Every week'||coalesce(' until '||stroked_community.nice(n.last_date),'') end,'What riders will see: '||nullif(n.details,''));
 if p_step='received' then subject:='We got your bike night invite';body:='Thanks. You asked for '||stroked_community.nice(n.first_choice)||coalesce(', with '||stroked_community.nice(n.backup)||' as a backup','')||E'. Nothing shows to riders yet. We will email you once your night is booked.\n\n'||facts;
 elsif p_step='offered' then subject:='A new date for your bike night: '||stroked_community.nice(n.booked_date);body:='You asked for '||stroked_community.nice(n.first_choice)||'. That night is not open in '||n.town||', so we have held '||stroked_community.nice(n.booked_date)||E' for you.\n\nIt will not show to riders until you say yes. Sign in to answer: https://stroked.ca/?bikenights=1\n\n'||facts;
 elsif p_step='booked' then subject:='Your bike night is booked: '||stroked_community.nice(n.booked_date);body:='Date: '||stroked_community.nice(n.booked_date)||E'\n'||facts||E'\n\nBefore the night:\n- Set aside parking for motorcycles, away from the main entrance if you can.\n- Let your staff know, and plan for a busier evening.\n- Check whether your town needs a permit for music or a crowd outside.\n\nRiders can find it at https://stroked.ca/bike-nights';
 elsif p_step='declined' then subject:='About your bike night invite';body:='Thanks for offering to host. We were not able to list this one. Reply to this email if you would like to talk about it.';
 else subject:='Your bike night is cancelled';body:='Your bike night on '||stroked_community.nice(coalesce(n.booked_date,n.first_choice))||' is cancelled and no longer shows to riders.';end if;
 insert into stroked_alerts.outbox(user_id,kind,payload,dedupe_key) values(n.user_id,'bike_night',jsonb_build_object('subject',subject,'body',body||E'\n\nNeed to change or cancel? Reply to this email or write to info@stroked.ca.'),'bike-night:'||n.id||':'||p_step||':'||coalesce(n.booked_date::text,'')) on conflict(user_id,dedupe_key) where dedupe_key is not null do nothing;end$$;
create function public.stroked_live_v55_host_bike_night(p_night jsonb) returns uuid language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();n stroked_community.bike_nights;begin
 if p_night is null or jsonb_typeof(p_night)<>'object' or length(p_night::text)>4000 or jsonb_typeof(p_night->'weekly') is distinct from 'boolean' then raise exception 'Check the form and try again';end if;
 if not stroked_community.is_province(p_night->>'province') then raise exception 'Choose a province or territory';end if;
 perform 1 from auth.users where id=u for update;
 if (select count(*) from stroked_community.bike_nights where user_id=u and created_at>now()-interval '1 day')>=5 then raise exception 'You have sent several invites today. Please try again tomorrow';end if;
 n.first_choice:=(p_night->>'first')::date;n.backup:=nullif(p_night->>'backup','')::date;
 if n.first_choice is null or n.first_choice<stroked_community.today() or n.first_choice>stroked_community.today()+550 or n.backup<stroked_community.today() or n.backup>stroked_community.today()+550 then raise exception 'Choose dates in the next 18 months';end if;
 insert into stroked_community.bike_nights(user_id,title,town,province,address,details,photo_path,start_time,weekly,first_choice,backup,last_date) values(u,trim(p_night->>'title'),trim(p_night->>'town'),p_night->>'province',trim(p_night->>'address'),trim(coalesce(p_night->>'details','')),stroked_community.own_photo(p_night->>'photo_path',u),(p_night->>'time')::time,(p_night->>'weekly')::boolean,n.first_choice,n.backup,case when (p_night->>'weekly')::boolean then nullif(p_night->>'until','')::date end) returning * into n;
 perform stroked_community.mail_night(n,'received');return n.id;end$$;
create function public.stroked_live_v55_my_bike_nights() returns setof jsonb language plpgsql stable security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 return query select to_jsonb(n)-'user_id' from stroked_community.bike_nights n where user_id=u order by created_at desc limit 50;end$$;
create function public.stroked_live_v55_answer_bike_night_offer(p_id uuid,p_yes boolean) returns boolean language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();n stroked_community.bike_nights;begin
 if p_yes is null then raise exception 'Choose yes or no';end if;
 update stroked_community.bike_nights set status=case when p_yes then 'approved' else 'waiting' end,booked_date=case when p_yes then booked_date end where id=p_id and user_id=u and status='offered' and (not p_yes or booked_date>=stroked_community.today()) returning * into n;
 if not found then raise exception 'This offer is no longer open';end if;if p_yes then perform stroked_community.mail_night(n,'booked');end if;return true;end$$;
create function public.stroked_live_v55_cancel_bike_night(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();n stroked_community.bike_nights;begin
 update stroked_community.bike_nights set status='cancelled' where id=p_id and (user_id=u or stroked_live_v55.is_admin()) and status in ('waiting','offered','approved') returning * into n;
 if not found then raise exception 'Bike night not found';end if;perform stroked_community.mail_night(n,'cancelled');return true;end$$;
create function public.stroked_live_v55_admin_book_bike_night(p_id uuid,p_date date,p_allow_clash boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$declare n stroked_community.bike_nights;hit jsonb;agreed boolean;begin
 perform stroked_community.require_admin();perform pg_advisory_xact_lock(hashtext('stroked_bike_nights'));
 select * into n from stroked_community.bike_nights where id=p_id and status in ('waiting','offered') for update;if not found then raise exception 'This invite is no longer waiting';end if;
 if p_date is null or p_date<stroked_community.today() or p_date>n.last_date then raise exception 'Choose a date that works for this invite';end if;
 hit:=stroked_community.clash(n,p_date);if hit is not null and not coalesce(p_allow_clash,false) then return jsonb_build_object('booked',false,'clash',hit);end if;
 agreed:=p_date=n.first_choice or p_date is not distinct from n.backup;
 update stroked_community.bike_nights set booked_date=p_date,status=case when agreed then 'approved' else 'offered' end,reviewed_at=now() where id=n.id returning * into n;
 perform stroked_community.mail_night(n,case when agreed then 'booked' else 'offered' end);return jsonb_build_object('booked',agreed,'offered',not agreed);end$$;
create function public.stroked_live_v55_admin_decline_bike_night(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$declare n stroked_community.bike_nights;begin
 perform stroked_community.require_admin();update stroked_community.bike_nights set status='declined',reviewed_at=now() where id=p_id and status in ('waiting','offered') returning * into n;
 if not found then raise exception 'This invite is no longer waiting';end if;perform stroked_community.mail_night(n,'declined');return true;end$$;
-- Riders see totals only. "mine" is the signed-in rider's own answer.
create function public.stroked_live_v55_public_bike_nights() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',n.id,'title',n.title,'town',n.town,'province',n.province,'address',n.address,'details',n.details,'photo_path',n.photo_path,'time',to_char(n.start_time,'HH24:MI'),'weekly',n.weekly,'until',n.last_date,'next',d,
  'going',(select count(*) from stroked_community.bike_night_answers a where a.night_id=n.id and a.night_date=d and a.going),
  'mine',(select a.going from stroked_community.bike_night_answers a where a.night_id=n.id and a.night_date=d and a.user_id=auth.uid()))
 from stroked_community.bike_nights n cross join lateral stroked_community.next_night(n) d where n.status='approved' and d is not null and not exists(select 1 from stroked_live_v55.member_blocks b where b.user_id=n.user_id) order by d limit 1000$$;
create function public.stroked_live_v55_answer_bike_night(p_id uuid,p_date date,p_going boolean) returns boolean language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 if not exists(select 1 from stroked_community.bike_nights n where n.id=p_id and n.status='approved' and stroked_community.next_night(n)=p_date) then raise exception 'That bike night is not open for answers';end if;
 if p_going is null then delete from stroked_community.bike_night_answers where night_id=p_id and night_date=p_date and user_id=u;
 else insert into stroked_community.bike_night_answers(night_id,night_date,user_id,going) values(p_id,p_date,u,p_going) on conflict(night_id,night_date,user_id) do update set going=excluded.going,updated_at=now();end if;return true;end$$;
create function public.stroked_live_v55_admin_rider_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 perform stroked_community.require_admin();return jsonb_build_object(
 'items',coalesce((select jsonb_agg(to_jsonb(i)-'user_id' order by i.created_at) from stroked_community.items i where i.status='waiting'),'[]'),
 'bike_nights',coalesce((select jsonb_agg((to_jsonb(n)-'user_id')||jsonb_build_object('contact',u.email,'suggested',stroked_community.suggest(n),'clash',stroked_community.clash(n,n.first_choice)) order by n.created_at) from stroked_community.bike_nights n join auth.users u on u.id=n.user_id where n.status in ('waiting','offered')),'[]'));end$$;

-- 5. Stories, written and published by the administrator.
create function public.stroked_live_v55_admin_save_story(p_story jsonb) returns uuid language plpgsql security definer set search_path='' as $$declare u uuid;v uuid:=nullif(p_story->>'id','')::uuid;pub boolean;photo text;begin
 u:=stroked_community.require_admin();if length(p_story::text)>30000 or jsonb_typeof(p_story->'published') is distinct from 'boolean' then raise exception 'Check the story and try again';end if;
 pub:=(p_story->>'published')::boolean;photo:=nullif(p_story->>'photo_path','');
 if photo is not null and not exists(select 1 from storage.objects where bucket_id='stroked-rider-photos' and name=photo) then raise exception 'Choose an uploaded photo';end if;
 if v is null then insert into stroked_community.stories(slug,kind,title,intro,body,photo_path,event_id,published,published_at) values(p_story->>'slug',p_story->>'kind',trim(p_story->>'title'),trim(p_story->>'intro'),trim(p_story->>'body'),photo,nullif(p_story->>'event_id','')::uuid,pub,case when pub then now() end) returning id into v;
 else update stroked_community.stories set slug=p_story->>'slug',kind=p_story->>'kind',title=trim(p_story->>'title'),intro=trim(p_story->>'intro'),body=trim(p_story->>'body'),photo_path=photo,event_id=nullif(p_story->>'event_id','')::uuid,published=pub,published_at=case when pub then coalesce(published_at,now()) end,updated_at=now() where id=v;if not found then raise exception 'Story not found';end if;end if;return v;end$$;
create function public.stroked_live_v55_admin_stories() returns setof jsonb language plpgsql stable security definer set search_path='' as $$begin perform stroked_community.require_admin();return query select to_jsonb(s) from stroked_community.stories s order by updated_at desc limit 200;end$$;
create function public.stroked_live_v55_public_stories() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',slug,'kind',kind,'title',title,'intro',intro,'body',body,'photo_path',photo_path,'event_id',event_id,'published_at',published_at) from stroked_community.stories where published order by published_at desc limit 200$$;

-- 6. Newsletter. Members only, and only after they pick yes themselves.
create function public.stroked_live_v55_my_newsletter_choice() returns jsonb language plpgsql stable security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 return (select jsonb_build_object('monthly',monthly,'province',province) from stroked_community.newsletter_choices where user_id=u);end$$;
create function public.stroked_live_v55_save_newsletter_choice(p_monthly boolean,p_province text) returns boolean language plpgsql security definer set search_path='' as $$declare u uuid:=stroked_live_v55.verified_uid();begin
 if p_monthly is null then raise exception 'Choose yes or no';end if;if not stroked_community.is_province(p_province) then raise exception 'Choose a province or territory';end if;
 insert into stroked_community.newsletter_choices(user_id,monthly,province,consent_at) values(u,p_monthly,p_province,case when p_monthly then now() end)
 on conflict(user_id) do update set monthly=p_monthly,province=p_province,updated_at=now(),consent_at=case when p_monthly and not newsletter_choices.monthly then now() else newsletter_choices.consent_at end,unsubscribe_token=case when p_monthly and not newsletter_choices.monthly then gen_random_uuid() else newsletter_choices.unsubscribe_token end;return true;end$$;
create function public.stroked_unsubscribe_newsletter(p_token uuid) returns boolean language plpgsql security definer set search_path='' as $$begin update stroked_community.newsletter_choices set monthly=false,updated_at=now() where unsubscribe_token=p_token;return true;end$$;
create function stroked_community.newsletter_people() returns table(user_id uuid,province text) language sql stable set search_path='' as $$
 select c.user_id,c.province from stroked_community.newsletter_choices c join auth.users u on u.id=c.user_id where c.monthly and u.email_confirmed_at is not null and u.deleted_at is null and not exists(select 1 from stroked_live_v55.member_blocks b where b.user_id=c.user_id)$$;
create function stroked_community.issue(p_month date,p_province text) returns jsonb language sql stable set search_path='' as $$
 with span as(select p_month a,(p_month+interval '1 month')::date-1 z),
 rides as(select e.payload->>'date' d,e.payload->>'name' name,e.payload->>'city' city,e.id from public.stroked_v5_events e,span where e.status='approved' and e.payload->>'province'=p_province and coalesce(e.payload->>'status','Scheduled') not in ('Cancelled','Postponed') and e.payload->>'date'<=z::text and coalesce(nullif(e.payload->>'endDate',''),e.payload->>'date')>=a::text order by 1,2 limit 60),
 nights as(select n.*,first_day from stroked_community.bike_nights n,span cross join lateral(select min(d) first_day from generate_series(span.a,span.z,interval '1 day') g(x) cross join lateral(select x::date d) y where stroked_community.uses(n,d)) f where n.status='approved' and n.province=p_province and first_day is not null order by first_day limit 40)
 select jsonb_build_object('subject','What''s on in '||p_province||': '||to_char(p_month,'FMMonth YYYY'),'events',(select count(*) from rides),'body',
  coalesce((select string_agg(to_char(d::date,'FMDay, FMMonth FMDD')||': '||name||coalesce(', '||nullif(city,''),'')||E'\nhttps://stroked.ca/events/'||id||'/',E'\n\n' order by d,name) from rides),'It''s quiet in '||p_province||' this month. Know about something? Post it free at https://stroked.ca/')
  ||coalesce(E'\n\nBIKE NIGHTS\n\n'||(select string_agg(case when weekly then to_char(first_day,'FMDay')||'s' else to_char(first_day,'FMDay, FMMonth FMDD') end||', '||town||': '||title||', '||to_char(start_time,'FMHH12:MI am'),E'\n' order by first_day,town) from nights),'')
  ||E'\n\nCheck dates with the organizer before you travel. Ride on.\n\nStroked Motorsports Events, '||(select mailing_address from stroked_community.settings)||', info@stroked.ca')$$;
create function public.stroked_live_v55_admin_newsletter_preview(p_month date) returns jsonb language plpgsql stable security definer set search_path='' as $$declare m date:=date_trunc('month',p_month)::date;begin
 perform stroked_community.require_admin();return jsonb_build_object('month',m,'sent',exists(select 1 from stroked_community.newsletter_issues where month=m),'mailing_address',(select mailing_address from stroked_community.settings),
 'issues',coalesce((select jsonb_agg(stroked_community.issue(m,province)||jsonb_build_object('province',province,'recipients',n) order by province) from (select province,count(*) n from stroked_community.newsletter_people() group by province) x),'[]'));end$$;
create function public.stroked_live_v55_admin_save_mailing_address(p_address text) returns boolean language plpgsql security definer set search_path='' as $$begin
 perform stroked_community.require_admin();if length(trim(coalesce(p_address,''))) not between 10 and 200 or p_address ~ E'[\r\n]' then raise exception 'Enter a full mailing address on one line';end if;update stroked_community.settings set mailing_address=trim(p_address) where id;return true;end$$;
create function public.stroked_live_v55_admin_send_newsletter(p_month date) returns int language plpgsql security definer set search_path='' as $$declare u uuid;m date:=date_trunc('month',p_month)::date;total int;begin
 u:=stroked_community.require_admin();
 if (select mailing_address from stroked_community.settings)='' then raise exception 'Add your mailing address first. Every issue must show one';end if;
 if m is null or m<date_trunc('month',stroked_community.today())::date or m>(stroked_community.today()+31) then raise exception 'Choose this month or next month';end if;
 select count(*) into total from stroked_community.newsletter_people();if total=0 then raise exception 'Nobody has signed up yet';end if;
 -- The free email plan allows 100 a day, shared with RSVP and sign-in emails.
 if total>80 then raise exception 'More than 80 readers. The email plan needs a change before this can go out';end if;
 insert into stroked_community.newsletter_issues(month,queued_by,recipients) values(m,u,total) on conflict do nothing;if not found then raise exception 'That issue has already been sent';end if;
 insert into stroked_alerts.outbox(user_id,kind,payload,dedupe_key) select p.user_id,'newsletter',i.issue-'events','newsletter:'||m from stroked_community.newsletter_people() p join (select province,stroked_community.issue(m,province) issue from (select distinct province from stroked_community.newsletter_people()) d) i using(province) on conflict(user_id,dedupe_key) where dedupe_key is not null do nothing;
 return total;end$$;

-- 7. Use the email queue that already sends RSVP mail. Existing kinds keep their exact rules.
alter function stroked_alerts.eligible(stroked_alerts.outbox) rename to eligible_before_community;
create function stroked_alerts.eligible(o stroked_alerts.outbox) returns boolean language sql stable security definer set search_path='' as $$select case when o.kind in ('bike_night','newsletter') then
 exists(select 1 from auth.users u where u.id=o.user_id and u.email_confirmed_at is not null and u.deleted_at is null and not exists(select 1 from stroked_live_v55.member_blocks b where b.user_id=u.id))
 and (o.kind='bike_night' or exists(select 1 from stroked_community.newsletter_choices c where c.user_id=o.user_id and c.monthly and c.consent_at<=o.created_at)) else stroked_alerts.eligible_before_community(o) end$$;
do $$declare d text:=pg_get_functiondef('public.stroked_alert_worker_claim()'::regprocedure);a text:='where p.user_id=o.user_id) end)';begin
 if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'The email queue changed. Review this step';end if;
 execute replace(d,a,'where p.user_id=o.user_id) when o.kind=''newsletter'' then (select c.unsubscribe_token from stroked_community.newsletter_choices c where c.user_id=o.user_id) end)');end$$;

-- 8. Canada only: no new listing or change request can use United States. Existing rows are not touched.
create function stroked_community.canada_only() returns trigger language plpgsql set search_path='' as $$begin
 if new.payload->>'province'='United States' and (tg_op='INSERT' or old.payload->>'province' is distinct from 'United States') then raise exception 'Stroked lists events in Canada only';end if;return new;end$$;
create trigger stroked_canada_only before insert or update of payload on public.stroked_v5_events for each row execute function stroked_community.canada_only();
create trigger stroked_canada_only before insert or update of payload on public.stroked_v53_requests for each row execute function stroked_community.canada_only();

-- 9. Who may call what. Everything starts closed.
revoke all on all functions in schema stroked_community from public,anon,authenticated;
revoke all on function stroked_alerts.eligible(stroked_alerts.outbox) from public,anon,authenticated;
do $$declare f regprocedure;n text;begin
 for f,n in select p.oid::regprocedure,p.proname from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname in (
  'stroked_live_v55_submit_rider_item','stroked_live_v55_my_rider_items','stroked_live_v55_remove_rider_item','stroked_live_v55_host_bike_night','stroked_live_v55_my_bike_nights','stroked_live_v55_answer_bike_night_offer','stroked_live_v55_cancel_bike_night','stroked_live_v55_answer_bike_night','stroked_live_v55_my_newsletter_choice','stroked_live_v55_save_newsletter_choice',
  'stroked_live_v55_admin_review_rider_item','stroked_live_v55_admin_book_bike_night','stroked_live_v55_admin_decline_bike_night','stroked_live_v55_admin_rider_queue','stroked_live_v55_admin_save_story','stroked_live_v55_admin_stories','stroked_live_v55_admin_newsletter_preview','stroked_live_v55_admin_save_mailing_address','stroked_live_v55_admin_send_newsletter',
  'stroked_live_v55_public_rider_items','stroked_live_v55_public_bike_nights','stroked_live_v55_public_stories','stroked_unsubscribe_newsletter') loop
  execute format('revoke all on function %s from public,anon,authenticated',f);execute format('grant execute on function %s to authenticated',f);
  if n like 'stroked_live_v55_public_%' or n='stroked_unsubscribe_newsletter' then execute format('grant execute on function %s to anon',f);end if;
 end loop;end$$;
notify pgrst,'reload schema';
commit;
