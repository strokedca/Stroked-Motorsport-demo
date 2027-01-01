import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {runInNewContext} from 'node:vm';import {PGlite} from '@electric-sql/pglite';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
test('the price list on the site matches the database after the 2027 price change, and old links are cleared',async()=>{
 const sandbox={window:{}};runInNewContext(await read('../assets/stroked-pricing.js'),sandbox);
 const pg=new PGlite();
 try{
  const first=await read('../supabase/migrations/20261112011549_paid_promotions_and_stripe_receipts.sql');
  await pg.exec('create schema stroked_payments;create table stroked_payments.settings(environment text primary key,enabled boolean not null default false);insert into stroked_payments.settings values(\'production\',false),(\'testing\',false);');
  await pg.exec(first.slice(first.indexOf('create table stroked_payments.catalog('),first.indexOf('create table stroked_payments.bookings(')));
  await pg.exec("update stroked_payments.catalog set payment_link='https://buy.stripe.com/old_'||sku,payment_link_id='plink_'||sku");
  const change=await read('../supabase/migrations/20261231180000_business_prices_and_one_year.sql');await pg.exec(change);await pg.exec(change);
  const rows=(await pg.query("select * from stroked_payments.catalog where kind<>'tip'")).rows;
  for(const environment of ['production','testing'])for(const offer of sandbox.window.StrokedPricing.offers)offer.durations.forEach((n,i)=>{
   const row=rows.find(r=>r.environment===environment&&r.sku===offer.id+'_'+n);assert.ok(row,offer.id+'_'+n);
   assert.equal(row.amount_cents,offer.amounts[i],row.sku);assert.equal(row.duration,n);assert.equal(row.label,offer.name);
   const changed=offer.kind==='business'&&n!==1;assert.equal(row.payment_link==='',changed,row.sku+' keeps a link only if its price did not change');
  });
  assert.equal(rows.length,34);
  assert.equal((await pg.query('select bool_or(enabled) as open from stroked_payments.settings')).rows[0].open,false,'the price change does not open checkout');
 }finally{await pg.close();}
});
test('the refund promise shows beside the packages and in the business booking form',async()=>{
 const line="If we can't run your ad, you get a full refund.";
 assert.ok((await read('../index.html')).includes(line));
 assert.ok((await read('../assets/stroked-pricing.js')).includes('<p id="strokedBookingRefund">'+line.replace("'","\\'")+'</p>'));
});
