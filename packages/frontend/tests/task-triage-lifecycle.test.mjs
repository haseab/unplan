import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreTaskReview, createTriageReadGate, taskTriageRestoration } from '../dist/lib/task-triage-lifecycle.js';
import { createPendingActionStore } from '../dist/lib/pending-actions.js';
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };

test('a delayed failure restores task data and review state without reopening a closed review; Undo still reopens', async () => {
  const store = createPendingActionStore();
  let taskPresent = false, reviewOpen = false, restoredReview = 0;
  const restore = taskTriageRestoration(() => { taskPresent = true; }, reason => {
    restoreTaskReview(reason, () => restoredReview++, () => { reviewOpen = true; });
  });
  const request = deferred();
  const save = store.queue('Example decision', { duration: 60000, onUndo: restore.undo, onSubmit: () => request.promise, onError: restore.failure });
  save.submit(); request.reject(Error('Simulated provider failure'));
  assert.equal(await save.completion, false);
  assert.equal(taskPresent, true); assert.equal(reviewOpen, false); assert.equal(restoredReview, 1);
  taskPresent = false;
  const undo = store.queue('Example decision', { duration: 60000, onUndo: restore.undo, onSubmit: () => { throw Error('Undo must never dispatch'); } });
  assert.equal(undo.undo(), true);
  assert.equal(taskPresent, true); assert.equal(reviewOpen, true);
});

test('focus and visibility reads coalesce, and a later explicit refresh reads again', async () => {
  const read = createTriageReadGate(); const request = deferred(); let calls = 0;
  const load = () => { calls++; return request.promise; };
  const requests = Array.from({length:20}, () => read('connection:source', load));
  assert.ok(requests.every(p => p === requests[0]));
  await Promise.resolve(); assert.equal(calls, 1);
  request.resolve(['example']); await Promise.all(requests);
  assert.deepEqual(await read('connection:source', async () => { calls++; return []; }), []);
  assert.equal(calls, 2);
});

test('an old source response cannot clear a newer source flight', async () => {
  const read = createTriageReadGate(); const old = deferred(), current = deferred();
  const a = read('old', () => old.promise), b = read('current', () => current.promise);
  old.resolve([]); await a;
  assert.equal(read('current', () => { throw Error('Must join current source'); }), b);
  current.resolve(['current']); assert.deepEqual(await b, ['current']);
});
