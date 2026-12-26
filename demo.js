// Every part of the library, with what should happen when it is tried. Also the app that ui.js tests.
import { backGesture } from './src/back.js';
import { composer } from './src/compose.js';
import { floatButton } from './src/float.js';
import { tabHistory } from './src/history.js';
import { refreshable } from './src/refresh.js';
import { searchBar } from './src/search.js';
import { shell } from './src/shell.js';
import { subTabs } from './src/subtabs.js';
import { deletable } from './src/swipe.js';
import { tabBar } from './src/tabs.js';
import { largeTitle, titleBar } from './src/title.js';
import { toast } from './src/toast.js';
import { toTop } from './src/top.js';

function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat());
  return el;
}
const svg = (body) => `<svg viewBox="0 0 24 24">${body}</svg>`;
const button = (label, onclick) => h('button', { className: 'btn', onclick }, label);
const menu = (...rows) => h('div', { className: 'ui-list menu' }, ...rows);
const list = (...children) => h('div', { className: 'scroll' }, ...children);

const stage = document.getElementById('stage');
const history = tabHistory({ parts: [{ parts: true }], history: [{ level: 0 }], subs: [{ subs: true }], rows: [{ rows: true }] });

const COLOURS = ['bg', 'card', 'raised', 'selected', 'float', 'line', 'dim', 'text', 'accent', 'tint', 'good', 'warn', 'bad'];

// What each part does, and something to try it with where words are not enough.
const PARTS = {
  'Back swipe': {
    text: ['Drag this page to the right, from anywhere. It follows the finger, with the list moving along behind it.',
      'Let go early and it springs back. A quick flick goes back from any distance.'],
  },
  'Back button': { text: ['The arrow plays the same slide as the swipe.'] },
  Titles: {
    text: ['Scroll a tab: its large title goes up, and a small one takes its place in a bar at the top.',
      'A page like this one has its title next to the arrow, where it stays. A long title takes more lines.',
      ...Array.from({ length: 24 }, (_, i) => `Line ${i + 1} to scroll past.`)],
  },
  'Floating button': { text: ['It is here only for this page. It does not move with the page when you go back, and the number counts taps.'] },
  'Message field': {
    text: ['The field grows with the text, and sends also when the finger lands a little beside the button. Unsent text is still there after going back.'],
    parts: () => [composer({ placeholder: 'Message', draft: 'demo.draft', submit: async (text) => { toast(`Sent: ${text}`); } }).box],
  },
  Menus: {
    text: ['Rows that open something, like the list before this page, have an arrow. They are connected and only the ends of the list are round. A swiped row slides inside the list, and its neighbours stay connected when it goes.'],
    parts: () => [h('div', { className: 'ui-list' }, ['One', 'Two', 'Three'].map((name) => deletableRow(name)))],
  },
  'Search results': {
    text: ['These rows lie on the page itself, without a box, and each has a line under it.'],
    parts: () => [h('div', { className: 'ui-list plain' }, ['One', 'Two', 'Three'].map((name) => deletableRow(name)))],
  },
  Search: {
    text: ['On the Rows tab, the list fades out behind the search field.',
      'Tap the field: it jumps on top of the keyboard, the fade grows and the tabs hide.',
      'While typing, a tap on the number of a row counts at once. A drag only closes the keyboard.'],
  },
  Messages: {
    text: ['They show above the tabs, one at a time. Push one down to put it away.'],
    parts: () => [
      button('Short', () => toast('Saved')),
      button('With undo', () => toast('Something was deleted', { action: 'Undo', run: () => toast('It is back') })),
      button('Long', () => toast('A longer message, which takes up more than one line and still leaves room for its button', { action: 'Undo' })),
    ],
  },
  Refresh: {
    text: ['On the Rows tab, pull the list down and let go: all rows come back.',
      'Tapping the open tab goes back to its first page, then to the top, then refreshes. A tab that has nothing to refresh stops at the top.'],
  },
  Rotation: {
    text: ['Turn the phone sideways and back, then tap the button. The tap should land where the finger is.'],
    parts: () => {
      let taps = 0;
      const count = button('Tapped 0 times', () => { taps += 1; count.textContent = `Tapped ${taps} times`; });
      return [count];
    },
  },
  Zoom: { text: ['Pinching or tapping twice does nothing.'] },
  'Status bar': {
    text: ['On the Home Screen, the top of the screen is plain black, without a blur.',
      'Scroll down and tap the time: the page goes to its top. On the Rows tab, another tap refreshes.',
      ...Array.from({ length: 24 }, (_, i) => `Line ${i + 1} to scroll past.`)],
  },
  Colours: {
    text: ['From theme.css. An app sets its own accent; the rest is shared.'],
    parts: () => COLOURS.map((name) => {
      const patch = h('i');
      patch.style.background = `var(--${name})`;
      return h('div', { className: 'colour' }, patch, name);
    }),
  },
};

const partsList = () => list(largeTitle('Parts'), menu(Object.keys(PARTS).map((name) => h('button', { className: 'row', onclick: () => open({ part: name }) }, name))));

const partPage = (name) => list(PARTS[name].text.map((t) => h('p', {}, t)), h('div', { className: 'parts' }, PARTS[name].parts?.() ?? []));

const levelPage = (level) => list(
  level ? [] : largeTitle('History'),
  h('p', {}, level ? 'Switch to another tab and come back: this level is still here. Tapping the open tab goes back to the start.'
    : 'Each tab keeps its own history. Open a few levels, then go back one by one.'),
  button(`Open level ${level + 1}`, () => open({ level: level + 1 })),
);

