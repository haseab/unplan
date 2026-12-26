import test from 'node:test';
import assert from 'node:assert/strict';
import { rememberedSidebarTask, scheduledTaskFocusIds } from '../dist/hooks/use-calendar-sidebar-focus.js';

const row = (id, collapsed = false) => ({
  dataset: { sidebarNavigationId: 'task:' + id },
  closest: () => collapsed ? {} : null,
});

function sidebarWith(rows) {
  return {
    querySelectorAll: () => rows,
    querySelector: selector => rows.find(
      item => selector === `[data-sidebar-navigation-id="${item.dataset.sidebarNavigationId}"]`,
    ) ?? null,
  };
}

test('returning from a scheduled event follows the next visible row by identity', t => {
  t.before(() => { globalThis.CSS = { escape: id => id }; });
  t.after(() => { delete globalThis.CSS; });
  const first = row('first');
  const moved = row('moved');
  const next = row('next');
  const ids = scheduledTaskFocusIds(sidebarWith([first, moved, row('hidden', true), next]), 'moved');
  assert.equal(rememberedSidebarTask(sidebarWith([first, row('inserted'), next]), ids), next);
  assert.equal(rememberedSidebarTask(sidebarWith([first, moved, next]), ids), moved);
  assert.equal(rememberedSidebarTask(sidebarWith([first, row('next', true)]), ids), null);
});

test('scheduling the last row remembers the previous task or leaves the normal fallback', () => {
  const last = row('last');
  assert.deepEqual(scheduledTaskFocusIds(sidebarWith([row('first'), row('previous'), last]), 'last'),
    ['task:last', 'task:previous']);
  assert.deepEqual(scheduledTaskFocusIds(sidebarWith([last]), 'last'), ['task:last']);
});
