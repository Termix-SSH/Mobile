export * from "./protocol";
export * from "./errors";
export * from "./reasons";

export { sync } from "./manager";
export type { AccountSync } from "./manager";
export {
  linkAccount,
  thisDeviceHasData,
  thisDeviceCounts,
  unlinkAccount,
} from "./link";
export type { LinkOutcome } from "./link";
export { describeCounts, type OwnDataCounts } from "./copy";
export {
  asServerHost,
  hostStatusesByLocalId,
  isSynced,
  serverHostId,
  serverSnippetId,
} from "./host-ids";
export { SYNC_KINDS, kindsOf } from "./kinds";

export {
  resolveConflict,
  retryRejected,
  rowLabel,
  setKindEnabled,
  typeLabel,
} from "./settings";
export { useAccountSync, useSyncIssues } from "./hooks";
