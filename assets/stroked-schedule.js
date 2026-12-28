// Bike night dates. Two bike nights clash only when they share a town and a date.
// Pure functions: nothing is stored or sent from here.
(root => {
  'use strict';
  const WEEKS = 26, noon = day => new Date(day + 'T12:00:00Z');
  const addDays = (day, n) => { const d = noon(day); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const place = b => [b.town, b.province].map(v => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('|');
  // A booking is {title, town, province, date, repeat, until?, months?: [first, last]}.
  const covers = (b, day) => {
    if (b.repeat !== 'weekly') return b.date === day;
    const month = noon(day).getUTCMonth() + 1;
    return day >= b.date && noon(day).getUTCDay() === noon(b.date).getUTCDay() && (!b.until || day <= b.until) && (!b.months || (month >= b.months[0] && month <= b.months[1]));
  };
  // Every date an invite would use if it started on this day.
  const datesFrom = (invite, day) => {
    if (invite.repeat !== 'weekly') return [day];
    const out = []; for (let i = 0; i < WEEKS; i++) { const d = addDays(day, i * 7); if (invite.until && d > invite.until) break; out.push(d); }
    return out;
  };
  function clash(invite, day, booked) {
    for (const date of datesFrom(invite, day)) { const other = booked.find(b => place(b) === place(invite) && covers(b, date)); if (other) return {date, other}; }
    return null;
  }
  // First choice, then backup, then the same weekday in the following weeks.
  function suggest(invite, booked, today) {
    const open = day => day && day >= today && datesFrom(invite, day).length > 0 && !clash(invite, day, booked);
    if (open(invite.first)) return {date: invite.first, reason: 'first'};
    if (open(invite.backup)) return {date: invite.backup, reason: 'backup'};
    for (let i = 1; i <= WEEKS; i++) { const day = addDays(invite.first, i * 7); if (open(day)) return {date: day, reason: 'moved'}; }
    return {date: '', reason: 'full'};
  }
  // The next night that has not passed, or '' when the run is over.
  function nextNight(b, today) {
    if (b.repeat !== 'weekly') return b.date >= today ? b.date : '';
    let day = b.date; while (day < today) day = addDays(day, 7);
    return b.until && day > b.until ? '' : day;
  }
  root.StrokedSchedule = Object.freeze({addDays, clash, suggest, nextNight});
})(globalThis);
