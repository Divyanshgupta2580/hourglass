// Pure helpers shared by the background worker and the pages.
// Nothing in here touches chrome.* so it can be tested with plain Node.

export const DEFAULTS = {
  sites: ['x.com', 'youtube.com', 'instagram.com', 'reddit.com'],
  limitEnabled: true,
  dailyLimitMin: 30,
  focus: {
    enabled: false,
    // Each period has its own days, so weekdays and weekends can differ. 0 = Sunday.
    periods: [
      { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
      { start: '10:00', end: '13:00', days: [0, 6] },
    ],
  },
};

export function withDefaults(settings) {
  const focus = settings?.focus ?? {};
  // v0.1 stored a single period as focus.{start,end,days}.
  const periods = focus.periods ??
    (focus.start ? [{ start: focus.start, end: focus.end, days: focus.days ?? [] }] : DEFAULTS.focus.periods);
  return {
    ...DEFAULTS,
    ...settings,
    focus: { enabled: focus.enabled ?? DEFAULTS.focus.enabled, periods: structuredClone(periods) },
  };
}

// "https://www.X.com/home" -> "x.com". Returns '' for anything that isn't a domain.
export function normalizeDomain(input) {
  let s = String(input ?? '').trim().toLowerCase();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^www\./, '');
  s = s.split(/[/?#]/)[0].split(':')[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : '';
}

// The tracked domain a URL belongs to (subdomains included), or null.
export function matchSite(url, sites) {
  let host;
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    host = u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
  return sites.find((d) => host === d || host.endsWith('.' + d)) ?? null;
}

export function dayKey(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function toMin(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

// Is `d` inside this period? A period may cross midnight (e.g. 22:00–02:00);
// then the hours after midnight belong to the day the period started on.
export function inPeriod(p, d) {
  const s = toMin(p.start);
  const e = toMin(p.end);
  if (s === e) return false;
  const m = d.getHours() * 60 + d.getMinutes();
  const day = d.getDay();
  const prev = (day + 6) % 7;
  if (s < e) return p.days.includes(day) && m >= s && m < e;
  return (p.days.includes(day) && m >= s) || (p.days.includes(prev) && m < e);
}

export function activePeriod(focus, d) {
  if (!focus?.enabled) return null;
  return focus.periods.find((p) => inPeriod(p, d)) ?? null;
}

export function inFocus(focus, d) {
  return activePeriod(focus, d) !== null;
}

function at(d, minutes) {
  const r = new Date(d);
  r.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return r;
}

// When focus is over, following on into any period that starts right as one ends.
export function focusEndsAt(focus, d) {
  let t = d;
  for (let i = 0, p; i < 8 && (p = activePeriod(focus, t)); i++) {
    const r = at(t, toMin(p.end));
    if (r <= t) r.setDate(r.getDate() + 1);
    t = r;
  }
  return t;
}

export function nextMidnight(d) {
  const r = new Date(d);
  r.setHours(24, 0, 0, 0);
  return r;
}

// The one place that decides whether the sites are closed right now.
export function status(settings, usedSec, now) {
  const limitSec = settings.limitEnabled ? settings.dailyLimitMin * 60 : Infinity;
  const remainingSec = Math.max(0, limitSec - usedSec);
  if (inFocus(settings.focus, now)) {
    return { blocked: true, reason: 'focus', until: focusEndsAt(settings.focus, now), remainingSec };
  }
  if (remainingSec <= 0) {
    return { blocked: true, reason: 'limit', until: nextMidnight(now), remainingSec };
  }
  return { blocked: false, reason: null, until: null, remainingSec };
}

export function fmtClock(d) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function fmtDuration(sec) {
  const min = Math.ceil(sec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function fmtDays(days) {
  const set = [...days].sort().join('');
  if (set === '0123456') return 'every day';
  if (set === '12345') return 'weekdays';
  if (set === '06') return 'weekends';
  if (!days.length) return 'no days';
  if (days.length === 1) return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][days[0]];
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => DAY_NAMES[d]).join(', ');
}
