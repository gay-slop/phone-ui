# phone-ui

The shared parts of my iPhone web apps: per-tab history, back swipe, bottom tabs, tabs inside a tab that swipe sideways, titles that shrink when scrolling, a button that floats over the pages, a text field that sends, menus of connected rows, rows that are swiped away, messages with an undo, pull to refresh, taps on the status bar and on the open tab that go to the top, a search bar that rises above the keyboard, and fixes for rotation and the blurred status bar.

https://gay-slop.github.io/phone-ui/

No build step. `./vendor.sh APP_WEB_FOLDER` copies `src` into an app; `demo.js` shows how it is used. `theme.css` is the common look, where each app sets its own `--accent`; an app with another look leaves it out and sets the colours itself. `page.css` is for apps whose page never scrolls.

Tests: `node --test test/history.test.mjs`, and `node test/ui.js URL` with Playwright. `test/fakes.js` has the touches and the keyboard for testing an app.
