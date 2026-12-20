# Hourglass

A small browser extension for Dia (or any Chromium browser) that sets a daily
time allowance for distracting sites, plus optional focus hours when those sites
stay closed.

- **Daily allowance:** one shared budget, with its own amount for weekdays and
  weekends, for example 30 minutes a day on weekdays and 60 at weekends across
  X, YouTube, Instagram and Reddit. Time is counted only while one of those tabs
  is in front and you're at the keyboard. It resets at midnight.
- **Focus hours:** any number of windows for weekdays and, separately, for
  weekends, when the sites are closed whatever is left of the allowance. For
  example 9:00–11:00 and 22:00–23:30 on weekdays, 10:00–12:00 at weekends. A
  window can run past midnight (22:00 to 02:00).
- When a site closes, open tabs are sent to a calm "time to focus" page. When it
  opens again, that page offers a link back.

## Install (unpacked)

1. Open `dia://extensions` (in Chrome, `chrome://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose this folder.
4. Pin the extension and open **Settings** from its popup.

After you change the code, click the reload icon on the extension's card.

## Layout

```
manifest.json        MV3 manifest
src/lib.js           pure logic: domain matching, focus window, block status
src/background.js    service worker: counts time, applies block rules
src/popup.*          toolbar popup: time left, focus status
src/options.*        settings page
src/blocked.*        page shown in place of a closed site
src/style.css        shared look (light and dark)
scripts/make-icons.mjs  draws icons/*.png, no dependencies
test/                node:test tests for src/lib.js
```

## Develop

```bash
npm test        # logic tests (Node 20+)
npm run icons   # redraw the icons
```

### How time is counted

MV3 service workers stop when idle, so nothing is kept in memory. When a tracked
tab comes to the front, the worker saves a timestamp in `chrome.storage.session`.
On each event or 30-second alarm it adds the time since that timestamp (at most
90 seconds, so a sleeping laptop doesn't eat the allowance) to today's total in
`chrome.storage.local`.

Blocking uses `declarativeNetRequest` redirect rules, which are added while the
sites are closed and removed when they open again.

## License

MIT, see [LICENSE](LICENSE).
