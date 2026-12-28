// Breakdown help: repair, tires, towing and boosts, starting with Prince Edward Island.
// Every listing is a real business. `source` says where its number was read, and `checked` when.
// Never add a rating, a service or an hour here that the source does not state.
import {escape} from './public-events.mjs';

export const needs = Object.freeze([['tow','Tow'],['boost','Boost'],['tire','Tire'],['repair','Repair']]);
// Town centres, rounded. Used for rough straight-line distances.
export const areas = Object.freeze([['Alberton',46.81,-64.07],['Summerside',46.40,-63.79],['Charlottetown',46.24,-63.13],['Montague',46.17,-62.65],['Souris',46.36,-62.25]]);

const checked = '2026-12-28', own = 'their website', directory = 'the Yellow Pages';
export const listings = Object.freeze([
  {id:'westisle-towing',name:'WestIsle Towing',town:'Cascumpec',address:'13746 Cascumpec Road',phone:'902-853-2618',needs:['tow','boost'],always:true,area:'Alberton, O’Leary, Tignish and West Prince',lat:46.76,lng:-64.07,source:own},
  {id:'dennis-motors',name:'Dennis Motors',town:'Ellerslie',address:'833 Ellerslie Road',phone:'902-831-2229',needs:['repair'],hours:'Mon to Fri 8 to 6, Sat 8 to 1',bikes:true,lat:46.62,lng:-63.93,source:own},
  {id:'island-towing',name:'Island Towing & Recovery',town:'Summerside',address:'626B South Drive',phone:'902-436-9734',needs:['tow','boost'],always:true,bikes:true,area:'All of PEI',lat:46.40,lng:-63.79,source:own+' and '+directory},
  {id:'midnight-towing',name:'Midnight Towing',town:'Summerside',address:'665 Water Street East',phone:'902-439-3028',needs:['tow'],always:true,area:'All of PEI',lat:46.40,lng:-63.79,source:directory},
  {id:'centennial-summerside',name:'Centennial Auto Sport & Tire',town:'Summerside',address:'616 South Drive',phone:'902-436-1022',needs:['repair'],bikes:true,lat:46.40,lng:-63.79,source:own},
  {id:'kevins',name:'Kevin’s Auto Repair & Towing',town:'Bonshaw',address:'1248 New Argyle Road',phone:'902-675-3401',needs:['tow','boost'],always:true,area:'All of PEI',lat:46.20,lng:-63.35,source:own},
  {id:'griffins',name:'Griffin’s 24hr Auto Rescue',town:'Clyde River',address:'859 Bannockburn Road',phone:'902-626-7380',needs:['tow','boost'],always:true,bikes:true,lat:46.21,lng:-63.26,source:directory},
  {id:'comptons-towing',name:'Compton’s Towing',town:'North Milton',address:'1066 Rustico Road',phone:'902-388-8583',needs:['tow','boost','tire'],always:true,bikes:true,lat:46.31,lng:-63.22,source:directory},
  {id:'coopers-towing',name:'Cooper’s Towing Service',town:'Charlottetown',phone:'902-629-1212',needs:['tow','boost','tire'],always:true,bikes:true,lat:46.24,lng:-63.13,source:directory},
  {id:'shaws-towing',name:'Shaw’s Towing Service',town:'Charlottetown',address:'419 Mount Edward Road',phone:'902-894-4012',needs:['tow','boost'],always:true,bikes:true,lat:46.24,lng:-63.13,source:'the N49 business directory'},
  {id:'larrys-cycle',name:'Larry’s Cycle',town:'Charlottetown',address:'69 St. Peters Road',phone:'902-894-7835',needs:['repair','tire'],bikes:true,lat:46.24,lng:-63.13,source:directory},
  {id:'centennial-charlottetown',name:'Centennial Auto Sport & Tire',town:'Charlottetown',address:'251 Sherwood Road',phone:'902-892-2453',needs:['repair'],bikes:true,lat:46.24,lng:-63.13,source:own},
  {id:'bolger-motorsports',name:'Bolger Motorsports',town:'Charlottetown',address:'22 Exhibition Drive',phone:'902-892-5400',needs:['repair'],hours:'Mon to Fri 9 to 5, Sat 9 to 12',lat:46.24,lng:-63.13,source:own},
  {id:'toy-master',name:'Toy Master Motorsports (Red Rock)',town:'Winsloe',address:'5 Campbell Road',phone:'902-894-5287',needs:['repair'],hours:'Mon to Fri 8:30 to 5:30, Sat 9 to 1',lat:46.29,lng:-63.17,source:own},
  {id:'campbells-montague',name:'Campbell’s Towing, Montague',town:'Montague',phone:'902-838-4090',needs:['tow','boost','tire'],always:true,area:'Kings County and all of PEI',lat:46.17,lng:-62.65,source:own},
  {id:'campbells-dundas',name:'Campbell’s Towing, Dundas',town:'Dundas',phone:'902-583-2370',needs:['tow','boost','tire'],always:true,area:'Kings County and all of PEI',lat:46.33,lng:-62.50,source:own},
  {id:'brudenell-tire',name:'Brudenell Tire Centre',town:'Montague',address:'16 MacDonald Road',phone:'902-838-2531',needs:['tire'],hours:'Mon to Fri 8 to 5, Sat 8 to 12',lat:46.17,lng:-62.65,source:own},
  {id:'cjs-towing',name:'CJ’s Towing',town:'Souris',address:'972 Route 2',phone:'902-687-3520',needs:['tow'],lat:46.36,lng:-62.25,source:directory}
].map(l => Object.freeze({...l,checked})));

