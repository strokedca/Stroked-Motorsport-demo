import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildSite} from '../scripts/build-site.mjs';

test('Stroked installs as a Home Screen app with icons, manifest and a network-first service worker',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'stroked-app-'));
  try{
    await buildSite({mode:'production',outDir:dir});
    const manifest=JSON.parse(await readFile(join(dir,'manifest.webmanifest'),'utf8'));
    assert.equal(manifest.display,'standalone');
    assert.equal(manifest.short_name,'Stroked');
    assert.equal(manifest.scope,'/');
    for(const size of ['192x192','512x512'])assert.ok(manifest.icons.some(icon=>icon.sizes===size&&icon.purpose==='any'),size);
    assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
    for(const icon of manifest.icons)await readFile(join(dir,icon.src.slice(1)));
    await readFile(join(dir,'icons/apple-touch-icon.png'));
    for(const page of ['index.html','about.html','how-it-works.html','motorsports.html','clothing-apparel.html','contact.html','privacy.html']){
      const html=await readFile(join(dir,page),'utf8');
      assert.match(html,/<link rel="manifest" href="\/manifest\.webmanifest">/,page);
      assert.match(html,/<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png">/,page);
      assert.match(html,/assets\/stroked-pwa\.js\?v=[0-9a-f]{12}"/,page);
    }
    const sw=await readFile(join(dir,'sw.js'),'utf8');
    assert.match(sw,/request\.mode !== 'navigate'/,'only page loads are handled');
    assert.doesNotMatch(sw,/cache\.put/,'pages and data are never stored, so sign-ins and events stay current');
    await readFile(join(dir,'offline.html'));
  }finally{await rm(dir,{recursive:true,force:true});}
});
