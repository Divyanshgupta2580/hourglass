import { withDefaults, dayKey, status, inPeriod, fmtClock, fmtDuration, fmtDays } from './lib.js';

const $ = (id) => document.getElementById(id);

$('settings').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

async function render() {
  await chrome.runtime.sendMessage('tick').catch(() => {});
  const now = new Date();
  const stored = await chrome.storage.local.get(['settings', 'usage']);
  const s = withDefaults(stored.settings);
  const used = stored.usage?.day === dayKey(now) ? stored.usage.seconds : 0;
  const st = status(s, used, now);

  if (st.reason === 'focus') {
    $('big').textContent = 'Focus time';
    $('sub').textContent = `Sites open again at ${fmtClock(st.until)}`;
  } else if (st.reason === 'limit') {
    $('big').textContent = 'All used';
    $('sub').textContent = 'Your allowance resets at midnight';
  } else if (s.limitEnabled) {
    $('big').textContent = fmtDuration(st.remainingSec);
    $('sub').textContent = `left of ${fmtDuration(s.dailyLimitMin * 60)} today`;
  } else {
    $('big').textContent = fmtDuration(used || 0);
    $('sub').textContent = 'spent today, no daily limit';
  }

  const limitSec = s.dailyLimitMin * 60;
  const frac = s.limitEnabled && limitSec > 0 ? Math.min(1, used / limitSec) : 0;
  $('fill').style.width = `${(1 - frac) * 100}%`;
  $('bar').classList.toggle('low', s.limitEnabled && st.remainingSec <= 300);
  $('bar').hidden = !s.limitEnabled;

  const f = s.focus;
  const periods = f.enabled ? f.periods.filter((p) => p.days.length) : [];
  $('focus').replaceChildren(
    ...(periods.length
      ? periods.map((p) => {
          const row = document.createElement('div');
          row.className = 'period';
          row.innerHTML = `<span class="dot ${inPeriod(p, now) ? 'on' : ''}"></span>`;
          const days = fmtDays(p.days);
          row.append(`${days[0].toUpperCase() + days.slice(1)}`);
          const t = document.createElement('span');
          t.className = 'muted';
          t.textContent = `${p.start}–${p.end}`;
          row.append(t);
          return row;
        })
      : [Object.assign(document.createElement('div'), {
          className: 'period muted',
          innerHTML: '<span class="dot"></span>No focus hours set',
        })]),
  );
}

render();
setInterval(render, 15000);
