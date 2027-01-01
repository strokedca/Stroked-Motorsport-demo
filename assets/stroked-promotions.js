/* Administrator-created site promotions. Payment collection is never part of this workflow. */
'use strict';
window.StrokedPromotions = Object.freeze({
  mount({db, rpc, config, openAccount, getAccount, getEvents, getSelectedEvent}) {
    const $ = id => document.getElementById(id);
    const node = (tag, value='') => {const n=document.createElement(tag);n.textContent=String(value);return n;};
    const categories=['Motorcycles','Cars & trucks','Classic cars','ATVs / Off-road','Snowmobiles','Motocross / Dirt track'];
    const environment=config.testing?'testing':'production', bucket='stroked-promotion-images';
    let administrator=false, epoch=0, editingId=null, managerRows=[], publicRows=[], eventRows=[], booking=null;
    let media={cover:'',photos:[],sponsor_image:''};
    const dockButton=node('button','Add promotion');dockButton.type='button';dockButton.id='sv56OpenPromotions';dockButton.className='secondary';dockButton.hidden=true;
    document.querySelector('.account-dock').append(dockButton);
    const section=document.createElement('section');section.id='sv56PromotionAdmin';
    section.innerHTML=`<h3>Site promotions — administrator</h3><p>You can publish local events, charity events and community announcements at no charge. Choose any of the same three promotion options below.</p>
      <form id="sv56PromotionForm" class="sv5Card"><h3 id="sv56PromotionFormHeading">Add a promotion</h3>
      <div class="grid"><label>Related approved event (optional)<select id="sv56PromotionEvent" name="event_id"><option value="">Separate announcement</option></select></label><label>Promotion type<select name="kind"><option>Local event</option><option>Charity event</option><option>Community announcement</option><option>Business advertisement</option></select></label></div>
      <label>Promotion title<input name="title" minlength="3" maxlength="100" required></label><label>Short headline<input name="tagline" maxlength="160"></label>
      <p id="sv56BusinessBannerHelp" class="account-help" hidden>Active business advertisements rotate in the banner above the event search. Each business can have its own website link. Use a wide cover image and a short headline for the banner.</p>
      <label>Details<textarea name="description" maxlength="1600" rows="4"></textarea></label><label>Event, charity or business website (optional)<input name="link" type="url" maxlength="500" placeholder="https://"></label>
      <div class="sv56-upgrade-options"><label class="sv56-upgrade"><span><input name="featured" type="checkbox" checked> <strong>Featured Event</strong></span><small>Highlight this promotion and give its linked event priority in relevant listings.</small><strong class="sv56-free">Free admin option</strong></label>
      <label class="sv56-upgrade"><span><input name="enhanced" type="checkbox"> <strong>Enhanced Event Page</strong></span><small>Add a photo gallery to this promotion and its linked event page.</small><strong class="sv56-free">Free admin option</strong></label>
      <label class="sv56-upgrade"><span><input name="spotlight" type="checkbox"> <strong>Sponsor Spotlight</strong></span><small>Display a sponsor name, optional logo and website link prominently.</small><strong class="sv56-free">Free admin option</strong></label></div>
      <fieldset><legend>Category placement</legend><label class="sv56-inline"><input name="all_categories" type="checkbox" checked> All categories</label><div id="sv56CategoryChoices" class="checks">${categories.map(c=>`<label class="check"><input type="checkbox" name="promotion_category" value="${c}"><span>${window.StrokedVehicles?.label(c)||c}</span></label>`).join('')}</div><p class="account-help">Clear All categories and select where this promotion belongs. Targeted promotions appear only when a matching category is selected and on matching event pages. Separate Sponsor Spotlights appear on matching events; linked promotions stay with their linked event.</p></fieldset><label>Cover photo or event poster (optional)<input name="cover_file" type="file" accept="image/jpeg,image/png,image/webp"></label><label class="sv56-inline"><input name="clear_cover" type="checkbox"> Remove current cover</label>
      <div id="sv56GalleryFields" hidden><label>Gallery photos — up to six (optional)<input name="gallery_files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><p class="account-help">A new selection replaces the current gallery. Leave it blank to keep existing photos.</p><label class="sv56-inline"><input name="clear_gallery" type="checkbox"> Remove current gallery</label></div>
      <div id="sv56SponsorFields" hidden><label>Sponsor name<input name="sponsor_name" maxlength="120"></label><label>Sponsor website (optional)<input name="sponsor_link" type="url" maxlength="500" placeholder="https://"></label><label>Sponsor logo (optional)<input name="sponsor_file" type="file" accept="image/jpeg,image/png,image/webp"></label><label class="sv56-inline"><input name="clear_sponsor" type="checkbox"> Remove current sponsor logo</label></div>
      <p class="account-help">Photos: JPEG, PNG or WebP, up to 5 MB each. PDF posters must be converted to an image first. Publish images you own or have permission to use.</p><div id="sv56MediaPreview" class="sv56-media-preview"></div>
      <div class="grid"><label>Show from<input name="start_date" type="date" required></label><label>Show until (optional)<input name="end_date" type="date"></label></div>
      <label class="sv56-inline"><input name="active" type="checkbox" checked> Show this promotion on the site</label>
      <div class="actions"><button type="submit">Publish promotion — no charge</button><button type="button" id="sv56NewPromotion" class="secondary">New / clear form</button></div><p id="sv56PromotionStatus" role="status" aria-live="polite"></p></form>
      <h3>Your site promotions</h3><div id="sv56PromotionList"></div>`;
    $('sv5Admin').append(section);
    const sales=document.createElement('details');sales.className='sv56-sales-pitch';sales.innerHTML='<summary>Sales pitch for local businesses</summary><label>Copy or personalize this introduction<textarea id="sv56SalesPitch" rows="9" readonly></textarea></label><button type="button" id="sv56CopySalesPitch" class="secondary">Copy sales pitch</button><p id="sv56SalesCopyStatus" role="status"></p>';section.append(sales);
    $('sv56SalesPitch').value=window.StrokedSalesPitch||'';
    $('sv56CopySalesPitch').onclick=async()=>{try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText($('sv56SalesPitch').value);$('sv56SalesCopyStatus').textContent='Sales pitch copied.';}catch{$('sv56SalesPitch').focus();$('sv56SalesPitch').select();$('sv56SalesCopyStatus').textContent='Sales pitch selected. Use Copy on your device.';}};

    const board=document.createElement('section');board.id='sv56PromotionBoard';board.className='sv56-promotion-board';board.hidden=true;board.setAttribute('aria-label','Event board promotions');
    board.innerHTML='<h2>Event Board Promotions</h2><div id="sv56PublicPromotions" class="sv56-public-promotions"></div>';
    $('calendarViewDetails').after(board);
    const businessBanner=document.createElement('section');businessBanner.id='sv56BusinessBanner';businessBanner.className='sv56-business-banner';businessBanner.hidden=true;businessBanner.setAttribute('aria-label','Featured businesses');businessBanner.setAttribute('aria-roledescription','carousel');
    businessBanner.innerHTML='<div class="sv56-business-heading"><p>Featured businesses</p><span>Advertisement</span></div><div id="sv56BusinessSlides"></div><div id="sv56BusinessControls" class="sv56-business-controls" hidden><button type="button" id="sv56BusinessPrevious" class="secondary" aria-label="Previous business">‹</button><div id="sv56BusinessDots" class="sv56-business-dots" aria-label="Choose a business"></div><button type="button" id="sv56BusinessNext" class="secondary" aria-label="Next business">›</button><span id="sv56BusinessCount"></span><button type="button" id="sv56BusinessPause" class="secondary">Pause rotation</button></div><p id="sv56BusinessStatus" class="sv56-business-status" role="status" aria-live="polite"></p>';
    $('browse').prepend(businessBanner);
    const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let businessRows=[],businessIndex=0,businessSignature='',businessTimer,businessPaused=!!reducedMotion?.matches,businessHover=false,businessFocus=false;
    const form=$('sv56PromotionForm'), field=name=>form.elements.namedItem(name);
    const categoryInputs=()=>Array.from(form.querySelectorAll('[name=promotion_category]'));
    function categoryControls(){categoryInputs().forEach(i=>i.disabled=field('all_categories').checked);}
    field('all_categories').addEventListener('change',categoryControls);
    const targets=p=>Array.isArray(p.categories)?p.categories:[];
    const matches=(p,cats)=>!targets(p).length||targets(p).some(c=>cats.includes(c));
    const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Halifax',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
    function https(value){if(!value)return '';try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
    function imageUrl(path){if(!path||!new RegExp('^'+environment+'/[a-f0-9-]{36}\\.(jpg|png|webp)$').test(path))return '';return config.url.replace(/\/$/,'')+'/storage/v1/object/public/'+bucket+'/'+path;}
    function image(path,alt){const src=imageUrl(path);if(!src)return null;const img=node('img');img.src=src;img.alt=alt;img.loading='lazy';return img;}
    function status(text,error=false){$('sv56PromotionStatus').textContent=text;$('sv56PromotionStatus').classList.toggle('account-error',error);}
    function busy(value){form.querySelectorAll('button').forEach(b=>b.disabled=value);}
    function optionsChanged(){const enhanced=field('enhanced').checked,spotlight=field('spotlight').checked;$('sv56GalleryFields').hidden=!enhanced;$('sv56SponsorFields').hidden=!spotlight;field('sponsor_name').required=spotlight;field('sponsor_name').disabled=!spotlight;$('sv56BusinessBannerHelp').hidden=field('kind').value!=='Business advertisement';}
    for(const key of ['kind','enhanced','spotlight'])field(key).addEventListener('change',optionsChanged);
    function mediaPreview(){const target=$('sv56MediaPreview');target.replaceChildren();for(const path of [media.cover,...media.photos,media.sponsor_image]){const img=image(path,'Current promotion image');if(img)target.append(img);}}
    function newPromotion(){booking=null;editingId=null;media={cover:'',photos:[],sponsor_image:''};form.reset();categoryControls();field('start_date').min='';field('end_date').readOnly=false;field('start_date').value=today();$('sv56PromotionFormHeading').textContent='Add a promotion';form.querySelector('button[type="submit"]').textContent='Publish promotion — no charge';optionsChanged();mediaPreview();status('');}
    $('sv56NewPromotion').onclick=newPromotion;
    function bookingDates(){if(booking)field('end_date').value=window.StrokedPricing.endDate(field('start_date').value,booking.duration,booking.unit);}
    field('start_date').addEventListener('change',bookingDates);
    function prepareBooking(row){
      if(!administrator||row.payment_status!=='paid'||row.status!=='awaiting_publication')return;
      newPromotion();booking=row;field('title').value=row.title;field('description').value=row.notes||'';field('link').value=row.website||'';field('event_id').value=row.event_id||'';
      const business=row.sku.startsWith('business_card_')||row.sku.startsWith('featured_business_');field('kind').value=business?'Business advertisement':'Local event';
      field('featured').checked=row.sku.startsWith('featured_');field('enhanced').checked=row.sku.startsWith('enhanced_event_');field('spotlight').checked=row.sku.startsWith('sponsor_spotlight_');
      field('start_date').min=[row.preferred_start,today()].sort().pop();field('start_date').value=field('start_date').min;field('end_date').readOnly=true;bookingDates();
      $('sv56PromotionFormHeading').textContent=row.promo_code?'Publish promo code booking':'Publish paid booking';form.querySelector('button[type="submit"]').textContent=row.promo_code?'Publish promo code booking':'Publish Stripe-paid booking';optionsChanged();mediaPreview();
      status(row.promo_code?'Redeemed with promo code '+row.promo_code+' (no payment). Add the approved artwork and check the dates before publishing the full duration.':'Stripe payment confirmed. Add the approved artwork and check the dates before publishing the full booked duration.');focusForm();
    }

    function focusForm(){document.dispatchEvent(new CustomEvent('stroked:open-admin-promotions'));openAccount('organizer');section.scrollIntoView({block:'start'});field('title').focus();}
    dockButton.onclick=()=>{if(administrator)focusForm();};
    function setEvents(rows){eventRows=(rows||[]).filter(r=>r.status==='approved');const select=field('event_id'),selected=select.value;select.replaceChildren();const empty=node('option','Separate announcement');empty.value='';select.append(empty);for(const row of eventRows){const o=node('option',row.payload?.name||'Approved event');o.value=row.id;select.append(o);}if(eventRows.some(r=>r.id===selected))select.value=selected;}
    field('event_id').addEventListener('change',()=>{const row=eventRows.find(r=>r.id===field('event_id').value);if(row&&!editingId){field('title').value=row.payload?.name||'';field('description').value=row.payload?.details||'';}});
    function edit(row){booking=null;field('end_date').readOnly=false;field('start_date').min='';editingId=row.id;const p=row.payload;form.reset();field('all_categories').checked=!targets(p).length;categoryInputs().forEach(i=>i.checked=targets(p).includes(i.value));categoryControls();for(const key of ['event_id','kind','title','tagline','description','link','start_date','end_date','sponsor_name','sponsor_link'])field(key).value=p[key]||'';for(const key of ['featured','enhanced','spotlight','active'])field(key).checked=!!p[key];media={cover:p.cover||'',photos:Array.isArray(p.photos)?[...p.photos]:[],sponsor_image:p.sponsor_image||''};$('sv56PromotionFormHeading').textContent='Edit promotion';optionsChanged();mediaPreview();status('');focusForm();}
    function stateLabel(p){const day=today();return !p.active?'Hidden':p.end_date&&p.end_date<day?'Ended':p.start_date>day?'Scheduled':'Visible';}
    function renderAdmin(){const target=$('sv56PromotionList');target.replaceChildren();if(!managerRows.length)target.append(node('p','No promotions yet. Add your first promotion above.'));for(const row of managerRows){const card=node('article');card.className='sv5Card';card.append(node('h3',row.payload.title),node('p',row.payload.kind+' · '+stateLabel(row.payload)+' · No charge'));const names=[['featured','Featured Event'],['enhanced','Enhanced Event Page'],['spotlight','Sponsor Spotlight']].filter(([key])=>row.payload[key]).map(([,label])=>label);card.append(node('p','Categories: '+(targets(row.payload).join(', ')||'All categories')));if(names.length)card.append(node('p',names.join(' · ')));card.append(node('p','Categories: '+(targets(row.payload).join(', ')||'All categories')));const actions=node('div');actions.className='actions';const change=node('button','Edit');change.type='button';change.onclick=()=>edit(row);const visibility=node('button',row.payload.active?'Hide':'Publish');visibility.type='button';visibility.className='secondary';visibility.onclick=async()=>{if(!getAccount()?.is_admin)return;visibility.disabled=true;try{await rpc('save_promotion',{p_id:row.id,p_payload:{...row.payload,active:!row.payload.active}});await Promise.all([refreshAdmin(),refreshPublic()]);status('Promotion '+(row.payload.active?'hidden':'published')+' — no charge.');}catch(e){status(e.message||'Could not update promotion.',true);}finally{visibility.disabled=false;}};actions.append(change,visibility);card.append(actions);target.append(card);}}
    async function refreshAdmin(){if(!administrator)return;const generation=epoch;try{const rows=await rpc('admin_promotions');if(generation!==epoch||!administrator)return;managerRows=Array.isArray(rows)?rows:[];renderAdmin();}catch(e){if(generation===epoch)status('Promotion tools could not load. Please try Refresh.',true);}}
    function activeRows(){const day=today();return publicRows.filter(r=>r.payload?.active&&r.payload.start_date<=day&&(!r.payload.end_date||r.payload.end_date>=day)).sort((a,b)=>Number(b.payload.featured)-Number(a.payload.featured));}
    function visibleRows(){const day=today();return activeRows().filter(r=>{const p=r.payload;if(document.body.dataset.strokedAdvertising==='paused'&&p.kind==='Business advertisement')return false;if(!p.event_id)return true;const event=getEvents().find(e=>e.id==='live-'+p.event_id);return Boolean(event)&&event.status!=='Cancelled'&&String(event.endDate||event.date||'')>=day;});}
    function scheduleBusinessRotation(){
      clearTimeout(businessTimer);
      $('sv56BusinessPause').textContent=businessPaused?'Start rotation':'Pause rotation';
      if(businessRows.length<2||businessPaused||businessHover||businessFocus||document.visibilityState==='hidden')return;
      businessTimer=setTimeout(()=>{showBusiness(businessIndex+1);scheduleBusinessRotation();},6000);
    }
    function showBusiness(index,announce=false){
      if(!businessRows.length)return;
      businessIndex=(index+businessRows.length)%businessRows.length;
      Array.from($('sv56BusinessSlides').children).forEach((slide,i)=>{slide.hidden=i!==businessIndex;});
      Array.from($('sv56BusinessDots').children).forEach((dot,i)=>{dot.setAttribute('aria-current',String(i===businessIndex));});
      $('sv56BusinessCount').textContent=(businessIndex+1)+' / '+businessRows.length;
      if(announce)$('sv56BusinessStatus').textContent=businessRows[businessIndex].payload.title+' — business '+(businessIndex+1)+' of '+businessRows.length;
    }
    function moveBusiness(index){showBusiness(index,true);scheduleBusinessRotation();}
    $('sv56BusinessPrevious').onclick=()=>moveBusiness(businessIndex-1);
    $('sv56BusinessNext').onclick=()=>moveBusiness(businessIndex+1);
    $('sv56BusinessPause').onclick=()=>{businessPaused=!businessPaused;scheduleBusinessRotation();};
    businessBanner.addEventListener('mouseenter',()=>{businessHover=true;scheduleBusinessRotation();});
    businessBanner.addEventListener('mouseleave',()=>{businessHover=false;scheduleBusinessRotation();});
    businessBanner.addEventListener('focusin',()=>{businessFocus=true;scheduleBusinessRotation();});
    businessBanner.addEventListener('focusout',event=>{if(businessBanner.contains(event.relatedTarget))return;businessFocus=false;scheduleBusinessRotation();});
    document.addEventListener('visibilitychange',scheduleBusinessRotation);
    reducedMotion?.addEventListener('change',event=>{if(event.matches)businessPaused=true;scheduleBusinessRotation();});
    const businessSpots=5;let publicLoaded=false,businessStarted=false;
    const houseAd=()=>({id:'stroked-house-ad',house:true,payload:{title:'Your business could be here',tagline:'Reach riders across Canada',description:'Put your shop, service or gear at the top of the Stroked home page. Ads start at $25 a month.'}});
    function renderBusinesses(approved){
      const open=document.body.dataset.strokedAdvertising==='business';
      const rows=open&&publicLoaded&&approved.length<businessSpots?[...approved,houseAd()]:approved;
      const firstLoad=!businessStarted&&approved.length>0;if(firstLoad)businessStarted=true;
      const signature=JSON.stringify(rows.map(r=>[r.id,r.payload]));
      if(signature===businessSignature)return;
      const selectedId=businessRows[businessIndex]?.id;
      businessSignature=signature;businessRows=rows;businessIndex=Math.max(0,rows.findIndex(r=>r.id===selectedId));
      // Start on a random featured business so every one gets a fair share of first views.
      const featuredCount=approved.filter(r=>r.payload.featured).length||approved.length;if(firstLoad)businessIndex=Math.floor(Math.random()*featuredCount);
      clearTimeout(businessTimer);if(!rows.length)businessHover=false;
      const slides=$('sv56BusinessSlides'),dots=$('sv56BusinessDots');slides.replaceChildren();dots.replaceChildren();$('sv56BusinessStatus').textContent='';
      businessBanner.hidden=!rows.length;$('sv56BusinessControls').hidden=rows.length<2;
      for(const [index,row] of rows.entries()){
        const p=row.payload,slide=node('article');slide.className='sv56-business-slide';slide.dataset.promotionId=row.id;slide.setAttribute('role','group');slide.setAttribute('aria-roledescription','slide');slide.setAttribute('aria-label',(index+1)+' of '+rows.length);
        const copy=node('div');copy.className='sv56-business-copy';copy.append(node('h3',p.title));
        if(p.tagline){const line=node('strong',p.tagline);line.className='sv56-business-tagline';copy.append(line);}
        if(p.description){const description=node('p',p.description);description.className='sv56-business-description';copy.append(description);}
        const href=https(p.link);if(href){const link=node('a','Visit business website');link.className='btn';link.href=href;link.target='_blank';link.rel='noopener noreferrer';copy.append(link);}
        if(row.house){slide.classList.add('sv56-business-house');const see=node('button','See advertising options');see.type='button';see.onclick=()=>$('tabSponsor')?.click();copy.append(see);}
        slide.append(copy);const art=image(p.cover,p.title+' advertisement')||image(p.sponsor_image,p.sponsor_name||p.title);
        if(art){art.className='sv56-business-art';slide.append(art);}else slide.classList.add('sv56-business-text');
        slides.append(slide);
        const dot=node('button');dot.type='button';dot.className='sv56-business-dot';dot.setAttribute('aria-label','Show business '+(index+1)+': '+p.title);dot.onclick=()=>moveBusiness(index);dots.append(dot);
      }
      businessFocus=businessBanner.contains(document.activeElement);showBusiness(businessIndex);scheduleBusinessRotation();
    }
    function addGallery(target,p){if(!p.enhanced||!p.photos?.length)return;const gallery=node('div');gallery.className='sv56-gallery';for(const path of p.photos){const img=image(path,p.title+' — event photo');if(img)gallery.append(img);}if(gallery.childElementCount)target.append(gallery);}
    function addSponsor(target,p){if(!p.spotlight||!p.sponsor_name)return;const box=node('section');box.className='sv56-sponsor';box.append(node('small','Sponsor Spotlight'));const img=image(p.sponsor_image,p.sponsor_name+' logo');if(img)box.append(img);box.append(node('strong',p.sponsor_name));const href=https(p.sponsor_link);if(href){const a=node('a','Visit sponsor website');a.href=href;a.target='_blank';a.rel='noopener noreferrer';box.append(a);}target.append(box);}
    function decorateEventDetail(event){
      const target=$('detailBody');target.querySelector('.sv56-event-promotion')?.remove();
      const rows=visibleRows().filter(r=>matches(r.payload,event?.categories||[])&&(r.payload.event_id===String(event?.id||'').replace(/^live-/,'')||(!r.payload.event_id&&r.payload.spotlight&&targets(r.payload).length)));if(!rows.length)return;
      const extra=node('section');extra.className='sv56-event-promotion';
      for(const row of rows){const p=row.payload;if(p.event_id&&p.featured)extra.append(node('p','Featured Event'));if(p.event_id&&p.enhanced){extra.append(node('h3',p.title));if(p.description)extra.append(node('p',p.description));addGallery(extra,p);}addSponsor(extra,p);}
      if(extra.childElementCount)target.append(extra);
    }
    function enhanceEventCards(){const cards=$('cards');for(const card of cards.querySelectorAll('article.card')){const action=card.querySelector('button[data-stroked-click^="openEvent"]'),eventId=action?.getAttribute('data-stroked-click')?.match(/openEvent\('live-([^']+)'\)/)?.[1];const featured=visibleRows().some(r=>r.payload.event_id===eventId&&r.payload.featured&&matches(r.payload,getEvents().find(e=>e.id==='live-'+eventId)?.categories||[]));card.classList.toggle('sv56-featured-event',featured);card.querySelector('.sv56-featured-flag')?.remove();if(featured){const flag=node('small','Featured Event');flag.className='sv56-featured-flag';card.prepend(flag);}}for(const card of Array.from(cards.querySelectorAll('.sv56-featured-event')).reverse())card.parentElement.prepend(card);}
    function renderPublic(){const target=$('sv56PublicPromotions');target.replaceChildren();const selectedCategory=$('filterCat')?.value||'',categoryMatch=p=>matches(p,selectedCategory==='Cars & trucks'&&(!($('filterVehicleFocus')?.value)||$('filterVehicleFocus').value==='Classic & Antique')?['Cars & trucks','Classic cars']:selectedCategory?[selectedCategory]:[]);renderBusinesses(activeRows().filter(r=>r.payload.kind==='Business advertisement'&&categoryMatch(r.payload)));const rows=visibleRows().filter(r=>r.payload.kind!=='Business advertisement'&&categoryMatch(r.payload));board.hidden=!rows.length;for(const row of rows){const p=row.payload,card=node('article');card.className='sv56-public-promotion'+(p.featured?' sv56-featured-promotion':'');card.dataset.promotionId=row.id;const cover=image(p.cover,p.title+' poster');if(cover){cover.className='sv56-promotion-cover';card.append(cover);}const body=node('div');body.className='sv56-promotion-body';const kind=node('small',(p.featured?'Featured Event · ':'')+p.kind);kind.className='sv56-kind';body.append(kind,node('h3',p.title));if(p.tagline)body.append(node('strong',p.tagline));if(p.description)body.append(node('p',p.description));addGallery(body,p);addSponsor(body,p);const related=getEvents().find(e=>e.id==='live-'+p.event_id);if(related){const b=node('button','View event / RSVP');b.type='button';b.onclick=()=>openEvent(related.id);body.append(b);}else{const href=https(p.link);if(href){const a=node('a','Event / charity details');a.href=href;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}}card.append(body);target.append(card);}enhanceEventCards();const selected=getSelectedEvent();if(selected&&$('detailsDialog').open)decorateEventDetail(selected);}
    async function refreshPublic(){try{const rows=await rpc('public_promotions');publicRows=Array.isArray(rows)?rows:[];publicLoaded=true;renderPublic();}catch{publicRows=[];publicLoaded=true;renderPublic();}}
    function validateFile(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Use JPEG, PNG or WebP images up to 5 MB each.');}
    async function upload(file){validateFile(file);const extension={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type],path=environment+'/'+crypto.randomUUID()+'.'+extension;const {error}=await db.storage.from(bucket).upload(path,file,{contentType:file.type,cacheControl:'3600',upsert:false});if(error)throw error;return path;}
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(form.querySelector('button[type="submit"]').disabled)return;if(!getAccount()?.is_admin){status('Sign in to your administrator account to publish promotions.',true);return;}
      const value=name=>String(field(name).value||'').trim();const p={};for(const name of ['event_id','kind','title','tagline','description','link','start_date','end_date','sponsor_name','sponsor_link'])p[name]=value(name);for(const name of ['featured','enhanced','spotlight','active'])p[name]=field(name).checked;p.categories=field('all_categories').checked?[]:categoryInputs().filter(i=>i.checked).map(i=>i.value);
      const coverFile=field('cover_file').files[0],files=Array.from(field('gallery_files').files),sponsorFile=field('sponsor_file').files[0];
      try{if(!field('all_categories').checked&&!p.categories.length)throw Error('Select at least one category or choose All categories.');if(p.title.length<3)throw Error('Enter a promotion title of at least three characters.');if(!validDate(p.start_date)||(p.end_date&&(!validDate(p.end_date)||p.end_date<p.start_date)))throw Error('Choose valid dates, with the end on or after the start.');for(const name of ['link','sponsor_link'])if(p[name]&&!https(p[name]))throw Error('Use a secure https website link.');if(p.spotlight&&!p.sponsor_name)throw Error('Enter a sponsor name for Sponsor Spotlight.');if(files.length>6)throw Error('Choose up to six gallery photos.');[coverFile,...files,sponsorFile].filter(Boolean).forEach(validateFile);
        busy(true);status('Saving promotion…');p.cover=field('clear_cover').checked?'':media.cover;p.photos=field('clear_gallery').checked?[]:[...media.photos];p.sponsor_image=field('clear_sponsor').checked?'':media.sponsor_image;
        if(coverFile)p.cover=await upload(coverFile);if(files.length)p.photos=await Promise.all(files.map(upload));if(sponsorFile)p.sponsor_image=await upload(sponsorFile);
        const paidBooking=booking;const id=paidBooking?await rpc('fulfill_booking',{p_booking:paidBooking.id,p_id:editingId,p_payload:p}):await rpc('save_promotion',{p_id:editingId,p_payload:p});booking=null;field('end_date').readOnly=false;field('start_date').min='';editingId=id;form.querySelector('button[type="submit"]').textContent='Save promotion — no charge';media={cover:p.cover,photos:p.photos,sponsor_image:p.sponsor_image};for(const name of ['cover_file','gallery_files','sponsor_file'])field(name).value='';mediaPreview();
        await Promise.all([refreshAdmin(),refreshPublic()]);$('sv56PromotionFormHeading').textContent='Edit promotion';status(paidBooking?'Stripe-paid booking published. No additional charge.':(p.active?'Promotion saved for publication':'Hidden promotion saved')+' — no charge.');if(paidBooking)document.dispatchEvent(new CustomEvent('stroked:booking-published'));
      }catch(e){status(e.message||'Could not save promotion. Your changes are still in the form.',true);}finally{busy(false);}
    });
    function setAccount(account,signedIn){administrator=Boolean(account?.is_admin);++epoch;dockButton.hidden=!administrator;section.hidden=!administrator;if(!signedIn){managerRows=[];renderAdmin();newPromotion();}}
    newPromotion();section.hidden=true;
    return {setAccount,setEvents,refreshAdmin,refreshPublic,renderPublic,enhanceEventCards,decorateEventDetail,prepareBooking};
  }
});
