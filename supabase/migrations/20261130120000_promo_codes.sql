-- Promo codes: administrators create reusable codes that grant one promotion package free of charge.
-- A redeemed code creates a booking that is already settled (amount 0, no Stripe session) and waits for
-- administrator review and publication through the existing fulfill_booking flow.
-- Codes work while paid sales are paused (settings.enabled = false). Nothing here changes Stripe checkout.
begin;
set local search_path='';

create table stroked_payments.promo_codes(
 environment text not null references stroked_payments.settings,
 code text not null check(code ~ '^[A-Z0-9][A-Z0-9-]{2,30}[A-Z0-9]$'),
 sku text not null,
 max_uses integer not null default 1 check(max_uses between 1 and 1000),
 used integer not null default 0 check(used>=0),
 expires_on date,
 active boolean not null default true,
 note text not null default '' check(length(note)<=200),
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(environment,code),
 foreign key(environment,sku) references stroked_payments.catalog(environment,sku)
);
alter table stroked_payments.promo_codes enable row level security;
revoke all on stroked_payments.promo_codes from public,anon,authenticated;
grant all on stroked_payments.promo_codes to service_role;

alter table stroked_payments.bookings add column promo_code text;
create index payment_bookings_promo on stroked_payments.bookings(environment,promo_code) where promo_code is not null;

