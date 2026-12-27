import assert from "node:assert/strict";
import test from "node:test";
import { EventSelectionHistory, selectionHistoryDirection } from "../dist/lib/event-selection-history.js";

const april = { calendarId: "work", id: "a", start: "2023-04-03T11:00:00" };
const recent = { calendarId: "work", id: "b", start: "2026-12-26T14:00:00" };
const today = { viewStart: new Date(2026, 11, 26), scrollTop: 500 };
const past = { viewStart: new Date(2023, 3, 3), scrollTop: 80 };

test("Today is a forward destination with either a retained or cleared selection", () => {
  for (const retained of [true, false]) {
    const history = new EventSelectionHistory();
    history.select(april);
    assert.deepEqual(history.travel("back", today, 7, retained), april);
    history.select({ ...april });
    assert.equal(history.travel("back", past, 1, true), null);
    assert.deepEqual(history.travel("forward", past, 1, true), today);
    assert.deepEqual(history.travel("back", today, 7, false), april);
  }
});

test("event navigation survives refresh, distinguishes calendars and branches on selection", () => {
  const history = new EventSelectionHistory();
  history.select(april);
  history.select(recent);
  history.select({ ...recent });
  assert.deepEqual(history.travel("back", today, 1, true), april);
  history.select(april);
  assert.deepEqual(history.travel("forward", past, 1, true), recent);
  history.travel("back", today, 1, true);
  history.select({ ...april, calendarId: "personal" });
  assert.equal(history.travel("forward", past, 1, true), null);
  assert.deepEqual(history.travel("back", past, 1, true), april);
});

test("only unmodified Command brackets navigate", () => {
  const key = { metaKey: true, key: "[" };
  assert.equal(selectionHistoryDirection(key), "back");
  assert.equal(selectionHistoryDirection({ metaKey: true, key: "]" }), "forward");
  for (const flag of ["shiftKey", "altKey", "ctrlKey", "isComposing", "defaultPrevented"]) {
    assert.equal(selectionHistoryDirection({ ...key, [flag]: true }), null);
  }
  assert.equal(selectionHistoryDirection({ key: "[" }), null);
});

test("selecting an event after returning to Today replaces the empty view", () => {
  const history = new EventSelectionHistory();
  history.select(april);
  history.travel("back", today, 7, true);
  history.travel("forward", past, 7, true);
  history.select(recent);
  assert.deepEqual(history.travel("back", today, 7, true), april);
});
