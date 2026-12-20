// A stand-in for the chrome.* APIs so the pages can be opened in any browser.
// Injected by dev/preview.mjs. Query parameters pick the state to show:
//   ?used=1500   seconds used today
//   ?focus=1     focus hours on (the default windows)
//   ?focus=all   focus hours on, all day, so the sites are closed now
const q = new URLSearchParams(location.search);
const now = new Date(); const p = n => String(n).padStart(2,'0');
const day = `${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())}`;
const data = {
  settings: { sites: ['x.com','youtube.com','instagram.com','reddit.com'], limitEnabled: true, limits: { weekdays: 30, weekends: 60 },
    focus: q.get('focus') === 'all'
      ? { enabled: true, weekdays: [{ start: '00:00', end: '23:59' }], weekends: [{ start: '00:00', end: '23:59' }] }
      : { enabled: q.has('focus'), weekdays: [{ start: '09:00', end: '11:00' }, { start: '22:00', end: '23:30' }], weekends: [{ start: '10:00', end: '12:00' }] } },
  usage: { day, seconds: Number(q.get('used') ?? 720) },
};
const ev = { addListener() {} };
window.chrome = {
  storage: { local: { async get() { return structuredClone(data); }, async set(o) { Object.assign(data, o); } }, onChanged: ev },
  runtime: { async sendMessage() {}, openOptionsPage() {} },
};
