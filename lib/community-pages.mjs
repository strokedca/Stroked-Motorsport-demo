// Rider community pages: provinces, photos, stories, bike nights and the newsletter.
// Look-only preview. Sample content is always labelled, forms never leave the browser,
// and every route answers 404 on the public site until the owner approves a release.
import {publicEvents, escape, headers, endDay} from './public-events.mjs';
import {eventAssetVersions} from './event-asset-versions.mjs';

const asset = path => '/'+path+(eventAssetVersions[path] ? '?v='+eventAssetVersions[path] : '');
const isPreviewHost = host => host.endsWith('.stroked-motorsport-demo.pages.dev') || ['localhost','127.0.0.1'].includes(host);
export const communityRoutes = Object.freeze(['/provinces','/photos','/stories','/bike-nights','/host-a-bike-night','/wheres-this','/make-a-day','/good-stops','/badge','/newsletter','/approvals']);

export const provinces = Object.freeze([
  ['prince-edward-island','Prince Edward Island','PEI'],['nova-scotia','Nova Scotia'],['new-brunswick','New Brunswick'],
  ['newfoundland-and-labrador','Newfoundland and Labrador'],['quebec','Quebec'],['ontario','Ontario'],['manitoba','Manitoba'],
  ['saskatchewan','Saskatchewan'],['alberta','Alberta'],['british-columbia','British Columbia'],['yukon','Yukon'],
  ['northwest-territories','Northwest Territories'],['nunavut','Nunavut']
].map(([slug,name,key]) => Object.freeze({slug,name,key:key||name})));

// Town centres, rounded. Only used to work out rough straight-line distances.
export const towns = Object.freeze([
  ['Charlottetown','PEI',46.24,-63.13],['Summerside','PEI',46.40,-63.79],
  ['Halifax','Nova Scotia',44.65,-63.58],['Sydney','Nova Scotia',46.14,-60.19],['Truro','Nova Scotia',45.36,-63.28],['Yarmouth','Nova Scotia',43.84,-66.12],
  ['Moncton','New Brunswick',46.09,-64.78],['Saint John','New Brunswick',45.27,-66.06],['Fredericton','New Brunswick',45.96,-66.64],
  ["St. John's",'Newfoundland and Labrador',47.56,-52.71],['Gander','Newfoundland and Labrador',48.96,-54.61],['Corner Brook','Newfoundland and Labrador',48.95,-57.95],
  ['Montréal','Quebec',45.50,-73.57],['Québec City','Quebec',46.81,-71.21],['Sherbrooke','Quebec',45.40,-71.89],
  ['Toronto','Ontario',43.65,-79.38],['Ottawa','Ontario',45.42,-75.70],['Hamilton','Ontario',43.26,-79.87],['London','Ontario',42.98,-81.25],['Windsor','Ontario',42.32,-83.04],
  ['Kingston','Ontario',44.23,-76.49],['Barrie','Ontario',44.39,-79.69],['Peterborough','Ontario',44.30,-78.32],['Sudbury','Ontario',46.49,-81.00],['North Bay','Ontario',46.31,-79.46],
  ['Sault Ste. Marie','Ontario',46.52,-84.35],['Thunder Bay','Ontario',48.38,-89.25],['Kenora','Ontario',49.77,-94.49],
  ['Winnipeg','Manitoba',49.90,-97.14],['Brandon','Manitoba',49.85,-99.95],['Regina','Saskatchewan',50.45,-104.62],['Saskatoon','Saskatchewan',52.13,-106.67],
  ['Calgary','Alberta',51.05,-114.07],['Edmonton','Alberta',53.55,-113.49],['Red Deer','Alberta',52.27,-113.81],
  ['Vancouver','British Columbia',49.28,-123.12],['Kelowna','British Columbia',49.89,-119.50],['Prince George','British Columbia',53.92,-122.75],['Victoria','British Columbia',48.43,-123.37],
  ['Whitehorse','Yukon',60.72,-135.06],['Yellowknife','Northwest Territories',62.45,-114.37],['Iqaluit','Nunavut',63.75,-68.52]
].map(([name,province,lat,lng]) => Object.freeze({name,province,lat,lng})));

