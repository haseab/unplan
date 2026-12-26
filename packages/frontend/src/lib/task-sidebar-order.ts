export function moveSelectedTaskIds(
  ids: readonly string[],
  selected: ReadonlySet<string>,
  direction: -1 | 1,
) {
  // Walk from the leading edge so each selected run crosses one unselected row.
  const next = [...ids];
  const start = direction === 1 ? next.length - 2 : 1;
  for (let i = start; i >= 0 && i < next.length; i -= direction) {
    const neighbor = i + direction;
    if (selected.has(next[i]) && !selected.has(next[neighbor])) {
      [next[i], next[neighbor]] = [next[neighbor], next[i]];
    }
  }
  return next;
}

export type SidebarNavigationItem = {
  id: string;
  kind: "action" | "folder" | "task";
};

export const sidebarFolderNavigationId = (group: string) => `folder:${group}`;
export const sidebarTaskNavigationId = (taskId: string) => `task:${taskId}`;
export const sidebarTriageNavigationId = (mode: "extracted" | "normal" | "follow-ups" | "priority") =>
  `triage:${mode}`;

export const sidebarTriageNavigationItems = ({
  extractedCount,
  normalCount,
  followUpCount = 0,
  priorityReviewCount = 0,
}: {
  extractedCount: number;
  normalCount: number;
  followUpCount?: number;
  priorityReviewCount?: number;
}): SidebarNavigationItem[] => [
  ...(followUpCount > 0
    ? [{ id: sidebarTriageNavigationId("follow-ups"), kind: "action" as const }]
    : []),
  ...(extractedCount > 0
    ? [{ id: sidebarTriageNavigationId("extracted"), kind: "action" as const }]
    : []),
  ...(normalCount > 0
    ? [{ id: sidebarTriageNavigationId("normal"), kind: "action" as const }]
    : []),
  ...(priorityReviewCount > 0
    ? [{ id: sidebarTriageNavigationId("priority"), kind: "action" as const }]
    : []),
];

export const sidebarFocusFallbackNavigationId = ({
  firstFolderId,
  openFolders,
  recentOpenFolderIds,
}: {
  firstFolderId: string | null;
  openFolders: ReadonlyMap<string, readonly string[]>;
  recentOpenFolderIds: readonly string[];
}) => {
  const mostRecentOpenFolderId = [...recentOpenFolderIds].reverse().find(
    (folderId) => openFolders.has(folderId),
  );
  if (!mostRecentOpenFolderId) return firstFolderId;
  return openFolders.get(mostRecentOpenFolderId)?.[0]
    ?? mostRecentOpenFolderId;
};

export const sidebarNavigationItems = (
  groups: Array<{ group: string; taskIds: string[] }>,
  parents: Record<string, string | null>,
  collapsedGroups: ReadonlySet<string>,
) => {
  const availableGroups = new Set(groups.map(({ group }) => group));
  const visited = new Set<string>();
  const items: SidebarNavigationItem[] = [];
  const hideDescendants = (parent: string) => {
    groups
      .filter(({ group }) => parents[group] === parent)
      .forEach(({ group }) => {
        visited.add(group);
        hideDescendants(group);
      });
  };
  const appendGroup = (group: string) => {
    if (visited.has(group)) return;
    visited.add(group);
    items.push({ id: sidebarFolderNavigationId(group), kind: "folder" });
    if (collapsedGroups.has(group)) {
      hideDescendants(group);
      return;
    }
    groups
      .filter(({ group: candidate }) => parents[candidate] === group)
      .forEach(({ group: child }) => appendGroup(child));
    const entry = groups.find(({ group: candidate }) => candidate === group);
    entry?.taskIds.forEach((taskId) => {
      items.push({ id: sidebarTaskNavigationId(taskId), kind: "task" });
    });
  };
  groups
    .filter(({ group }) => !parents[group] || !availableGroups.has(parents[group]))
    .forEach(({ group }) => appendGroup(group));
  groups.forEach(({ group }) => appendGroup(group));
  return items;
};
