import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {communityRoutes,sitemapPaths} from '../lib/community-pages.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
export const siteFiles=Object.freeze(['assets/stroked-apparel.css','assets/stroked-apparel-config.js','assets/stroked-apparel.js','assets/apparel/backcountry-compass-womens.webp','assets/apparel/backcountry-compass.webp','assets/apparel/open-road-compass.webp','assets/apparel/ride-on-compass.webp','assets/apparel/switchback-compass.webp','assets/apparel/tee-040.webp','assets/apparel/tee-069.webp','assets/apparel/tee-070.webp','assets/apparel/tee-090.webp','assets/apparel/tee-091.webp','assets/apparel/tee-099.webp','assets/apparel/tee-113.webp','assets/apparel/tee-131.webp','assets/apparel/tee-170.webp','assets/apparel/tee-174.webp','assets/apparel/tee-192.webp','assets/apparel/tee-193.webp','assets/apparel/tee-207.webp','assets/apparel/trail-compass.webp','assets/stroked-claims.js','assets/stroked-event-page.css','assets/stroked-event-page.js','assets/stroked-intro.css','assets/stroked-intro.js','assets/stroked-intro-30s.mp4','assets/stroked-intro-poster.jpg','assets/stroked-intro.en.vtt','assets/stroked-traffic.js','assets/stroked-auth-captcha.js','assets/stroked-security.js','assets/stroked-actions.js','assets/stroked-app.js','assets/stroked-app.css','index.html','events-logo-1.png','stroked-share.jpg','clothing-apparel-logo.png','assets/stroked-config.js','assets/stroked-core.js','assets/stroked-live.js','assets/stroked-engagement.js','assets/stroked-announcements.js','assets/stroked-unsubscribe.js','unsubscribe.html','assets/stroked-live.css','assets/stroked-payments-config.js','assets/stroked-support.js','assets/stroked-support.css','assets/stroked-promotions.js','assets/stroked-promotions.css','assets/stroked-information.js','assets/stroked-information.css','assets/stroked-sales-pitch.js','assets/stroked-pricing.js','assets/stroked-pricing.css','assets/stroked-pages.css','assets/stroked-pages-nav.js','assets/stroked-tour.js','about.html','how-it-works.html','motorsports.html','clothing-apparel.html','contact.html','privacy.html','guides.html','guides/snowmobile-poker-run.html','guides/maritime-trail-permits.html','guides/maritimes-motorcycle-rides.html','guides/plan-a-poker-run.html','assets/stroked-pwa.js','manifest.webmanifest','sw.js','offline.html','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png','icons/favicon-48.png','assets/stroked-community.css','assets/stroked-community.js','assets/stroked-join.js','assets/stroked-rider-admin.js','assets/community/find-us-on-stroked.svg','assets/community/highway-118.jpg','assets/community/southwood-road.jpg','assets/community/aspdin-road.jpg','assets/community/rosseau.jpg','assets/community/gravenhurst.jpg','assets/community/rideau-canal-side-by-side.jpg','assets/community/sault-camaro.jpg','assets/community/essex-old-truck.jpg','assets/community/vancouver-lamborghini.jpg','assets/community/mount-carleton-sleds.jpg','assets/community/rider-photos-blue-harley.jpg']);

export function resolveBuildMode(branch=process.env.CF_PAGES_BRANCH,requested=process.env.STROKED_BUILD_MODE){
  const mode=requested||(branch==='main'?'production':'testing');
  if(!['production','testing'].includes(mode))throw new Error('Build mode must be production or testing');
  if(branch&&mode!==(branch==='main'?'production':'testing'))throw new Error('Build mode does not match the Cloudflare branch');
  return mode;
}

function replaceOnce(source,pattern,after){
  if((source.match(new RegExp(pattern.source,'g'))||[]).length!==1)throw new Error('Release source changed; review the build replacement: '+pattern);
  return source.replace(pattern,after);
}

