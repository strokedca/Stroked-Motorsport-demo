// Rider community pages: provinces, photos, stories, bike nights and the newsletter.
// Only approved or published content is ever shown, and empty sections say so.
import {publicEvents, publicRows, escape, headers, endDay} from './public-events.mjs';
import {eventAssetVersions} from './event-asset-versions.mjs';
import {breakdownPage} from './breakdown-help.mjs';

const asset = path => '/'+path+(eventAssetVersions[path] ? '?v='+eventAssetVersions[path] : '');
const isPublic = host => ['stroked.ca','www.stroked.ca'].includes(host);
export const communityRoutes = Object.freeze(['/provinces','/photos','/stories','/bike-nights','/host-a-bike-night','/wheres-this','/make-a-day','/good-stops','/badge','/newsletter','/approvals']);
// Shown on preview addresses only. Moving a page into communityRoutes puts it on stroked.ca.
export const previewRoutes = Object.freeze(['/breakdown-help']);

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
const storyKinds = ['Club profile','Rider of the month','Rally recap'];

// Rides come from Stroked's own Maritimes guide.
const rides = [
  {province:'New Brunswick',near:/moncton|saint john/i,name:'Fundy coast',text:'Through Fundy National Park and Alma, then out to the Hopewell Rocks.'},
  {province:'PEI',near:/./,name:'North Cape Coastal Drive',text:'The quiet west end of the Island, out to the lighthouse and wind farm at North Cape.'},
  {province:'Nova Scotia',near:/yarmouth|hebbville|timberlea|seabright/i,name:'Lighthouse Route',text:"Along the South Shore through fishing villages, past Peggy's Cove, Mahone Bay and Lunenburg."}
];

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
// Real Canadian photos, free to use with credit. They are never shown as photos sent in by riders.
const commons = 'https://commons.wikimedia.org/wiki/File:', ccBy = ['CC BY 2.0','https://creativecommons.org/licenses/by/2.0/'], edge = "Explorers' Edge, Ride the Edge";
const heroPhotos = Object.freeze({
  highway:{file:'highway-118.jpg',width:1280,height:549,alt:'A motorcycle on an open highway between rock cuts at sunset',place:'Highway 118, Ontario',by:edge,licence:ccBy,source:'Highway_118_Rockcut_(10576396916).jpg'},
  forest:{file:'southwood-road.jpg',width:1135,height:486,alt:'A motorcycle coming around a bend in the woods',place:'Southwood Road, Ontario',by:edge,licence:ccBy,source:'Southwood_Road_(22)_(10576372166).jpg'},
  curve:{file:'aspdin-road.jpg',width:1135,height:486,alt:'A motorcycle on a long curve through the trees',place:'Aspdin Road, Ontario',by:edge,licence:ccBy,source:'Aspdin_Road_(3)_(10576600403).jpg'},
  stop:{file:'rosseau.jpg',width:1135,height:486,alt:'A red motorcycle parked outside a restaurant with flower baskets',place:'Rosseau, Ontario',by:edge,licence:ccBy,source:'Crossroads_Restaurant,_Rosseau_(1)_(10576385974).jpg'},
  harbour:{file:'gravenhurst.jpg',width:1280,height:549,alt:'A red touring motorcycle parked beside steamships at the wharf',place:'Gravenhurst, Ontario',by:edge,licence:ccBy,source:'Gravenhurst_(4)_(10576401556).jpg'}
});
const provincePhotos = Object.freeze({Ontario:'curve'});
const heroPhoto = key => { const p = heroPhotos[key];
  return p ? '<figure class="hero-photo"><img src="/assets/community/'+p.file+'" width="'+p.width+'" height="'+p.height+'" alt="'+escape(p.alt)+'"><figcaption>'+escape(p.place)+'. Photo by '+escape(p.by)+' (<a href="'+escape(commons+p.source)+'" rel="noopener">original</a>, <a href="'+p.licence[1]+'" rel="noopener license">'+p.licence[0]+'</a>), cropped.</figcaption></figure>' : ''; };
