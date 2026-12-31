import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {Window} from 'happy-dom';

async function setup({admin=false,events=[]}={}){
  const w=new Window({url:'https://stroked.ca/',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
  w.document.write(await readFile(new URL('../index.html',import.meta.url),'utf8'));
  w.document.body.dataset.strokedAdvertising='paused';
  w.document.getElementById('strokedAccountRoot').innerHTML='<div id="sv5SignedIn"></div><div id="sv5Admin"></div>';
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const calls=[];let opened=0;
  const rpc=async(name,args)=>{calls.push({name,args});
    if(name==='check_promo'){if(String(args.p_code).trim().toUpperCase()!=='RIDEON3')throw Error('That promo code is not valid or has expired');return {code:'RIDEON3',sku:'featured_business_3',label:'Featured business promotion',kind:'business',duration:3,unit:'month'};}
    if(name==='redeem_promo')return {order_id:'b1'};
    if(name==='admin_promo_codes')return [{code:'RIDEON3',sku:'featured_business_3',label:'Featured business promotion',duration:3,unit:'month',max_uses:2,used:1,expires_on:null,active:true,note:'For Sue'}];
    if(name==='save_promo_code')return {code:args.p_code};
    return [];};
  const account={is_admin:admin};
  w.eval(await readFile(new URL('../assets/stroked-pricing.js',import.meta.url),'utf8'));
  const tools=w.StrokedPricing.mount({rpc,config:{testing:false},openAccount(){opened++;},getAccount:()=>account,getMyEvents:()=>events,promotions:{prepareBooking(){}}});
  const tick=()=>new Promise(r=>setTimeout(r,0));
  return {w,tools,calls,tick,$:id=>w.document.getElementById(id),opened:()=>opened,account};
}

test('a member redeems a promo code while paid sales stay paused, with no checkout',async()=>{
  const {w,tools,calls,tick,$}=await setup();
  try{
    assert.equal(w.document.body.dataset.strokedAdvertising,'paused');
    assert.equal(w.document.querySelectorAll('[data-offer]').length,0,'price cards stay hidden');
    assert.ok($('strokedPromoCodeSection'),'the promo code section is on the Promote page');
    tools.setAccount({is_admin:false},true);
    $('strokedPromoCodeOpen').click();assert.equal($('strokedPromoDialog').open,true);
    const check=$('strokedPromoCheckForm');
    check.elements.namedItem('code').value='nope';check.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();await tick();
    assert.match($('strokedPromoSummary').textContent,/not valid/);assert.equal($('strokedPromoForm').hidden,true);
    check.elements.namedItem('code').value=' rideon3 ';check.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();await tick();
    assert.match($('strokedPromoSummary').textContent,/Featured business promotion · 3 calendar months · Free/);
    const form=$('strokedPromoForm');assert.equal(form.hidden,false);assert.equal($('strokedPromoEventLabel').hidden,true);
    form.elements.namedItem('title').value="Sue's Garage";form.elements.namedItem('website').value='https://sues.example';
    form.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();await tick();await tick();
    const redeem=calls.find(c=>c.name==='redeem_promo');assert.ok(redeem);assert.equal(redeem.args.p_code,'RIDEON3');assert.equal(redeem.args.p_details.title,"Sue's Garage");
    assert.equal(calls.some(c=>/create_booking|checkout/.test(c.name)),false,'no paid booking or checkout is created');
    assert.match($('strokedPromoStatus').textContent,/Promo code redeemed/);
  }finally{w.happyDOM.abort();}
});

test('signed-out visitors are sent to sign in before redeeming',async()=>{
  const {w,$,opened}=await setup();
  try{$('strokedPromoCodeOpen').click();assert.equal($('strokedPromoDialog').open,false);assert.equal(opened(),1);}finally{w.happyDOM.abort();}
});

test('administrators manage promo codes and see redeemed bookings as free',async()=>{
  const {w,tools,calls,tick,$}=await setup({admin:true});
  try{
    tools.setAccount({is_admin:true},true);assert.equal($('strokedAdminPromoCodes').hidden,false);
    const skus=[...$('strokedPromoCodeForm').elements.namedItem('sku').options].map(o=>o.value);assert.ok(skus.includes('featured_business_3'));assert.ok(!skus.some(s=>s.startsWith('site_support')));
    await tools.refresh();await tick();
    assert.match($('strokedPromoCodeList').textContent,/RIDEON3/);assert.match($('strokedPromoCodeList').textContent,/Used 1 of 2/);
    const f=$('strokedPromoCodeForm');f.elements.namedItem('code').value='CLUBS2027';f.elements.namedItem('sku').value='featured_business_3';f.elements.namedItem('max_uses').value='5';
    f.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();await tick();
    const save=calls.find(c=>c.name==='save_promo_code');assert.deepEqual({...save.args},{p_code:'CLUBS2027',p_sku:'featured_business_3',p_max_uses:5,p_expires_on:null,p_active:true,p_note:''});
  }finally{w.happyDOM.abort();}
});

test('the promo code migration keeps codes away from anonymous visitors and works while sales are paused',async()=>{
  const sql=await readFile(new URL('../supabase/migrations/20261130120000_promo_codes.sql',import.meta.url),'utf8');
  assert.match(sql,/revoke all on stroked_payments\.promo_codes from public,anon,authenticated/);
  assert.match(sql,/from public,anon'/);
  assert.doesNotMatch(sql.slice(sql.indexOf('create function stroked_payments.redeem_promo')),/settings where environment=p_env and enabled/,'redeeming does not require paid sales to be open');
  assert.match(sql,/amount_cents,payment_status,status,paid_at,promo_code\)\n values\(.*,0,'paid','awaiting_publication',now\(\),k\.code\)/);
});

test('promo codes sit in the admin Payments & promo codes tab',async()=>{
  const live=await readFile(new URL('../assets/stroked-live.js',import.meta.url),'utf8');
  assert.match(live,/\['Payments','Payments & promo codes'\]/);
  assert.match(live,/el\('sv58Payments'\)\.append\(el\('strokedAdminPromoCodes'\)\)/);
});
