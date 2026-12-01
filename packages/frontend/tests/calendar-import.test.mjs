import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileImportedGoogleEvents } from '../dist/lib/google-calendar-client.js';

const calendar = id => ({ id: `google|${id}|primary`, accountId: id, provider: 'google' });
const event = (id, source) => ({ id, calendarId: source.id });

test('calendar metadata reimports keep healthy and failed account events without replacing their objects', () => {
  const healthy = calendar('example-healthy');
  const failed = calendar('example-failed');
  const current = [event('healthy-event', healthy), event('failed-event', failed)];
  assert.equal(reconcileImportedGoogleEvents(current, [healthy], new Set([failed.accountId])), current);
  assert.equal(reconcileImportedGoogleEvents(current, [healthy, failed], new Set()), current);
});

test('metadata removes only events whose calendar is confirmed absent, including obsolete demo sources', () => {
  const retained = calendar('example-current');
  const removed = calendar('example-removed');
  const current = [event('retained', retained), event('removed', removed), { id: 'demo', calendarId: 'demo-source' }];
  const result = reconcileImportedGoogleEvents(current, [retained], new Set());
  assert.deepEqual(result.map(event => event.id), ['retained']);
  assert.equal(result[0], current[0]);
  assert.deepEqual(reconcileImportedGoogleEvents(current, [], new Set()), []);
});