const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const bikeNights = [
  ['Thursday','Toronto','Sample Diner','100 Sample Street','6:30 pm','May to September'],['Tuesday','Barrie','Sample Grill','20 Sample Road','6:00 pm','May to September'],
  ['Wednesday','Ottawa','Sample Coffee House','45 Sample Avenue','7:00 pm','May to October'],['Friday','Sudbury','Sample Drive-In','8 Sample Drive','6:00 pm','June to August'],
  ['Wednesday','Thunder Bay','Sample Pizza','300 Sample Street','6:30 pm','June to August'],['Thursday','London','Sample Burger Bar','12 Sample Lane','6:00 pm','May to September'],
  ['Wednesday','Charlottetown','Sample Chowder House','5 Sample Wharf','6:00 pm','June to September'],['Tuesday','Halifax','Sample Fish and Chips','77 Sample Street','6:00 pm','May to September'],
  ['Thursday','Moncton','Sample Smokehouse','60 Sample Boulevard','6:30 pm','May to September'],['Wednesday','Calgary','Sample Roadhouse','900 Sample Trail','6:00 pm','May to September']
].map(([day,town,place,address,time,season]) => ({day,place,address,time,season,...towns.find(t => t.name === town)}));
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
// The next date a weekly meet runs: today or later, and inside its season.
export function nextBikeNight(day, season, now = new Date()) {
  const [first,last] = season.split(' to ').map(m => months.indexOf(m)), date = new Date(today(now)+'T12:00:00Z');
  for (let i = 0; i < 400; i++, date.setUTCDate(date.getUTCDate()+1))
    if (date.getUTCMonth() >= first && date.getUTCMonth() <= last && days[(date.getUTCDay()+6)%7] === day) return date.toISOString().slice(0,10);
  return '';
}

const samplePhotos = [
  ['sample-coast','Evening run along the shore','PEI','Motorcycle'],['sample-sled','First tracks of the season','British Columbia','Snowmobile'],
  ['sample-trail','Trail day with the club','New Brunswick','ATV'],['sample-car','Cruise night, just before dark','Ontario','Classic car'],['sample-lighthouse','Quick stop at the lighthouse','Nova Scotia','Motorcycle']
].map(([file,caption,province,machine]) => ({src:'/assets/community/'+file+'.svg',caption,province,machine}));

const stories = [
  {slug:'club-profile',kind:'Club profile',title:'Meet the club: your club here',image:'sample-trail',intro:'A short look at one club: who they are, where they ride and how to join them.',
    body:[['How did the club start?','The club answers in its own words. Two or three sentences is plenty.'],['What do you ride, and where?','Machines, favourite areas and how often the club gets out.'],['What are you proudest of?','A charity total, a trail they look after, or a run that has kept going for years.'],['How does someone join?','A contact the club is happy to make public, and what a new member can expect.']]},
  {slug:'rider-of-the-month',kind:'Rider of the month',title:'Rider of the month: your name here',image:'sample-coast',intro:'One Canadian rider each month. Motorcycles, sleds, ATVs, cars and dirt bikes all count.',
    body:[['What are you riding?','The machine and the story behind it.'],['Where is home, and where is your favourite ride?','A town and a road or trail, without giving away a home address.'],['Best day out so far?','The bit other riders will talk about.'],['One tip for a new rider?','A sentence that helps somebody else.']]},
  {slug:'rally-recap',kind:'Rally recap',title:'Rally recap: how the weekend went',image:'sample-car',intro:'What happened, who it helped and when to come next time.',
    body:[['The turnout','How many came, the weather and the route.'],['The best moments','Two or three things people were still talking about on the way home.'],['Who it helped','The cause and the total raised, confirmed with the organizer.']]}
];

// Rides come from Stroked's own Maritimes guide.
const rides = [
  {province:'New Brunswick',near:/moncton|saint john/i,name:'Fundy coast',text:'Through Fundy National Park and Alma, then out to the Hopewell Rocks.'},
  {province:'PEI',near:/./,name:'North Cape Coastal Drive',text:'The quiet west end of the Island, out to the lighthouse and wind farm at North Cape.'},
  {province:'Nova Scotia',near:/yarmouth|hebbville|timberlea|seabright/i,name:'Lighthouse Route',text:"Along the South Shore through fishing villages, past Peggy's Cove, Mahone Bay and Lunenburg."}
];

const sample = '<span class="sample">Sample</span>';
const today = now => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Halifax',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const provinceOptions = (selected='', first='') => (first ? '<option value="">'+first+'</option>' : '')+provinces.map(p => '<option value="'+p.key+'"'+(p.key === selected ? ' selected' : '')+'>'+p.name+'</option>').join('');
const provinceName = key => provinces.find(p => p.key === key)?.name || key;
const categoryNames = event => [...new Set((event.categories||[]).map(c => ['Classic cars','Cars & trucks'].includes(c) ? 'Cars & Trucks' : c))];
const upcoming = (rows, now) => rows.filter(r => provinces.some(p => p.key === r.payload.province) && endDay(r.payload) >= today(now) && r.payload.status !== 'Cancelled')
  .sort((a,b) => a.payload.date.localeCompare(b.payload.date));
