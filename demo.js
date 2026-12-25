import { backGesture } from './src/back.js';
import { deletable } from './src/swipe.js';
import { toast } from './src/toast.js';
import { tabHistory } from './src/history.js';
import { searchBar } from './src/search.js';
import { shell } from './src/shell.js';
import { subTabs } from './src/subtabs.js';
import { tabBar } from './src/tabs.js';

const WORDS = ['Alder', 'Ash', 'Beech', 'Birch', 'Cedar', 'Cherry', 'Cypress', 'Elm', 'Fir', 'Hazel', 'Hornbeam', 'Juniper', 'Larch', 'Lime', 'Maple', 'Oak', 'Pine', 'Poplar', 'Rowan', 'Spruce', 'Walnut', 'Willow', 'Yew'];
const COLOURS = { Warm: ['tomato', 'orange', 'gold', 'coral'], Cold: ['teal', 'steelblue', 'navy', 'turquoise'], Pale: ['linen', 'lavender', 'mintcream', 'ivory'] };
const stage = document.getElementById('stage');
const history = tabHistory({ trees: [{ search: true }], numbers: [{ name: '' }], colours: [{ subs: true }], rows: [{ rows: true }] });

// Enough rows to scroll far; they are all back when the page is loaded again.
function rowList() {
  const list = document.createElement('div');
  list.className = 'scroll';
  for (let i = 1; i <= 60; i++) {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('span');
    name.textContent = i % 4 ? `Row ${i}` : `Row ${i}, which has a longer text so that it takes up more than one line of the list`;
    const count = document.createElement('button');
    count.textContent = '0';
    count.setAttribute('aria-label', 'Taps');
    count.addEventListener('click', () => { count.textContent = Number(count.textContent) + 1; });
    row.append(name, count);
    const remove = () => {
      const next = row.nextSibling;
      row.remove();
      toast(`Row ${i} deleted`, { action: 'Undo', run: () => list.insertBefore(deletable(row, remove), next) });
    };
    list.append(deletable(row, remove));
  }
  return list;
}

function build(entry) {
  const el = document.createElement('div');
  el.className = 'page';
  if (entry.subs) {
    el.append(subTabs({
      tabs: Object.keys(COLOURS).map((id) => ({ id, label: id })),
      panel(id) {
        const names = COLOURS[id];
        const list = document.createElement('div');
        list.className = 'scroll';
        const strip = document.createElement('div');
        strip.className = 'strip';
        list.append(strip);
        for (const name of COLOURS[id]) {
          const row = document.createElement('div');
          row.className = 'row';
          row.textContent = name;
          const remove = () => {
            const at = names.indexOf(name);
            names.splice(at, 1);
            const next = row.nextSibling;
            row.remove();
            toast(`${name} deleted`, { action: 'Undo', run: () => { names.splice(at, 0, name); list.insertBefore(deletable(row, remove), next); } });
          };
          list.append(deletable(row, remove));
          for (let i = 0; i < 4; i++) strip.append(Object.assign(document.createElement('i'), { style: `background:${name}` }));
        }
        const panel = document.createElement('div');
        panel.append(list);
        return { el: panel };
      },
    }).el);
    return el;
  }
  if (entry.rows) {
    el.append(rowList());
    return el;
  }
  const list = document.createElement('div');
  list.className = 'scroll';
  const fill = (query) => list.replaceChildren(...(history.tab === 'trees' ? WORDS.filter((w) => w.toLowerCase().includes(query.toLowerCase())) : [...Array(30).keys()].map((n) => `${entry.name ?? ''} ${n + 1}`.trim())).map((name) => {
    const row = document.createElement('button');
    row.className = 'row';
    row.textContent = name;
    row.addEventListener('click', () => open({ name }));
    return row;
  }));
  fill('');
  if (history.trail().indexOf(entry) > 0) {
    const button = document.createElement('button');
    button.className = 'back';
    button.setAttribute('aria-label', 'Back');
    button.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
    button.addEventListener('click', () => pages.back());
    const title = document.createElement('h1');
    title.textContent = entry.name;
    list.prepend(title);
    el.append(button);
  }
  el.append(list);
  if (entry.search) el.append(searchBar({ onInput: fill, onSubmit: fill }).el);
  return el;
}

// Pages stay as they were left until they are popped.
const built = new WeakMap();
const page = (entry) => {
  if (!built.has(entry)) built.set(entry, build(entry));
  return built.get(entry);
};
const draw = () => stage.replaceChildren(page(history.current));

const pages = backGesture({
  stage,
  history,
  begin() {
    const over = page(history.current);
    const under = page(history.previous);
    stage.prepend(under);
    return { over, under };
  },
  end: draw,
  anywhere: location.search === '?anywhere',
});

function open(entry) {
  document.activeElement?.blur();
  pages.finish();
  const under = page(history.current);
  history.push(entry);
  stage.append(page(entry));
  pages.enter(page(entry), under, draw);
}

const tabs = tabBar(document.getElementById('tabs'), [
  { id: 'trees', label: 'Trees', icon: '<svg viewBox="0 0 24 24"><path d="M12 3l6 9H6zM12 9l7 9H5zM12 18v3"/></svg>' },
  { id: 'numbers', label: 'Numbers', icon: '<svg viewBox="0 0 24 24"><path d="M9 4L7 20M17 4l-2 16M4 9h16M4 15h16"/></svg>' },
  { id: 'colours', label: 'Colours', icon: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/></svg>' },
  { id: 'rows', label: 'Rows', icon: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>' },
], (id) => {
  pages.finish();
  if (id === history.tab) history.reset();
  history.select(id);
  tabs.select(id);
  draw();
});
shell();
tabs.select(history.tab);
draw();
