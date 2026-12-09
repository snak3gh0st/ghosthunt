import { expect, it } from "vitest";
import { investigationBlocker } from "../../dashboard/src/bounty/preparation.js";
import type { Integrations } from "../../dashboard/src/bounty/types.js";
const ready = { isolation: { checkedAt: new Date().toISOString(), dockerReady: true, imageReady: true, conda: true, networkReady: true } } as Integrations;
it("requires current runtime availability even with a historically installed environment", () => {
  expect(investigationBlocker({ ...ready, isolation: { ...ready.isolation!, dockerReady: false } }, true, true)).toContain("Docker Desktop");
  expect(investigationBlocker({ ...ready, isolation: { ...ready.isolation!, imageReady: false } }, true, true)).toContain("Prepare");
  expect(investigationBlocker({ ...ready, isolation: { ...ready.isolation!, networkReady: false } }, true, true)).toContain("VPN");
});
it("does not unlock on missing, expired or unprepared runtime snapshots", () => {
  expect(investigationBlocker(undefined, true, true)).not.toBeNull();
  expect(investigationBlocker(ready, false, true)).not.toBeNull();
  expect(investigationBlocker({ ...ready, isolation: { ...ready.isolation!, checkedAt: "2026-01-01T00:00:00Z" } }, true, true)).toContain("expirou");
});
it("requires explicit plan approval and only then accepts the complete runtime", () => {
  expect(investigationBlocker(ready, true, false)).toContain("aprove");
  expect(investigationBlocker(ready, true, true)).toBeNull();
});
