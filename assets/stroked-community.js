// Rider pages: sending, approving and answering. Every rule is enforced again in the database;
// this file only decides what to draw.
(() => {
  'use strict';
  const $ = (q, root = document) => root.querySelector(q), $$ = (q, root = document) => [...root.querySelectorAll(q)];
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const button = (label, act, alt) => { const b = make('button', label, alt ? 'button alt' : 'button'); b.type = 'button'; b.addEventListener('click', act); return b; };
  const towns = JSON.parse(document.body.dataset.towns || '[]'), BUCKET = 'stroked-rider-photos';
  const strip = $('.nav-sub'), current = $('.nav-sub [aria-current]');
  if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;

  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekday = day => weekdays[new Date(day + 'T12:00:00Z').getUTCDay()];
  const nice = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-CA', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
  const clock = time => /^\d\d:\d\d/.test(time || '') ? new Date('2000-01-01T' + time.slice(0, 5) + ':00Z').toLocaleTimeString('en-CA', {timeZone: 'UTC', hour: 'numeric', minute: '2-digit'}) : '';
  const provinceName = key => key === 'PEI' ? 'Prince Edward Island' : key;
  const labels = {photo: 'Rider photo', 'wheres-this': 'Where’s this?', shop: 'Shop', stop: 'Good stop', ride: 'Ride', 'story-idea': 'Story idea'};
  const states = {waiting: 'Waiting for approval', approved: 'On the site', declined: 'Not used', removed: 'Taken down', offered: 'New date offered', cancelled: 'Cancelled'};
  const facts = rows => { const dl = make('dl'); for (const [k, v] of rows) if (v) dl.append(make('dt', k), make('dd', v)); return dl; };

  $('[data-copy-badge]')?.addEventListener('click', async () => {
    const code = $('[data-badge-code]'); let done = false; try { await navigator.clipboard.writeText(code.value); done = true; } catch { code.select(); }
    $('[data-copy-result]').textContent = done ? 'Copied.' : 'Press Ctrl+C, or Copy on your phone.';
  });

  const config = window.STROKED_CONFIG, core = window.StrokedCore, offline = () => $$('[data-connection]').forEach(n => { n.hidden = false; });
  if (!config || !core || !window.supabase?.createClient) { offline(); return; }
  const store = core.createAuthStorage(window, config.url);
  const db = window.supabase.createClient(config.url, config.publishableKey, {auth: {storage: store.storage, storageKey: store.storageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}});
  // Rider features have one shared store, so previews use the same functions as the public site.
  async function rpc(name, args = {}) { const {data, error} = await db.rpc('stroked_live_v55_' + name, args); if (error) throw error; return data; }
  const list = async name => { const rows = await rpc(name); return Array.isArray(rows) ? rows : []; };
  const failure = error => {
    const text = String(error?.message || '');
    if (/check constraint|violates|invalid input|JWT|schema cache/i.test(text) || !text) return 'That didn’t go through. Check the form and try again.';
    return /fetch|network|load failed/i.test(text) ? 'No connection. Please try again.' : text.replace(/\.?$/, '.');
  };
  const say = (root, text, bad) => { const box = $('[data-form-result]', root); if (!box) return; box.textContent = text; box.classList.toggle('error', !!bad); box.hidden = !text; };
  // Runs one action at a time and always gives the button back.
  const act = (root, work) => async event => {
    const b = event.currentTarget; if (b.disabled) return; b.disabled = true;
    try { await work(b); } catch (error) { say(root, failure(error), true); } finally { b.disabled = false; }
  };
  // The first press asks, the second one does it.
  function twice(label, sure, root, work) {
    let armed = 0; const b = button(label, () => {}, true), run = act(root, work);
    b.addEventListener('click', event => {
      if (Date.now() - armed < 6000 && armed) { armed = 0; b.textContent = label; run(event); return; }
      armed = Date.now(); b.textContent = sure; setTimeout(() => { if (armed) { armed = 0; b.textContent = label; } }, 6000);
    });
    return b;
  }

  async function showPhotos(root = document) {
    const images = $$('img[data-photo]', root).filter(i => /^riders\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.jpg$/.test(i.dataset.photo)); if (!images.length) return;
    const {data} = await db.storage.from(BUCKET).createSignedUrls([...new Set(images.map(i => i.dataset.photo))], 3600), found = new Map((data || []).map(d => [d.path, d.signedUrl]));
    for (const image of images) { const url = found.get(image.dataset.photo); delete image.dataset.photo; if (url) { image.src = url; image.hidden = false; } else image.remove(); }
  }
  const photo = (path, alt) => { const i = make('img'); i.alt = alt; i.loading = 'lazy'; i.dataset.photo = path; return i; };
  function figure(entry) {
    const f = make('figure'), c = make('figcaption'); if (entry.photo_path) f.append(photo(entry.photo_path, entry.title));
    c.append(make('b', entry.title), document.createTextNode([entry.town, provinceName(entry.province), entry.credit && 'Photo: ' + entry.credit].filter(Boolean).join(' · '))); f.append(c); return f;
  }
  function tile(title, lines, path) { const t = make('div', '', 'tile'); if (path) t.append(photo(path, title)); t.append(make('h3', title)); for (const line of lines) if (line) t.append(make('p', line)); return t; }
  const nightTitle = n => (n.weekly ? weekday(n.next) + 's in ' : 'One night in ') + n.town;
  const nightTile = n => tile(nightTitle(n), [n.title, [clock(n.time), 'Next: ' + nice(n.next)].join(' · ')]);
  function fill(box, nodes, empty) { if (!nodes.length) return; box.prepend(...nodes); box.hidden = false; if (empty) empty.hidden = true; }

  async function drawPublic() {
    const grids = $$('[data-photo-grid]'), boxes = $$('[data-approved]'), nights = $('[data-bn-list]');
    if (grids.length || boxes.length) {
      const items = await list('public_rider_items'), here = (box, key, kind) => items.filter(i => i.kind === kind && (!key || i.province === key));
      for (const grid of grids) fill(grid, here(grid, grid.dataset.photoGrid, grid.dataset.kind || 'photo').map(figure), $('[data-photo-empty]'));
      for (const box of boxes.filter(b => b.dataset.approved !== 'bike-night')) fill(box, here(box, box.dataset.only, box.dataset.approved).map(i => tile(i.title, [[i.town, provinceName(i.province)].filter(Boolean).join(', '), i.details])), $('[data-approved-empty="' + box.dataset.approved + '"]'));
    }
    if ($('[data-round]')) drawRound((await list('public_rider_items')).filter(i => i.kind === 'wheres-this'));
    const nightBoxes = boxes.filter(b => b.dataset.approved === 'bike-night');
    if (nights || nightBoxes.length) {
      const all = await list('public_bike_nights');
      for (const box of nightBoxes) fill(box, all.filter(n => n.province === box.dataset.only).map(nightTile), $('[data-approved-empty="bike-night"]'));
      if (nights) { fill(nights, all.map(nightItem)); filterNights(); }
    }
    await showPhotos();
  }

  // The newest approved place is the one to find. Photos sent in since then are the finds.
  function drawRound(items) {
    const place = items.find(i => i.details === 'New place'), found = items.filter(i => i.details !== 'New place');
    if (place) { fill($('[data-round]'), [figure({...place, title: 'Clue: ' + place.title})], $('[data-round-empty]')); $('[data-round-found]').hidden = false; }
    if (found.length) { fill($('[data-found]'), found.map(figure)); $('[data-found-panel]').hidden = false; }
  }

  function nightItem(n) {
    const li = make('li', '', 'tile'), town = towns.find(t => t[0].toLowerCase() === n.town.toLowerCase() && t[1] === n.province), p = make('p');
    Object.assign(li.dataset, {province: n.province, day: weekday(n.next)}); if (town) Object.assign(li.dataset, {lat: town[2], lng: town[3]});
    if (n.photo_path) { const i = photo(n.photo_path, n.title); i.className = 'lead-photo'; li.append(i); }
    p.append(make('b', n.title), make('br'), document.createTextNode([n.address, n.town, provinceName(n.province)].join(', ')), make('br'), document.createTextNode(clock(n.time) + (n.weekly && n.until ? ' · until ' + nice(n.until) : '')));
    const away = make('span'); away.dataset.distance = ''; p.append(away); li.append(make('h3', nightTitle(n)), p); if (n.details) li.append(make('p', n.details));
    // An answer is for one date only, so next week starts fresh.
    const row = make('div', '', 'actions'), count = make('p', '', 'muted'), note = make('p', '', 'result'); note.dataset.formResult = ''; note.hidden = true; note.setAttribute('role', 'status'); count.setAttribute('role', 'status');
    const answers = [['Going', true], ['Not going', false]].map(([label, value]) => {
      const b = button(label, () => {}, true); b.dataset.answer = value ? 'going' : 'not'; b.setAttribute('aria-label', label + ', ' + nightTitle(n) + ', ' + n.title);
      b.addEventListener('click', act(li, async () => {
        if (!user) { say(li, 'Sign in or join free to answer.', true); note.append(' ', signIn()); return; }
        const next = n.mine === value ? null : value; await rpc('answer_bike_night', {p_id: n.id, p_date: n.next, p_going: next});
        n.going = Number(n.going) + (next === true) - (n.mine === true); n.mine = next; say(li, ''); draw();
      })); return b;
    });
    const draw = () => {
      count.textContent = n.going + ' going' + (n.mine === true ? ', including you' : n.mine === false ? ' · You said not going' : '');
      answers.forEach(b => { const on = n.mine === (b.dataset.answer === 'going'); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('alt', !on); });
    };
    row.append(...answers); li.append(make('p', 'Next one: ' + nice(n.next)), row, count, note); draw(); return li;
  }
  function filterNights() {
    const box = $('[data-bn-list]'), pick = name => $('[data-bn=' + name + ']').value, rad = d => d * Math.PI / 180;
    const km = (a, b, c, d) => 12742 * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));
    const from = pick('town') ? pick('town').split(',').map(Number) : null, home = from && towns.find(t => t[2] === from[0] && t[3] === from[1])[1], limit = Number(pick('distance')); let shown = 0; $('[data-bn=distance]').disabled = !from;
    const items = $$(':scope > li', box).map(li => {
      const away = from && li.dataset.lat !== undefined ? km(...from, Number(li.dataset.lat), Number(li.dataset.lng)) : null;
      $('[data-distance]', li).textContent = !from ? '' : away === null ? ' · distance not known' : away < 1 ? ' · in town' : ' · about ' + Math.round(away) + ' km away';
      li.hidden = !!((pick('province') && li.dataset.province !== pick('province')) || (pick('day') && li.dataset.day !== pick('day')) || (from && limit && (away === null ? li.dataset.province !== home : away > limit)));
      if (!li.hidden) shown++; return [li, away ?? 1e9];
    });
    if (from) items.sort((a, b) => a[1] - b[1]).forEach(([li]) => box.append(li));
    $('[data-bn-count]').textContent = shown + (shown === 1 ? ' bike night' : ' bike nights'); $('[data-bn-empty]').hidden = shown > 0;
  }
  if ($('[data-bn-list]')) {
    $('[data-bn=town]').addEventListener('change', event => { const [lat, lng] = event.target.value.split(',').map(Number), t = towns.find(t => t[2] === lat && t[3] === lng), p = $('[data-bn=province]'); if (t && p.value && t[1] !== p.value) p.value = ''; });
    $$('[data-bn]').forEach(s => s.addEventListener('change', filterNights)); filterNights();
  }

  // Signing in happens in the account window on the home page, which then brings the rider back.
  let user = null;
  function signIn() {
    const a = make('a', 'Sign in or join free', 'button'); a.href = '/?alerts=1';
    return comeBack(a);
  }
  function comeBack(a) {
    a.addEventListener('click', () => { try { sessionStorage.setItem('stroked-return', JSON.stringify({to: location.pathname + location.search, at: Date.now()})); } catch { /* They can still come back by themselves. */ } }); return a;
  }
  $$('[data-visitor]').forEach(comeBack);
  for (const box of $$('[data-signed-out]')) box.append(signIn());
  function drawMember() { $$('[data-member]').forEach(n => { n.hidden = !user; }); $$('[data-signed-out],[data-visitor]').forEach(n => { n.hidden = !!user; }); $$('[data-account]').forEach(n => { n.hidden = !user; }); }

  // Redrawing to a canvas shrinks the picture and drops hidden data such as the GPS location.
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 25 * 1024 * 1024) throw Error('Choose a JPG, PNG or WebP photo under 25 MB');
    let bitmap; try { bitmap = await createImageBitmap(file); } catch { throw Error('That photo could not be opened. Try another one'); }
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)), canvas = make('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ink = canvas.getContext('2d'); ink.fillStyle = '#fff'; ink.fillRect(0, 0, canvas.width, canvas.height); ink.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .82)); if (!blob || blob.size > 3 * 1024 * 1024) throw Error('That photo is too large. Try a smaller copy'); return blob;
  }
  const picked = new WeakMap();
  for (const input of $$('input[type=file]')) input.addEventListener('change', async () => {
    const form = input.form, preview = $('[data-photo-preview]', form), file = input.files[0]; picked.delete(form); preview.hidden = true; if (!file) return;
    try { const blob = await shrink(file); if (input.files[0] !== file) return; if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src); picked.set(form, {blob}); preview.src = URL.createObjectURL(blob); preview.hidden = false; say(form, ''); }
    catch (error) { input.value = ''; say(form, failure(error), true); }
  });
  async function upload(form) {
    const input = $('input[type=file]', form), ready = picked.get(form); if (!input?.files[0]) return '';
    if (!ready) throw Error('The photo is still loading. Try again in a second');
    if (!ready.path) { // Kept for a second try, so a failed send does not store the photo twice.
      const path = 'riders/' + user.id + '/' + crypto.randomUUID() + '.jpg', {error} = await db.storage.from(BUCKET).upload(path, ready.blob, {contentType: 'image/jpeg', upsert: false, cacheControl: '3600'});
      if (error) throw Error('The photo could not be sent. Please try again'); ready.path = path;
    }
    return ready.path;
  }
  const clear = form => { form.reset(); picked.delete(form); const preview = $('[data-photo-preview]', form); if (preview) preview.hidden = true; form.dispatchEvent(new Event('change')); };
  function onSend(form, work) {
    form.addEventListener('submit', async event => {
      event.preventDefault(); const send = event.submitter || $('button[type=submit]', form); if (send.disabled) return; send.disabled = true; say(form, 'Sending…');
      try { const values = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.trim()])); say(form, await work(values, form)); }
      catch (error) { say(form, failure(error), true); } finally { send.disabled = false; }
    });
  }

  for (const form of $$('[data-rider-form]')) onSend(form, async values => {
    const {permission, ...item} = values; await rpc('submit_rider_item', {p_item: {...item, kind: form.dataset.riderForm, photo_path: await upload(form)}});
    clear(form); await drawMine(); return 'Thanks! It’s waiting for approval. It shows on the site once it’s approved.';
  });
  const host = $('[data-host-form]');
  if (host) {
    host.addEventListener('change', () => { const chosen = $('[name=repeat]:checked', host).value; for (const label of $$('[data-when]', host)) { const on = label.dataset.when === chosen; label.hidden = !on; $('input', label).disabled = !on; } });
    onSend(host, async ({repeat, ...night}) => {
      if (night.until && night.until < night.first) throw Error('The last date is before the first date');
      await rpc('host_bike_night', {p_night: {...night, weekly: repeat === 'weekly', photo_path: await upload(host)}});
      clear(host); await drawMine(); return 'Thanks! We’ve emailed you a copy. You’ll hear from us once your night is booked.';
    });
  }
  const nightFacts = (n, who = 'You') => facts([[who + ' asked for', nice(n.first_choice) + (n.weekly ? ', every week' + (n.last_date ? ' until ' + nice(n.last_date) : '') : '')], ['Backup date', n.backup && nice(n.backup)], ['Booked for', n.status === 'approved' && nice(n.booked_date)], ['Start time', clock(n.start_time)], ['Where', [n.address, n.town, provinceName(n.province)].join(', ')]]);
  async function drawMine() {
    const mine = $('[data-my-items]'), nights = $('[data-my-nights]'); if (!user) return;
    if (mine) {
      const rows = (await list('my_rider_items')).filter(i => i.status !== 'removed' && (!mine.dataset.myItems || mine.dataset.myItems === i.kind)); $('[data-my-panel]').hidden = !rows.length;
      mine.replaceChildren(...rows.map(i => { const f = figure(i), c = $('figcaption', f); c.append(make('br'), make('span', states[i.status], 'sample')); const row = make('div', '', 'actions'); row.append(twice('Take it down', 'Yes, take it down', mine.parentElement, async () => { await rpc('remove_rider_item', {p_id: i.id}); await drawMine(); })); c.append(row); return f; }));
    }
    if (nights) {
      const rows = (await list('my_bike_nights')).filter(n => n.status !== 'cancelled'), panel = $('[data-my-panel]'); panel.hidden = !rows.length;
      nights.replaceChildren(...rows.map(n => {
        const box = make('div', '', 'tile'), row = make('div', '', 'actions'); box.append(make('span', states[n.status], 'sample'), make('h3', n.title), nightFacts(n));
        if (n.status === 'offered') {
          box.append(make('p', 'Your first choice isn’t open. Can you do ' + nice(n.booked_date) + '?', 'clear'));
          row.append(...[['Yes, book it', true], ['Ask for another date', false]].map(([label, yes]) => button(label, act(panel, async () => { await rpc('answer_bike_night_offer', {p_id: n.id, p_yes: yes}); await drawMine(); say(panel, yes ? 'Booked. Your confirmation email is on its way.' : 'Thanks. We’ll look for another date.'); }), !yes)));
        }
        if (['waiting', 'offered', 'approved'].includes(n.status)) row.append(twice('Cancel it', 'Yes, cancel it', panel, async () => { await rpc('cancel_bike_night', {p_id: n.id}); await drawMine(); say(panel, 'Cancelled.'); }));
        box.append(row); return box;
      }));
    }
    await showPhotos();
  }
  const newsletter = $('[data-newsletter-form]');
  if (newsletter) onSend(newsletter, async v => { await rpc('save_newsletter_choice', {p_monthly: v.monthly === 'yes', p_province: v.province}); return v.monthly === 'yes' ? 'Saved. You’ll get what’s on in ' + provinceName(v.province) + ' once a month.' : 'Saved. You won’t get the monthly email.'; });
  async function drawChoice() { if (!newsletter || !user) return; const c = await rpc('my_newsletter_choice'); if (c) { newsletter.elements.monthly.value = c.monthly ? 'yes' : 'no'; newsletter.elements.province.value = c.province; } }

  // Administrator page. Without the two-step sign-in the database refuses every call below.
  const admin = $('[data-admin]'), gate = $('[data-admin-gate]');
  async function openAdmin() {
    if (!admin) return; admin.hidden = true; gate.replaceChildren(); gate.hidden = false;
    if (!user) { gate.append(make('p', 'Sign in with your administrator account to see this page.'), signIn()); return; }
    const level = await db.auth.mfa.getAuthenticatorAssuranceLevel(); if (level.error) throw level.error;
    if (level.data.nextLevel === 'aal2' && level.data.currentLevel !== 'aal2') {
      const form = make('form', '', 'form'), label = make('label', 'Six-digit code from your authenticator app'), code = make('input'), go = make('button', 'Unlock', 'button'), note = make('p', '', 'result');
      Object.assign(code, {name: 'code', inputMode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxLength: 6, required: true}); go.type = 'submit'; note.dataset.formResult = ''; note.hidden = true; note.setAttribute('role', 'status'); label.append(code); form.append(label, go, note);
      onSend(form, async v => {
        const factors = await db.auth.mfa.listFactors(); if (factors.error) throw factors.error; const factor = factors.data.totp.find(f => f.status === 'verified'); if (!factor) throw Error('No authenticator is set up on this account');
        const checked = await db.auth.mfa.challengeAndVerify({factorId: factor.id, code: v.code}); if (checked.error) throw Error('That code didn’t work. Try the next one'); await openAdmin(); return '';
      });
      gate.append(form); return;
    }
    try { await drawQueue(); } catch (error) { gate.append(make('p', /administrator only/i.test(error.message) ? 'This page is only for the Stroked administrator.' : failure(error))); return; }
    gate.hidden = true; admin.hidden = false; await Promise.all([drawShowing(), drawStories(), drawIssue()]);
  }
  async function drawQueue() {
    const {items, bike_nights: nights} = await rpc('admin_rider_queue'), panel = $('[data-queue-panel]'), queue = $('[data-queue]');
    const again = async text => { say(panel, text); await Promise.all([drawQueue(), drawShowing()]); };
    queue.replaceChildren(...items.map(i => {
      const f = figure(i), c = $('figcaption', f), row = make('div', '', 'actions'), idea = i.kind === 'story-idea'; c.prepend(make('span', labels[i.kind], 'sample')); if (i.details) c.append(make('p', i.details));
      for (const [label, status] of [[idea ? 'Keep' : 'Approve', 'approved'], ['Decline', 'declined']]) { const b = button(label, act(panel, async () => { await rpc('admin_review_rider_item', {p_id: i.id, p_status: status}); await again(status === 'declined' ? 'Declined. It stays off the site.' : idea ? 'Kept.' : 'Approved. It’s on the site now.'); }), status === 'declined'); b.setAttribute('aria-label', label + ': ' + i.title); row.append(b); }
      c.append(row); return f;
    }), ...nights.map(n => {
      const f = make('figure'), c = make('figcaption'); if (n.photo_path) f.append(photo(n.photo_path, n.title)); f.append(c);
      c.append(make('span', n.status === 'offered' ? 'Bike night · waiting for their answer' : 'Bike night', 'sample'), make('b', n.title), document.createTextNode(n.contact), nightFacts(n, 'They')); if (n.details) c.append(make('p', n.details));
      const label = make('label', 'Book it for'), date = make('input'), note = make('p', '', 'clear'), row = make('div', '', 'actions'), book = make('button', '', 'button'); date.type = 'date'; date.value = n.status === 'offered' ? n.booked_date : n.suggested || ''; label.append(date); book.type = 'button'; note.setAttribute('role', 'status'); let both = false;
      const draw = () => {
        both = false; const agreed = [n.first_choice, n.backup].includes(date.value); note.className = 'clear'; book.textContent = agreed ? 'Book this date' : 'Offer this date'; book.disabled = !date.value;
        note.textContent = n.status === 'offered' && date.value === n.booked_date ? 'You offered ' + nice(n.booked_date) + '. Pick another date to change the offer.' : !date.value ? 'No open week found in the next six months. Pick a date.' : n.clash && date.value !== n.first_choice ? n.clash.title + ' already has ' + nice(n.clash.date) + ' in ' + n.town + '. ' + (agreed ? 'This is their backup date.' : 'The business has to say yes to this new date before it shows.') : nice(date.value) + ' in ' + n.town + '.';
        if (n.status === 'offered' && date.value === n.booked_date) book.disabled = true;
      };
      date.addEventListener('input', draw);
      book.addEventListener('click', act(panel, async () => {
        const result = await rpc('admin_book_bike_night', {p_id: n.id, p_date: date.value, p_allow_clash: both});
        if (result.clash) { note.className = 'clash'; note.textContent = result.clash.title + ' already has ' + nice(result.clash.date) + ' in ' + n.town + '. Pick another date, or press again to book both.'; both = true; book.textContent = 'Book both anyway'; return; }
        await again(result.booked ? 'Booked. ' + n.title + ' gets an email with all the details.' : 'Offered. ' + n.title + ' gets an email and can say yes or ask for another date.');
      }));
      row.append(book, twice('Decline', 'Yes, decline', panel, async () => { await rpc('admin_decline_bike_night', {p_id: n.id}); await again('Declined. The business gets a short email.'); })); c.append(note, label, row); draw(); return f;
    }));
    $('[data-queue-empty]').hidden = items.length + nights.length > 0; await showPhotos(queue);
  }
  async function drawShowing() {
    const [items, nights] = await Promise.all([list('public_rider_items'), list('public_bike_nights')]), panel = $('[data-showing-panel]'), box = $('[data-showing]'); $('[data-showing-empty]').hidden = items.length + nights.length > 0;
    const line = (kind, title, place, label, work) => { const li = make('li', '', 'tile'), row = make('div', '', 'actions'); row.append(twice(label, 'Yes, ' + label.toLowerCase(), panel, async () => { await work(); say(panel, 'Done. It’s off the site.'); await drawShowing(); })); li.append(make('span', kind, 'sample'), make('h3', title), make('p', place), row); return li; };
    box.replaceChildren(...nights.map(n => line('Bike night', n.title, [n.town, provinceName(n.province), nice(n.next), n.going + ' going'].join(' · '), 'Cancel it', () => rpc('cancel_bike_night', {p_id: n.id}))), ...items.map(i => line(labels[i.kind], i.title, [i.town, provinceName(i.province)].filter(Boolean).join(', '), 'Take it down', () => rpc('admin_review_rider_item', {p_id: i.id, p_status: 'removed'}))));
  }
  const storyForm = $('[data-story-form]');
  async function drawStories() {
    const rows = await list('admin_stories'); $('[data-story-list]').replaceChildren(...rows.map(s => {
      const li = make('li', '', 'tile'), row = make('div', '', 'actions'); row.append(button('Edit', () => {
        clear(storyForm); const e = storyForm.elements; for (const k of ['id', 'slug', 'kind', 'title', 'intro', 'body']) e[k].value = s[k]; e.photo_path.value = s.photo_path || ''; e.event.value = s.event_id ? location.origin + '/events/' + s.event_id + '/' : ''; e.published.checked = s.published; say(storyForm, 'Editing “' + s.title + '”.'); storyForm.scrollIntoView();
      }, true)); if (s.published) { const a = make('a', 'See it', 'button alt'); a.href = '/stories/' + s.slug; row.append(a); }
      li.append(make('span', s.published ? 'Published' : 'Draft', 'sample'), make('h3', s.title), make('p', s.kind), row); return li;
    }));
  }
  if (storyForm) onSend(storyForm, async v => {
    const slug = v.slug || v.title.normalize('NFD').toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').slice(0, 70).replace(/-$/, ''), event = v.event.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i)?.[0] || '', published = storyForm.elements.published.checked;
    if (v.event && !event) throw Error('Paste the full link to the event page');
    await rpc('admin_save_story', {p_story: {id: v.id, slug, kind: v.kind, title: v.title, intro: v.intro, body: v.body, photo_path: await upload(storyForm) || v.photo_path, event_id: event, published}});
    clear(storyForm); for (const k of ['id', 'slug', 'photo_path']) storyForm.elements[k].value = ''; await drawStories(); return published ? 'Published. It’s on the Stories page.' : 'Saved as a draft. Only you can see it.';
  });
  const issue = $('[data-issue-form]');
  async function drawIssue() {
    const month = issue.elements.month.value, data = await rpc('admin_newsletter_preview', {p_month: month}), panel = $('[data-issue]'), total = data.issues.reduce((n, i) => n + Number(i.recipients), 0); $('[data-address-form]').elements.address.value = data.mailing_address;
    panel.replaceChildren(make('p', data.sent ? 'This issue has been sent.' : !total ? 'Nobody has said yes to the newsletter yet.' : total + (total === 1 ? ' member gets' : ' members get') + ' this issue.'), ...data.issues.map(i => { const d = make('details'), mail = make('div', '', 'mail'); mail.append(make('p', 'Subject: ' + i.subject, 'muted'), make('p', i.body, 'plain')); d.append(make('summary', provinceName(i.province) + ', ' + i.recipients + (Number(i.recipients) === 1 ? ' member' : ' members')), mail); return d; }));
    if (total && !data.sent) { const row = make('div', '', 'actions'); if (!data.mailing_address) row.append(make('p', 'Save your mailing address above before you can send.')); else row.append(twice('Send this issue', 'Yes, email ' + total + (total === 1 ? ' member' : ' members') + ' now', $('[data-issue-panel]'), async () => { const n = await rpc('admin_send_newsletter', {p_month: month}); await drawIssue(); say($('[data-issue-panel]'), 'On its way to ' + n + (n === 1 ? ' member.' : ' members.')); })); panel.append(row); }
  }
  if (issue) {
    issue.elements.month.addEventListener('change', () => drawIssue().catch(e => say($('[data-issue-panel]'), failure(e), true)));
    onSend($('[data-address-form]'), async v => { await rpc('admin_save_mailing_address', {p_address: v.address}); await drawIssue(); return 'Saved. It shows at the bottom of every issue.'; });
  }

  (async () => {
    try { const {data} = await db.auth.getSession(); if (data?.session) { const found = await db.auth.getUser(); user = found.data?.user || null; } } catch { /* Shown as signed out. */ }
    drawMember();
    const results = await Promise.allSettled([drawPublic(), drawMine(), drawChoice(), openAdmin()]); if (results.some(r => r.status === 'rejected')) offline();
  })();
})();
