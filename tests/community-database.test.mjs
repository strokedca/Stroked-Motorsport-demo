import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';import {emailContent} from '../supabase/functions/stroked-email-alerts/handler.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
test('proposed rider features: approval first, private data, scheduling, consent and existing email rules',async()=>{const pg=new PGlite();try{
 await pg.exec(await read('./fixtures/live-v54-schema.sql'));
 await pg.exec("alter table auth.users add column email text;alter table auth.users add column deleted_at timestamptz;create schema extensions;create function extensions.gen_random_bytes(n integer) returns bytea language sql as $$select decode(repeat('ab',n),'hex')$$;create schema vault;create table vault.secrets(name text,decrypted_secret text);create view vault.decrypted_secrets as select * from vault.secrets;create function vault.create_secret(s text,n text) returns void language sql as $$insert into vault.secrets values(n,s)$$;");
 await pg.exec("create schema if not exists storage;create table if not exists storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table if not exists storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated;grant select,insert on storage.objects to anon,authenticated;");
 for(const f of ['20261111_v55_testing.sql','20261111205005_v55_production.sql','20261118010000_rsvp_email_alerts.sql'])await pg.exec(await read('../supabase/migrations/'+f));
 await pg.exec('create table stroked_live_v55.member_blocks(user_id uuid primary key)');
 for(const f of ['follows_and_discovery_emails.sql','alert_region_aliases.sql','member_announcements.sql'])await pg.exec(await read('../supabase/fixes/'+f));
 const before=(await pg.query('select count(*)::int n from public.stroked_v5_events')).rows[0].n;
 await pg.exec(await read('../supabase/proposed/rider_community.sql'));
 assert.equal((await pg.query('select count(*)::int n from public.stroked_v5_events')).rows[0].n,before);
 const id=n=>'12345678-0000-4000-8000-'+String(n).padStart(12,'0');
 for(const n of [1,2,3,4,5])await pg.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,$3)',[id(n),'m'+n+'@example.test',n===5?null:new Date()]);
 await pg.query('insert into public.event_admins(user_id) values($1)',[id(1)]);
 const root=()=>pg.exec('reset role');
 const actor=async n=>{await root();await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[n?id(n):'']);await pg.exec('set role '+(n?'authenticated':'anon'));};
 const call=async(name,args=[])=>(await pg.query('select public.stroked_live_v55_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args)).rows.map(r=>r.value);
 const one=async(...a)=>(await call(...a))[0];
 const day=n=>{const d=new Date();d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};

 // Tables are closed to everyone, and visitors can only call the public lists.
 for(const who of [null,2]){await actor(who);for(const t of ['items','bike_nights','newsletter_choices','stories','settings'])await assert.rejects(()=>pg.query('select * from stroked_community.'+t),/permission denied/);}
 await actor(null);for(const f of ['public_rider_items','public_bike_nights','public_stories'])assert.deepEqual(await call(f),[]);
 await assert.rejects(()=>call('submit_rider_item',[{}]),/permission denied/);await assert.rejects(()=>call('admin_rider_queue'),/permission denied/);
 await actor(2);for(const [f,a] of [['admin_rider_queue',[]],['admin_review_rider_item',[id(9),'approved']],['admin_book_bike_night',[id(9),day(9)]],['admin_decline_bike_night',[id(9)]],['admin_save_story',[{published:true}]],['admin_stories',[]],['admin_newsletter_preview',[day(0)]],['admin_send_newsletter',[day(0)]],['admin_save_mailing_address',['1 Somewhere Street, Town']]])await assert.rejects(()=>call(f,a),/Administrator only/,f);

 // Photos: own folder only, private until approved.
 const path=`riders/${id(2)}/${id(77)}.jpg`,put=(name)=>pg.query("insert into storage.objects(bucket_id,name) values('stroked-rider-photos',$1)",[name]);
 await put(path);await assert.rejects(()=>put(`riders/${id(3)}/${id(78)}.jpg`),/row-level security/);await assert.rejects(()=>put(`riders/${id(2)}/${id(78)}.svg`),/row-level security/);
 const item={kind:'photo',title:'Test ride',town:'Halifax',province:'Nova Scotia',photo_path:path},photo=await one('submit_rider_item',[item]);
 await assert.rejects(()=>call('submit_rider_item',[{...item,province:'United States'}]),/province/);await assert.rejects(()=>call('submit_rider_item',[{...item,photo_path:null}]),/check constraint/);
 await actor(3);await assert.rejects(()=>call('submit_rider_item',[item]),/photo you uploaded/);
 const seen=async()=>(await pg.query("select name from storage.objects where bucket_id='stroked-rider-photos'")).rows.length;
 assert.equal(await seen(),0);await actor(null);assert.equal(await seen(),0);assert.deepEqual(await call('public_rider_items'),[]);
 await actor(5);await assert.rejects(()=>call('submit_rider_item',[item]),/verified email/);
 await actor(1);assert.equal((await one('admin_rider_queue')).items.length,1);assert.equal(await seen(),1);await call('admin_review_rider_item',[photo,'approved']);
 await actor(null);assert.equal(await seen(),1);const shown=(await call('public_rider_items'))[0];assert.equal(shown.title,'Test ride');assert.doesNotMatch(JSON.stringify(Object.keys(shown)),/user|email/);
 await actor(3);assert.equal(await one('remove_rider_item',[photo]),false,'only the sender can remove it');await actor(2);assert.equal(await one('remove_rider_item',[photo]),true);await actor(null);assert.equal(await seen(),0);
 await actor(1);assert.equal(await one('admin_review_rider_item',[photo,'approved']),false,'a removed photo cannot come back');
 await actor(3);for(let i=0;i<10;i++)await call('submit_rider_item',[{kind:'stop',title:'Stop '+i,province:'PEI'}]);await assert.rejects(()=>call('submit_rider_item',[{kind:'stop',title:'More',province:'PEI'}]),/a lot today/);

 // Bike nights: same town and date clash, moved dates wait for a yes.
 const night=(o={})=>({title:'Test Diner',town:'Québec City',province:'Quebec',address:'1 Main Street',time:'18:30',weekly:false,first:day(20),...o});
 await actor(2);await assert.rejects(()=>call('host_bike_night',[night({first:day(-2)})]),/next 18 months/);const a=await one('host_bike_night',[night()]);
 await actor(3);const b=await one('host_bike_night',[night({title:'Second Diner',town:'quebec city '})]);
 await actor(1);assert.deepEqual(await one('admin_book_bike_night',[a,day(20)]),{booked:true,offered:false});
 const waiting=(await one('admin_rider_queue')).bike_nights.find(n=>n.id===b);assert.equal(waiting.suggested,day(27));assert.equal(waiting.clash.title,'Test Diner');assert.equal(waiting.contact,'m3@example.test');
 assert.equal((await one('admin_book_bike_night',[b,day(20)])).clash.title,'Test Diner');assert.deepEqual(await one('admin_book_bike_night',[b,day(27)]),{booked:false,offered:true});
 await actor(null);let list=await call('public_bike_nights');assert.equal(list.length,1);assert.doesNotMatch(JSON.stringify(list),/example\.test|user_id/);
 await actor(2);await assert.rejects(()=>call('answer_bike_night_offer',[b,true]),/no longer open/);await actor(3);await call('answer_bike_night_offer',[b,true]);assert.equal((await call('public_bike_nights')).length,2);
 await call('answer_bike_night',[a,day(20),true]);await assert.rejects(()=>call('answer_bike_night',[a,day(21),true]),/not open/);
 await actor(2);list=await call('public_bike_nights');assert.deepEqual([list[0].going,list[0].mine],[1,null]);await assert.rejects(()=>call('cancel_bike_night',[b]),/not found/);
 const w=await one('host_bike_night',[night({weekly:true,town:'Moncton',province:'New Brunswick',first:day(3),until:day(40)})]);await actor(1);await call('admin_book_bike_night',[w,day(3)]);
 await actor(3);const v=await one('host_bike_night',[night({town:'Moncton',province:'New Brunswick',first:day(17)})]);await actor(1);assert.equal((await one('admin_rider_queue')).bike_nights.find(n=>n.id===v).suggested,day(45),'the next open week after a weekly run');
 await call('admin_decline_bike_night',[v]);

 // Stories stay hidden until published.
 const story={slug:'test-club',kind:'Club profile',title:'Test club',intro:'A test story',body:'Long enough body for a test story.',published:false},s=await one('admin_save_story',[story]);
 await actor(null);assert.deepEqual(await call('public_stories'),[]);await actor(1);await call('admin_save_story',[{...story,id:s,published:true}]);await actor(null);assert.equal((await call('public_stories')).length,1);

 // Newsletter: no choice means no mail; address needed; one issue a month; unsubscribe wins.
 await actor(2);assert.equal(await one('my_newsletter_choice'),null);await assert.rejects(()=>call('save_newsletter_choice',[null,'PEI']),/yes or no/);await call('save_newsletter_choice',[true,'New Brunswick']);await actor(3);await call('save_newsletter_choice',[false,'PEI']);await actor(4);await call('save_newsletter_choice',[true,'Ontario']);
 await actor(1);await assert.rejects(()=>call('admin_send_newsletter',[day(0)]),/mailing address/);await call('admin_save_mailing_address',['Box 1, Testtown PE']);
 const preview=await one('admin_newsletter_preview',[day(0)]);assert.deepEqual(preview.issues.map(i=>[i.province,i.recipients]),[['New Brunswick',1],['Ontario',1]]);assert.match(preview.issues[1].body,/quiet in Ontario[\s\S]*Box 1, Testtown PE/);
 const later=await one('admin_newsletter_preview',[day(20)]);assert.match(later.issues.map(i=>i.body).join(),/BIKE NIGHTS[\s\S]*Moncton: Test Diner/);
 assert.equal(await one('admin_send_newsletter',[day(0)]),2);await assert.rejects(()=>call('admin_send_newsletter',[day(0)]),/already been sent/);
 await root();const token=(await pg.query('select unsubscribe_token t from stroked_community.newsletter_choices where user_id=$1',[id(4)])).rows[0].t;await actor(null);await pg.query('select public.stroked_unsubscribe_newsletter($1)',[token]);
 await root();const jobs=[];for(let i=0;i<4;i++)jobs.push(...(await pg.query('select public.stroked_alert_worker_claim() j')).rows.map(r=>r.j));
 const news=jobs.filter(j=>j.kind==='newsletter');assert.deepEqual(news.map(j=>j.email),['m2@example.test']);assert.ok(news[0].unsubscribe_token);assert.match(emailContent(news[0]).text,new RegExp('Box 1, Testtown PE[\\s\\S]*unsubscribe.html#newsletter='+news[0].unsubscribe_token));
 const mails=jobs.filter(j=>j.kind==='bike_night');assert.ok(mails.every(j=>j.unsubscribe_token===null));const subjects=mails.filter(j=>j.email==='m3@example.test').map(j=>j.payload.subject).join('|');assert.match(subjects,/We got your/);assert.match(subjects,/A new date/);assert.match(subjects,/is booked/);assert.match(subjects,/About your/);
 assert.match(mails.find(j=>/new date/.test(j.payload.subject)).payload.body,/not open in quebec city[\s\S]*6:30 pm/);

 // Blocking a member hides their content. New US listings are refused.
 await pg.query('insert into stroked_live_v55.member_blocks values($1)',[id(3)]);await actor(null);assert.ok(!(await call('public_bike_nights')).some(n=>n.id===b));
 await root();await assert.rejects(()=>pg.query("insert into public.stroked_v5_events(id,payload,status) values($1,$2,'pending')",[id(50),{name:'x',province:'United States'}]),/Canada only/);
 }finally{await pg.close();}});
