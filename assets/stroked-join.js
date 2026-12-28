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
  async function account(own, db) {
    const admin = own?.is_admin === true, place = document.querySelector('#sv5SignedIn .actions'); if (!links && !(admin && place)) return;
    if (!links) {
      links = [...document.querySelectorAll('.account-top'), place].map(box => {
        const a = document.createElement('a'); a.href = '/approvals'; a.className = 'rider-approvals';
        if (box === place) { a.id = 'strokedRiderApprovals'; box.before(a); } else box.prepend(a); return a;
      });
    }
    const label = n => links.forEach(a => { a.textContent = a.id ? 'Rider photos, bike nights and stories' + (n ? ': ' + n + ' waiting for you' : '') : 'Approvals' + (n ? ' (' + n + ')' : ''); a.classList.toggle('waiting', n > 0); });
    links.forEach(a => { a.hidden = !admin; }); if (!admin) { counted = null; label(0); return; } if (counted === own) return; counted = own; label(0);
    const {data, error} = await db.rpc('stroked_live_v55_admin_rider_queue');
    if (!error && counted === own) label(data.items.length + data.bike_nights.filter(n => n.status === 'waiting').length);
  }
  // Emails about bike nights link here.
  if (new URL(location.href).searchParams.get('bikenights') === '1') location.replace('/host-a-bike-night');
  window.StrokedJoin = Object.freeze({show, values, finish, account});
})();
