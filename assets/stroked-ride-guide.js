// Turns "Coming soon" into a buy button only for versions with a valid Stripe Payment Link.
(()=>{'use strict';
  const site=window.STROKED_CONFIG||{};
  const links=(window.STROKED_RIDE_GUIDE_CONFIG&&window.STROKED_RIDE_GUIDE_CONFIG.links)||{};
  // Same rules as the event checkout: exact Stripe host, plain path, no extra parameters.
  function safeCheckout(raw){
    if(typeof raw!=='string'||!raw)return null;
    try{
      const u=new URL(raw);
      if(u.protocol!=='https:'||u.hostname!=='buy.stripe.com'||u.port||u.username||u.password)return null;
      if(!/^\/[A-Za-z0-9_]+$/.test(u.pathname)||u.hash||u.search)return null;
      if(u.pathname.startsWith('/test_')!==Boolean(site.testing))return null;
      return u.href;
    }catch{return null;}
  }
  function run(){
    let open=0;
    for(const slot of document.querySelectorAll('[data-order]')){
      const id=slot.getAttribute('data-order');
      const href=Object.prototype.hasOwnProperty.call(links,id)?safeCheckout(links[id]):null;
      if(!href)continue;
      const a=document.createElement('a');
      a.className='button';a.href=href;a.rel='noopener';a.textContent='Buy on secure checkout';
      a.setAttribute('aria-label','Buy Ride Guide '+id.replace('-',', ')+', on Stripe secure checkout');
      slot.replaceWith(a);open++;
    }
    const status=document.getElementById('shopStatus');
    if(status&&open)status.textContent='You pay on Stripe’s secure page. Card details never touch this site.';
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
})();
