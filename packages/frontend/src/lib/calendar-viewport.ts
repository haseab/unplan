/** Hidden preloads have no authoritative scroll position. */
export function calendarViewportReady(scroller: HTMLElement) {
  return scroller.isConnected && scroller.clientWidth > 57 && scroller.clientHeight > 0
    && !scroller.closest('[hidden], [inert], [aria-hidden="true"]');
}

/** Retry on actual layout/reveal changes, without polling a hidden panel. */
export function observeCalendarViewport(scroller: HTMLElement, update: () => void) {
  const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
  resize?.observe(scroller);
  const mutations = new MutationObserver(records => {
    if (records.some(record => record.target instanceof Element && record.target.contains(scroller))) update();
  });
  mutations.observe(document.documentElement, {
    attributes: true, subtree: true,
    attributeFilter: ['hidden', 'inert', 'aria-hidden', 'style', 'class'],
  });
  update();
  return () => { resize?.disconnect(); mutations.disconnect(); };
}
