// Everything the administrator does for the rider pages, inside the account window's Administration area:
// what riders sent, what is on the site, stories and the newsletter. The database checks the administrator
// and the authenticator sign-in again on every call; this file only decides what to draw.
(() => {
'use strict';
window.StrokedRiderAdmin = Object.freeze({mount({db, core, open, select, onWaiting, onShowing}) {
  const el = id => document.getElementById(id), BUCKET = 'stroked-rider-photos';
  const make = (tag, text = '', name = '') => { const n = document.createElement(tag); n.textContent = text; n.className = name; return n; };
  const nice = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-CA', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
  const clock = time => new Date('2000-01-01T' + time.slice(0, 5) + ':00Z').toLocaleTimeString('en-CA', {timeZone: 'UTC', hour: 'numeric', minute: '2-digit'});
  const provinceName = key => key === 'PEI' ? 'Prince Edward Island' : key, place = row => [row.town, provinceName(row.province)].filter(Boolean).join(', ');
  const kinds = {photo: 'Rider photo', 'wheres-this': 'Where’s this?', shop: 'Shop', stop: 'Good stop', ride: 'Ride', 'story-idea': 'Story idea'};
  const failure = error => {
    const text = String(error?.message || '');
    if (/check constraint|violates|invalid input|JWT|schema cache/i.test(text) || !text) return 'That didn’t go through. Check it and try again.';
    return /fetch|network|load failed/i.test(text) ? 'No connection. Please try again.' : text.replace(/\.?$/, '.');
  };
  async function rpc(name, values = {}) { const {data, error} = await db.rpc('stroked_live_v55_' + name, values); if (error) throw error; return data; }
  const rows = async name => { const data = await rpc(name); return Array.isArray(data) ? data : []; };

  // Each area has its own message line and a box that is redrawn.
  function area(id) {
    const status = make('p', '', 'rider-admin-status'), box = make('div'); status.setAttribute('role', 'status'); status.hidden = true; (el(id).querySelector('[data-area]') || el(id)).append(status, box);
    return {box, say(text, bad) { status.textContent = text; status.classList.toggle('error', !!bad); status.hidden = !text; }};
  }
  const waiting = area('strokedRiderQueue'), showing = area('sv58Riders'), stories = area('sv58Stories'), letter = area('sv58Newsletter');
  function button(label, target, work, name = 'secondary') {
    const b = make('button', label, name); b.type = 'button';
    b.run = async () => { if (b.disabled) return; b.disabled = true; try { await work(); } catch (error) { target.say(failure(error), true); } finally { b.disabled = false; } };
    b.onclick = b.run; return b;
  }
  // The first press asks, the second one does it.
  function twice(label, sure, target, work) {
    const b = button(label, target, work); let timer = 0;
    b.onclick = () => { if (timer) { clearTimeout(timer); timer = 0; b.textContent = label; b.run(); return; } b.textContent = sure; timer = setTimeout(() => { timer = 0; b.textContent = label; }, 6000); };
    return b;
  }
  function photo(path, title) {
    const image = make('img', '', 'rider-queue-photo'); image.alt = title; image.hidden = true;
    db.storage.from(BUCKET).createSignedUrls([path], 1800).then(({data}) => { if (data?.[0]?.signedUrl) { image.src = data[0].signedUrl; image.hidden = false; } }).catch(() => {}); return image;
  }
  function card(kind, title, lines, path) {
    const c = make('article', '', 'sv5Card'), actions = make('div', '', 'actions'); c.append(make('h3', kind + ': ' + title), ...lines.filter(Boolean).map(line => make('p', line)));
    if (path) c.append(photo(path, title)); c.append(actions); return {c, actions};
  }

  let account = null, person = '';
  // The buttons that lead here: the top of the home page and the top of the account window.
  const links = [];
  function link(before) {
    const b = make('button', '', 'rider-approvals'); b.type = 'button'; b.hidden = true; b.onclick = show; links.push(b);
    if (before) { b.id = 'strokedRiderApprovals'; before.before(b); } else return b;
  }
  for (const bar of document.querySelectorAll('.account-top')) bar.prepend(link());
  link(document.querySelector('#sv5SignedIn .actions'));
  function show() { open(); if (!account) return; select('Pending'); el('sv5Admin').scrollIntoView({block: 'start'}); }
  function count(n) { onWaiting(n); for (const b of links) { b.textContent = b.id ? 'Waiting for approval from riders: ' + n : 'Approvals' + (n ? ' (' + n + ')' : ''); b.classList.toggle('waiting', n > 0); b.hidden = !account || (b.id && !n); } }

  async function drawWaiting() {
    const {items, bike_nights: nights} = await rpc('admin_rider_queue'); if (!account) return;
    count(items.length + nights.filter(n => n.status === 'waiting').length);
    const done = async text => { await Promise.all([drawWaiting(), drawShowing()]); waiting.say(text); };
    waiting.box.replaceChildren(...items.map(i => {
      const idea = i.kind === 'story-idea', {c, actions} = card(kinds[i.kind], i.title, [place(i), i.details, i.credit && 'Name to show: ' + i.credit], i.photo_path);
      const review = (status, text) => async () => { await rpc('admin_review_rider_item', {p_id: i.id, p_status: status}); await done(text); };
      actions.append(button(idea ? 'Keep' : 'Approve', waiting, review('approved', idea ? 'Kept.' : 'Approved. It’s on the site now.'), ''), button('Decline', waiting, review('declined', 'Declined. It stays off the site.'))); for (const b of actions.children) b.setAttribute('aria-label', b.textContent + ': ' + i.title); return c;
    }), ...nights.map(n => {
      const {c, actions} = card(n.status === 'offered' ? 'Bike night, waiting for their answer' : 'Bike night', n.title, [
        [n.address, place(n)].join(', ') + ' at ' + clock(n.start_time), 'They asked for ' + nice(n.first_choice) + (n.weekly ? ', every week' + (n.last_date ? ' until ' + nice(n.last_date) : '') : '') + '.', n.backup && 'Backup date: ' + nice(n.backup) + '.', n.details, 'Email: ' + n.contact], n.photo_path);
      const label = make('label', 'Book it for'), date = make('input'), note = make('p'); date.type = 'date'; date.value = n.status === 'offered' ? n.booked_date : n.suggested || ''; label.append(date); note.setAttribute('role', 'status'); let both = false;
      const book = button('', waiting, async () => {
        const result = await rpc('admin_book_bike_night', {p_id: n.id, p_date: date.value, p_allow_clash: both});
        if (result.clash) { note.textContent = result.clash.title + ' already has ' + nice(result.clash.date) + ' in ' + n.town + '. Pick another date, or press again to book both.'; both = true; book.textContent = 'Book both anyway'; return; }
        await done(result.booked ? 'Booked. ' + n.title + ' gets an email with all the details.' : 'Offered. ' + n.title + ' gets an email and can say yes or ask for another date.');
      }, '');
      const draw = () => {
        both = false; const agreed = [n.first_choice, n.backup].includes(date.value), same = n.status === 'offered' && date.value === n.booked_date; book.textContent = agreed ? 'Book this date' : 'Offer this date'; book.disabled = !date.value || same;
        note.textContent = same ? 'You offered ' + nice(n.booked_date) + '. Pick another date to change the offer.' : !date.value ? 'No open week found in the next six months. Pick a date.' : n.clash && date.value !== n.first_choice ? n.clash.title + ' already has ' + nice(n.clash.date) + ' in ' + n.town + '. ' + (agreed ? 'This is their backup date.' : 'The business has to say yes to this new date before it shows.') : nice(date.value) + ' in ' + n.town + '.';
      };
      date.addEventListener('input', draw); draw(); actions.before(label, note);
      actions.append(book, twice('Decline', 'Yes, decline', waiting, async () => { await rpc('admin_decline_bike_night', {p_id: n.id}); await done('Declined. The business gets a short email.'); })); return c;
    }));
    if (!waiting.box.childElementCount) waiting.box.append(make('p', 'Nothing from riders waiting for approval.'));
  }

  async function drawShowing() {
    const [items, nights] = await Promise.all([rows('public_rider_items'), rows('public_bike_nights')]); if (!account) return; onShowing(items.length + nights.length);
    const line = (kind, title, lines, path, label, work) => { const {c, actions} = card(kind, title, lines, path); actions.append(twice(label, 'Yes, ' + label.toLowerCase(), showing, async () => { await work(); await drawShowing(); showing.say('Done. It’s off the site.'); })); return c; };
    showing.box.replaceChildren(...nights.map(n => line('Bike night', n.title, [place(n), 'Next: ' + nice(n.next), n.going + ' going'], null, 'Cancel it', () => rpc('cancel_bike_night', {p_id: n.id}))),
      ...items.map(i => line(kinds[i.kind], i.title, [place(i), i.details], i.photo_path, 'Take it down', () => rpc('admin_review_rider_item', {p_id: i.id, p_status: 'removed'}))));
    if (!showing.box.childElementCount) showing.box.append(make('p', 'Nothing from riders is on the site yet.'));
  }

  // Forms are written once in the page; these only fill and send them.
  function onSend(form, target, work) {
    form.addEventListener('submit', async event => {
      event.preventDefault(); const send = form.querySelector('[type=submit]'); if (send.disabled) return; send.disabled = true; target.say('Saving…');
      try { target.say(await work(Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.trim()])))); } catch (error) { target.say(failure(error), true); } finally { send.disabled = false; }
    });
  }
  const storyForm = el('strokedStoryForm'), field = name => storyForm.elements.namedItem(name);
  const clearStory = () => { storyForm.reset(); for (const name of ['id', 'slug', 'photo_path']) field(name).value = ''; };
  async function drawStories() {
    const all = await rows('admin_stories'); if (!account) return;
    stories.box.replaceChildren(...all.map(s => {
      const {c, actions} = card(s.published ? 'Published' : 'Draft', s.title, [s.kind]);
      actions.append(button('Edit', stories, async () => {
        clearStory(); for (const name of ['id', 'slug', 'kind', 'title', 'intro', 'body', 'photo_path']) field(name).value = s[name] || '';
        field('event').value = s.event_id ? location.origin + '/events/' + s.event_id + '/' : ''; field('published').checked = s.published; stories.say('Editing “' + s.title + '”.'); storyForm.scrollIntoView();
      }));
      if (s.published) { const a = make('a', 'See it', 'rider-approvals'); a.href = '/stories/' + s.slug; actions.append(a); } return c;
    })); if (!all.length) stories.box.append(make('p', 'No stories yet. Write the first one below.'));
  }
  onSend(storyForm, stories, async v => {
    const slug = v.slug || v.title.normalize('NFD').toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').slice(0, 70).replace(/-$/, ''), event = v.event.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i)?.[0] || '', published = field('published').checked;
    if (v.event && !event) throw Error('Paste the full link to the event page');
    let path = v.photo_path; const file = field('photo').files[0];
    if (file) {
      const picture = await core.shrinkPhoto(file); path = 'riders/' + account.user_id + '/' + crypto.randomUUID() + '.jpg';
      const {error} = await db.storage.from(BUCKET).upload(path, picture, {contentType: 'image/jpeg', upsert: false, cacheControl: '3600'}); if (error) throw Error('The photo could not be sent. Please try again');
    }
    await rpc('admin_save_story', {p_story: {id: v.id, slug, kind: v.kind, title: v.title, intro: v.intro, body: v.body, photo_path: path, event_id: event, published}});
    clearStory(); await drawStories(); return published ? 'Published. It’s on the Stories page.' : 'Saved as a draft. Only you can see it.';
  });

  const month = el('strokedIssueMonth'), address = el('strokedAddressForm');
  const [year, now] = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Halifax', year: 'numeric', month: '2-digit'}).format(new Date()).split('-').map(Number);
  for (const step of [0, 1]) { const d = new Date(Date.UTC(year, now - 1 + step, 1)); month.append(new Option(d.toLocaleDateString('en-CA', {timeZone: 'UTC', month: 'long', year: 'numeric'}), d.toISOString().slice(0, 10))); }
  async function drawLetter() {
    const chosen = month.value, data = await rpc('admin_newsletter_preview', {p_month: chosen}); if (!account || chosen !== month.value) return;
    const total = data.issues.reduce((n, i) => n + Number(i.recipients), 0), members = n => n + (Number(n) === 1 ? ' member' : ' members'); const line = address.elements.namedItem('address'); if (document.activeElement !== line) line.value = data.mailing_address;
    letter.box.replaceChildren(make('p', data.sent ? 'This issue has been sent.' : !total ? 'Nobody has said yes to the newsletter yet.' : members(total) + (total === 1 ? ' gets' : ' get') + ' this issue.'), ...data.issues.map(i => {
      const d = make('details'); d.append(make('summary', provinceName(i.province) + ', ' + members(i.recipients)), make('p', 'Subject: ' + i.subject), make('p', i.body, 'rider-letter')); return d;
    }));
    if (!total || data.sent) return;
    letter.box.append(data.mailing_address ? twice('Send this issue', 'Yes, email ' + members(total) + ' now', letter, async () => { const n = await rpc('admin_send_newsletter', {p_month: chosen}); await drawLetter(); letter.say('On its way to ' + members(n) + '.'); }) : make('p', 'Save your mailing address above before you can send.'));
  }
  month.addEventListener('change', () => { letter.say(''); drawLetter().catch(error => letter.say(failure(error), true)); });
  onSend(address, letter, async v => { await rpc('admin_save_mailing_address', {p_address: v.address}); await drawLetter(); return 'Saved. It shows at the bottom of every issue.'; });

  count(0);
  return Object.freeze({show, async setAccount(own, user) {
    // An account refresh passes through here with no account yet. What is being written stays put for the same person.
    if (!own && user && user.id === person) return; person = user?.id || '';
    const next = own?.is_admin === true ? {own, user_id: user.id} : null; if (account && next && account.own === own) return; account = next;
    for (const target of [waiting, showing, stories, letter]) { target.box.replaceChildren(); target.say(''); }
    if (!account) { count(0); onShowing(0); clearStory(); address.reset(); return; }
    count(0); await Promise.all([[waiting, drawWaiting], [showing, drawShowing], [stories, drawStories], [letter, drawLetter]].map(([target, draw]) => draw().catch(error => target.say(failure(error) + ' Choose Refresh to try again.', true))));
  }});
}});
})();
