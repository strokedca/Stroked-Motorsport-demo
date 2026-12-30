import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Window} from 'happy-dom';
import {communityResponse} from '../lib/community-pages.mjs';

const script = process.env.RIDER_PHOTOS_SCRIPT || new URL('../assets/stroked-community.js',import.meta.url);
const path = n => 'riders/a1000000-0000-4000-8000-000000000001/b1000000-0000-4000-8000-00000000000'+n+'.jpg';
const item = (n,title) => ({id:'item-'+n,kind:'photo',status:'approved',province:'PEI',town:'Cornwall',title,credit:'Sonny',photo_path:path(n)});
const items = [item(1,'61 Falcon'),item(2,'<b>Freedom</b>'),item(3,'Diablo')], wait = ms => new Promise(r => setTimeout(r,ms));

async function open({member = true,delay = () => 5,missing = [],pace = 60000,calm = false,broken = []} = {}) {
  const page = await (await communityResponse(new Request('https://stroked.ca/photos'),{fetcher:async () => Response.json([]),now:new Date('2026-12-30T15:00:00Z')})).text();
  const win = new Window({url:'https://stroked.ca/photos',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
  win.document.write(page.replace(/<script[^]*?<\/script>/g,'').replace(/data-slides="\d+"/,'data-slides="'+pace+'"'));
  // The test page never downloads pictures, so say which ones would have arrived.
  const arrived = i => !!i.getAttribute('src') && !broken.some(b => i.getAttribute('src').includes(b));
  Object.defineProperty(win.HTMLImageElement.prototype,'complete',{configurable:true,get() { return arrived(this); }}); Object.defineProperty(win.HTMLImageElement.prototype,'naturalWidth',{configurable:true,get() { return arrived(this) ? 1600 : 0; }});
  win.matchMedia = () => ({matches:calm});
  const user = {id:'member'}; let signs = 0;
  const db = {
    auth:{getSession:async () => ({data:{session:member ? {user} : null}}),getUser:async () => ({data:{user}}),onAuthStateChange:() => ({data:{subscription:{unsubscribe() {}}}})},
    rpc:async name => ({data:/public_rider_items$/.test(name) ? items : /my_rider_items$/.test(name) ? items.slice(0,2) : [],error:null}),
    storage:{from:() => ({createSignedUrls:async paths => { await wait(delay(++signs)); return {data:paths.map(p => ({path:p,signedUrl:missing.includes(p) ? null : 'https://photos.example/'+p}))}; }})}
  };
  win.STROKED_CONFIG = {url:'https://db.example',publishableKey:'public'}; win.StrokedCore = {createAuthStorage:() => ({storage:win.localStorage,storageKey:'k'})}; win.supabase = {createClient:() => db};
  win.eval(await readFile(script,'utf8')); await wait(80);
  return {win,$:q => win.document.querySelector(q),$$:q => [...win.document.querySelectorAll(q)],signs:() => signs};
}

test('signed-in members keep every photo, whichever set of links arrives first', async () => {
  for (const delay of [() => 5,n => n === 1 ? 5 : 30,n => n === 1 ? 30 : 5]) {
    const {win,$$} = await open({delay});
    try {
      for (const [box,count] of [['[data-photo-grid]',3],['[data-my-items]',2]]) {
        const pictures = $$(box+' figure img'); assert.equal(pictures.length,count,box);
        for (const picture of pictures) assert.match(picture.getAttribute('src') || '',/^https:\/\/photos\.example\/riders\//,box);
      }
    } finally { await win.happyDOM.abort(); }
  }
});
test('a photo opens full size with its caption, then closes', async () => {
  const {win,$,$$} = await open({member:false});
  try {
    const buttons = $$('[data-photo-grid] .photo-open'); assert.equal(buttons.length,3); assert.equal(buttons[0].type,'button'); assert.match(buttons[0].getAttribute('aria-label'),/61 Falcon/);
    assert.equal($('.photo-viewer'),null); buttons[1].click();
    const viewer = $('.photo-viewer'); assert.equal(viewer.open,true); assert.equal(viewer.querySelector('img').src,'https://photos.example/'+path(2));
    assert.equal(viewer.querySelector('p').textContent,'<b>Freedom</b> · Cornwall · Prince Edward Island · Photo: Sonny'); assert.equal(viewer.querySelector('p b'),null,'captions stay plain text');
    [...viewer.querySelectorAll('button')].pop().click(); assert.equal(viewer.open,false);
    buttons[0].click(); assert.equal($$('.photo-viewer').length,1); assert.equal(viewer.querySelector('img').src,'https://photos.example/'+path(1));
    viewer.click(); assert.equal(viewer.open,false,'a click beside the picture closes it');
  } finally { await win.happyDOM.abort(); }
});
test('a photo with no link leaves its words and no dead button', async () => {
  const {win,$$} = await open({member:false,missing:[path(1)]});
  try { assert.equal($$('[data-photo-grid] figure').length,3); assert.equal($$('[data-photo-grid] .photo-open').length,2); } finally { await win.happyDOM.abort(); }
});

const shown = $$ => $$('.slide').findIndex(s => s.classList.contains('is-on'));
test('the main picture takes turns through all six rides, one at a time, and comes back around', async () => {
  const {win,$$} = await open({member:false,pace:20});
  try {
    assert.equal($$('.slide').length,6); const seen = new Set();
    for (let n = 0; n < 60 && seen.size < 6; n++) { seen.add(shown($$)); assert.equal($$('.slide.is-on').length,1); assert.equal($$('.slide[aria-hidden]').length,5); await wait(6); }
    assert.equal(seen.size,6);
  } finally { await win.happyDOM.abort(); }
});
test('later pictures wait their turn to download, and the dots and Pause work', async () => {
  const {win,$,$$} = await open({member:false});
  try {
    assert.equal(shown($$),0); assert.equal($$('.slide img[src]').length,2,'only the first picture and the next one'); assert.equal($$('.slide-bar .dot').length,6);
    $$('.slide-bar .dot')[4].click(); assert.equal(shown($$),4); assert.match($$('.slide')[4].querySelector('img').src,/mount-carleton-sleds\.jpg$/); assert.equal($$('.slide-bar .dot')[4].getAttribute('aria-current'),'true');
    const pause = $('.slide-bar .button'); assert.equal(pause.textContent,'Pause'); pause.click(); assert.equal(pause.textContent,'Play');
  } finally { await win.happyDOM.abort(); }
});
test('it stays still for people who ask for less motion', async () => {
  const {win,$,$$} = await open({member:false,pace:10,calm:true});
  try { await wait(60); assert.equal(shown($$),0); assert.equal($('.slide-bar .button').textContent,'Play'); } finally { await win.happyDOM.abort(); }
});
test('a picture that never arrives is not shown', async () => {
  const {win,$$} = await open({member:false,pace:10,broken:['sault-camaro']});
  try { await wait(60); assert.notEqual(shown($$),1); assert.equal($$('.slide.is-on').length,1); } finally { await win.happyDOM.abort(); }
});
