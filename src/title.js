// Titles like in iOS: large at the top of the page, and once that has scrolled away a small one in the
// middle of a bar. The bar can be used in three ways:
//   over the page   put `largeTitle(text)` first in the scroller and `titleBar({ over: true })` in the page
//   with a button   `titleBar({ lead: backButton })` above the scroller, whose first heading is the large title
//   on its own      `titleBar({ large: text })` above something else that stays, such as sub-tabs
// The page has to be a positioned element with `isolation: isolate`.

/** The large title, for the start of a scroller. */
export function largeTitle(text) {
  const el = document.createElement('h1');
  el.className = 'ui-large-title';
  el.textContent = text;
  return el;
}

/** `follow(scroller, heading)`: call it once both are in the document, and again when another scroller takes over. */
export function titleBar({ lead = null, large = '', over = false } = {}) {
  const el = document.createElement('div');
  el.className = `ui-title ${over ? 'over' : ''}`;
  const small = document.createElement('span');
  small.className = 'ui-title-small';
  // The large title says the same.
  small.ariaHidden = 'true';
  if (lead) el.append(lead);
  const own = large ? el.appendChild(largeTitle(large)) : null;
  el.append(small);

  let current = null;
  function update(scroller, heading) {
    const top = Math.max(0, scroller?.scrollTop ?? 0);
    let gone;
    if (own) {
      own.style.transform = `translateY(${-Math.min(top, el.offsetHeight)}px)`;
      gone = top > el.offsetHeight * 0.6;
    } else {
      if (!heading) { el.classList.remove('small'); return; }
      const bar = el.getBoundingClientRect();
      gone = heading.getBoundingClientRect().bottom <= (over ? bar.top + 20 : bar.bottom + 4);
    }
    el.classList.toggle('small', gone);
  }

  return {
    el,
    follow(scroller, heading = null) {
      current = scroller;
      small.textContent = large || heading?.value || heading?.textContent || '';
      scroller?.addEventListener('scroll', () => { if (current === scroller) update(scroller, heading); }, { passive: true });
      update(scroller, heading);
    },
  };
}
