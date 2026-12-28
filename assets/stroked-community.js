// Preview behaviour for the rider pages. Everything stays in this browser; there are no network calls here.
(() => {
  'use strict';
  const KEY = 'stroked-preview-entries', $$ = (q, root = document) => [...root.querySelectorAll(q)], $ = (q, root = document) => root.querySelector(q);
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.map(night) : []; } catch { return []; } };
  const write = entries => { try { localStorage.setItem(KEY, JSON.stringify(entries)); return true; } catch { return false; } };
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const safeImage = v => typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') ? v : '';
  const towns = JSON.parse(document.body.dataset.towns || '[]');
  const strip = $('.nav-sub'), current = $('.nav-sub [aria-current]');
  if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // With no weekday this is simply today.
  function comingDay(name) {
    const d = new Date(new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Halifax', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date()) + 'T12:00:00Z');
    if (name) d.setUTCDate(d.getUTCDate() + (weekdays.indexOf(name) - d.getUTCDay() + 7) % 7); return d.toISOString().slice(0, 10);
  }
  const schedule = window.StrokedSchedule, now = comingDay('');
  const nice = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-CA', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
  const clock = time => /^\d\d:\d\d$/.test(time || '') ? new Date('2000-01-01T' + time + ':00Z').toLocaleTimeString('en-CA', {timeZone: 'UTC', hour: 'numeric', minute: '2-digit'}) : time || '';
  const weekday = day => weekdays[new Date(day + 'T12:00:00Z').getUTCDay()];
  // Test entries saved by an earlier preview had a weekday or a single date.
  const night = e => e.type === 'bike-night' && !e.first ? {...e, first: e.date || comingDay(e.day), date: e.date || (e.status === 'waiting' ? '' : comingDay(e.day)), repeat: e.repeat || 'weekly'} : e;

  function mail(subject, parts) {
    const box = make('div', '', 'mail'); box.append(make('p', 'From: Stroked Motorsports Events · Subject: ' + subject, 'muted'), ...parts);
    box.append(make('p', 'Need to change or cancel? Reply to this email or write to info@stroked.ca. Ride on.', 'foot')); return box;
  }
  const facts = rows => { const dl = make('dl'); for (const [k, v] of rows) if (v) dl.append(make('dt', k), make('dd', v)); return dl; };
  const details = e => [['Where', [e.title, e.address, e.town, e.province].filter(Boolean).join(', ')], ['Start time', clock(e.time)], ['What riders will see', e.details]];
  const received = e => mail('We got your bike night invite', [make('h2', 'Thanks, ' + e.title), make('p', 'We have your invite and will check the date. Nothing shows to riders yet. We’ll email you again once your night is booked.'),
    facts([['Date you asked for', nice(e.first) + (e.repeat === 'weekly' ? ', then every week' + (e.until ? ' until ' + nice(e.until) : '') : '')], ['Backup date', e.backup && nice(e.backup)], ...details(e)])]);
  function booking(e) {
    const offer = e.status === 'offered', when = nice(e.date) + (e.repeat === 'weekly' ? ', then every ' + weekday(e.date) + (e.until ? ' until ' + nice(e.until) : '') : '');
    const parts = [make('h2', offer ? 'Can you do ' + nice(e.date) + '?' : 'Your bike night is booked')];
    if (offer) parts.push(make('p', 'You asked for ' + nice(e.first) + '. That night isn’t open in ' + e.town + ', so we’ve held ' + nice(e.date) + ' for you. It won’t show to riders until you say yes.'));
    else if (e.date !== e.first) parts.push(make('p', 'You asked for ' + nice(e.first) + '. You’re now booked for ' + nice(e.date) + (e.date === e.backup ? ', your backup date.' : ', the new date you agreed to.')));
    parts.push(facts([['Date', when], ...details(e)]));
    if (offer) parts.push(make('p', 'Buttons in the email: “Yes, book it” and “Ask for another date”.'));
    else {
      parts.push(make('p', 'Before the night:')); const ul = make('ul');
      for (const line of ['Set aside parking for motorcycles, away from the main entrance if you can.', 'Let your staff know, and plan for a busier evening.', 'Check whether your town needs a permit for music or a crowd outside.']) ul.append(make('li', line));
      parts.push(ul, make('p', 'Riders can find it at stroked.ca/bike-nights and tap Going or Not going.'));
    }
    return mail(offer ? 'A new date for your bike night: ' + nice(e.date) : 'Your bike night is booked: ' + nice(e.date), parts);
  }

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
    const t = make('div', '', 'tile'); t.append(make('h3', entry.title), make('p', [entry.town, entry.province, entry.date && (entry.repeat === 'weekly' ? weekday(entry.date) + 's from ' : '') + nice(schedule.nextNight(entry, now)), clock(entry.time), entry.details].filter(Boolean).join(' · '))); return t;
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
    if (values.until && values.until < values.first) return say(form, 'The last date is before the first date.', true);
    const entry = {...values, type: form.dataset.demoForm, photo: form.photoData || '', status: 'waiting', id: Date.now() + '-' + Math.random().toString(36).slice(2)};
    if (!write([...read(), entry])) return say(form, 'This browser has no room for more test photos. Clear your test entries on the approvals page.', true);
    form.reset(); form.photoData = ''; form.dispatchEvent(new Event('change')); const preview = $('[data-photo-preview]', form); if (preview) preview.hidden = true;
    $('[data-host-email]')?.replaceChildren(make('p', 'Sample of the email the business gets right away:', 'muted'), received(entry));
    say(form, 'Thanks! It’s waiting for approval. In this preview, open “Your approvals” at the top to see it.');
  });

  const approved = read().filter(e => e.status === 'approved' && (e.type !== 'bike-night' || schedule.nextNight(e, now)));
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
  const save = (id, change) => { write(read().map(e => e.id === id ? {...e, ...change} : e)); drawQueue(); };
  function datePicker(entry, box, taken) {
    const best = schedule.suggest(entry, taken, now), label = make('label', 'Book it for'), input = make('input'), message = make('p', '', 'clear'), row = make('div', '', 'actions');
    input.type = 'date'; input.min = now; input.value = best.date; label.append(input); message.setAttribute('role', 'status');
    const confirm = make('button', '', 'button'), decline = make('button', 'Decline', 'button alt'); confirm.type = decline.type = 'button'; decline.setAttribute('aria-label', 'Decline: ' + entry.title);
    const first = schedule.clash(entry, entry.first, taken), agreed = () => [entry.first, entry.backup].includes(input.value);
    const check = () => {
      const past = input.value && input.value < now, late = entry.repeat === 'weekly' && entry.until && input.value > entry.until, hit = input.value && !past && !late && schedule.clash(entry, input.value, taken); let text;
      if (!input.value) text = best.reason === 'full' ? 'Every ' + weekday(entry.first) + ' is taken in ' + entry.town + ' for the next 26 weeks. Pick another day.' : 'Pick a date.';
      else if (past) text = 'That date has passed.';
      else if (late) text = 'That is after the last date they gave.';
      else if (hit) text = hit.other.title + ' already has ' + nice(hit.date) + ' in ' + entry.town + '. You can still book both.';
      else if (input.value !== entry.first && first) text = nice(entry.first) + ' is taken by ' + first.other.title + '. ' + nice(input.value) + ' is open' + (input.value === entry.backup ? ', and it’s their backup date.' : '.');
      else text = nice(input.value) + ' is open in ' + entry.town + '.';
      message.textContent = text; message.className = !input.value || past || late || hit ? 'clash' : 'clear';
      confirm.disabled = !input.value || !!past || !!late; confirm.textContent = agreed() ? 'Book this date' : 'Offer this date'; confirm.setAttribute('aria-label', confirm.textContent + ': ' + entry.title);
    };
    input.addEventListener('input', check);
    // A date the business did not ask for stays off the site until they say yes.
    confirm.addEventListener('click', () => save(entry.id, {date: input.value, status: agreed() ? 'approved' : 'offered'}));
    decline.addEventListener('click', () => { write(read().filter(e => e.id !== entry.id)); drawQueue(); });
    row.append(confirm, decline); box.append(message, label, row); check();
  }
  function drawMail() {
    const nights = read().filter(e => e.type === 'bike-night' && ['approved', 'offered'].includes(e.status)).reverse(); $('[data-mail-panel]').hidden = !nights.length;
    $('[data-mail-list]').replaceChildren(...nights.map(e => {
      const box = make('div'); box.append(make('p', 'To ' + e.title + (e.status === 'offered' ? ' · waiting for their answer' : ' · booked and showing to riders')), booking(e));
      if (e.status === 'offered') {
        const row = make('div', '', 'actions'), yes = make('button', 'Pretend they said yes', 'button'), no = make('button', 'Pretend they want another date', 'button alt'); yes.type = no.type = 'button';
        yes.addEventListener('click', () => save(e.id, {status: 'approved'})); no.addEventListener('click', () => save(e.id, {status: 'waiting', date: ''})); row.append(yes, no); box.append(row);
      }
      return box;
    }));
  }
  function drawQueue() {
    // Held offers and earlier requests count as taken, so first come is first served.
    const taken = [...JSON.parse(queue.dataset.booked), ...read().filter(e => e.type === 'bike-night' && ['approved', 'offered'].includes(e.status))];
    drawMail();
    const waiting = read().filter(e => e.status === 'waiting');
    queue.replaceChildren(...waiting.map(entry => {
      const f = figure(entry), c = $('figcaption', f), row = make('div', '', 'actions'); c.prepend(make('span', labels[entry.type] || 'Entry', 'sample'));
      for (const k of ['kind', 'address', 'details', 'contact']) if (entry[k]) c.append(make('br'), document.createTextNode(entry[k]));
      if (entry.type === 'bike-night') {
        c.append(facts([['They asked for', nice(entry.first) + (entry.repeat === 'weekly' ? ', every week' + (entry.until ? ' until ' + nice(entry.until) : '') : '')], ['Backup date', entry.backup && nice(entry.backup)], ['Start time', clock(entry.time)]]));
        datePicker(entry, c, [...taken]); const held = schedule.suggest(entry, taken, now).date; if (held) taken.push({...entry, date: held});
        return f;
      }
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
    for (const e of approved.filter(e => e.type === 'bike-night')) {
      const li = make('li', '', 'tile'), town = towns.find(t => t[0].toLowerCase() === String(e.town).toLowerCase() && t[1] === e.province), p = make('p');
      Object.assign(li.dataset, {province: e.province, day: weekday(e.date), id: e.id, next: schedule.nextNight(e, now)}); if (town) Object.assign(li.dataset, {lat: town[2], lng: town[3]});
      p.append(make('b', e.title), make('br'), document.createTextNode([e.address, e.town, e.province, clock(e.time), e.until && 'until ' + nice(e.until), e.details].filter(Boolean).join(', '))); const d = make('span'); d.dataset.distance = ''; p.append(d);
      li.append(make('h3', (e.repeat === 'weekly' ? weekday(e.date) + 's in ' : 'One night in ') + e.town), p); list.prepend(li);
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
