import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {Window} from 'happy-dom';import {runInNewContext} from 'node:vm';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
async function render(links,testing=false){const w=new Window({url:'https://stroked.ca/ride-guide.html',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});w.document.write(await read('ride-guide.html'));w.STROKED_CONFIG={testing};w.STROKED_RIDE_GUIDE_CONFIG={links};w.eval(await read('assets/stroked-ride-guide.js'));return w;}
test('no ride guide is for sale until a Stripe link is added',async()=>{
 const box={window:{}};runInNewContext(await read('assets/stroked-ride-guide-config.js'),box);const links=box.window.STROKED_RIDE_GUIDE_CONFIG.links;
 const w=await render(links);const ids=[...w.document.querySelectorAll('[data-order]')].map(n=>n.getAttribute('data-order')).sort();
 assert.deepEqual(ids,Object.keys(links).sort());for(const url of Object.values(links))assert.ok(url===''||/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/.test(url));
 assert.equal(w.document.querySelectorAll('a[href*="stripe"]').length,Object.values(links).filter(Boolean).length);w.happyDOM.abort();
});
test('only a real Stripe link in the right mode becomes a buy button',async()=>{
 let w;for(const bad of ['https://buy.stripe.com.evil.example/abc','javascript:alert(1)','https://buy.stripe.com/abc?x=1']){w=await render({'maritimes-digital':bad});assert.equal(w.document.querySelectorAll('span[data-order]').length,2);w.happyDOM.abort();}
 const links={'maritimes-digital':'https://buy.stripe.com/abc123','maritimes-printed':'https://buy.stripe.com/test_abc'};
 w=await render(links);assert.deepEqual([...w.document.querySelectorAll('a[href*="stripe"]')].map(a=>a.href),['https://buy.stripe.com/abc123']);assert.doesNotMatch(w.document.getElementById('shopStatus').textContent,/COMING SOON/);w.happyDOM.abort();
 w=await render(links,true);assert.deepEqual([...w.document.querySelectorAll('a[href*="stripe"]')].map(a=>a.href),['https://buy.stripe.com/test_abc']);w.happyDOM.abort();
});
