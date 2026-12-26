import test from "node:test";
import assert from "node:assert/strict";
import { taskCache, taskCacheScope } from "../dist/lib/task-browser-cache.js";

test("browser cache scopes are stable, distinct and exclude server-managed credentials", async () => {
  const first = await taskCacheScope("first-example");
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(first, await taskCacheScope("first-example"));
  assert.notEqual(first, await taskCacheScope("second-example"));
  assert.equal(await taskCacheScope("server-managed"), "");
  assert.equal(await taskCacheScope(""), "");
});

test("blocked browser storage never prevents the normal task request", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  try {
    Object.defineProperty(globalThis, "indexedDB", { configurable: true, get() { throw new Error("Blocked"); } });
    assert.equal(await taskCache.read("scope"), undefined);
    await taskCache.write("scope", {}, Date.now());
    await taskCache.remove("scope");
  } finally {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else delete globalThis.indexedDB;
  }
});
