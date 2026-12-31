import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eventResponse, eventFileResponse} from '../lib/public-events.mjs';

const id='11111111-2222-4333-8444-555555555555', owner='aaaaaaaa-2222-4333-8444-555555555555';
const file='bbbbbbbb-2222-4333-8444-555555555555.jpg', photo='cccccccc-2222-4333-8444-555555555555.png';
const event={name:'Poker <Run>',date:'2099-01-30',city:'Inkerman',province:'New Brunswick',cover:'production/'+owner+'/'+file,photos:['production/'+owner+'/'+photo,'../secret.jpg',null]};
const fetcher=(payload,calls=[],status=200)=>async url=>{calls.push(url);return url.includes('/rpc/')?Response.json(payload?[{id,payload}]:[]):new Response('image-bytes',{status});};
const get=(name,payload,calls,status)=>eventFileResponse(new Request('https://stroked.ca/events/'+id+'/'+name),id,name,fetcher(payload,calls,status));

test('event page shows the approved poster and photos from this site',async()=>{
  const html=await (await eventResponse(new Request('https://stroked.ca/events/'+id+'/'),id,fetcher(event))).text();
  assert.ok(html.includes('<img src="/events/'+id+'/image-'+file+'" alt="Poker &lt;Run&gt; poster"'));
  assert.ok(html.includes('/image-'+photo));assert.ok(!html.includes('secret'));assert.ok(!html.includes(owner));
  const plain=await (await eventResponse(new Request('https://stroked.ca/events/'+id+'/'),id,fetcher({...event,cover:'',photos:undefined}))).text();
  assert.ok(!plain.includes('class="posters"'));
});

test('only images attached to an approved event are served',async()=>{
  const calls=[],ok=await get('image-'+file,event,calls);
  assert.equal(ok.status,200);assert.equal(ok.headers.get('content-type'),'image/jpeg');assert.equal(await ok.text(),'image-bytes');
  assert.ok(calls[1].endsWith('/stroked-event-images/'+event.cover));
  assert.equal((await get('image-'+photo,event)).headers.get('content-type'),'image/png');
  for(const [name,payload] of [['image-dddddddd-2222-4333-8444-555555555555.jpg',event],['image-'+file,null],['image-'+file,{...event,cover:''}],['image-..%2Fsecret.jpg',event]]){
    const seen=[];assert.equal((await get(name,payload,seen)).status,404);assert.equal(seen.length,1,'storage must not be contacted');
  }
  assert.equal((await get('image-'+file,event,[],400)).status,404);assert.equal((await get('image-'+file,event,[],500)).status,503);
  assert.equal((await get('calendar.ics',event)).headers.get('content-type'),'text/calendar; charset=utf-8');
});
