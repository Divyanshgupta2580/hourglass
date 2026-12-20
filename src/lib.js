// Pure helpers shared by the background worker and the pages.
// Nothing in here touches chrome.* so it can be tested with plain Node.

// Focus hours are grouped the way people think of their week: weekdays and
// weekends, each with any number of windows. A window may run past midnight.
export const GROUPS = {
  weekdays: { label: 'Weekdays', range: 'Mon – Fri', days: [1, 2, 3, 4, 5] },
  weekends: { label: 'Weekends', range: 'Sat – Sun', days: [0, 6] },
};

export const DEFAULTS = {
  sites: ['x.com', 'youtube.com', 'instagram.com', 'reddit.com'],
  limitEnabled: true,
  limits: { weekdays: 30, weekends: 60 }, // minutes a day
  focus: {
    enabled: false,
    weekdays: [
      { start: '09:00', end: '11:00' },
      { start: '22:00', end: '23:30' },
    ],
    weekends: [{ start: '10:00', end: '12:00' }],
  },
};

// Older versions stored focus as {start,end,days} (0.1) or periods with days (0.2).
function migrateFocus(focus) {
  const periods = focus.periods ?? (focus.start ? [{ start: focus.start, end: focus.end, days: focus.days ?? [] }] : null);
  if (!periods) return null;
  const pick = (days) =>
    periods.filter((p) => p.days.some((d) => days.includes(d))).map(({ start, end }) => ({ start, end }));
  return { weekdays: pick(GROUPS.weekdays.days), weekends: pick(GROUPS.weekends.days) };
}

export function withDefaults(settings) {
  const focus = settings?.focus ?? {};
  const windows = migrateFocus(focus) ?? {
    weekdays: focus.weekdays ?? DEFAULTS.focus.weekdays,
    weekends: focus.weekends ?? DEFAULTS.focus.weekends,
  };
  // Before 0.4 there was one allowance for every day.
  const old = settings?.dailyLimitMin;
  const limits = settings?.limits ?? (old != null ? { weekdays: old, weekends: old } : DEFAULTS.limits);
  const { dailyLimitMin, ...rest } = settings ?? {};
  return {
    ...DEFAULTS,
    ...rest,
    limits: { ...limits },
    focus: structuredClone({ enabled: focus.enabled ?? DEFAULTS.focus.enabled, ...windows }),
  };
}

// Every window, tagged with the days it applies to.
export function periodsOf(focus) {
  return Object.entries(GROUPS).flatMap(([key, g]) =>
    (focus[key] ?? []).map((w) => ({ ...w, days: g.days })),
  );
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
  return periodsOf(focus).find((p) => inPeriod(p, d)) ?? null;
}

// Today's allowance in minutes.
export function limitFor(settings, d) {
  return settings.limits[groupOf(d)];
}

// Which group applies to a date: weekdays or weekends.
export function groupOf(d) {
  return GROUPS.weekends.days.includes(d.getDay()) ? 'weekends' : 'weekdays';
}

// "09:00" -> "9:00", and windows sorted by start time.
export function fmtHM(hhmm) {
  return hhmm.replace(/^0(\d)/, '$1');
}
export function sortWindows(ws) {
  return [...ws].sort((a, b) => toMin(a.start) - toMin(b.start));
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
  const limitSec = settings.limitEnabled ? limitFor(settings, now) * 60 : Infinity;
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
