import assert from "node:assert/strict";
import test from "node:test";
import { nextAvailableEventStart, scheduledTaskInView } from "../dist/lib/calendar-utils.js";

test("a full evening schedules at midnight without taking focus from the previous day", () => {
  const evening = new Date(2030, 3, 5, 22);
  const midnight = new Date(2030, 3, 6);
  const busy = { start: evening.toISOString(), end: midnight.toISOString() };
  const start = nextAvailableEventStart([busy], evening, 30);
  assert.deepEqual(start, midnight);
  const event = { start: start.toISOString() };
  assert.equal(scheduledTaskInView(event, [evening]), false);
  assert.equal(scheduledTaskInView(event, [evening, midnight]), true);
  assert.equal(scheduledTaskInView(busy, [evening]), true);
});