const eventItem = row => {
  const e = row.payload, date = new Date(e.date+'T12:00:00Z'), part = options => date.toLocaleDateString('en-CA',{timeZone:'UTC',...options});
  return '<li class="event"><time datetime="'+e.date+'">'+part({month:'short'})+'<b>'+part({day:'numeric'})+'</b>'+part({weekday:'short'})+'</time><div><a href="/events/'+row.id+'/">'+escape(e.name)+'</a><p>'+
    escape([e.city,e.club].filter(Boolean).join(' · '))+'</p><p>'+escape(categoryNames(e).join(' · '))+'</p></div></li>';
};
const photoFigure = p => '<figure><img src="'+p.src+'" alt="'+escape('Sample drawing: '+p.caption)+'" loading="lazy"><figcaption><b>'+escape(p.caption)+'</b>'+escape(p.machine+' · '+provinceName(p.province))+'<br>'+sample+'</figcaption></figure>';
const hero = (eyebrow,title,text) => '<section class="hero"><div class="eyebrow">'+eyebrow+'</div><h1>'+escape(title)+'</h1><p>'+text+'</p></section>';
const note = '<p class="result" data-form-result role="status" hidden></p>';
const suggestForm = (type,fields,button) => '<form class="form" data-demo-form="'+type+'">'+fields+'<div class="actions"><button class="button" type="submit">'+button+'</button></div>'+note+'</form>';
const field = (label,name,extra='') => '<label>'+label+'<input name="'+name+'" maxlength="120" '+extra+'></label>';
const provinceField = (selected='') => '<label>Province or territory<select name="province" required>'+provinceOptions(selected,'Choose one')+'</select></label>';
const approved = type => '<div data-approved="'+type+'" hidden></div>';

function provinceIndex(rows, now) {
  const live = upcoming(rows, now);
  return {title:'Riding by province',description:'Events, clubs, shops and rider photos for every province and territory in Canada.',body:
    hero('ACROSS CANADA','Pick your province',"See what's on, who to ride with and where to stop.")+
    '<ul class="provinces">'+provinces.map(p => {const n = live.filter(r => r.payload.province === p.key).length;
      return '<li><a href="/provinces/'+p.slug+'">'+p.name+'<small>'+(n ? n+(n === 1 ? ' event' : ' events')+' coming up' : 'Be the first to add an event')+'</small></a></li>';}).join('')+'</ul>'};
}

function provincePage(p, rows, now) {
  const live = upcoming(rows, now).filter(r => r.payload.province === p.key), clubs = new Map();
  for (const {payload:e} of live) { const name = String(e.club||'').trim(); if (!name) continue;
    const club = clubs.get(name.toLowerCase()) || {name,count:0,kinds:new Set()}; club.count++; categoryNames(e).forEach(c => club.kinds.add(c)); clubs.set(name.toLowerCase(),club); }
  const nights = bikeNights.filter(b => b.province === p.key), photos = samplePhotos.filter(x => x.province === p.key), pair = pairs(live)[0];
  const clubTiles = [...clubs.values()].sort((a,b) => b.count-a.count || a.name.localeCompare(b.name)).map(c =>
    '<div class="tile"><h3>'+escape(c.name)+'</h3><p class="muted">'+escape([...c.kinds].join(' · '))+'<br>'+c.count+(c.count === 1 ? ' event' : ' events')+' coming up</p></div>');
  return {title:'Riding in '+p.name,description:'Events, clubs, shops and rider photos in '+p.name+'.',body:
    hero('YOUR PROVINCE',p.name,live.length ? live.length+(live.length === 1 ? ' event' : ' events')+' coming up.' : 'Nothing listed yet. Yours could be the first.')+
    '<section class="panel"><h2>What’s on next</h2>'+(live.length ? '<ul class="list">'+live.slice(0,6).map(eventItem).join('')+'</ul>'+
      (live.length > 6 ? '<details><summary>Show '+(live.length-6)+' more</summary><ul class="list">'+live.slice(6).map(eventItem).join('')+'</ul></details>' : '')
      : '<div class="empty"><p>Know about a ride, show or meet in '+p.name+'?</p><a class="button" href="/#post-event">Post an event free</a></div>')+'</section>'+
    '<section class="panel"><h2>Clubs and organizers</h2>'+(clubTiles.length ? '<div class="three">'+clubTiles.slice(0,6).join('')+'</div>'+
      (clubTiles.length > 6 ? '<details><summary>Show '+(clubTiles.length-6)+' more</summary><div class="three">'+clubTiles.slice(6).join('')+'</div></details>' : '')
      : '<div class="empty"><p>No clubs listed yet. A club shows here when it posts an event.</p></div>')+'</section>'+
    (pair ? '<section class="panel"><h2>Make a day of it</h2>'+pairCard(pair)+'</section>' : '')+
    '<section class="panel"><h2>Bike nights</h2>'+(nights.length ? '<div class="three">'+nights.map(b => '<div class="tile">'+sample+'<h3>'+b.day+'s in '+escape(b.name)+'</h3><p>'+escape(b.place)+'<br>'+b.time+' · '+b.season+'</p></div>').join('')+'</div>' : '<div class="empty" data-approved-empty="bike-night"><p>No bike nights listed in '+p.name+' yet.</p></div>')+'<div data-approved="bike-night" data-only="'+p.key+'" hidden></div><div class="actions"><a class="button alt" href="/bike-nights?province='+encodeURIComponent(p.key)+'">See times and say you’re going</a><a class="button alt" href="/host-a-bike-night">Host a bike night</a></div></section>'+
    '<section class="panel"><h2>Shops</h2><div class="three"><div class="tile">'+sample+'<h3>Sample Cycle Shop</h3><p class="muted">Repairs and parts · Town name</p></div></div>'+'<div data-approved="shop" data-only="'+p.key+'" hidden></div>'+
      '<details><summary>Suggest a shop in '+p.name+'</summary>'+suggestForm('shop','<input type="hidden" name="province" value="'+p.key+'">'+field('Shop name','title','required')+field('Town','town','required')+field('What they do','details','placeholder="Repairs, parts, gear"'),'Send for approval')+'</details></section>'+
    '<section class="panel"><h2>Rider photos</h2><div class="photos" data-photo-grid="'+p.key+'">'+photos.map(photoFigure).join('')+'</div>'+
      (photos.length ? '' : '<div class="empty" data-photo-empty><p>No photos from '+p.name+' yet.</p></div>')+'<div class="actions"><a class="button" href="/photos#send">Send a photo</a></div></section>'};
}

