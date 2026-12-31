import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {communityResponse,communityRoutes,provinces,sitemapPaths} from '../lib/community-pages.mjs';
import {buildSite,siteFiles} from '../scripts/build-site.mjs';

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

const live = 'https://stroked.ca';
test('every rider page has a hosting route', async () => {
  for (const route of communityRoutes) {
    const file = ['/provinces','/stories'].includes(route) ? route+'/[[path]]' : route;
    assert.equal(typeof (await import(new URL('../functions'+file+'.js',import.meta.url))).onRequestGet,'function',route);
  }
});
test('public pages load, can be found in search, and hold no samples, preview notes or guide book', async () => {
  for (const path of sitemapPaths) {
    const response = await get(path,live), html = await response.text();
    assert.equal(response.status,200,path); assert.equal(response.headers.get('X-Robots-Tag'),null,path); assert.ok(html.includes('<link rel="canonical" href="'+live+path+'">'),path);
    assert.doesNotMatch(html,/guide ?book|United States|\bsample\b|preview only|preview-bar|noindex|\/approvals|your mailing address/i,path);
  }
  assert.equal((await get('/provinces/maine',live)).status,404); assert.equal((await get('/photos/extra',live)).status,404); assert.equal((await get('/stories/club-profile',live)).status,404);
});
test('banner photos exist, carry a credit and licence unless they are our own, and stay out of the rider photo grids', async () => {
  const seen = new Set();
  for (const path of sitemapPaths) {
    const html = await (await get(path,live)).text();
    for (const [figure,file] of html.matchAll(/<figure class="hero-photo[^>]*><img (?:data-)?src="\/([^"]+)".*?<\/figure>/g)) {
      seen.add(file); assert.ok(siteFiles.includes(file),file); assert.ok((await readFile(new URL('../'+file,import.meta.url))).length < 400000,file);
      assert.match(figure,/alt="[^"]{10,}"/);
      if (file === 'assets/community/rider-photos-blue-harley.jpg') { assert.equal(path,'/photos'); assert.doesNotMatch(figure,/figcaption/); continue; }
      assert.match(figure,/commons\.wikimedia\.org/); assert.match(figure,/creativecommons\.org/);
    }
    assert.ok(!/data-photo-grid[^>]*>\s*<(img|figure)/.test(html),path);
  }
  assert.deepEqual([...seen].sort(),siteFiles.filter(f => /^assets\/community\/.*\.jpg$/.test(f)).sort());
});
test('sign in and sign up are in the header of every rider page', async () => {
  for (const path of sitemapPaths) {
    const header = (await (await get(path,live)).text()).split('</header>')[0];
    assert.match(header,/data-visitor href="\/\?join=1">Join free/,path); assert.match(header,/data-visitor href="\/\?alerts=1">Sign in/,path); assert.match(header,/data-account hidden/,path);
  }
});
test('the photo game is open to every category', async () => {
  const html = await (await get('/wheres-this',live)).text();
  for (const kind of ['Motorcycles','snowmobiles','ATVs','side-by-sides','dirt bikes','cars and trucks']) assert.ok(html.split('Whatever you ride or drive')[1].includes(kind),kind);
});
test('previews and the approvals page stay out of search', async () => {
  for (const [path,base] of [['/photos',host],['/provinces/maine',live]]) {
    const response = await get(path,base); assert.match(response.headers.get('X-Robots-Tag'),/noindex/); assert.equal(response.headers.get('Cache-Control'),'no-store'); assert.match(await response.text(),/content="noindex/);
  }
  for (const base of [live,host]) {
    const moved = await get('/approvals',base); assert.equal(moved.status,302); assert.equal(moved.headers.get('Location'),'/?admin=1'); assert.match(moved.headers.get('X-Robots-Tag'),/noindex/); assert.equal(moved.headers.get('Cache-Control'),'no-store');
  }
  assert.ok(!sitemapPaths.includes('/approvals')); assert.match(await (await get('/photos')).text(),/class="preview-bar"/);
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
test('published stories show and their text is always escaped', async () => {
  const story = {slug:'coast-club',kind:'Club profile',title:'The <b>Coast</b> Club',intro:'Who they are',body:'First line\n\n# A <i>heading</i>\n<script>alert(1)</script>',photo_path:null,event_id:id(4)};
  const real = async url => Response.json(String(url).endsWith('public_stories') ? [story] : rows), read = async path => communityResponse(new Request(host+path),{fetcher:real,now});
  const index = await (await read('/stories')).text(); assert.match(index,/&lt;b&gt;Coast/);
  const page = await (await read('/stories/coast-club')).text(); assert.match(page,/<h2>A &lt;i&gt;heading/); assert.match(page,/&lt;script&gt;alert/); assert.doesNotMatch(page,/<script>/); assert.match(page,/Fundy meet/);
  assert.equal((await read('/stories/not-there')).status,404);
});
test('every form waits for a sign-in and photos can load from storage', async () => {
  for (const path of ['/photos','/wheres-this','/good-stops','/make-a-day','/stories','/host-a-bike-night','/newsletter']) {
    const html = await (await get(path)).text(); assert.match(html,/data-signed-out/,path); assert.match(html,/<div data-member hidden><form/,path);
  }
  assert.match((await get('/photos')).headers.get('Content-Security-Policy'),/img-src 'self' data: blob: https:\/\/\*\.supabase\.co/);
});
test('a failed event service gives a retry page', async () => {
  assert.equal((await communityResponse(new Request(host+'/provinces'),{now,fetcher:async () => new Response('',{status:500})})).status,503);
});
test('both builds link to the rider pages, and US choices are gone', async () => {
  for (const mode of ['testing','production']) {
    const dir = await mkdtemp(join(tmpdir(),'stroked-community-'));
    await buildSite({mode,outDir:dir});
    const html = await readFile(join(dir,'index.html'),'utf8'), routes = await readFile(join(dir,'_routes.json'),'utf8');
    assert.ok(html.includes('href="/bike-nights"')); assert.ok(routes.includes('/bike-nights')); assert.ok(html.includes('stroked-join.js')); assert.match(html,/stroked-rider-admin\.js[^]*stroked-live\.js/); assert.doesNotMatch(html,/href="\/approvals"/);
    assert.match(html,/<section id="browse">\n<nav class="rider-links"/,'rider buttons sit at the top');
    assert.equal(html.match(/<nav class="rider-links"[^]*?<\/nav>/)[0].match(/<a /g).length,4); assert.doesNotMatch(html,/href="\/stories"/,'Stories waits for its first story');
    assert.doesNotMatch(html,/United States|U\.S\. state/);
    if (mode === 'production') assert.match(await readFile(join(dir,'sitemap.xml'),'utf8'),/https:\/\/stroked\.ca\/provinces\/ontario<\/loc>/);
  }
});
