import { withDefaults, normalizeDomain, dayKey, fmtDuration } from './lib.js';

const $ = (id) => document.getElementById(id);
const DAYS = [
  [1, 'M'], [2, 'T'], [3, 'W'], [4, 'T'], [5, 'F'], [6, 'S'], [0, 'S'],
];
const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

let settings;

async function load() {
  const stored = await chrome.storage.local.get('settings');
  settings = withDefaults(stored.settings);
  render();
  renderToday();
}

async function save() {
  await chrome.storage.local.set({ settings });
  const el = $('saved');
  el.classList.add('show');
  clearTimeout(save.t);
  save.t = setTimeout(() => el.classList.remove('show'), 1200);
  render();
  renderToday();
}

function render() {
  const chips = $('chips');
  chips.replaceChildren(
    ...settings.sites.map((domain) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.append(domain);
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '×';
      x.setAttribute('aria-label', `Remove ${domain}`);
      x.onclick = () => {
        settings.sites = settings.sites.filter((d) => d !== domain);
        save();
      };
      chip.append(x);
      return chip;
    }),
  );
  if (!settings.sites.length) chips.innerHTML = '<span class="muted">No sites yet.</span>';

  $('limitEnabled').checked = settings.limitEnabled;
  $('limitSection').classList.toggle('off', !settings.limitEnabled);
  if (document.activeElement !== $('limit')) $('limit').value = settings.dailyLimitMin;

  const f = settings.focus;
  $('focusEnabled').checked = f.enabled;
  $('focusSection').classList.toggle('off', !f.enabled);
  $('start').value = f.start;
  $('end').value = f.end;
  $('days').replaceChildren(
    ...DAYS.map(([d, letter]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = letter;
      b.title = DAY_LABELS[d];
      b.setAttribute('aria-label', DAY_LABELS[d]);
      b.setAttribute('aria-pressed', String(f.days.includes(d)));
      b.onclick = () => {
        f.days = f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d];
        save();
      };
      return b;
    }),
  );
}

async function renderToday() {
  await chrome.runtime.sendMessage('tick').catch(() => {});
  const { usage } = await chrome.storage.local.get('usage');
  const used = usage?.day === dayKey(new Date()) ? usage.seconds : 0;
  const limitSec = settings.dailyLimitMin * 60;
  $('todayText').textContent = used < 60
    ? 'Nothing used yet today.'
    : `${fmtDuration(used)} used today.`;
  const frac = limitSec ? Math.min(1, used / limitSec) : 1;
  $('todayFill').style.width = `${frac * 100}%`;
  $('todayBar').classList.toggle('low', frac >= 0.85);
}

$('addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const domain = normalizeDomain($('addInput').value);
  if (!domain) {
    $('addError').textContent = 'That doesn’t look like a domain. Try something like reddit.com.';
    return;
  }
  $('addError').textContent = '';
  $('addInput').value = '';
  if (!settings.sites.includes(domain)) {
    settings.sites = [...settings.sites, domain];
    save();
  }
});
$('addInput').addEventListener('input', () => ($('addError').textContent = ''));

$('limitEnabled').addEventListener('change', (e) => {
  settings.limitEnabled = e.target.checked;
  save();
});
$('limit').addEventListener('change', (e) => {
  const n = Math.round(Number(e.target.value));
  settings.dailyLimitMin = Number.isFinite(n) ? Math.min(1440, Math.max(0, n)) : settings.dailyLimitMin;
  e.target.value = settings.dailyLimitMin;
  save();
});
$('focusEnabled').addEventListener('change', (e) => {
  settings.focus.enabled = e.target.checked;
  save();
});
for (const key of ['start', 'end']) {
  $(key).addEventListener('change', (e) => {
    if (e.target.value) {
      settings.focus[key] = e.target.value;
      save();
    }
  });
}

load();
setInterval(renderToday, 30000);