function photosPage() {
  return {title:'Rider photos',description:'Photos from riders across Canada.',body:
    hero('FROM RIDERS','Rider photos','Your machine, your crew, your favourite stretch of road. Every photo is checked before it shows.')+
    '<div class="photos" data-photo-grid="">'+samplePhotos.map(photoFigure).join('')+'</div>'+
    '<section class="panel" id="send"><h2>Send a photo</h2><p>On the real site you would sign in first. Here you can try it without an account: the photo stays in this browser and is not sent anywhere.</p>'+
    suggestForm('photo','<label>Photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label><img class="lead-photo" data-photo-preview alt="Your photo" hidden>'+
      field('Caption','title','required')+field('Town or area','town')+provinceField()+field('Name to show with it','credit','placeholder="First name or nickname"')+
      '<label class="pick"><input type="checkbox" name="permission" required><span>This is my photo, and people in it are fine with it being shared.</span></label><p class="muted">The photo is made smaller and hidden location data is removed before it goes anywhere.</p>','Send for approval')+'</section>'};
}

function storiesPage() {
  return {title:'Stories',description:'Club profiles, rider of the month and rally recaps from across Canada.',body:
    hero('FROM THE ROAD AND TRAIL','Stories','The people and clubs behind the rides.')+'<div class="three">'+stories.map(s =>
      '<article class="tile"><img class="lead-photo" src="/assets/community/'+s.image+'.svg" alt="">'+sample+'<h3><a href="/stories/'+s.slug+'">'+escape(s.title)+'</a></h3><p>'+escape(s.intro)+'</p></article>').join('')+'</div>'+
    '<section class="panel"><h2>Know someone we should talk to?</h2>'+suggestForm('story','<label>What kind of story?<select name="kind">'+stories.map(s => '<option>'+s.kind+'</option>').join('')+'</select></label>'+field('Club, rider or rally','title','required')+provinceField()+'<label>Why them?<textarea name="details" rows="3" maxlength="600"></textarea></label>','Send the idea')+'</section>'};
}

function storyPage(s, rows, now) {
  const next = upcoming(rows, now).find(r => (r.payload.categories||[]).includes('Motorcycles')) || upcoming(rows, now)[0];
  return {title:s.title,description:s.intro,body:'<p class="crumbs"><a href="/stories">Stories</a></p>'+hero(s.kind.toUpperCase(),s.title,escape(s.intro))+
    '<img class="lead-photo" src="/assets/community/'+s.image+'.svg" alt=""><section class="panel"><p>'+sample+' This shows the layout. A real story is only published with real answers from the people in it.</p>'+
    s.body.map(([q,a]) => '<h2>'+escape(q)+'</h2><p class="quote">'+escape(a)+'</p>').join('')+'</section>'+
    (s.slug === 'rally-recap' && next ? '<section class="panel"><h2>When’s the next one?</h2><p class="muted">Each recap links to that rally’s next date. This is one of your real listings, used as an example.</p><ul class="list">'+eventItem(next)+'</ul></section>' : '')};
}