const hero = (eyebrow,title,text,photo) => '<section class="hero"><div class="eyebrow">'+eyebrow+'</div><h1>'+escape(title)+'</h1><p>'+text+'</p></section>'+heroPhoto(photo);
const note = '<p class="result" data-form-result role="status" hidden></p>';
// Signed-out riders see the way in; the form itself appears once they are signed in.
const memberOnly = (html, why='Sign in to send this. Joining is free.') => '<div data-signed-out><p>'+why+'</p></div><div data-member hidden>'+html+'</div>';
const suggestForm = (type,fields,button) => memberOnly('<form class="form" data-rider-form="'+type+'">'+fields+'<div class="actions"><button class="button" type="submit">'+button+'</button></div>'+note+'</form>');
const photoInput = (label,extra='') => '<label>'+label+'<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" '+extra+'></label><img class="lead-photo" data-photo-preview alt="Your photo" hidden>';
const permission = '<label class="pick"><input type="checkbox" name="permission" required><span>This is my photo, and people in it are fine with it being shared.</span></label><p class="muted">The photo is made smaller and hidden location data is removed before it is sent.</p>';
const mine = (title,kind='') => '<section class="panel" data-my-panel hidden><h2>'+title+'</h2><div class="photos" data-my-items="'+kind+'"></div>'+note+'</section>';
const field = (label,name,extra='') => '<label>'+label+'<input name="'+name+'" maxlength="120" '+extra+'></label>';
const provinceField = (selected='') => '<label>Province or territory<select name="province" required>'+provinceOptions(selected,'Choose one')+'</select></label>';
const approved = (type,empty,only='') => '<div class="three" data-approved="'+type+'" data-only="'+only+'" hidden></div><div class="empty" data-approved-empty="'+type+'"><p>'+empty+'</p></div>';
const photoGrid = (empty,only='',kind='photo') => '<div class="photos" data-photo-grid="'+only+'" data-kind="'+kind+'"></div><div class="empty" data-photo-empty><p>'+empty+'</p></div>';

function provinceIndex(rows, now) {
  const live = upcoming(rows, now);
  return {title:'Riding by province',description:'Events, clubs, shops and rider photos for every province and territory in Canada.',body:
    hero('ACROSS CANADA','Pick your province',"See what's on, who to ride with and where to stop.",'highway')+
    '<ul class="provinces">'+provinces.map(p => {const n = live.filter(r => r.payload.province === p.key).length;
      return '<li><a href="/provinces/'+p.slug+'">'+p.name+'<small>'+(n ? n+(n === 1 ? ' event' : ' events')+' coming up' : 'Be the first to add an event')+'</small></a></li>';}).join('')+'</ul>'};
}

function provincePage(p, rows, now) {
  const live = upcoming(rows, now).filter(r => r.payload.province === p.key), clubs = new Map();
  for (const {payload:e} of live) { const name = String(e.club||'').trim(); if (!name) continue;
    const club = clubs.get(name.toLowerCase()) || {name,count:0,kinds:new Set()}; club.count++; categoryNames(e).forEach(c => club.kinds.add(c)); clubs.set(name.toLowerCase(),club); }
  const pair = pairs(live)[0];
  const clubTiles = [...clubs.values()].sort((a,b) => b.count-a.count || a.name.localeCompare(b.name)).map(c =>
    '<div class="tile"><h3>'+escape(c.name)+'</h3><p class="muted">'+escape([...c.kinds].join(' · '))+'<br>'+c.count+(c.count === 1 ? ' event' : ' events')+' coming up</p></div>');
  return {title:'Riding in '+p.name,description:'Events, clubs, shops and rider photos in '+p.name+'.',body:
    hero('YOUR PROVINCE',p.name,live.length ? live.length+(live.length === 1 ? ' event' : ' events')+' coming up.' : 'Nothing listed yet. Yours could be the first.',provincePhotos[p.key])+
    '<section class="panel"><h2>What’s on next</h2>'+(live.length ? '<ul class="list">'+live.slice(0,6).map(eventItem).join('')+'</ul>'+
      (live.length > 6 ? '<details><summary>Show '+(live.length-6)+' more</summary><ul class="list">'+live.slice(6).map(eventItem).join('')+'</ul></details>' : '')
      : '<div class="empty"><p>Know about a ride, show or meet in '+p.name+'?</p><a class="button" href="/#post-event">Post an event free</a></div>')+'</section>'+
    '<section class="panel"><h2>Clubs and organizers</h2>'+(clubTiles.length ? '<div class="three">'+clubTiles.slice(0,6).join('')+'</div>'+
      (clubTiles.length > 6 ? '<details><summary>Show '+(clubTiles.length-6)+' more</summary><div class="three">'+clubTiles.slice(6).join('')+'</div></details>' : '')
      : '<div class="empty"><p>No clubs listed yet. A club shows here when it posts an event.</p></div>')+'</section>'+
    (pair ? '<section class="panel"><h2>Make a day of it</h2>'+pairCard(pair)+'</section>' : '')+
    '<section class="panel"><h2>Bike nights</h2>'+approved('bike-night','No bike nights listed in '+p.name+' yet.',p.key)+'<div class="actions"><a class="button alt" href="/bike-nights?province='+encodeURIComponent(p.key)+'">See times and say you’re going</a><a class="button alt" href="/host-a-bike-night">Host a bike night</a></div></section>'+
    '<section class="panel"><h2>Shops</h2>'+approved('shop','No shops listed in '+p.name+' yet. Know a good one?',p.key)+
      '<details><summary>Suggest a shop in '+p.name+'</summary>'+suggestForm('shop','<input type="hidden" name="province" value="'+p.key+'">'+field('Shop name','title','required')+field('Town','town','required')+field('What they do','details','placeholder="Repairs, parts, gear"'),'Send for approval')+'</details></section>'+
    '<section class="panel"><h2>Rider photos</h2>'+photoGrid('No photos from '+p.name+' yet.',p.key)+'<div class="actions"><a class="button" href="/photos#send">Send a photo</a></div></section>'};
}