-- Look up a code before redeeming, so the visitor can see what it gives.
create function stroked_payments.check_promo(p_env text,p_code text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=stroked_payments.require_user();k stroked_payments.promo_codes%rowtype;c stroked_payments.catalog%rowtype;v_code text:=upper(trim(coalesce(p_code,'')));
begin
 select * into k from stroked_payments.promo_codes where environment=p_env and promo_codes.code=v_code;
 if not found or not k.active or k.used>=k.max_uses or (k.expires_on is not null and k.expires_on<(now() at time zone 'America/Halifax')::date) then raise exception 'That promo code is not valid or has expired';end if;
 if exists(select 1 from stroked_payments.bookings b where b.environment=p_env and b.promo_code=k.code and b.user_id=u) then raise exception 'You have already used this promo code';end if;
 select * into c from stroked_payments.catalog where environment=p_env and sku=k.sku;
 return jsonb_build_object('code',k.code,'sku',c.sku,'label',c.label,'kind',c.kind,'duration',c.duration,'unit',c.unit);
end $$;

create function stroked_payments.redeem_promo(p_env text,p_code text,p_details jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=stroked_payments.require_user();k stroked_payments.promo_codes%rowtype;c stroked_payments.catalog%rowtype;b stroked_payments.bookings%rowtype;e uuid;title text;start_day date;v_code text:=upper(trim(coalesce(p_code,'')));
begin
 if stroked_promotions.is_admin(p_env) then raise exception 'Use Add promotion: administrator promotions are free';end if;
 select * into k from stroked_payments.promo_codes where environment=p_env and promo_codes.code=v_code for update;
 if not found or not k.active or k.used>=k.max_uses or (k.expires_on is not null and k.expires_on<(now() at time zone 'America/Halifax')::date) then raise exception 'That promo code is not valid or has expired';end if;
 if exists(select 1 from stroked_payments.bookings x where x.environment=p_env and x.promo_code=k.code and x.user_id=u) then raise exception 'You have already used this promo code';end if;
 select * into c from stroked_payments.catalog where environment=p_env and sku=k.sku;
 if not found or c.kind='tip' then raise exception 'That promo code is not valid or has expired';end if;
 if jsonb_typeof(p_details)<>'object' or length(p_details::text)>5000 then raise exception 'Invalid booking details';end if;
 title:=left(trim(coalesce(p_details->>'title','')),100);if length(title)<3 then raise exception 'Enter the promotion or business name';end if;
 if coalesce(p_details->>'start_date','')!~'^\d{4}-\d{2}-\d{2}$' then raise exception 'Choose a valid start date';end if;
 start_day:=(p_details->>'start_date')::date;if start_day<(now() at time zone 'America/Halifax')::date or start_day>current_date+366 then raise exception 'Choose a start date within the coming year';end if;
 if coalesce(p_details->>'website','')<>'' and (p_details->>'website')!~'^https://[^[:space:]]+$' then raise exception 'Use a secure https website';end if;
 if c.kind='event' then
  e:=nullif(p_details->>'event_id','')::uuid;
  if p_env='production' then
   if not exists(select 1 from public.stroked_v5_events where id=e and created_by=u and status='approved') then raise exception 'Choose one of your approved events';end if;
  else
   if not exists(select 1 from stroked_v55_testing.events where id=e and created_by=u and status='approved') then raise exception 'Choose one of your approved events';end if;
  end if;
 end if;
 if (select count(*) from stroked_payments.bookings where user_id=u and created_at>now()-interval '1 hour')>=20 then raise exception 'Too many recent bookings. Try again later.';end if;
 insert into stroked_payments.bookings(environment,sku,user_id,event_id,title,website,notes,preferred_start,amount_cents,payment_status,status,paid_at,promo_code)
 values(p_env,c.sku,u,e,title,left(trim(coalesce(p_details->>'website','')),500),left(trim(coalesce(p_details->>'notes','')),1000),start_day,0,'paid','awaiting_publication',now(),k.code) returning * into b;
 update stroked_payments.promo_codes set used=used+1 where environment=p_env and promo_codes.code=k.code;
 return jsonb_build_object('order_id',b.id,'label',c.label,'duration',c.duration,'unit',c.unit);
end $$;

create function stroked_payments.list_promo_codes(p_env text) returns setof jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform stroked_promotions.require_admin(p_env);
 return query select jsonb_build_object('code',k.code,'sku',k.sku,'label',c.label,'duration',c.duration,'unit',c.unit,'max_uses',k.max_uses,'used',k.used,'expires_on',k.expires_on,'active',k.active,'note',k.note,'created_at',k.created_at)
 from stroked_payments.promo_codes k join stroked_payments.catalog c on(c.environment,c.sku)=(k.environment,k.sku) where k.environment=p_env order by k.created_at desc limit 200;
end $$;

create function stroked_payments.save_promo_code(p_env text,p_code text,p_sku text,p_max_uses integer,p_expires_on date,p_active boolean,p_note text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=stroked_promotions.require_admin(p_env);v_code text:=upper(trim(coalesce(p_code,'')));c stroked_payments.catalog%rowtype;
begin
 if v_code!~'^[A-Z0-9][A-Z0-9-]{2,30}[A-Z0-9]$' then raise exception 'Use 4 to 32 letters, numbers or dashes for the code';end if;
 select * into c from stroked_payments.catalog where environment=p_env and sku=p_sku;
 if not found or c.kind='tip' then raise exception 'Choose a promotion package';end if;
 if coalesce(p_max_uses,0) not between 1 and 1000 then raise exception 'Uses must be between 1 and 1000';end if;
 insert into stroked_payments.promo_codes(environment,code,sku,max_uses,expires_on,active,note,created_by)
 values(p_env,v_code,c.sku,p_max_uses,p_expires_on,coalesce(p_active,true),left(trim(coalesce(p_note,'')),200),u)
 on conflict(environment,code) do update set sku=excluded.sku,max_uses=greatest(excluded.max_uses,stroked_payments.promo_codes.used),expires_on=excluded.expires_on,active=excluded.active,note=excluded.note;
 return jsonb_build_object('code',v_code);
end $$;

-- Bookings now say when a promo code paid for them.
create or replace function stroked_payments.list_bookings(p_env text,p_admin boolean default false) returns setof jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=stroked_payments.require_user();begin
 if p_admin and not stroked_promotions.is_admin(p_env) then raise exception 'Administrator only' using errcode='42501';end if;
 return query select jsonb_build_object('id',b.id,'sku',b.sku,'title',b.title,'event_id',b.event_id,'website',b.website,'notes',b.notes,'preferred_start',b.preferred_start,'amount_cents',b.amount_cents,'payment_status',b.payment_status,'status',b.status,'promotion_id',b.promotion_id,'starts_on',b.starts_on,'ends_on',b.ends_on,'duration',c.duration,'unit',c.unit,'promo_code',b.promo_code,'contact_email',case when p_admin then a.email else null end,'checkout_url',case when s.enabled and c.payment_link<>'' and b.payment_status in ('unpaid','failed') then c.payment_link||'?client_reference_id='||b.id::text else null end)
 from stroked_payments.bookings b join stroked_payments.catalog c on(c.environment,c.sku)=(b.environment,b.sku) join stroked_payments.settings s on s.environment=b.environment left join auth.users a on a.id=b.user_id where b.environment=p_env and(p_admin or b.user_id=u) order by b.created_at desc limit 250;
 if p_admin then return query select jsonb_build_object('id',r.session_id,'sku',r.sku,'title','Payment requires review in Stripe','notes','Stripe session: '||r.session_id,'amount_cents',r.amount_cents,'payment_status','review','status','payment_review') from stroked_payments.receipts r join stroked_payments.catalog c on(c.environment,c.sku)=(r.environment,r.sku) where r.environment=p_env and r.status='review' order by r.created_at desc limit 100;end if;
end $$;

revoke all on function stroked_payments.check_promo(text,text),stroked_payments.redeem_promo(text,text,jsonb),stroked_payments.list_promo_codes(text),stroked_payments.save_promo_code(text,text,text,integer,date,boolean,text) from public,anon;
grant execute on function stroked_payments.check_promo(text,text),stroked_payments.redeem_promo(text,text,jsonb),stroked_payments.list_promo_codes(text),stroked_payments.save_promo_code(text,text,text,integer,date,boolean,text) to authenticated;

do $$declare env text;prefix text;begin
 foreach env in array array['production','testing'] loop prefix:=case when env='production' then 'stroked_live_v55_' else 'stroked_v55_' end;
 execute format('create function public.%I(p_code text) returns jsonb language sql stable security invoker set search_path='''' as $f$select stroked_payments.check_promo(%L,p_code)$f$',prefix||'check_promo',env);
 execute format('create function public.%I(p_code text,p_details jsonb) returns jsonb language sql security invoker set search_path='''' as $f$select stroked_payments.redeem_promo(%L,p_code,p_details)$f$',prefix||'redeem_promo',env);
 execute format('create function public.%I() returns setof jsonb language sql stable security invoker set search_path='''' as $f$select * from stroked_payments.list_promo_codes(%L)$f$',prefix||'admin_promo_codes',env);
 execute format('create function public.%I(p_code text,p_sku text,p_max_uses integer,p_expires_on date,p_active boolean,p_note text) returns jsonb language sql security invoker set search_path='''' as $f$select stroked_payments.save_promo_code(%L,p_code,p_sku,p_max_uses,p_expires_on,p_active,p_note)$f$',prefix||'save_promo_code',env);
 execute format('revoke all on function public.%I(text),public.%I(text,jsonb),public.%I(),public.%I(text,text,integer,date,boolean,text) from public,anon',prefix||'check_promo',prefix||'redeem_promo',prefix||'admin_promo_codes',prefix||'save_promo_code');
 execute format('grant execute on function public.%I(text),public.%I(text,jsonb),public.%I(),public.%I(text,text,integer,date,boolean,text) to authenticated',prefix||'check_promo',prefix||'redeem_promo',prefix||'admin_promo_codes',prefix||'save_promo_code');
 end loop;
end $$;
commit;
