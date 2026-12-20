# Contributing to Hourglass

Thanks for being here. Hourglass is small on purpose: a few plain files, no build
step, no dependencies. That keeps it easy to read in one sitting, and easy to
change. Contributions of every size are welcome, from a typo to a new feature.

## Ways to help

- **Try it and tell us what felt off.** A short issue about a confusing moment is
  as useful as code.
- **Vote on ideas.** A 👍 on an issue helps decide what to build next.
- **Pick up an issue.** Ones labelled
  [`good first issue`](https://github.com/vmsh-mount/hourglass/labels/good%20first%20issue)
  are scoped to be finished in an evening. Comment that you're on it so nobody
  doubles up.
- **Propose something new.** Open an issue first for anything bigger than a small
  fix, so we can agree on the shape before you spend time on it.

## Getting set up

```bash
git clone https://github.com/vmsh-mount/hourglass.git
cd hourglass
npm test
```

Load the folder as an unpacked extension (see the README). After changing
`src/background.js` or `manifest.json`, click the reload icon on the extension's
card. Changes to the popup or settings page show up the next time you open them.

### Working on the UI without the extension

```bash
npm run preview
```

opens a gallery of every screen at http://localhost:8765, with a fake `chrome.*`
API (`dev/stub.js`). Query parameters set the state, for example
`/src/popup.html?used=1500&focus=1`. It's much faster than reloading the
extension for every CSS tweak.

### Where things live

- `src/lib.js` holds every decision that doesn't need the browser: matching
  domains, which allowance applies today, whether a focus window is on, when it
  ends. If you change behaviour, it most likely belongs here, with a test in
  `test/lib.test.mjs`.
- `src/background.js` is the glue: it listens to tab, idle and alarm events,
  keeps today's total and adds or removes the block rules.
- `src/popup.*`, `src/options.*`, `src/blocked.*` are the three pages. They share
  `src/style.css`.

### Settings format

Settings are stored in `chrome.storage.local` under `settings`. If you change
their shape, migrate the old shape in `withDefaults()` in `src/lib.js` and add a
test, so people who update don't lose their setup.

## Pull requests

- **Keep it focused.** One change per pull request is easiest to review.
- **Tests pass.** Run `npm test`, and add a test when you touch `src/lib.js`.
- **Check it in a browser.** Load it unpacked and try the thing you changed. Say
  in the pull request which browser you used.
- **Show UI changes.** Add a before and after screenshot. If the README
  screenshots change, run `npm run screenshots`.
- **Match the feel.** Calm, plain words; one accent colour; light and dark mode.
  Prefer removing a setting to adding one.
- **No new dependencies or build tools** without talking about it in an issue
  first.

## Style

Plain modern JavaScript (ES modules), two-space indent, single quotes,
semicolons. Comments explain *why*, not what. Name things for what they mean to
the person using Hourglass ("allowance", "focus window"), not for how they're
stored.

## Code of conduct

Be kind and assume good intent. Critique ideas, not people. Help newcomers find
their footing. Harassment or personal attacks aren't welcome here, and the
maintainer may remove comments or block accounts to keep this a good place to
work. If something makes you uncomfortable, open an issue or contact the
maintainer through their GitHub profile.