function bikeNightsPage(url, now) {
  const province = provinces.some(p => p.key === url.searchParams.get('province')) ? url.searchParams.get('province') : '';
  const townOptions = provinces.map(p => {const list = towns.filter(t => t.province === p.key); return '<optgroup label="'+p.name+'">'+list.map(t => '<option value="'+t.lat+','+t.lng+'">'+escape(t.name)+'</option>').join('')+'</optgroup>';}).join('');
  return {title:'Bike nights',description:'Regular bike nights and meets by province, town and day.',body:
    hero('EVERY WEEK','Bike nights','Regular meets by province, town and day. Pick your town to see the closest first, then say if you’re going.')+
    '<section class="panel form"><div class="filters"><label>Province or territory<select data-bn="province">'+provinceOptions(province,'All Canada')+'</select></label><label>Near<select data-bn="town"><option value="">Any town</option>'+townOptions+'</select></label>'+
    '<label>Within<select data-bn="distance"><option value="">Any distance</option><option value="50">50 km</option><option value="100" selected>100 km</option><option value="250">250 km</option></select></label><label>Day<select data-bn="day"><option value="">Any day</option>'+days.map(d => '<option>'+d+'</option>').join('')+'</select></label></div><p class="muted">Distances are straight lines from the middle of town, so the ride will be longer.</p></section>'+
    '<p data-bn-count role="status"></p><ul class="list pairs" data-bn-list>'+bikeNights.map(b => '<li class="tile" data-province="'+b.province+'" data-day="'+b.day+'" data-next="'+nextBikeNight(b.day,b.season,now)+'" data-id="'+escape(b.day+'-'+b.name)+'" data-lat="'+b.lat+'" data-lng="'+b.lng+'">'+sample+'<h3>'+b.day+'s in '+escape(b.name)+'</h3><p><b>'+escape(b.place)+'</b><br>'+escape(b.address+', '+b.name+', '+provinceName(b.province))+'<br>'+b.time+' · '+b.season+'<span data-distance></span></p></li>').join('')+'</ul>'+
    '<div class="empty" data-bn-empty hidden><p>No bike nights match. Try a longer distance or another day, or add one below.</p></div>'+
    '<section class="panel"><h2>Run a diner, shop or lot riders would like?</h2><p>Invite them. Listing a bike night is free.</p><div class="actions"><a class="button" href="/host-a-bike-night">Host a bike night</a></div></section>'};
}

function hostPage(url, now) {
  const from = 'min="'+today(now)+'"';
  return {title:'Host a bike night',description:'Businesses across Canada can invite riders to a bike night, free.',body:
    hero('FOR BUSINESSES','Host a bike night','Got the parking and the coffee? Invite riders over, every week or just once. It’s free.')+
    '<div class="three"><div class="tile"><h3>1. Tell us about it</h3><p>Pick the date you want, and a backup in case it’s taken.</p></div><div class="tile"><h3>2. We book your night</h3><p>If another business in your town has that night, we offer you the next open week. You get an email with all the details.</p></div><div class="tile"><h3>3. Riders find you</h3><p>It shows on the bike nights page, your province’s page and the monthly email.</p></div></div>'+
    '<section class="panel"><h2>Invite riders</h2>'+suggestForm('bike-night',field('Business name','title','required')+provinceField()+field('Town','town','required list="townList"')+'<datalist id="townList">'+towns.map(t => '<option value="'+escape(t.name)+'">').join('')+'</datalist>'+field('Street address','address','required')+
      '<fieldset><legend>How often?</legend><label class="pick"><input type="radio" name="repeat" value="weekly" checked><span>Every week</span></label><label class="pick"><input type="radio" name="repeat" value="once"><span>One night only</span></label></fieldset>'+
      '<label>Date you want (or first date, if weekly)<input type="date" name="first" '+from+' required></label><label>Backup date (optional)<input type="date" name="backup" '+from+'></label>'+
      '<label data-when="weekly">Last date (optional)<input type="date" name="until" '+from+'></label>'+field('Start time','time','type="time" required')+
      '<label>What’s on for riders?<textarea name="details" rows="3" maxlength="300" placeholder="Food specials, music, covered parking"></textarea></label><label>Photo of the place (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><img class="lead-photo" data-photo-preview alt="Your photo" hidden>'+
      field('Your email, so we can reach you (not shown to riders)','contact','type="email" required'),'Send for approval')+'<div data-host-email></div></section>'};
}

