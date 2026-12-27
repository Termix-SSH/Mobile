import type { AccountClient } from "@/core/api/AccountClient";
import type { Approval, Catalog, Run } from "@/features/operations/api";

// What a server with host actions would answer, so those screens have content
// in store and preview builds with no server.

const CATALOG: Catalog = {
  actions: [
    {
      id: "updates.apply",
      pluginId: "updates",
      pluginName: "Updates",
      title: "Install updates",
      description: "Upgrade every package that has a new version.",
      scope: "host",
      risk: "change",
      inputs: [
        {
          key: "reboot",
          type: "boolean",
          label: "Reboot if needed",
          default: false,
        },
        {
          key: "exclude",
          type: "text",
          label: "Leave out",
          description: "Package names, one space apart.",
        },
      ],
      available: true,
    },
    {
      id: "firewall.rules",
      pluginId: "firewall",
      pluginName: "Firewall",
      title: "List firewall rules",
      scope: "host",
      risk: "read",
      inputs: [],
      available: true,
    },
    {
      id: "power.off",
      pluginId: "power",
      pluginName: "Power",
      title: "Shut down",
      scope: "host",
      risk: "destructive",
      inputs: [],
      available: true,
    },
  ],
  resources: [],
};

const run = (
  id: string,
  actionId: string,
  hostName: string,
  status: string,
  summary: string,
  extra: Partial<Run> = {},
): Run => ({
  id,
  actionId,
  hostName,
  username: "admin",
  status,
  summary,
  error: null,
  dryRun: false,
  createdAt: "2026-12-20T15:30:00Z",
  input: {},
  ...extra,
});

const RUNS: Run[] = [
  run("r1", "updates.apply", "web-01", "success", "14 packages upgraded", {
    undoAvailable: true,
  }),
  run("r2", "certificates.renew", "web-02", "running", "Renewing"),
  run("r3", "backups.run", "db-primary", "failed", "Disk is full"),
  run("r4", "power.restart", "nas", "pending_approval", "Waiting for a person"),
  run("r5", "updates.apply", "pihole", "success", "3 packages would change", {
    dryRun: true,
  }),
];

const APPROVALS: Approval[] = [
  {
    id: "a1",
    reason: "Restarting a storage host needs a second person",
    allowSelf: true,
    requestedBy: "admin",
    expiresAt: "2026-12-22T15:30:00Z",
    run: {
      ...RUNS[3],
      input: { delayMinutes: 5 },
      risk: "destructive",
    },
  },
];

function answer(url: string): unknown {
  if (url === "/operations/catalog") return CATALOG;
  if (url === "/operations/runs") return { runs: RUNS };
  if (url === "/operations/approvals") return { approvals: APPROVALS };
  return {
    runId: "r6",
    status: "success",
    summary: "14 packages would be upgraded",
  };
}

const request = async (url: string) => ({ data: answer(url) });

export const showcaseOperationsClient = {
  accountId: "showcase",
  http: { auth: { get: request, post: request } },
} as unknown as AccountClient;
