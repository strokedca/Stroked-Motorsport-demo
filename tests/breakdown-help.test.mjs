import {test} from 'node:test';
import assert from 'node:assert/strict';
import {communityResponse,previewRoutes,sitemapPaths} from '../lib/community-pages.mjs';
import {listings,needs} from '../lib/breakdown-help.mjs';
import {siteFiles} from '../scripts/build-site.mjs';

const get = base => communityResponse(new Request(base+'/breakdown-help'),{fetcher:async () => Response.json([])});
const preview = 'https://branch.stroked-motorsport-demo.pages.dev';
test('breakdown help shows on previews only until it is launched', async () => {
  assert.equal((await get('https://stroked.ca')).status,404); assert.ok(!sitemapPaths.includes('/breakdown-help')); assert.deepEqual([...previewRoutes],['/breakdown-help']);
  assert.doesNotMatch(await (await communityResponse(new Request('https://stroked.ca/photos'))).text(),/breakdown/i);
  const response = await get(preview); assert.equal(response.status,200); assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
  assert.match(response.headers.get('Permissions-Policy'),/geolocation=\(self\)/); assert.match((await communityResponse(new Request(preview+'/photos'))).headers.get('Permissions-Policy'),/geolocation=\(\)/);
  assert.equal(typeof (await import('../functions/breakdown-help.js')).onRequestGet,'function');
});
test('every listing is on PEI, can be called, says where its number came from and starts with no rating', async () => {
  const html = await (await get(preview)).text(), kinds = needs.map(([key]) => key);
  assert.equal(new Set(listings.map(l => l.id)).size,listings.length); assert.equal(new Set(listings.map(l => l.phone)).size,listings.length);
  for (const l of listings) {
    assert.match(l.phone,/^902-\d{3}-\d{4}$/,l.id); assert.ok(html.includes('href="tel:+1'+l.phone.replaceAll('-','')+'"'),l.id);
    assert.ok(l.needs.length && l.needs.every(n => kinds.includes(n)),l.id); assert.ok(l.source && /^\d{4}-\d\d-\d\d$/.test(l.checked),l.id);
    assert.ok(l.lat > 45.9 && l.lat < 47.1 && l.lng > -64.5 && l.lng < -61.9,l.id);
  }
  for (const kind of kinds) assert.ok(listings.some(l => l.needs.includes(kind)),kind);
  assert.equal(html.match(/No ratings yet/g).length,listings.length); assert.match(html,/href="tel:911"/); assert.doesNotMatch(html,/guide ?book/i);
  for (const file of ['assets/stroked-breakdown.js','assets/stroked-breakdown.css']) { assert.ok(siteFiles.includes(file)); assert.ok(html.includes('/'+file)); }
});
