import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDomain, matchSite, inFocus, status, focusEndsAt, withDefaults, DEFAULTS } from '../src/lib.js';

const at = (dateStr, hhmm) => new Date(`${dateStr}T${hhmm}:00`);
// 2026-12-21 is a Monday, 2026-12-20 a Sunday.
const MON = '2026-12-21';
const SUN = '2026-12-20';

test('normalizeDomain', () => {
  assert.equal(normalizeDomain('https://www.X.com/home?x=1'), 'x.com');
  assert.equal(normalizeDomain(' m.youtube.com:443 '), 'm.youtube.com');
  assert.equal(normalizeDomain('reddit'), '');
  assert.equal(normalizeDomain(''), '');
});

test('matchSite covers subdomains, not lookalikes', () => {
  const sites = ['x.com', 'youtube.com'];
  assert.equal(matchSite('https://x.com/home', sites), 'x.com');
  assert.equal(matchSite('https://www.youtube.com/watch', sites), 'youtube.com');
  assert.equal(matchSite('https://m.youtube.com/', sites), 'youtube.com');
  assert.equal(matchSite('https://notx.com/', sites), null);
  assert.equal(matchSite('chrome://extensions', sites), null);
});

test('focus period within a day', () => {
  const f = { enabled: true, weekdays: [{ start: '09:00', end: '18:00' }], weekends: [] };
  assert.equal(inFocus(f, at(MON, '08:59')), false);
  assert.equal(inFocus(f, at(MON, '09:00')), true);
  assert.equal(inFocus(f, at(MON, '17:59')), true);
  assert.equal(inFocus(f, at(MON, '18:00')), false);
  assert.equal(inFocus(f, at(SUN, '10:00')), false);
  assert.equal(inFocus({ ...f, enabled: false }, at(MON, '10:00')), false);
});

test('focus period across midnight belongs to the day it started', () => {
  const f = { enabled: true, weekdays: [], weekends: [{ start: '22:00', end: '02:00' }] };
  assert.equal(inFocus(f, at(SUN, '23:30')), true);
  assert.equal(inFocus(f, at(MON, '01:30')), true); // Sunday night runs into Monday
  assert.equal(inFocus(f, at(MON, '02:00')), false);
  assert.equal(inFocus(f, at(MON, '23:30')), false); // Monday is a weekday
  assert.equal(inFocus(f, at('2026-12-19', '01:00')), false); // Friday night is a weekday
  assert.deepEqual(focusEndsAt(f, at(SUN, '23:30')), at(MON, '02:00'));
});

test('status: limit, focus, and open', () => {
  const s = withDefaults({ limits: { weekdays: 30, weekends: 60 }, focus: { enabled: true } });
  assert.equal(status(s, 10 * 60, at(MON, '19:00')).blocked, false);
  assert.equal(status(s, 10 * 60, at(MON, '19:00')).remainingSec, 20 * 60);
  assert.equal(status(s, 30 * 60, at(MON, '19:00')).reason, 'limit');
  assert.equal(status(s, 0, at(MON, '10:00')).reason, 'focus');
  assert.equal(status({ ...s, limitEnabled: false }, 999999, at(MON, '19:00')).blocked, false);
  assert.equal(status({ ...s, limits: { weekdays: 0, weekends: 60 } }, 0, at(MON, '19:00')).reason, 'limit');
  // Weekends get their own allowance.
  assert.equal(status(s, 30 * 60, at(SUN, '19:00')).blocked, false);
  assert.equal(status(s, 30 * 60, at(SUN, '19:00')).remainingSec, 30 * 60);
  assert.equal(status(s, 60 * 60, at(SUN, '19:00')).reason, 'limit');
});

test('several windows a day, different on weekends', () => {
  const f = withDefaults({ focus: { enabled: true } }).focus; // weekdays 9–11 & 22–23:30, weekends 10–12
  assert.equal(inFocus(f, at(MON, '10:00')), true);
  assert.equal(inFocus(f, at(MON, '15:00')), false);
  assert.equal(inFocus(f, at(MON, '22:30')), true);
  assert.equal(inFocus(f, at(SUN, '11:00')), true);
  assert.equal(inFocus(f, at(SUN, '22:30')), false);
  assert.deepEqual(focusEndsAt(f, at(MON, '22:30')), at(MON, '23:30'));
});

test('back-to-back windows end at the last one', () => {
  const f = { enabled: true, weekdays: [{ start: '09:00', end: '12:00' }, { start: '12:00', end: '15:00' }], weekends: [] };
  assert.deepEqual(focusEndsAt(f, at(MON, '10:00')), at(MON, '15:00'));
});

test('older settings are migrated', () => {
  const one = withDefaults({ dailyLimitMin: 45 });
  assert.deepEqual(one.limits, { weekdays: 45, weekends: 45 });
  assert.equal('dailyLimitMin' in one, false);
  const v1 = withDefaults({ focus: { enabled: true, start: '08:00', end: '10:00', days: [2] } });
  assert.deepEqual(v1.focus, { enabled: true, weekdays: [{ start: '08:00', end: '10:00' }], weekends: [] });
  const v2 = withDefaults({ focus: { enabled: false, periods: [
    { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
    { start: '10:00', end: '13:00', days: [0, 6] },
  ] } });
  assert.deepEqual(v2.focus, {
    enabled: false,
    weekdays: [{ start: '09:00', end: '18:00' }],
    weekends: [{ start: '10:00', end: '13:00' }],
  });
});