// Four buttons on the home page; the Riders menu has the rest. Stories joins the menu once the first one is published.
const riderButtons=[['/provinces','Your province'],['/bike-nights','Bike nights'],['/photos','Rider photos'],['/wheres-this','Where’s this?']];
const communityLinks=[...riderButtons,['/host-a-bike-night','Host a bike night'],['/make-a-day','Make a day of it'],['/good-stops','Good stops'],['/newsletter','Newsletter']];
function addCommunityLinks(html){
  const menu='<details class="site-pages-menu"><summary>Riders</summary><div>'+communityLinks.map(([href,label])=>'<a href="'+href+'">'+label+'</a>').join('')+'</div></details>\n';
  // The label is not an h2: the app places its tagline before the first h2 in this section.
  const strip='<nav class="rider-links" aria-labelledby="riderLinksHeading"><style>.rider-links{display:block;margin:14px 0 18px}.rider-links p{margin:0 0 8px;font-size:18px;font-weight:700}.rider-links>div{display:flex;flex-wrap:wrap;gap:7px}.rider-links a{display:flex;flex:1 1 auto;align-items:center;justify-content:center;min-height:48px;padding:6px 9px;border:1px solid #405064;border-bottom:3px solid #d2473d;border-radius:9px;background:#1d2632;color:#fff;text-align:center;text-decoration:none;font-weight:700;font-size:14px;line-height:1.2}.rider-links a:hover,.rider-links a:focus-visible{background:#2a3546}@media(max-width:720px){.rider-links>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.rider-links a{padding:5px 6px;font-size:14px}}</style><p id="riderLinksHeading">For riders</p><div>'+riderButtons.map(([href,label])=>'<a href="'+href+'">'+label+'</a>').join('')+'</div></nav>\n';
  html=replaceOnce(html,/<details class="site-pages-menu"><summary>About &amp; Help<\/summary>/,menu+'<details class="site-pages-menu"><summary>About &amp; Help</summary>');
  html=replaceOnce(html,/<script src="\/?assets\/stroked-live\.js/,'<script src="/assets/stroked-join.js"></script>\n<script src="/assets/stroked-rider-admin.js"></script>\n$&');
  return replaceOnce(html,/<section id="browse">\n/,'<section id="browse">\n'+strip);
}

export async function buildSite({mode='testing',outDir=join(root,'dist')}={}){
  if(!['production','testing'].includes(mode))throw new Error('Unknown build mode');
  const output=resolve(outDir);
  if(output===resolve(root)||output===dirname(output))throw new Error('Refusing to replace the source directory');
  const contents=new Map();
  for(const path of siteFiles)contents.set(path,await readFile(join(root,path)));
  {
    let html=contents.get('index.html').toString('utf8');
    html=replaceOnce(html,/<title>Stroked Motorsports Events<\/title>/,'<title>Stroked Motorsports Events'+(mode==='testing'?' — Testing Release':'')+'</title>');
    html=replaceOnce(html,/<header>/,'<header>'+(mode==='testing'?'<span class="tag">TESTING RELEASE</span>':''));
    html=replaceOnce(html,/<meta name="robots" content="index, follow">/,'<meta name="robots" content="'+(mode==='testing'?'noindex, nofollow':'index, follow')+'">');
    html=addCommunityLinks(html);
    contents.set('index.html',Buffer.from(html));
    let config=contents.get('assets/stroked-config.js').toString('utf8');
    config=replaceOnce(config,/rpcPrefix: '(?:stroked_v55_|stroked_live_v55_)'/,"rpcPrefix: '"+(mode==='production'?'stroked_live_v55_':'stroked_v55_')+"'");
    config=replaceOnce(config,/testing: (?:true|false)/,'testing: '+(mode==='testing'));
    contents.set('assets/stroked-config.js',Buffer.from(config));
  }
  // Version every first-party script and stylesheet by its actual built bytes.
  // Zone cache rules may otherwise keep an old script alongside new HTML.
  for(const [path,bytes] of contents){
    if(!path.endsWith('.html'))continue;
    const html=bytes.toString('utf8').replace(/\b(src|href)="(\/?assets\/[^"?#]+\.(?:js|css))(?:\?[^\"]*)?"/g,(whole,attribute,url)=>{
      const asset=contents.get(url.replace(/^\//,''));
      if(!asset)return whole;
      return attribute+'="'+url+'?v='+createHash('sha256').update(asset).digest('hex').slice(0,12)+'"';
    });
    contents.set(path,Buffer.from(html));
  }
  contents.set('robots.txt',mode==='production'?await readFile(join(root,'robots.txt')):Buffer.from('User-agent: *\nDisallow: /\n'));
  if(mode==='production')contents.set('sitemap.xml',Buffer.from(replaceOnce(await readFile(join(root,'sitemap.xml'),'utf8'),/<\/urlset>/,sitemapPaths.map(path=>'  <url><loc>https://stroked.ca'+path+'</loc></url>\n').join('')+'</urlset>')));
  contents.set('_routes.json',Buffer.from(JSON.stringify({version:1,include:['/events/*','/sitemap.xml',...communityRoutes.flatMap(path=>[path,path+'/*'])],exclude:[]})+'\n'));
  const inlineScripts=[...contents.get('index.html').toString('utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'").join(' ');
  const csp="default-src 'self'; script-src 'self' "+inlineScripts+" https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.110.1/dist/umd/supabase.min.js https://challenges.cloudflare.com; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co https://*.stripe.com https://*.link.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.stripe.com https://*.link.com; frame-src https://*.stripe.com https://*.link.com https://challenges.cloudflare.com; font-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://*.stripe.com https://*.link.com";
  contents.set('_headers',Buffer.from('/*\n  Cache-Control: no-cache\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Strict-Transport-Security: max-age=31536000\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Referrer-Policy: same-origin\n  Content-Security-Policy: '+csp+'\n'+(mode==='testing'?'  X-Robots-Tag: noindex, nofollow\n':'')));
  const manifest={version:'5.5.9',mode,rpcPrefix:mode==='production'?'stroked_live_v55_':'stroked_v55_',files:Object.fromEntries([...contents].map(([path,bytes])=>[path,createHash('sha256').update(bytes).digest('hex')]))};
  contents.set('release-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
  // dist is generated output; historical clients, SQL, tests and credentials are never copied.
  await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
  for(const [path,bytes] of contents){await mkdir(dirname(join(output,path)),{recursive:true});await writeFile(join(output,path),bytes);}
  return manifest;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const mode=resolveBuildMode(process.env.CF_PAGES_BRANCH,process.argv[2]||process.env.STROKED_BUILD_MODE);
  const manifest=await buildSite({mode});
  const paths=['assets/stroked-event-page.css','assets/stroked-live.css','assets/stroked-config.js','assets/stroked-core.js','assets/stroked-traffic.js','assets/stroked-event-page.js','assets/stroked-pages.css','assets/stroked-community.css','assets/stroked-community.js'];
  await mkdir(join(root,'lib'),{recursive:true});
  await writeFile(join(root,'lib/event-asset-versions.mjs'),'// Generated by the site build for the event-page worker.\nexport const eventAssetVersions = Object.freeze('+JSON.stringify(Object.fromEntries(paths.map(path=>[path,manifest.files[path].slice(0,12)])),null,2)+');\n');
  process.stdout.write('Built '+mode+' website in dist/\n');
}