function wheresThisPage() {
  return {title:'Where’s this?',description:'A photo game for riders across Canada.',body:
    hero('THE PHOTO GAME','Where’s this?','One rider, one public place, one photo. Work out where it is, ride there and take the same shot with your machine. First one there sets the next place.')+
    '<section class="panel"><img class="lead-photo" src="/assets/community/sample-lighthouse.svg" alt="Sample drawing of a motorcycle parked near a lighthouse">'+sample+'<h2>This round</h2><p>Clue: salt air, a red stripe and a long way to the next fuel stop.</p><div class="actions"><a class="button" href="#play">I found it</a></div></section>'+
    '<div class="two"><section class="panel"><h2>How to play</h2><ol><li>Work out the place from the photo and clue.</li><li>Ride there and photograph your machine in the same spot.</li><li>Send it in. The first approved photo wins the round.</li><li>The winner sends a photo of the next place, with a clue.</li></ol></section><section class="panel"><h2>Keep it safe</h2><ul><li>Public places only. Never a home or private land.</li><li>Park legally and well off the road.</li><li>It’s first to send a photo, not a race. Take your time.</li></ul></section></div>'+
    '<section class="panel" id="play"><h2>Send your photo</h2>'+suggestForm('wheres-this','<label>Photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label><img class="lead-photo" data-photo-preview alt="Your photo" hidden>'+field('Where is it?','title','required')+provinceField()+field('Name to show with it','credit'),'Send for approval')+'</section>'};
}