/** A row that can be deleted or archived, and comes back with Undo. */
const deletableRow = (name, ...more) => swipeRow(name, {}, ...more);
function swipeRow(name, options, ...more) {
  const row = h('div', { className: 'row' }, h('span', {}, name), ...more);
  const remove = () => {
    const next = row.nextSibling;
    const parent = row.parentElement;
    row.remove();
    toast(`${name} ${options.archive ? 'archived' : 'deleted'}`, { action: 'Undo', run: () => parent.insertBefore(deletable(row, remove, options), next) });
  };
  return deletable(row, remove, options);
}

const PANELS = {
  Rows: () => list(
    h('p', {}, 'Swipe sideways below the rows to change the sub-tab. On a row, a swipe to the left deletes it instead; the fourth is archived.'),
    ['First', 'Second', 'Third'].map((name) => deletableRow(name)),
    swipeRow('Fourth', { archive: true }),
  ),
  Strip: () => list(
    h('p', {}, 'The strip scrolls sideways. Once it is at its end, the same swipe changes the sub-tab.'),
    h('div', { className: 'strip' }, Array.from({ length: 12 }, (_, i) => h('i', {}, String(i + 1)))),
  ),
  End: () => list(h('p', {}, 'The last one: swiping on moves the page a little and lets it spring back.')),
};

function rowsPage() {
  const count = () => {
    const el = h('button', { ariaLabel: 'Taps', onclick: () => { el.textContent = Number(el.textContent) + 1; } }, '0');
    return el;
  };
  const make = () => Array.from({ length: 60 }, (_, i) => deletableRow(`Row ${i + 1}${i % 6 === 5 ? ', with a longer text that takes up more than one line of the list' : ''}`, count()));
  const rows = list(
    largeTitle('Rows'),
    h('p', {}, 'Scrolling should never start a swipe. A short swipe to the left shows the button, one past the middle deletes. The number counts taps. Pull down to get all rows back.'),
    make(),
  );
  const filter = (query) => {
    for (const row of rows.querySelectorAll('.row')) row.hidden = !row.querySelector('span').textContent.toLowerCase().includes(query.trim().toLowerCase());
    rows.scrollTop = 0;
  };
  const search = searchBar({ placeholder: 'Search', onInput: filter, onSubmit: filter });
  refreshable(rows, async () => {
    await new Promise((r) => setTimeout(r, 900));
    for (const row of rows.querySelectorAll('.row')) row.remove();
    rows.append(...make());
    filter(search.input.value);
  });
  return [rows, search.el];
}

function build(entry) {
  const el = h('div', { className: 'page' });
  const inside = history.trail().indexOf(entry) > 0;
  let bar;
  if (inside) {
    const back = h('button', { className: 'back', ariaLabel: 'Back', onclick: () => pages.back() });
    back.innerHTML = svg('<path d="M15 5l-7 7 7 7"/>');
    bar = titleBar({ lead: back, title: entry.part ?? `Level ${entry.level}` });
  } else if (!entry.subs) {
    bar = titleBar();
  }
  if (bar) el.append(bar.el);
  const follow = () => {
    const scroller = el.querySelector('.scroll');
    bar?.follow(scroller, scroller.querySelector('h1'));
  };
  if (entry.parts) el.append(partsList());
  else if (entry.part) el.append(partPage(entry.part));
  else if (entry.rows) el.append(...rowsPage());
  else if (entry.subs) el.append(subTabs({ tabs: Object.keys(PANELS).map((id) => ({ id, label: id })), panel: (id) => ({ el: h('div', {}, PANELS[id]()) }) }).el);
  else el.append(levelPage(entry.level));
  titles.set(el, follow);
  return el;
}

// What each page's title has to do once it is in the document.
const titles = new WeakMap();
// Pages stay as they were left until they are popped.
const built = new WeakMap();
const page = (entry) => {
  if (!built.has(entry)) built.set(entry, build(entry));
  return built.get(entry);
};
let taps = 0;
const float = floatButton({
  parent: document.getElementById('over'), label: 'Count', onclick: () => { taps += 1; float.count(taps); },
  icon: h('i', { innerHTML: svg('<path d="M12 5v14M5 12h14"/>') }),
});
const floating = () => float.show(history.current.part === 'Floating button');
const draw = () => { stage.replaceChildren(page(history.current)); titles.get(page(history.current))(); floating(); };

const pages = backGesture({
  stage,
  history,
  begin() {
    const over = page(history.current);
    const under = page(history.previous);
    stage.prepend(under);
    titles.get(under)();
    return { over, under };
  },
  end: draw,
  anywhere: location.search !== '?edge',
});

function open(entry) {
  document.activeElement?.blur();
  pages.finish();
  const under = page(history.current);
  history.push(entry);
  stage.append(page(entry));
  titles.get(page(entry))();
  floating();
  pages.enter(page(entry), under, draw);
}

const tabs = tabBar(document.getElementById('tabs'), [
  { id: 'parts', label: 'Parts', icon: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>') },
  { id: 'history', label: 'History', icon: svg('<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4l3 2"/>') },
  { id: 'subs', label: 'Sub-tabs', icon: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M9 5v5M15 5v5"/>') },
  { id: 'rows', label: 'Rows', icon: svg('<path d="M4 6h16M4 12h16M4 18h16"/>') },
], (id) => {
  pages.finish();
  if (id === history.tab && !history.depth) { toTop(); return; }
  if (id === history.tab) history.reset();
  history.select(id);
  tabs.select(id);
  draw();
});
shell();
tabs.select(history.tab);
draw();
