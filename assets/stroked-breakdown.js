// Breakdown help: filters, distances, the saved list and, in this preview, try-out ratings.
(() => {
  'use strict';
  const $ = (q, root = document) => root.querySelector(q), $$ = (q, root = document) => [...root.querySelectorAll(q)];
  const list = $('[data-help-list]'); if (!list) return;
  const cards = $$(':scope > li', list), area = $('[data-help-area]'), always = $('[data-help-always]'), hint = $('[data-help-note]');
  const say = (root, text, bad) => { const box = $('[data-help-result]', root); box.textContent = text; box.classList.toggle('error', !!bad); box.hidden = false; };
  let here = null;

  const rad = d => d * Math.PI / 180;
  const km = (a, b, c, d) => 12742 * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));
  function draw() {
    const need = $('[name=need]:checked').value, from = here || (area.value ? area.value.split(',').map(Number) : null); let shown = 0;
    const ranked = cards.map((li, i) => {
      const away = from ? km(...from, Number(li.dataset.lat), Number(li.dataset.lng)) : null;
      $('[data-help-km]', li).textContent = away === null ? '' : away < 2 ? ' · in town' : ' · about ' + Math.round(away) + ' km away';
      li.hidden = (need && !li.dataset.needs.split(' ').includes(need)) || (always.checked && !('always' in li.dataset)); if (!li.hidden) shown++;
      return [li, away ?? i];
    });
    ranked.sort((a, b) => a[1] - b[1]).forEach(([li]) => list.append(li));
    $('[data-help-count]').textContent = shown + (shown === 1 ? ' service' : ' services') + (from ? ', closest first' : ''); $('[data-help-empty]').hidden = shown > 0;
  }
  $$('[name=need]').forEach(r => r.addEventListener('change', draw)); always.addEventListener('change', draw);
  area.addEventListener('change', () => { here = null; draw(); });
  $('[data-help-locate]').addEventListener('click', event => {
    const b = event.currentTarget, fail = () => { b.disabled = false; hint.textContent = 'We couldn’t get your location. Pick the closest town instead.'; };
    if (!navigator.geolocation) { fail(); return; }
    b.disabled = true; hint.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(p => { b.disabled = false; here = [p.coords.latitude, p.coords.longitude]; area.value = ''; hint.textContent = 'Closest to where you are now. Your location stays on your phone.'; draw(); }, fail, {timeout: 15000, maximumAge: 300000});
  });

  // The saved copy is one plain page with everything in it. The service worker shows it when there is no signal.
  const plain = text => { const n = document.createElement('span'); n.textContent = text; return n.innerHTML; };
  function savedPage() {
    const day = new Date().toLocaleDateString('en-CA', {year: 'numeric', month: 'long', day: 'numeric'});
    return '<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Breakdown help (saved list)</title><style>body{margin:0;padding:18px;background:#0d1219;color:#fff;font:17px/1.5 system-ui,sans-serif}li{margin:0 0 14px;padding:14px;background:#1d2632;border-radius:10px}ul{padding:0;list-style:none}a{display:block;margin-top:10px;padding:13px;background:#c73e35;border-radius:8px;color:#fff;font-weight:700;text-align:center;text-decoration:none}</style></head><body><h1>Breakdown help</h1><p>You have no signal for the full page, so this is the list you saved on ' + plain(day) + '. Hurt or in danger? Call 911 first.</p><ul>' +
      cards.map(li => '<li><strong>' + plain($('h3', li).textContent) + '</strong><br>' + plain($('.help-place', li).firstChild.textContent) + '<br>' + plain($$('.help-tags li', li).map(t => t.textContent).join(' · ')) + '<a href="' + plain($('.help-call', li).getAttribute('href')) + '">' + plain($('.help-call', li).textContent) + '</a></li>').join('') + '</ul></body></html>';
  }
  $('[data-help-save]').addEventListener('click', async event => {
    const b = event.currentTarget, root = b.closest('section'); b.disabled = true;
    try {
      if (!('serviceWorker' in navigator) || !('caches' in window)) throw Error();
      await navigator.serviceWorker.register('/sw.js');
      const saved = await caches.open('stroked-breakdown-v1');
      await saved.put('/breakdown-help', new Response(savedPage(), {headers: {'Content-Type': 'text/html; charset=utf-8'}}));
      say(root, 'Saved. With no signal, open this page again and your list shows.');
    } catch { say(root, 'This browser can’t save the list. Take a screenshot of the numbers you want instead.', true); } finally { b.disabled = false; }
  });

  // Preview only: ratings stay in this browser until the real storage is approved. Nothing is sent.
  const KEY = 'stroked-breakdown-tryout'; let mine = {};
  try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* Start empty. */ }
  const score = li => { const r = mine[li.dataset.help]; if (r) $('[data-help-score]', li).textContent = '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars) + ' Your try-out rating' + (r.comment ? ': “' + r.comment + '”' : ''); };
  for (const li of cards) {
    score(li);
    $('[data-help-rate]', li).addEventListener('submit', event => {
      event.preventDefault(); const f = event.currentTarget;
      mine[li.dataset.help] = {stars: Number(f.elements.stars.value), comment: f.elements.comment.value.trim()};
      try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* It still shows until the page closes. */ }
      score(li); say(f, 'Saved on this device only, so you can see how it works. Nobody else sees it.');
    });
  }
  $('[data-help-suggest]').addEventListener('submit', event => { event.preventDefault(); const f = event.currentTarget; f.reset(); say(f, 'This is a preview, so nothing was sent. On the real page it would wait in your Administration area.'); });
})();
