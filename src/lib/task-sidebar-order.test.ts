import assert from "node:assert/strict";
import test from "node:test";
import {
  moveSelectedTaskIds,
  sidebarFocusFallbackNavigationId,
  sidebarNavigationItems,
  sidebarTriageNavigationItems,
} from "./task-sidebar-order";

test("focuses the first task in the most recently opened folder", () => {
  const openFolders = new Map([
    ["folder:Work", ["task:work-1", "task:work-2"]],
    ["folder:Personal", ["task:personal-1"]],
  ]);

  assert.equal(sidebarFocusFallbackNavigationId({
    firstFolderId: "folder:Work",
    openFolders,
    recentOpenFolderIds: ["folder:Personal", "folder:Work"],
  }), "task:work-1");
});

test("focus fallback uses an empty open folder, then the first closed folder", () => {
  assert.equal(sidebarFocusFallbackNavigationId({
    firstFolderId: "folder:Work",
    openFolders: new Map([["folder:Personal", []]]),
    recentOpenFolderIds: ["folder:Personal"],
  }), "folder:Personal");
  assert.equal(sidebarFocusFallbackNavigationId({
    firstFolderId: "folder:Work",
    openFolders: new Map(),
    recentOpenFolderIds: [],
  }), "folder:Work");
});

test("moves a task one position and stops at list boundaries", () => {
  const ids = ["a", "b", "c"];
  assert.deepEqual(moveSelectedTaskIds(ids, new Set(["b"]), -1), ["b", "a", "c"]);
  assert.deepEqual(moveSelectedTaskIds(ids, new Set(["a"]), -1), ids);
  assert.deepEqual(moveSelectedTaskIds(ids, new Set(["c"]), 1), ids);
});

test("moves selected rows together on repeated presses without changing selection", () => {
  const ids = ["a", "b", "c", "d", "e"];
  const selection = new Set(["c", "b"]);
  const down = moveSelectedTaskIds(ids, selection, 1);
  assert.deepEqual(down, ["a", "d", "b", "c", "e"]);
  assert.deepEqual(moveSelectedTaskIds(down, selection, 1), ["a", "d", "e", "b", "c"]);
  assert.deepEqual(moveSelectedTaskIds(down, selection, -1), ids);
  assert.deepEqual([...selection], ["c", "b"]);
});

test("separate runs move independently up to the folder boundary", () => {
  const ids = ["a", "b", "c", "d", "e"];
  const selection = new Set(["a", "c", "e"]);
  assert.deepEqual(moveSelectedTaskIds(ids, selection, 1), ["b", "a", "d", "c", "e"]);
  assert.deepEqual(moveSelectedTaskIds(ids, selection, -1), ["a", "c", "b", "e", "d"]);
  assert.deepEqual(moveSelectedTaskIds(ids, new Set(ids), 1), ids);
});

test("orders visible triage actions before the folder navigation", () => {
  assert.deepEqual(sidebarTriageNavigationItems({
    extractedCount: 12,
    normalCount: 3,
  }), [
    { id: "triage:extracted", kind: "action" },
    { id: "triage:normal", kind: "action" },
  ]);
  assert.deepEqual(sidebarTriageNavigationItems({
    extractedCount: 0,
    normalCount: 3,
  }), [
    { id: "triage:normal", kind: "action" },
  ]);
});

test("orders folders, expanded descendants, and tasks as one simple navigation list", () => {
  const groups = [
    { group: "Work", taskIds: ["work-1"] },
    { group: "Launch", taskIds: ["launch-1", "launch-2"] },
    { group: "Later", taskIds: ["later-1"] },
  ];

  assert.deepEqual(
    sidebarNavigationItems(groups, { Launch: "Work" }, new Set()),
    [
      { id: "folder:Work", kind: "folder" },
      { id: "folder:Launch", kind: "folder" },
      { id: "task:launch-1", kind: "task" },
      { id: "task:launch-2", kind: "task" },
      { id: "task:work-1", kind: "task" },
      { id: "folder:Later", kind: "folder" },
      { id: "task:later-1", kind: "task" },
    ],
  );
});

test("collapsed folders skip their complete subtree and continue with the next folder", () => {
  const groups = [
    { group: "Work", taskIds: ["work-1"] },
    { group: "Launch", taskIds: ["launch-1"] },
    { group: "Later", taskIds: ["later-1"] },
  ];

  assert.deepEqual(
    sidebarNavigationItems(groups, { Launch: "Work" }, new Set(["Work"])),
    [
      { id: "folder:Work", kind: "folder" },
      { id: "folder:Later", kind: "folder" },
      { id: "task:later-1", kind: "task" },
    ],
  );
});


test("follow-ups remain keyboard reachable when they are the only sidebar queue", () => {
  assert.deepEqual(sidebarTriageNavigationItems({ extractedCount: 0, normalCount: 0, followUpCount: 2 }), [
    { id: "triage:follow-ups", kind: "action" },
  ]);
});


test("due follow-ups precede extraction and task triage in sidebar navigation", () => {
  assert.deepEqual(sidebarTriageNavigationItems({ extractedCount: 3, normalCount: 4, followUpCount: 2 }), [
    { id: "triage:follow-ups", kind: "action" },
    { id: "triage:extracted", kind: "action" },
    { id: "triage:normal", kind: "action" },
  ]);
});

test("follow-up triage has a keyboard navigation entry after extraction and task triage", () => {
  assert.deepEqual(sidebarTriageNavigationItems({
    extractedCount: 2, normalCount: 3, priorityReviewCount: 4,
  }).map(({ id }) => id), ["triage:extracted", "triage:normal", "triage:priority"]);
  assert.deepEqual(sidebarTriageNavigationItems({
    extractedCount: 0, normalCount: 0, priorityReviewCount: 0,
  }), []);
});
