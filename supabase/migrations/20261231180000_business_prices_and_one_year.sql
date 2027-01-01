-- New business advertising prices (CAD) with a one-year option, for production and testing.
-- NOT APPLIED until the owner approves going live.
-- A Stripe Payment Link charges a fixed amount, so changed packages lose their old link here.
-- Checkout for them stays closed until the new links are saved in the catalog.
begin;
set local search_path='';

update stroked_payments.catalog c
 set amount_cents=p.amount_cents,price_id='',payment_link_id='',payment_link=''
 from (values('business_card_3',6000),('business_card_6',10000),('featured_business_3',12000),('featured_business_6',20000)) p(sku,amount_cents)
 where c.sku=p.sku and c.amount_cents<>p.amount_cents;

insert into stroked_payments.catalog(environment,sku,label,kind,duration,unit,amount_cents)
select e.environment,p.* from stroked_payments.settings e cross join (values
 ('business_card_12','Business promotion card','business',12,'month',15000),
 ('featured_business_12','Featured business promotion','business',12,'month',30000)
)p(sku,label,kind,duration,unit,amount_cents)
on conflict (environment,sku) do nothing;

commit;