function photosPage() {
  return {title:'Rider photos',description:'Photos from riders across Canada.',body:
    hero('FROM RIDERS','Rider photos','Your machine, your crew, your favourite stretch of road. Every photo is checked before it shows.','harbour')+
    photoGrid('No photos yet. Yours could be the first.')+
    '<section class="panel" id="send"><h2>Send a photo</h2>'+
    suggestForm('photo',photoInput('Photo','required')+
      field('Caption','title','required')+field('Town or area','town')+provinceField()+field('Name to show with it','credit','placeholder="First name or nickname"')+
      permission,'Send for approval')+'</section>'+mine('Photos you sent','photo')};
}

function storiesPage(real) {
  const card = (href,title,intro,kind,image) => '<article class="tile">'+image+'<b>'+escape(kind)+'</b><h3><a href="/stories/'+href+'">'+escape(title)+'</a></h3><p>'+escape(intro)+'</p></article>';
  return {title:'Stories',description:'Club profiles, rider of the month and rally recaps from across Canada.',body:
    hero('FROM THE ROAD AND TRAIL','Stories','The people and clubs behind the rides.','forest')+(real.length ? '<div class="three">'+real.map(s => card(escape(s.slug),s.title,s.intro,s.kind,storyPhoto(s))).join('')+'</div>' : '<div class="empty"><p>The first stories are on their way. Tell us who should be in them.</p></div>')+
    '<section class="panel"><h2>Know someone we should talk to?</h2>'+suggestForm('story-idea',field('Club, rider or rally','title','required')+provinceField()+'<label>Why them?<textarea name="details" rows="3" maxlength="600"></textarea></label>','Send the idea')+'</section>'};
}
const storyPhoto = s => s.photo_path ? '<img class="lead-photo" data-photo="'+escape(s.photo_path)+'" alt="'+escape(s.title)+'" hidden>' : '';
const nextDate = row => '<section class="panel"><h2>When’s the next one?</h2><ul class="list">'+eventItem(row)+'</ul></section>';

