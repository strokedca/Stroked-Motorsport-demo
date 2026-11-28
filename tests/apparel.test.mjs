import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {Window} from 'happy-dom';
import {buildSite} from '../scripts/build-site.mjs';

const page=()=>readFile(new URL('../clothing-apparel.html',import.meta.url),'utf8');
const script=()=>readFile(new URL('../assets/stroked-apparel.js',import.meta.url),'utf8');

function render(html,{links={},testing=false}={}){
  const window=new Window({url:'https://stroked.ca/clothing-apparel.html',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true,disableComputedStyleRendering:true}});
  window.document.write(html);
  window.STROKED_CONFIG={testing};
  window.STROKED_APPAREL_CONFIG={links};
  return window;
}

test('apparel page has no inline scripts and every product has a local photo and a disabled order slot',async()=>{
  const html=await page();
  assert.doesNotMatch(html,/<script>(?!<)/,'inline scripts would break the site CSP');
  assert.doesNotMatch(html,/fonts\.googleapis|https?:\/\/(?!stroked\.ca|www\.facebook\.com)[^"']+\.(?:js|css|webp|png|jpg)/,'no third-party assets');
  const window=render(html);
  const cards=[...window.document.querySelectorAll('[data-product]')];
  assert.equal(cards.length,19);
  for(const card of cards){
    const id=card.getAttribute('data-product');
    const img=card.querySelector('img');
    assert.equal(img.getAttribute('src'),'/assets/apparel/'+id+'.webp');
    assert.ok(img.getAttribute('alt').length>20,'descriptive alt text for '+id);
    assert.ok(card.querySelector('.shop-price').textContent.includes('$'));
    assert.equal(card.querySelector('[data-order]').getAttribute('aria-disabled'),'true');
    assert.equal(card.querySelector('a.shop-order'),null,'no order link without a configured Stripe link');
  }
  window.happyDOM.abort();
});

test('apparel config lists every product and holds only empty or Stripe links',async()=>{
  const sandbox={window:{}};
  runInNewContext(await readFile(new URL('../assets/stroked-apparel-config.js',import.meta.url),'utf8'),sandbox);
  const links=sandbox.window.STROKED_APPAREL_CONFIG.links;
  assert.ok(Object.isFrozen(links));
  const window=render(await page());
  const ids=[...window.document.querySelectorAll('[data-product]')].map(c=>c.getAttribute('data-product')).sort();
  assert.deepEqual(Object.keys(links).sort(),ids);
  for(const url of Object.values(links))assert.ok(url===''||/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/.test(url));
  window.happyDOM.abort();
});

test('order buttons only appear for valid Stripe links in the matching mode',async()=>{
  const js=await script();
  const links={
    'tee-207':'https://buy.stripe.com/aBc123',
    'tee-040':'https://evil.example/buy.stripe.com/x',
    'tee-070':'javascript:alert(1)',
    'tee-090':'https://buy.stripe.com/abc?prefilled_email=x',
    'tee-099':'https://buy.stripe.com.evil.example/abc',
    'tee-113':'https://buy.stripe.com/test_abc',
    'toString':'https://buy.stripe.com/proto'
  };
  const live=render(await page(),{links});
  live.eval(js);
  const open=[...live.document.querySelectorAll('a.shop-order')];
  assert.equal(open.length,1);
  assert.equal(open[0].getAttribute('href'),'https://buy.stripe.com/aBc123');
  assert.equal(open[0].closest('[data-product]').getAttribute('data-product'),'tee-207');
  assert.match(live.document.getElementById('shopStatus').textContent,/Checkout is open/);
  live.happyDOM.abort();
  const testing=render(await page(),{links,testing:true});
  testing.eval(js);
  const t=[...testing.document.querySelectorAll('a.shop-order')].map(a=>a.getAttribute('href'));
  assert.deepEqual(t,['https://buy.stripe.com/test_abc'],'testing build accepts only Stripe test links');
  testing.happyDOM.abort();
  const closed=render(await page());
  closed.eval(js);
  assert.equal(closed.document.querySelectorAll('a.shop-order').length,0);
  assert.match(closed.document.getElementById('shopStatus').textContent,/ORDERING OPENS SOON/);
  closed.happyDOM.abort();
});

test('production build ships the apparel page with every referenced asset',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'stroked-apparel-'));
  try{
    await buildSite({mode:'production',outDir:dir});
    const files=new Set((await readdir(dir,{recursive:true})).map(p=>p.split('\\').join('/')));
    const html=await readFile(join(dir,'clothing-apparel.html'),'utf8');
    for(const m of html.matchAll(/(?:src|href)="(\/[^"?#]+)(?:\?[^"]*)?"/g)){
      const path=m[1].slice(1);
      if(path==='' || path.endsWith('.html'))continue;
      assert.ok(files.has(path),'build contains '+path);
    }
    assert.match(html,/stroked-apparel\.js\?v=[0-9a-f]{12}/,'apparel script is versioned by content');
  }finally{await rm(dir,{recursive:true,force:true});}
});
