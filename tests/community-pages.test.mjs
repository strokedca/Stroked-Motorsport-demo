import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {communityResponse,communityRoutes,provinces,nextBikeNight} from '../lib/community-pages.mjs';
import {buildSite} from '../scripts/build-site.mjs';

const now = new Date('2026-12-28T15:00:00Z'), host = 'https://branch.stroked-motorsport-demo.pages.dev';
const id = n => 'a1000000-0000-4000-8000-00000000000'+n;
const rows = [
  {id:id(1),payload:{name:'<img src=x onerror=alert(1)>',club:'Fictional <b>Club</b>',city:'Halifax',province:'Nova Scotia',date:'2027-01-09',categories:['Motorcycles']}},
  {id:id(2),payload:{name:'Old ride',club:'Past Club',city:'Truro',province:'Nova Scotia',date:'2026-12-01',categories:['Motorcycles']}},
  {id:id(3),payload:{name:'Border ride',club:'Other Club',city:'Bangor',province:'United States',date:'2027-01-10',categories:['Motorcycles']}},
  {id:id(4),payload:{name:'Fundy meet',club:'Coast Club',city:'Moncton',province:'New Brunswick',date:'2027-06-10',categories:['Motorcycles']}}
];
const fetcher = async url => Response.json(String(url).endsWith('public_events') ? rows : []);
const get = (path, base = host) => communityResponse(new Request(base+path),{fetcher,now});

test('every rider page has a hosting route', async () => {
  for (const route of communityRoutes) {
    const file = ['/provinces','/stories'].includes(route) ? route+'/[[path]]' : route;
    const {onRequestGet} = await import(new URL('../functions'+file+'.js',import.meta.url));
    assert.equal((await onRequestGet({request:new Request('https://stroked.ca'+route)})).status,404,route);
  }
});
test('rider preview pages are unavailable on every public address', async () => {
  for (const base of ['https://stroked.ca','https://www.stroked.ca','https://stroked-motorsport-demo.pages.dev','https://stroked-motorsport-demo.pages.dev.example.com'])
    for (const path of [...communityRoutes,'/provinces/ontario','/stories/club-profile']) assert.equal((await get(path,base)).status,404,base+path);
});
test('every preview page loads, is hidden from search and never mentions the guide book', async () => {
  for (const path of [...communityRoutes,...provinces.map(p => '/provinces/'+p.slug),'/stories/club-profile','/stories/rider-of-the-month','/stories/rally-recap']) {
    const response = await get(path), html = await response.text();
    assert.equal(response.status,200,path); assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
    assert.doesNotMatch(html,/guide ?book|United States/i,path); assert.match(html,/class="preview-bar"/);
  }
  assert.equal((await get('/provinces/maine')).status,404); assert.equal((await get('/photos/extra')).status,404);
});
test('province pages show only that province, skip past events and escape listing text', async () => {
  const html = await (await get('/provinces/nova-scotia')).text();
  assert.match(html,/&lt;img src=x/); assert.doesNotMatch(html,/<img src=x|Old ride|Past Club|Border ride|Fundy meet/); assert.match(html,/1 event coming up/);
  assert.match(await (await get('/provinces/nunavut')).text(),/Yours could be the first/);
  assert.match(await (await get('/newsletter?province=Nova+Scotia')).text(),/January 2027/);
  assert.match(await (await get('/make-a-day')).text(),/Fundy meet/);
});
test('the newsletter answer is required and never chosen in advance', async () => {
  const html = await (await get('/newsletter')).text(), radios = html.match(/<input type="radio"[^>]*>/g);
  assert.equal(radios.length,2);
  for (const radio of radios) { assert.match(radio,/required/); assert.doesNotMatch(radio,/checked/); }
});
test('bike nights give the next date inside their season', () => {
  assert.equal(nextBikeNight('Thursday','May to September',now),'2027-05-06');
  assert.equal(nextBikeNight('Thursday','May to September',new Date('2027-07-01T15:00:00Z')),'2027-07-01');
});
test('published stories replace the samples and their text is always escaped', async () => {
  const story = {slug:'coast-club',kind:'Club profile',title:'The <b>Coast</b> Club',intro:'Who they are',body:'First line\n\n# A <i>heading</i>\n<script>alert(1)</script>',photo_path:null,event_id:id(4)};
  const real = async url => Response.json(String(url).endsWith('public_stories') ? [story] : rows), read = async path => communityResponse(new Request(host+path),{fetcher:real,now});
  const index = await (await read('/stories')).text(); assert.match(index,/&lt;b&gt;Coast/); assert.doesNotMatch(index,/your club here/);
  const page = await (await read('/stories/coast-club')).text(); assert.match(page,/<h2>A &lt;i&gt;heading/); assert.match(page,/&lt;script&gt;alert/); assert.doesNotMatch(page,/<script>/); assert.match(page,/Fundy meet/);
  assert.equal((await read('/stories/not-there')).status,404);
});
test('every form waits for a sign-in and the approvals page holds no member content', async () => {
  for (const path of ['/photos','/wheres-this','/good-stops','/make-a-day','/stories','/host-a-bike-night','/newsletter']) {
    const html = await (await get(path)).text(); assert.match(html,/data-signed-out/,path); assert.match(html,/<div data-member hidden><form/,path);
  }
  const html = await (await get('/approvals')).text(); assert.match(html,/<div data-admin hidden>/); assert.match((await get('/photos')).headers.get('Content-Security-Policy'),/img-src 'self' data: blob: https:\/\/\*\.supabase\.co/);
});
test('a failed event service gives a retry page', async () => {
  assert.equal((await communityResponse(new Request(host+'/provinces'),{now,fetcher:async () => new Response('',{status:500})})).status,503);
});
test('only preview builds link to the rider pages, and US choices are gone', async () => {
  for (const mode of ['testing','production']) {
    const dir = await mkdtemp(join(tmpdir(),'stroked-community-'));
    await buildSite({mode,outDir:dir});
    const html = await readFile(join(dir,'index.html'),'utf8'), routes = await readFile(join(dir,'_routes.json'),'utf8');
    assert.equal(html.includes('href="/bike-nights"'),mode==='testing'); assert.equal(routes.includes('/bike-nights'),mode==='testing'); assert.equal(html.includes('stroked-join.js'),mode==='testing');
    assert.doesNotMatch(html,/United States|U\.S\. state/);
  }
});
