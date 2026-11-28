// Turns on apparel "Order" buttons only for products with a valid Stripe Payment Link.
(()=>{'use strict';
  const site=window.STROKED_CONFIG||{};
  const links=(window.STROKED_APPAREL_CONFIG&&window.STROKED_APPAREL_CONFIG.links)||{};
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
      const card=slot.closest('[data-product]');
      const name=card?.querySelector('h3')?.textContent||'this shirt';
      const a=document.createElement('a');
      a.className='button shop-order';
      a.href=href;
      a.rel='noopener';
      a.textContent='Order on secure checkout';
      a.setAttribute('aria-label','Order '+name+' on Stripe secure checkout');
      slot.replaceWith(a);
      open++;
    }
    const status=document.getElementById('shopStatus');
    if(status&&open>0){
      status.textContent='Checkout is open. Choose a shirt, then pick your size and shipping address on Stripe’s secure page.';
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
})();
