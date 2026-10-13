export function calendarDate(now, timezone = 'Asia/Kolkata') {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
}
export function countdownState(config, now = new Date()) {
  const today = calendarDate(now, config.timezone);
  const dayDelta = Math.round((Date.parse(config.date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  const post = { mode: 'message', message: config.countdown.postEvent };
  if (config.endAt && now.getTime() >= Date.parse(config.endAt)) return post;
  if (!config.startAt) {
    if (dayDelta < 0) return post;
    if (dayDelta === 0) return { mode: 'message', message: config.countdown.eventDay };
    return { mode: 'date', days: dayDelta };
  }
  const remaining = Math.max(0, Math.ceil((Date.parse(config.startAt) - now.getTime()) / 1000));
  if (remaining === 0) return dayDelta < 0 && !config.endAt ? post : { mode: 'message', message: config.countdown.started };
  return { mode: 'time', days: Math.floor(remaining / 86400), hours: Math.floor(remaining / 3600) % 24, minutes: Math.floor(remaining / 60) % 60, seconds: remaining % 60 };
}
export function countdownMarkup(state) {
  if (state.mode === 'message') return `<p class="countdown-message">${state.message.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</p>`;
  if (state.mode === 'date') return `<p><strong>${state.days}</strong><span>${state.days === 1 ? 'DAY' : 'DAYS'} TO GO</span></p>`;
  return ['days', 'hours', 'minutes', 'seconds'].map(unit => `<p><strong>${String(state[unit]).padStart(2, '0')}</strong><span>${unit.toUpperCase()}</span></p>`).join('');
}