// Stories are plain text. A blank line starts a new paragraph and a line starting with # is a heading.
function storyPage(s, rows, now) {
  const next = upcoming(rows, now).find(r => r.id === s.event_id);
  return {title:s.title,description:s.intro,body:'<p class="crumbs"><a href="/stories">Stories</a></p>'+hero(escape(s.kind.toUpperCase()),s.title,escape(s.intro))+storyPhoto(s)+
    '<section class="panel">'+s.body.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.startsWith('#') ? '<h2>'+escape(l.replace(/^#+\s*/,''))+'</h2>' : '<p>'+escape(l)+'</p>').join('')+'</section>'+(next ? nextDate(next) : '')};
}

function bikeNightsPage(url) {
  const province = provinces.some(p => p.key === url.searchParams.get('province')) ? url.searchParams.get('province') : '';
  const townOptions = provinces.map(p => {const list = towns.filter(t => t.province === p.key); return '<optgroup label="'+p.name+'">'+list.map(t => '<option value="'+t.lat+','+t.lng+'">'+escape(t.name)+'</option>').join('')+'</optgroup>';}).join('');
  return {title:'Bike nights',description:'Regular bike nights and meets by province, town and day.',body:
    hero('EVERY WEEK','Bike nights','Regular meets by province, town and day. Pick your town to see the closest first, then say if you’re going.','harbour')+
    '<section class="panel form"><div class="filters"><label>Province or territory<select data-bn="province">'+provinceOptions(province,'All Canada')+'</select></label><label>Near<select data-bn="town"><option value="">Any town</option>'+townOptions+'</select></label>'+
    '<label>Within<select data-bn="distance"><option value="">Any distance</option><option value="50">50 km</option><option value="100" selected>100 km</option><option value="250">250 km</option></select></label><label>Day<select data-bn="day"><option value="">Any day</option>'+days.map(d => '<option>'+d+'</option>').join('')+'</select></label></div><p class="muted">Distances are straight lines from the middle of town, so the ride will be longer.</p></section>'+
    '<p data-bn-count role="status"></p><ul class="list pairs" data-bn-list></ul>'+
    '<div class="empty" data-bn-empty hidden><p>No bike nights here yet. Try a longer distance or another day, or host one below.</p></div>'+
    '<section class="panel"><h2>Run a diner, shop or lot riders would like?</h2><p>Invite them. Listing a bike night is free.</p><div class="actions"><a class="button" href="/host-a-bike-night">Host a bike night</a></div></section>'};
}

function hostPage(now) {
  const from = 'min="'+today(now)+'"';
  return {title:'Host a bike night',description:'Businesses across Canada can invite riders to a bike night, free.',body:
    hero('FOR BUSINESSES','Host a bike night','Got the parking and the coffee? Invite riders over, every week or just once. It’s free.','stop')+
    '<div class="three"><div class="tile"><h3>1. Tell us about it</h3><p>Pick the date you want, and a backup in case it’s taken.</p></div><div class="tile"><h3>2. We book your night</h3><p>If another business in your town has that night, we offer you the next open week. You get an email with all the details.</p></div><div class="tile"><h3>3. Riders find you</h3><p>It shows on the bike nights page, your province’s page and the monthly email.</p></div></div>'+
    '<section class="panel" data-my-panel hidden><h2>Your bike nights</h2><div class="three" data-my-nights></div>'+note+'</section>'+
    '<section class="panel"><h2>Invite riders</h2>'+memberOnly('<form class="form" data-host-form>'+field('Business name','title','required')+provinceField()+field('Town','town','required maxlength="80" list="townList"')+'<datalist id="townList">'+towns.map(t => '<option value="'+escape(t.name)+'">').join('')+'</datalist>'+field('Street address','address','required')+
      '<fieldset><legend>How often?</legend><label class="pick"><input type="radio" name="repeat" value="weekly" checked><span>Every week</span></label><label class="pick"><input type="radio" name="repeat" value="once"><span>One night only</span></label></fieldset>'+
      '<label>Date you want (or first date, if weekly)<input type="date" name="first" '+from+' required></label><label>Backup date (optional)<input type="date" name="backup" '+from+'></label>'+
      '<label data-when="weekly">Last date (optional)<input type="date" name="until" '+from+'></label>'+field('Start time','time','type="time" required')+
      '<label>What’s on for riders?<textarea name="details" rows="3" maxlength="600" placeholder="Food specials, music, covered parking"></textarea></label>'+photoInput('Photo of the place (optional)')+
      '<p class="muted">We email you at the address on your account. Riders don’t see it.</p><div class="actions"><button class="button" type="submit">Send for approval</button></div>'+note+'</form>','Sign in with a free account, so we can email you the date and details.')+'</section>'};
}

function wheresThisPage() {
  return {title:'Where’s this?',description:'A photo game for riders across Canada.',body:
    hero('THE PHOTO GAME','Where’s this?','One rider, one public place, one photo. Work out where it is, ride there and take the same shot with your machine. First one there sets the next place.')+
    '<section class="panel"><h2>The place to find</h2><div class="photos" data-round></div><div class="empty" data-round-empty><p>The first round is open. Send a photo of a public place, with a clue, and get it started.</p></div><div class="actions"><a class="button" href="#play" data-round-found hidden>I found it</a><a class="button alt" href="#place">Send a new place</a></div></section>'+
    '<div class="two"><section class="panel"><h2>How to play</h2><ol><li>Work out the place from the photo and clue.</li><li>Ride there and photograph your machine in the same spot.</li><li>Send it in. The first approved photo wins the round.</li><li>The winner sends a photo of the next place, with a clue.</li></ol></section><section class="panel"><h2>Keep it safe</h2><ul><li>Public places only. Never a home or private land.</li><li>Park legally and well off the road.</li><li>It’s first to send a photo, not a race. Take your time.</li></ul></section></div>'+
    '<section class="panel" id="play"><h2>I found it</h2>'+suggestForm('wheres-this','<input type="hidden" name="details" value="Found it">'+photoInput('Photo of your machine there','required')+field('Where is it?','title','required')+provinceField()+field('Name to show with it','credit')+permission,'Send for approval')+'</section>'+
    '<section class="panel" id="place"><h2>Send a new place</h2><p>Keep the answer to yourself. Riders see your photo, clue and province.</p>'+suggestForm('wheres-this','<input type="hidden" name="details" value="New place">'+photoInput('Photo of the place','required')+field('Your clue','title','required')+provinceField()+field('Name to show with it','credit')+permission,'Send for approval')+'</section>'+
    '<section class="panel" data-found-panel hidden><h2>Found so far</h2><div class="photos" data-found></div></section>'+    mine('Photos you sent','wheres-this')};
}

const pairs = rows => rows.filter(r => (r.payload.categories||[]).includes('Motorcycles')).map(row => ({row,ride:rides.find(x => x.province === row.payload.province && x.near.test(row.payload.city||''))})).filter(x => x.ride);
const pairCard = ({row,ride}) => '<div class="three"><div class="tile"><b>THE EVENT</b><h3><a href="/events/'+row.id+'/">'+escape(row.payload.name)+'</a></h3><p>'+escape(new Date(row.payload.date+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'})+' · '+row.payload.city)+'</p></div><div class="tile"><b>THE RIDE</b><h3><a href="/guides/maritimes-motorcycle-rides.html">'+escape(ride.name)+'</a></h3><p>'+escape(ride.text)+'</p></div><div class="tile"><b>THE STOP</b><h3><a href="/good-stops">Good stops</a></h3><p>Places riders recommend for food, fuel and a bed.</p></div></div>';
function makeADayPage(rows, now) {
  const seen = new Set(), list = pairs(upcoming(rows, now)).filter(x => !seen.has(x.ride.name) && seen.add(x.ride.name));
  return {title:'Make a day of it',description:'An event, a ride and a stop, put together.',body:hero('PLAN A DAY','Make a day of it','An event, a ride nearby and somewhere good to stop.','curve')+
    (list.length ? list.map(x => '<section class="panel">'+pairCard(x)+'</section>').join('') : '<div class="empty"><p>New days are added as events are listed.</p></div>')+
    '<section class="panel"><h2>Outside the Maritimes?</h2><p>The rides here come from Stroked’s Maritimes guide. Tell us about a good one where you live.</p>'+suggestForm('ride',provinceField()+field('Road or trail','title','required')+field('Nearest town','town')+field('What makes it good?','details'),'Send for approval')+'</section>'+approved('ride','No rides from riders yet.')};
}

function goodStopsPage() {
  return {title:'Good stops',description:'Places riders recommend across Canada.',body:hero('RIDER RECOMMENDED','Good stops','Places to eat, stay, fuel up or get a hand, passed on by riders.','stop')+
    approved('stop','No stops yet. Pass on a good one.')+
    '<section class="panel"><h2>Recommend a stop</h2>'+suggestForm('stop',field('Name of the place','title','required')+field('Town','town','required')+provinceField()+field('Why do riders like it?','details','required'),'Send for approval')+'</section>'};
}

function badgePage() {
  const code = '<a href="https://stroked.ca/"><img src="https://stroked.ca/assets/community/find-us-on-stroked.svg" width="300" height="84" alt="Find us on Stroked"></a>';
  return {title:'Find us on Stroked',description:'A badge for clubs and organizers.',body:hero('FOR CLUBS AND ORGANIZERS','Find us on Stroked','Put this badge on your own site so riders can find your events and RSVP.')+
    '<section class="panel"><img class="badge-img" src="/assets/community/find-us-on-stroked.svg" width="300" height="84" alt="Find us on Stroked"><h2>Copy this into your website</h2><textarea class="code" readonly aria-label="Badge code" data-badge-code>'+escape(code)+'</textarea><div class="actions"><button class="button" type="button" data-copy-badge>Copy the code</button></div><p class="muted" data-copy-result role="status"></p><p class="muted">To send riders straight to your own event, change https://stroked.ca/ in the code to your event page’s address.</p></section>'};
}

function newsletterPage(rows, now, url) {
  const p = provinces.find(x => x.key === url.searchParams.get('province')) || provinces.find(x => x.key === 'Nova Scotia');
  // Late in a month, show the issue that would go out on the first of the next one.
  let [year,month,day] = today(now).split('-').map(Number); if (day > 20) { month++; if (month > 12) { month = 1; year++; } }
  const start = year+'-'+String(month).padStart(2,'0')+'-01', end = new Date(Date.UTC(year,month,0)).toISOString().slice(0,10), label = new Date(start+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',month:'long',year:'numeric'});
  const list = upcoming(rows, now).filter(r => r.payload.province === p.key && r.payload.date <= end && endDay(r.payload) >= start);
  return {title:'The Stroked monthly',description:"What's on near you, once a month.",body:hero('FOR MEMBERS','What’s on near you, once a month','One email with the rides, shows and meets in your province.')+
    '<section class="panel"><h2>Your choice</h2>'+memberOnly('<form class="form" data-newsletter-form><fieldset><legend>Want what’s on near you each month?</legend><label class="pick"><input type="radio" name="monthly" value="yes" required><span>Yes, send it</span></label><label class="pick"><input type="radio" name="monthly" value="no" required><span>No thanks</span></label></fieldset>'+provinceField()+'<p class="muted">Sent by Stroked Motorsports Events. You can stop it any time here or from any issue.</p><div class="actions"><button class="button" type="submit">Save my choice</button></div>'+note+'</form>','It’s for members, and joining is free. New members are asked when they join.')+'</section>'+
    '<section class="panel" id="example"><h2>What the email looks like</h2><form class="form" action="/newsletter#example" method="get"><label>Show the issue for<select name="province">'+provinceOptions(p.key)+'</select></label><div class="actions"><button class="button alt" type="submit">Show it</button></div></form><p>An example built from today’s listings. Booked bike nights are added below the events.</p>'+
    '<div class="mail"><p class="muted">From: Stroked Motorsports Events<br>Subject: What’s on in '+p.name+': '+label+'</p><h2>What’s on in '+p.name+' this month</h2>'+
    (list.length ? '<ul>'+list.map(r => '<li><a href="/events/'+r.id+'/"><b>'+escape(r.payload.name)+'</b></a><br>'+escape([new Date(r.payload.date+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'}),r.payload.city].join(' · '))+'</li>').join('')+'</ul>' : '<p>It’s quiet in '+p.name+' this month. Know about something? Post it free on Stroked.</p>')+
    '<p>Check dates with the organizer before you travel. Ride on.</p><p class="foot">You get this because you chose “Yes, send it” on Stroked.<br><u>Unsubscribe</u><br>Stroked Motorsports Events, info@stroked.ca</p></div></section>'};
}

function approvalsPage(now) {
  const [year,month] = today(now).split('-').map(Number), choices = [0,1].map(n => new Date(Date.UTC(year,month-1+n,1)));
  return {title:'Waiting for your approval',description:'Administrator page.',body:hero('ADMINISTRATOR ONLY','Waiting for your approval','Everything riders send lands here first. Nothing shows on the site until you press Approve.')+
    '<section class="panel" data-admin-gate><p>Checking your sign-in…</p></section><div data-admin hidden>'+
    '<section class="panel" data-queue-panel>'+note+'<div class="photos" data-queue></div><div class="empty" data-queue-empty><p>Nothing waiting.</p></div></section>'+
    '<section class="panel" data-showing-panel><h2>On the site now</h2>'+note+'<ul class="list pairs" data-showing></ul><div class="empty" data-showing-empty><p>Nothing from riders yet.</p></div></section>'+
    '<section class="panel"><h2>Stories</h2><ul class="list pairs" data-story-list></ul><form class="form" data-story-form><input type="hidden" name="id"><input type="hidden" name="slug"><input type="hidden" name="photo_path"><label>What kind of story?<select name="kind">'+storyKinds.map(k => '<option>'+k+'</option>').join('')+'</select></label>'+field('Title','title','required minlength="3"')+
      '<label>One or two sentences to introduce it<textarea name="intro" rows="2" maxlength="300" minlength="3" required></textarea></label><label>The story<textarea name="body" rows="12" maxlength="20000" minlength="20" required placeholder="Leave a blank line between paragraphs. Start a line with # to make it a heading."></textarea></label>'+photoInput('Photo (optional)')+
      '<label>Link to its next event on Stroked (optional)<input name="event" type="url" maxlength="300"></label><label class="pick"><input type="checkbox" name="published"><span>Publish it now. Leave this off to keep a draft.</span></label><div class="actions"><button class="button" type="submit">Save story</button></div>'+note+'</form></section>'+
    '<section class="panel" data-issue-panel><h2>Monthly newsletter</h2><form class="form" data-address-form><label>Mailing address shown in every issue<input name="address" maxlength="200" minlength="10" required placeholder="A post office box is fine"></label><div class="actions"><button class="button alt" type="submit">Save address</button></div>'+note+'</form>'+
      '<form class="form" data-issue-form><label>Issue<select name="month">'+choices.map(d => '<option value="'+d.toISOString().slice(0,10)+'">'+d.toLocaleDateString('en-CA',{timeZone:'UTC',month:'long',year:'numeric'})+'</option>').join('')+'</select></label></form><div data-issue></div>'+note+'</section></div>'};
}

const navigation = [['/provinces','Provinces'],['/photos','Photos'],['/stories','Stories'],['/bike-nights','Bike nights'],['/host-a-bike-night','Host a bike night'],['/wheres-this','Where’s this?'],['/make-a-day','Make a day of it'],['/good-stops','Good stops'],['/newsletter','Newsletter'],['/badge','Badge']];
const previewNavigation = [['/breakdown-help','Breakdown help']];
function layout(page, path, live, indexed) {
  const link = 'https://stroked.ca'+path;
  return '<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0d1219"><link rel="icon" type="image/png" sizes="48x48" href="/icons/favicon-48.png"><title>'+escape(page.title)+' | Stroked</title><meta name="description" content="'+escape(page.description)+'">'+(indexed ? '<link rel="canonical" href="'+escape(link)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Stroked Motorsports Events"><meta property="og:url" content="'+escape(link)+'"><meta property="og:title" content="'+escape(page.title)+'"><meta property="og:description" content="'+escape(page.description)+'"><meta property="og:image" content="https://stroked.ca/stroked-share.jpg"><meta name="twitter:card" content="summary_large_image">' : '<meta name="robots" content="noindex, nofollow">')+'<link rel="stylesheet" href="'+asset('assets/stroked-pages.css')+'"><link rel="stylesheet" href="'+asset('assets/stroked-community.css')+'">'+(page.style ? '<link rel="stylesheet" href="'+asset(page.style)+'">' : '')+'<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.110.1/dist/umd/supabase.min.js" integrity="sha384-fx4y4cDx8NYfissnVzdGJY3yVXWY3rn5ab5HTUjpvgT35oDiyAbjjqnLhnRmESNE" crossorigin="anonymous" defer></script><script src="'+asset('assets/stroked-config.js')+'" defer></script><script src="'+asset('assets/stroked-core.js')+'" defer></script><script src="'+asset('assets/stroked-community.js')+'" defer></script>'+(page.script ? '<script src="'+asset(page.script)+'" defer></script>' : '')+'</head><body data-towns="'+escape(JSON.stringify(towns.map(t => [t.name,t.province,t.lat,t.lng])))+'"><a class="skip" href="#content">Skip to content</a>'+
    (live ? '' : '<div class="preview-bar">'+(page.bar || 'Preview. What you send here is saved for real, and emails are really sent.')+'</div>')+
    '<header class="header"><a href="/" aria-label="Stroked Motorsports Events home"><img class="brand" src="/events-logo-1.png" alt="Stroked Motorsports Events"></a><p class="tagline">Find the ride. Share the event. Plan the turnout.</p><nav class="nav" aria-label="Main navigation"><a class="primary" href="/">Explore Events</a><a href="/#post-event">Post an Event</a><a href="/guides.html">Riding Guides</a><a href="/contact.html">Contact &amp; Help</a><span class="nav-account"><a class="primary" data-visitor href="/?join=1">Join free</a><a data-visitor href="/?alerts=1">Sign in</a><a class="primary" data-account hidden href="/?alerts=1">My account</a></span></nav><nav class="nav nav-sub" aria-label="Rider pages">'+
    [...(live ? [] : previewNavigation),...navigation].map(([href,label]) => '<a href="'+href+'"'+(path === href || path.startsWith(href+'/') ? ' aria-current="page"' : '')+'>'+label+'</a>').join('')+'</nav></header><main id="content"><p class="result error" data-connection role="status" hidden>Some of this page could not load. Please reload it.</p>'+page.body+'</main><footer class="footer"><p>Stroked Motorsports Events · Prince Edward Island, Canada</p><p><a href="/privacy.html">Privacy Policy</a></p></footer></body></html>';
}

export async function communityResponse(request, {fetcher = fetch, now = new Date()} = {}) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/,''), [,section,slug,extra] = path.split('/');
  const base = headers(request), live = isPublic(url.hostname.toLowerCase());
  const reply = (page,status=200) => { const indexed = live && status === 200 && section !== 'approvals'; return new Response(layout(page,path,live,indexed),{status,headers:{...base,...(indexed ? {} : {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}),...(page.location ? {'Permissions-Policy':'camera=(), microphone=(), geolocation=(self)'} : {}),'Content-Security-Policy':base['Content-Security-Policy'].replace("img-src 'self' data:","img-src 'self' data: blob: https://*.supabase.co")}}); };
  const missing = {title:'Page not found',description:'Page not found.',body:'<h1>Page not found</h1><p><a class="button" href="/">Explore events</a></p>'};
  if (extra !== undefined || (slug && !['provinces','stories'].includes(section))) return reply(missing,404);
  if (section === 'breakdown-help' && !live) return reply(breakdownPage());
  const simple = {photos:photosPage,'wheres-this':wheresThisPage,'good-stops':goodStopsPage,badge:badgePage}[section];
  if (simple) return reply(simple());
  if (section === 'host-a-bike-night') return reply(hostPage(now));
  if (section === 'approvals') return reply(approvalsPage(now));
  if (section === 'bike-nights') return reply(bikeNightsPage(url));
  const province = provinces.find(p => p.slug === slug);
  if ((section === 'provinces' && slug && !province) || !['provinces','stories','make-a-day','newsletter'].includes(section)) return reply(missing,404);
  let rows, real = [];
  try { [rows,real] = await Promise.all([publicEvents(fetcher),section === 'stories' ? publicRows('stories',fetcher) : []]); } catch { return reply({title:'Please try again shortly',description:'Events are temporarily unavailable.',body:'<h1>Please try again shortly</h1><p>The event list did not load.</p>'},503); }
  if (section === 'provinces') return reply(province ? provincePage(province,rows,now) : provinceIndex(rows,now));
  if (section === 'stories') {
    if (!slug) return reply(storiesPage(real));
    const story = real.find(s => s.slug === slug);
    return story ? reply(storyPage(story,rows,now)) : reply(missing,404);
  }
  return reply(section === 'make-a-day' ? makeADayPage(rows,now) : newsletterPage(rows,now,url));
}

export const sitemapPaths = Object.freeze([...communityRoutes.filter(path => path !== '/approvals'),...provinces.map(p => '/provinces/'+p.slug)]);
