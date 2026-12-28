// Adds the newsletter question to the join form, saves the answer after the first sign-in,
// and brings riders back to the page they came from.
(() => {
  'use strict';
  const provinces = ['PEI', 'Nova Scotia', 'New Brunswick', 'Newfoundland and Labrador', 'Quebec', 'Ontario', 'Manitoba', 'Saskatchewan', 'Alberta', 'British Columbia', 'Yukon', 'Northwest Territories', 'Nunavut'];
  let box;
  function show(form, signup) {
    if (!box) {
      box = document.createElement('fieldset'); box.id = 'strokedJoinNewsletter';
      box.innerHTML = '<legend>Want what’s on near you each month?</legend><label class="check"><input type="radio" name="newsletter" value="yes" required>Yes, send it</label><label class="check"><input type="radio" name="newsletter" value="no" required>No thanks</label><label>Province or territory<select name="newsletter_province" required><option value="">Choose one</option></select></label><p class="account-help">One email a month from Stroked Motorsports Events. Stop it any time.</p>';
      box.querySelector('select').append(...provinces.map(p => new Option(p === 'PEI' ? 'Prince Edward Island' : p, p)));
      form.querySelector('#sv61PasswordHelp').after(box);
    }
    box.hidden = !signup; box.disabled = !signup;
  }
  function values(form) {
    const answer = form.elements.namedItem('newsletter')?.value, province = form.elements.namedItem('newsletter_province')?.value;
    return ['yes', 'no'].includes(answer) && provinces.includes(province) ? {newsletter: {monthly: answer === 'yes', province}} : {};
  }
  let done = '';
  async function finish(db, user) {
    if (!user || done === user.id) return; done = user.id;
    const asked = user.user_metadata?.newsletter;
    try {
      // Only fills in a missing answer. A later choice in the account always wins.
      if (asked && typeof asked.monthly === 'boolean' && provinces.includes(asked.province)) {
        const saved = await db.rpc('stroked_live_v55_my_newsletter_choice');
        if (!saved.error && !saved.data) await db.rpc('stroked_live_v55_save_newsletter_choice', {p_monthly: asked.monthly, p_province: asked.province});
      }
    } catch { done = ''; }
    try {
      const back = JSON.parse(sessionStorage.getItem('stroked-return')); sessionStorage.removeItem('stroked-return');
      if (back && Date.now() - back.at < 30 * 60 * 1000 && /^\/[a-z]/.test(back.to)) location.assign(back.to);
    } catch { /* Nothing to go back to. */ }
  }
  // The ways in to the approvals page: the top of the home page and the account window, with how many are waiting.
  // The page itself checks the administrator again.
  let links, counted;
  async function account(own, db, waiting) {
    const admin = own?.is_admin === true, place = document.querySelector('#sv5SignedIn .actions'); if (!links && !(admin && place)) return;
    if (!links) {
      links = [...document.querySelectorAll('.account-top'), place].map(box => {
        const a = document.createElement('a'); a.href = '/approvals'; a.className = 'rider-approvals';
        if (box === place) { a.id = 'strokedRiderApprovals'; box.before(a); } else box.prepend(a); return a;
      });
    }
    const label = n => { waiting(n); links.forEach(a => { a.textContent = a.id ? 'Rider photos, bike nights and stories' + (n ? ': ' + n + ' waiting for you' : '') : 'Approvals' + (n ? ' (' + n + ')' : ''); a.classList.toggle('waiting', n > 0); }); };
    links.forEach(a => { a.hidden = !admin; }); if (!admin) { counted = null; label(0); queue([], db); return; } if (counted === own) return; counted = own;
    const refresh = async note => {
      const {data, error} = await db.rpc('stroked_live_v55_admin_rider_queue'); if (counted !== own) return;
      if (error) { label(0); queue([], db, 'Rider photos and bike nights could not load. Choose Refresh to try again.'); return; }
      const rows = [...data.items, ...data.bike_nights.filter(n => n.status === 'waiting')]; label(rows.length); queue(rows, db, note, refresh);
    };
    await refresh();
  }
  // What riders sent, inside "Waiting for approval". Changing a bike night's date happens on the approvals page.
  const kinds = {photo: 'Rider photo', 'wheres-this': 'Where’s this?', shop: 'Shop', stop: 'Good stop', ride: 'Ride', 'story-idea': 'Story idea'};
  const make = (tag, text, name = '') => { const n = document.createElement(tag); n.textContent = text; n.className = name; return n; };
  const nice = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-CA', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric'});
  function queue(rows, db, note = '', refresh) {
    const list = document.getElementById('sv5Queue'); if (!list) return;
    let box = document.getElementById('strokedRiderQueue'); if (!box) { box = make('div', ''); box.id = 'strokedRiderQueue'; list.before(box); }
    const status = make('p', note); status.setAttribute('role', 'status');
    box.replaceChildren(make('h4', 'From riders'), status, ...rows.map(row => {
      const night = !row.kind, card = make('article', '', 'sv5Card'), actions = make('div', '', 'actions');
      const place = [row.town, row.province].filter(Boolean).join(', ');
      card.append(make('h3', (night ? 'Bike night' : kinds[row.kind]) + ': ' + row.title), make('p', night ? [row.address, place].filter(Boolean).join(', ') : place));
      if (night) card.append(make('p', 'Asked for ' + nice(row.first_choice) + (row.weekly ? ', every week' : '') + ' at ' + row.start_time.slice(0, 5) + (row.backup ? '. Backup date: ' + nice(row.backup) : '') + '.'));
      if (row.details) card.append(make('p', row.details));
      if (row.photo_path) {
        const image = make('img', '', 'rider-queue-photo'); image.alt = row.title; image.hidden = true; card.append(image);
        db.storage.from('stroked-rider-photos').createSignedUrl(row.photo_path, 1800).then(({data}) => { if (data) { image.src = data.signedUrl; image.hidden = false; } }).catch(() => {});
      }
      const add = (label, name, work) => { const b = make('button', label, name); b.type = 'button'; b.onclick = async () => {
        actions.querySelectorAll('button').forEach(x => { x.disabled = true; });
        try { await refresh(await work()); } catch (error) { status.textContent = 'That didn’t work: ' + error.message; actions.querySelectorAll('button').forEach(x => { x.disabled = false; }); }
      }; actions.append(b); };
      const call = async (name, values) => { const {data, error} = await db.rpc('stroked_live_v55_' + name, values); if (error) throw error; return data; };
      if (night) {
        if (row.clash) card.append(make('p', row.clash.title + ' already has ' + nice(row.clash.date) + ' in ' + row.town + '. Pick another date.'));
        else add('Book ' + nice(row.first_choice), '', async () => {
          const done = await call('admin_book_bike_night', {p_id: row.id, p_date: row.first_choice, p_allow_clash: false});
          return done.booked ? 'Booked. ' + row.title + ' gets an email with all the details.' : 'That date was just taken. Pick another date.';
        });
        const more = make('a', 'Change the date or decline', 'rider-approvals'); more.href = '/approvals'; actions.append(more);
      } else {
        const idea = row.kind === 'story-idea', review = status => call('admin_review_rider_item', {p_id: row.id, p_status: status});
        add(idea ? 'Keep' : 'Approve', '', async () => { await review('approved'); return idea ? 'Kept.' : 'Approved. It’s on the site now.'; });
        add('Decline', 'secondary', async () => { await review('declined'); return 'Declined. It stays off the site.'; });
      }
      card.append(actions); return card;
    }), ...(rows.length ? [] : [make('p', 'Nothing from riders waiting.')]), make('h4', 'Event listings'));
  }
  // Emails about bike nights link here.
  if (new URL(location.href).searchParams.get('bikenights') === '1') location.replace('/host-a-bike-night');
  window.StrokedJoin = Object.freeze({show, values, finish, account});
})();