const pairs = rows => rows.filter(r => (r.payload.categories||[]).includes('Motorcycles')).map(row => ({row,ride:rides.find(x => x.province === row.payload.province && x.near.test(row.payload.city||''))})).filter(x => x.ride);
const pairCard = ({row,ride}) => '<div class="three"><div class="tile"><b>THE EVENT</b><h3><a href="/events/'+row.id+'/">'+escape(row.payload.name)+'</a></h3><p>'+escape(new Date(row.payload.date+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'})+' · '+row.payload.city)+'</p></div><div class="tile"><b>THE RIDE</b><h3><a href="/guides/maritimes-motorcycle-rides.html">'+escape(ride.name)+'</a></h3><p>'+escape(ride.text)+'</p></div><div class="tile"><b>THE STOP</b><h3>Sample Café</h3><p>A place riders recommended nearby.</p>'+sample+'</div></div>';
function makeADayPage(rows, now) {
  const seen = new Set(), list = pairs(upcoming(rows, now)).filter(x => !seen.has(x.ride.name) && seen.add(x.ride.name));
  return {title:'Make a day of it',description:'An event, a ride and a stop, put together.',body:hero('PLAN A DAY','Make a day of it','An event, a ride nearby and somewhere good to stop.')+
    (list.length ? list.map(x => '<section class="panel">'+pairCard(x)+'</section>').join('') : '<div class="empty"><p>New days are added as events are listed.</p></div>')+
    '<section class="panel"><h2>Outside the Maritimes?</h2><p>The rides here come from Stroked’s Maritimes guide. Tell us about a good one where you live.</p>'+suggestForm('ride',provinceField()+field('Road or trail','title','required')+field('Nearest town','town')+field('What makes it good?','details'),'Send for approval')+'</section>'};
}

function goodStopsPage() {
  const stops = [['Sample Café','Food and coffee','Nova Scotia'],['Sample Motel','Place to stay, covered parking','Ontario'],['Sample Fuel and Snacks','Fuel close to the trail','New Brunswick']];
  return {title:'Good stops',description:'Places riders recommend across Canada.',body:hero('RIDER RECOMMENDED','Good stops','Places to eat, stay, fuel up or get a hand, passed on by riders.')+
    '<div class="three">'+stops.map(([name,what,province]) => '<div class="tile">'+sample+'<h3>'+name+'</h3><p>'+what+'<br><span class="muted">Town name, '+province+'</span></p></div>').join('')+'</div>'+approved('stop')+
    '<section class="panel"><h2>Recommend a stop</h2>'+suggestForm('stop',field('Name of the place','title','required')+field('Town','town','required')+provinceField()+field('Why do riders like it?','details','required'),'Send for approval')+'</section>'};
}

function badgePage() {
  const code = '<a href="https://stroked.ca/"><img src="https://stroked.ca/assets/community/find-us-on-stroked.svg" width="300" height="84" alt="Find us on Stroked"></a>';
  return {title:'Find us on Stroked',description:'A badge for clubs and organizers.',body:hero('FOR CLUBS AND ORGANIZERS','Find us on Stroked','Put this badge on your own site so riders can find your events and RSVP.')+
    '<section class="panel"><img class="badge-img" src="/assets/community/find-us-on-stroked.svg" width="300" height="84" alt="Find us on Stroked"><h2>Copy this into your website</h2><textarea class="code" readonly aria-label="Badge code" data-badge-code>'+escape(code)+'</textarea><div class="actions"><button class="button" type="button" data-copy-badge>Copy the code</button></div><p class="muted" data-copy-result role="status"></p><p class="muted">'+sample+' The code will work once the badge is live. Organizers would get one that links straight to their own event.</p></section>'};
}

function newsletterPage(rows, now, url) {
  const p = provinces.find(x => x.key === url.searchParams.get('province')) || provinces.find(x => x.key === 'Nova Scotia');
  // Late in a month, show the issue that would go out on the first of the next one.
  let [year,month,day] = today(now).split('-').map(Number); if (day > 20) { month++; if (month > 12) { month = 1; year++; } }
  const start = year+'-'+String(month).padStart(2,'0')+'-01', end = new Date(Date.UTC(year,month,0)).toISOString().slice(0,10), label = new Date(start+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',month:'long',year:'numeric'});
  const list = upcoming(rows, now).filter(r => r.payload.province === p.key && r.payload.date <= end && endDay(r.payload) >= start);
  const inSeason = bikeNights.filter(b => { const [a,z] = b.season.split(' to ').map(m => months.indexOf(m)+1); return b.province === p.key && month >= a && month <= z; });
  return {title:'The Stroked monthly',description:"What's on near you, once a month.",body:hero('FOR MEMBERS','What’s on near you, once a month','One email with the rides, shows and meets in your province.')+
    '<section class="panel"><h2>The question on the join form</h2><p class="muted">New members have to pick an answer before they can finish. Nothing is chosen for them. Try it here: it saves nothing and sends no email.</p>'+
    '<form class="form" data-newsletter-form><fieldset><legend>Want what’s on near you each month?</legend><label class="pick"><input type="radio" name="monthly" value="yes" required><span>Yes, send it</span></label><label class="pick"><input type="radio" name="monthly" value="no" required><span>No thanks</span></label></fieldset>'+provinceField()+'<p class="muted">Sent by Stroked Motorsports Events. You can stop it any time from your account or from any issue.</p><div class="actions"><button class="button" type="submit">Join free</button></div>'+note+'</form></section>'+
    '<section class="panel" id="sample"><h2>What the email looks like</h2><form class="form" action="/newsletter#sample" method="get"><label>Show the issue for<select name="province">'+provinceOptions(p.key)+'</select></label><div class="actions"><button class="button alt" type="submit">Show it</button></div></form><p>'+sample+' Built from your real listings. Bike nights are added in their season.</p>'+
    '<div class="mail"><p class="muted">From: Stroked Motorsports Events<br>Subject: What’s on in '+p.name+': '+label+'</p><h2>What’s on in '+p.name+' this month</h2>'+
    (list.length ? '<ul>'+list.map(r => '<li><a href="/events/'+r.id+'/"><b>'+escape(r.payload.name)+'</b></a><br>'+escape([new Date(r.payload.date+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'}),r.payload.city].join(' · '))+'</li>').join('')+'</ul>' : '<p>It’s quiet in '+p.name+' this month. Know about something? Post it free on Stroked.</p>')+
    (inSeason.length ? '<h2>Bike nights</h2><ul>'+inSeason.map(b => '<li><b>'+b.day+'s, '+escape(b.name)+'</b><br>'+escape(b.place+' · '+b.time)+' (sample)</li>').join('')+'</ul>' : '')+
    '<p>Check dates with the organizer before you travel. Ride on.</p><p class="foot">You get this because you chose “Yes, send it” when you joined Stroked.<br><u>Unsubscribe</u> · <u>Change province</u><br>Stroked Motorsports Events, [your mailing address], info@stroked.ca</p></div></section>'};
}

function approvalsPage(url, now) {
  // The sample weekly nights count as booked, so a clash can be tried out.
  const booked = bikeNights.map(b => ({title:b.place,town:b.name,province:b.province,repeat:'weekly',date:nextBikeNight(b.day,b.season,now),months:b.season.split(' to ').map(m => months.indexOf(m)+1)}));
  return {title:'Waiting for your approval',description:'How the approval list would look for the administrator.',body:hero('ONLY YOU WOULD SEE THIS','Waiting for your approval','Everything riders send lands here first. Nothing shows on the site until you press Approve.')+
    '<section class="panel"><p>Try it: <a href="/photos#send">send a photo</a> or suggest a stop, shop or bike night, then come back. On the real site this sits in your administrator area, behind your two-step sign-in. In this preview it only holds what you tried in this browser.</p><p>To see two businesses want the same night, <a href="/host-a-bike-night">host a bike night</a> in Toronto on Thursday, '+new Date(nextBikeNight('Thursday','May to September',now)+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'})+'. The Sample Diner already has it.</p><div class="photos" data-queue data-booked="'+escape(JSON.stringify(booked))+'"></div><div class="empty" data-queue-empty><p>Nothing waiting.</p></div><div class="actions"><button class="button alt" type="button" data-queue-clear>Clear my test entries</button></div></section><section class="panel" data-mail-panel hidden><h2>Emails to businesses</h2><p>'+sample+' Nothing is really sent. This is what each business would get.</p><div data-mail-list></div></section>'};
}

const navigation = [['/provinces','Provinces'],['/photos','Photos'],['/stories','Stories'],['/bike-nights','Bike nights'],['/host-a-bike-night','Host a bike night'],['/wheres-this','Where’s this?'],['/make-a-day','Make a day of it'],['/good-stops','Good stops'],['/newsletter','Newsletter'],['/badge','Badge'],['/approvals','Your approvals']];
function layout(page, path) {
  return '<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0d1219"><link rel="icon" type="image/png" sizes="48x48" href="/icons/favicon-48.png"><title>'+escape(page.title)+' | Stroked</title><meta name="description" content="'+escape(page.description)+'"><meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="'+asset('assets/stroked-pages.css')+'"><link rel="stylesheet" href="'+asset('assets/stroked-community.css')+'"><script src="'+asset('assets/stroked-schedule.js')+'" defer></script><script src="'+asset('assets/stroked-community.js')+'" defer></script></head><body data-towns="'+escape(JSON.stringify(towns.map(t => [t.name,t.province,t.lat,t.lng])))+'"><a class="skip" href="#content">Skip to content</a>'+
    '<div class="preview-bar">Preview only. Events are real, anything marked Sample is made up, and forms send nothing.</div>'+
    '<header class="header"><a href="/" aria-label="Stroked Motorsports Events home"><img class="brand" src="/events-logo-1.png" alt="Stroked Motorsports Events"></a><p class="tagline">Find the ride. Share the event. Plan the turnout.</p><nav class="nav" aria-label="Main navigation"><a class="primary" href="/">Explore Events</a><a href="/#post-event">Post an Event</a><a href="/guides.html">Riding Guides</a><a href="/contact.html">Contact &amp; Help</a></nav><nav class="nav nav-sub" aria-label="Rider pages">'+
    navigation.map(([href,label]) => '<a href="'+href+'"'+(path === href || path.startsWith(href+'/') ? ' aria-current="page"' : '')+'>'+label+'</a>').join('')+'</nav></header><main id="content">'+page.body+'</main><footer class="footer"><p>Stroked Motorsports Events · Prince Edward Island, Canada</p><p><a href="/privacy.html">Privacy Policy</a></p></footer></body></html>';
}

export async function communityResponse(request, {fetcher = fetch, now = new Date()} = {}) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/,''), [,section,slug,extra] = path.split('/');
  const reply = (page,status=200) => new Response(layout(page,path),{status,headers:{...headers(request),'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  const missing = {title:'Page not found',description:'Page not found.',body:'<h1>Page not found</h1><p><a class="button" href="/">Explore events</a></p>'};
  if (!isPreviewHost(url.hostname.toLowerCase())) return new Response('Not found',{status:404,headers:{...headers(request,'text/plain; charset=utf-8'),'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  if (extra !== undefined || (slug && !['provinces','stories'].includes(section))) return reply(missing,404);
  const simple = {photos:photosPage,'wheres-this':wheresThisPage,'good-stops':goodStopsPage,badge:badgePage}[section];
  if (simple) return reply(simple());
  if (section === 'host-a-bike-night') return reply(hostPage(url,now));
  if (section === 'approvals') return reply(approvalsPage(url,now));
  if (section === 'bike-nights') return reply(bikeNightsPage(url,now));
  if (section === 'stories' && !slug) return reply(storiesPage());
  const province = provinces.find(p => p.slug === slug), story = stories.find(s => s.slug === slug);
  if ((section === 'provinces' && slug && !province) || (section === 'stories' && !story) || !['provinces','stories','make-a-day','newsletter'].includes(section)) return reply(missing,404);
  let rows;
  try { rows = await publicEvents(fetcher); } catch { return reply({title:'Please try again shortly',description:'Events are temporarily unavailable.',body:'<h1>Please try again shortly</h1><p>The event list did not load.</p>'},503); }
  if (section === 'provinces') return reply(province ? provincePage(province,rows,now) : provinceIndex(rows,now));
  if (section === 'stories') return reply(storyPage(story,rows,now));
  return reply(section === 'make-a-day' ? makeADayPage(rows,now) : newsletterPage(rows,now,url));
}
