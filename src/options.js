import { withDefaults, normalizeDomain, dayKey, fmtDuration, fmtDays } from './lib.js';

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
  // Don't rebuild while a time field is being edited, or it loses focus.
  const editing = document.activeElement?.matches('#periods input');
  if (!editing) {
    $('periods').replaceChildren(...f.periods.map(periodView));
  }
}

function el(tag, props = {}, children = []) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

function periodView(p) {
  const label = fmtDays(p.days);
  const remove = el('button', { type: 'button', className: 'link quiet', textContent: 'Remove' });
  remove.onclick = () => {
    settings.focus.periods = settings.focus.periods.filter((x) => x !== p);
    save();
  };

  const time = (key) => {
    const input = el('input', { type: 'time', value: p[key] });
    input.setAttribute('aria-label', key === 'start' ? 'From' : 'To');
    input.onchange = () => {
      if (input.value) {
        p[key] = input.value;
        save();
      }
    };
    return input;
  };

  const days = el('div', { className: 'days' }, DAYS.map(([d, letter]) => {
    const b = el('button', { type: 'button', textContent: letter, title: DAY_LABELS[d] });
    b.setAttribute('aria-label', DAY_LABELS[d]);
    b.setAttribute('aria-pressed', String(p.days.includes(d)));
    b.onclick = () => {
      p.days = p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d];
      save();
    };
    return b;
  }));

  return el('div', { className: 'period' }, [
    el('div', { className: 'label' }, [
      el('span', { className: 'muted', textContent: label[0].toUpperCase() + label.slice(1) }),
      remove,
    ]),
    el('div', { className: 'row' }, [time('start'), el('span', { className: 'muted', textContent: 'to' }), time('end')]),
    days,
  ]);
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
$('addPeriod').addEventListener('click', () => {
  const taken = new Set(settings.focus.periods.flatMap((p) => p.days));
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => !taken.has(d));
  settings.focus.periods = [...settings.focus.periods, { start: '09:00', end: '17:00', days }];
  save();
});

load();
setInterval(renderToday, 30000);
