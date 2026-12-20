import { withDefaults, dayKey, status, inFocus, fmtClock, fmtDuration, fmtDays } from './lib.js';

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
  $('focus').innerHTML = f.enabled
    ? `<span class="dot ${inFocus(f, now) ? 'on' : ''}"></span>Focus hours ${f.start}–${f.end}, ${fmtDays(f.days)}`
    : `<span class="dot"></span><span class="muted">No focus hours set</span>`;
}

render();
setInterval(render, 15000);
