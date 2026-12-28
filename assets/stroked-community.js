// Preview behaviour for the rider pages. Everything stays in this browser; there are no network calls here.
(() => {
  'use strict';
  const KEY = 'stroked-preview-entries', $$ = (q, root = document) => [...root.querySelectorAll(q)], $ = (q, root = document) => root.querySelector(q);
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const write = entries => { try { localStorage.setItem(KEY, JSON.stringify(entries)); return true; } catch { return false; } };
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const safeImage = v => typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') ? v : '';
  const towns = JSON.parse(document.body.dataset.towns || '[]');
  const strip = $('.nav-sub'), current = $('.nav-sub [aria-current]');
  if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
  const labels = {photo:'Rider photo','wheres-this':'Where’s this?',shop:'Shop',stop:'Good stop','bike-night':'Bike night',ride:'Ride',story:'Story idea'};

  // Redrawing to a canvas shrinks the picture and drops hidden data such as the GPS location.
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 25 * 1024 * 1024) throw Error('Choose a JPG, PNG or WebP photo under 25 MB.');
    let bitmap; try { bitmap = await createImageBitmap(file); } catch { throw Error('That photo could not be opened. Try another one.'); }
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ink = canvas.getContext('2d'); ink.fillStyle = '#fff'; ink.fillRect(0, 0, canvas.width, canvas.height); ink.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    return canvas.toDataURL('image/jpeg', .8);
  }
  const say = (form, text, bad) => { const box = $('[data-form-result]', form); box.textContent = text; box.classList.toggle('error', !!bad); box.hidden = false; };

  function figure(entry) {
    const f = make('figure'), c = make('figcaption'), src = safeImage(entry.photo);
    if (src) { const i = make('img'); i.src = src; i.alt = entry.title; f.append(i); }
    c.append(make('b', entry.title), document.createTextNode([entry.town, entry.province, entry.credit && 'Photo: ' + entry.credit].filter(Boolean).join(' · ')));
    f.append(c); return f;
  }
  function tile(entry) {
    const t = make('div', '', 'tile'); t.append(make('h3', entry.title), make('p', [entry.town, entry.province, entry.date || (entry.day && entry.day + 's'), entry.time, entry.details].filter(Boolean).join(' · '))); return t;
  }

  for (const input of $$('input[type=file]')) input.addEventListener('change', async () => {
    const form = input.form, preview = $('[data-photo-preview]', form); form.photoData = ''; preview.hidden = true;
    if (!input.files[0]) return;
    const file = input.files[0];
    try { const data = await shrink(file); if (input.files[0] !== file) return; form.photoData = data; preview.src = data; preview.hidden = false; $('[data-form-result]', form).hidden = true; }
    catch (error) { input.value = ''; say(form, error.message, true); }
  });
  // Weekly and one-night listings ask for different things.
  for (const form of $$('form')) if ($('[data-when]', form)) form.addEventListener('change', () => {
    const chosen = $('[name=repeat]:checked', form).value;
    for (const label of $$('[data-when]', form)) { const on = label.dataset.when === chosen; label.hidden = !on; $('input,select', label).disabled = !on; }
  });
  for (const form of $$('[data-demo-form]')) form.addEventListener('submit', event => {
    event.preventDefault();
    const values = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.trim()]));
    if (!values.title) return say(form, 'Please fill in the empty boxes.', true);
    const picture = $('input[type=file]', form);
    if (picture && !form.photoData && (picture.required || picture.files[0])) return say(form, 'The photo is still loading. Try again in a second.', true);
    const entry = {...values, type: form.dataset.demoForm, photo: form.photoData || '', status: 'waiting', id: Date.now() + '-' + Math.random().toString(36).slice(2)};
    if (!write([...read(), entry])) return say(form, 'This browser has no room for more test photos. Clear your test entries on the approvals page.', true);
    form.reset(); form.photoData = ''; form.dispatchEvent(new Event('change')); const preview = $('[data-photo-preview]', form); if (preview) preview.hidden = true;
    say(form, 'Thanks! It’s waiting for approval. In this preview, open “Your approvals” at the top to see it.');
  });

  const approved = read().filter(e => e.status === 'approved');
  for (const grid of $$('[data-photo-grid]')) {
    const mine = approved.filter(e => e.type === 'photo' && (!grid.dataset.photoGrid || e.province === grid.dataset.photoGrid));
    grid.prepend(...mine.reverse().map(figure)); const empty = $('[data-photo-empty]'); if (empty && mine.length) empty.hidden = true;
  }
  for (const box of $$('[data-approved]')) {
    const own = box.dataset.only, none = $('[data-approved-empty="' + box.dataset.approved + '"]');
    const mine = approved.filter(e => e.type === box.dataset.approved && (!own || e.province === own));
    if (mine.length) { box.className = 'three'; box.style.marginTop = '14px'; box.append(...mine.map(tile)); box.hidden = false; if (none) none.hidden = true; }
  }

  const queue = $('[data-queue]');
  function drawQueue() {
    const waiting = read().filter(e => e.status === 'waiting');
    queue.replaceChildren(...waiting.map(entry => {
      const f = figure(entry), c = $('figcaption', f), row = make('div', '', 'actions'); c.prepend(make('span', labels[entry.type] || 'Entry', 'sample'));
      for (const k of ['kind', 'day', 'date', 'time', 'season', 'address', 'details', 'contact']) if (entry[k]) c.append(make('br'), document.createTextNode(entry[k]));
      for (const [label, status, cls] of [['Approve', 'approved', 'button'], ['Decline', 'declined', 'button alt']]) {
        const b = make('button', label, cls); b.type = 'button'; b.setAttribute('aria-label', label + ': ' + entry.title);
        b.addEventListener('click', () => { write(status === 'declined' ? read().filter(e => e.id !== entry.id) : read().map(e => e.id === entry.id ? {...e, status} : e)); drawQueue(); }); row.append(b);
      }
      c.append(row); return f;
    }));
    $('[data-queue-empty]').hidden = waiting.length > 0;
  }
  if (queue) { drawQueue(); $('[data-queue-clear]').addEventListener('click', () => { localStorage.removeItem(KEY); localStorage.removeItem(GOING); drawQueue(); }); }

  const list = $('[data-bn-list]'), GOING = 'stroked-preview-going';
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // With no weekday this is simply today.
  function comingDay(name) {
    const d = new Date(new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Halifax', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date()) + 'T12:00:00Z');
    if (name) d.setUTCDate(d.getUTCDate() + (weekdays.indexOf(name) - d.getUTCDay() + 7) % 7); return d.toISOString().slice(0, 10);
  }
  // An answer is for one date only, so next week starts fresh.
  function answerButtons(li) {
    const answers = () => { try { return JSON.parse(localStorage.getItem(GOING)) || {}; } catch { return {}; } }, key = li.dataset.id + '|' + li.dataset.next;
    const when = new Date(li.dataset.next + 'T12:00:00Z').toLocaleDateString('en-CA', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric'});
    const row = make('div', '', 'actions'), status = make('p', '', 'muted'), buttons = [['Going', 'going'], ['Not going', 'not']].map(([label, value]) => {
      const b = make('button', label, 'button alt'); b.type = 'button'; b.dataset.answer = value; b.setAttribute('aria-label', label + ', ' + $('h3', li).textContent);
      b.addEventListener('click', () => {
        const all = answers(); all[key] = all[key] === value ? '' : value;
        try { localStorage.setItem(GOING, JSON.stringify(all)); } catch { status.textContent = 'This browser could not save your answer.'; return; }
        draw();
      });
      return b;
    });
    const draw = () => {
      const mine = answers()[key];
      status.textContent = (mine === 'going' ? '1 going (you)' : '0 going') + (mine === 'not' ? ' · You said not going' : '');
      for (const b of buttons) { const on = b.dataset.answer === mine; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('alt', !on); }
    };
    status.setAttribute('role', 'status'); row.append(...buttons); li.append(make('p', 'Next one: ' + when), row, status); draw();
  }
  if (list) {
    for (const e of approved.filter(e => e.type === 'bike-night' && (!e.date || e.date >= comingDay('')))) {
      const li = make('li', '', 'tile'), town = towns.find(t => t[0].toLowerCase() === String(e.town).toLowerCase() && t[1] === e.province), p = make('p');
      Object.assign(li.dataset, {province: e.province, day: e.day || weekdays[new Date(e.date + 'T12:00:00Z').getUTCDay()], id: e.id, next: e.date || comingDay(e.day)}); if (town) Object.assign(li.dataset, {lat: town[2], lng: town[3]});
      p.append(make('b', e.title), make('br'), document.createTextNode([e.address, e.town, e.province, e.time, e.season, e.details].filter(Boolean).join(', '))); const d = make('span'); d.dataset.distance = ''; p.append(d);
      li.append(make('h3', (e.date ? 'One night in ' : e.day + 's in ') + e.town), p); list.prepend(li);
    }
    $$(':scope > li', list).forEach(answerButtons);
    const pick = name => $('[data-bn=' + name + ']').value, rad = d => d * Math.PI / 180;
    const km = (a, b, c, d) => 12742 * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));
    const update = () => {
      const from = pick('town') ? pick('town').split(',').map(Number) : null, limit = Number(pick('distance')); let shown = 0;
      $('[data-bn=distance]').disabled = !from;
      const items = $$(':scope > li', list).map(li => {
        const known = li.dataset.lat !== undefined, away = from && known ? km(...from, Number(li.dataset.lat), Number(li.dataset.lng)) : null;
        $('[data-distance]', li).textContent = !from ? '' : away === null ? ' · distance not known' : away < 1 ? ' · in town' : ' · about ' + Math.round(away) + ' km away';
        li.hidden = !!((pick('province') && li.dataset.province !== pick('province')) || (pick('day') && li.dataset.day !== pick('day')) || (from && limit && (away === null || away > limit)));
        if (!li.hidden) shown++; return [li, away ?? 1e9];
      });
      if (from) items.sort((a, b) => a[1] - b[1]).forEach(([li]) => list.append(li));
      $('[data-bn-count]').textContent = shown + (shown === 1 ? ' bike night' : ' bike nights'); $('[data-bn-empty]').hidden = shown > 0;
    };
    $('[data-bn=town]').addEventListener('change', () => { const [lat, lng] = pick('town').split(',').map(Number), t = towns.find(t => t[2] === lat && t[3] === lng); if (t && pick('province') && t[1] !== pick('province')) $('[data-bn=province]').value = ''; });
    $$('[data-bn]').forEach(s => s.addEventListener('change', update)); update();
  }

  const newsletter = $('[data-newsletter-form]');
  newsletter?.addEventListener('submit', event => {
    event.preventDefault(); const f = new FormData(newsletter), province = newsletter.elements.province.selectedOptions[0].textContent;
    say(newsletter, f.get('monthly') === 'yes' ? 'Welcome! You’d get what’s on in ' + province + ' once a month. (Preview: nothing was saved.)' : 'Welcome! You won’t get the monthly email. You can turn it on later in your account. (Preview: nothing was saved.)');
  });
  $('[data-copy-badge]')?.addEventListener('click', async () => {
    const code = $('[data-badge-code]'); let done = false; try { await navigator.clipboard.writeText(code.value); done = true; } catch { code.select(); }
    $('[data-copy-result]').textContent = done ? 'Copied.' : 'Press Ctrl+C, or Copy on your phone.';
  });
})();