const niceDay = day => new Date(day+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric'});
const stars = id => '<fieldset class="stars"><legend>How was the service?</legend><div>'+[5,4,3,2,1].map(n => '<input type="radio" name="stars" value="'+n+'" id="'+id+'-'+n+'" required><label for="'+id+'-'+n+'"><span aria-hidden="true">★</span><span class="sr">'+n+(n === 1 ? ' star' : ' stars')+'</span></label>').join('')+'</div></fieldset>';
const note = '<p class="result" data-help-result role="status" hidden></p>';

const card = l => '<li class="help-card" data-help="'+l.id+'" data-needs="'+l.needs.join(' ')+'" data-lat="'+l.lat+'" data-lng="'+l.lng+'"'+(l.always ? ' data-always' : '')+'>'+
  '<h3>'+escape(l.name)+'</h3><p class="help-place">'+escape([l.address,l.town].filter(Boolean).join(', '))+'<span data-help-km></span></p>'+
  '<ul class="help-tags">'+needs.filter(([key]) => l.needs.includes(key)).map(([,label]) => '<li>'+label+'</li>').join('')+(l.always ? '<li class="open">24 hours</li>' : '')+'</ul>'+
  '<a class="help-call" href="tel:+1'+l.phone.replace(/-/g,'')+'" aria-label="Call '+escape(l.name)+', '+l.phone+'">Call '+l.phone+'</a>'+
  '<p>'+(l.bikes ? 'Lists motorcycles.' : 'Ask if they take motorcycles.')+(l.hours ? ' '+escape(l.hours)+'.' : l.always ? '' : ' Call for hours.')+(l.area ? ' Covers '+escape(l.area)+'.' : '')+'</p>'+
  '<p class="help-score" data-help-score>No ratings yet</p>'+
  '<details><summary>Rate this service</summary><form class="form" data-help-rate>'+stars(l.id)+'<label>What happened? (optional)<textarea name="comment" rows="2" maxlength="400"></textarea></label><div class="actions"><button class="button" type="submit">Save my rating</button></div>'+note+'</form></details>'+
  '<p class="muted">Number from '+l.source+', checked '+niceDay(l.checked)+'.</p></li>';

export function breakdownPage() {
  const pick = (value,label,on) => '<label class="need"><input type="radio" name="need" value="'+value+'"'+(on ? ' checked' : '')+'><span>'+label+'</span></label>';
  return {title:'Breakdown help in PEI',description:'Repair, tires, towing and boosts for riders in Prince Edward Island.',script:'assets/stroked-breakdown.js',style:'assets/stroked-breakdown.css',location:true,bar:'Preview. Only you and people with this link can see it. Nobody has phoned these numbers yet, and ratings stay on your device.',body:
    '<section class="hero"><div class="eyebrow">PRINCE EDWARD ISLAND</div><h1>Breakdown help</h1><p>A tow, a boost, a tire or a repair, with a number to call.</p></section>'+
    '<p class="help-911"><strong>Hurt, or stopped somewhere dangerous? <a href="tel:911">Call 911</a> first.</strong> Get yourself well off the road, then call for the bike.</p>'+
    '<section class="panel" aria-label="Find help"><fieldset class="needs"><legend>What do you need?</legend><div>'+pick('','Everything',true)+needs.map(([value,label]) => pick(value,label)).join('')+'</div></fieldset>'+
    '<div class="help-where"><label>Closest to<select data-help-area><option value="">All of PEI</option>'+areas.map(([name,lat,lng]) => '<option value="'+lat+','+lng+'">'+name+'</option>').join('')+'</select></label><button class="button alt" type="button" data-help-locate>Use my location</button></div>'+
    '<label class="pick"><input type="checkbox" data-help-always><span>Open 24 hours only</span></label><p class="muted" data-help-note role="status">Your location stays on your phone. Distances are straight lines from the middle of town.</p></section>'+
    '<p data-help-count role="status">'+listings.length+' services</p><ul class="help-list" data-help-list>'+listings.map(card).join('')+'</ul>'+
    '<div class="empty" data-help-empty hidden><p>Nothing listed for that yet. Try “Everything”, or turn off “Open 24 hours only”.</p></div>'+
    '<section class="panel"><h2>Riding where there’s no signal?</h2><p>Save this list to your phone before you leave. If the page won’t load on the road, open it again and the saved list shows.</p><div class="actions"><button class="button" type="button" data-help-save>Save the list to my phone</button></div>'+note+'</section>'+
    '<section class="panel"><h2>Know someone who should be here?</h2><p>A shop or tow truck that has looked after riders. We check every one before it’s listed.</p><form class="form" data-help-suggest><label>Name of the business<input name="name" maxlength="120" required></label><label>Town<input name="town" maxlength="80" required></label><label>Phone<input name="phone" type="tel" maxlength="30" required></label><label>What do they do for riders?<input name="details" maxlength="300" placeholder="Towing, tires, repairs"></label><div class="actions"><button class="button" type="submit">Send for approval</button></div>'+note+'</form></section>'+
    '<p class="muted">Ratings are riders’ own opinions. Stroked doesn’t run these businesses, so ask about price and wait time when you call.</p>'};
}
