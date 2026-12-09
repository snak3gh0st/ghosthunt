import { afterEach, beforeEach, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BountyStore } from "../../src/bounty/store.js";
import { buildBountyApp } from "../../src/bounty/server.js";
import { programInput, type Program, type Run } from "../../src/bounty/model.js";
import { reviewSignals } from "../../src/bounty/signals.js";

let directory: string, store: BountyStore, app: Awaited<ReturnType<typeof buildBountyApp>>;
const key = "signal-queue-synthetic-test-key";
const program: Program = { ...programInput.parse({ name: "Synthetic source review", url: "https://hackerone.com/example", inScope: ["https://github.com/example/source"], policy: "Controlled fixture only", scopeConfirmed: true }), id: "program", scopeVersion: 1, createdAt: "", updatedAt: "" };
const run: Run = { id: "run", programId: program.id, tool: "investigation", target: program.inScope[0], scopeVersion: 1, status: "completed", output: "Observation only", createdAt: "2026-11-24T12:00:00Z", stages: [{ id: "repo-review", tool: "repo-review", phase: "Código", label: "Static source", status: "completed", output: "src/a.ts:1 first observation\nsrc/a.ts:2 second observation\nsrc/b.ts:4 independent context", signals: ["src/a.ts:1 [Input] first observation", "src/a.ts:2 [Input] second observation", "src/b.ts:4 [Input] independent context"] }] };
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "ghosthunt-signals-test-"));
  store = new BountyStore(directory); await store.init();
  await store.mutate(data => { data.programs.push(structuredClone(program)); data.runs.push(structuredClone(run)); });
  app = await buildBountyApp({ store, apiKey: key }); await app.ready();
});
afterEach(async () => { await app.close(); await store.close(); await rm(directory, { recursive: true, force: true }); });
function req(method: "GET" | "PUT" | "POST", url: string, payload?: unknown) { return app.inject({ method, url, headers: { "x-api-key": key }, ...(payload === undefined ? {} : { payload }) }); }
async function firstId() { return (await req("GET", "/api/bounty/signals")).json()[0].id as string; }

it("groups observations by source, authenticates access and keeps the old workspace schema readable", async () => {
  expect((await app.inject({ method: "GET", url: "/api/bounty/signals" })).statusCode).toBe(401);
  expect((await app.inject({ method: "PUT", url: "/api/bounty/signals/test", payload: { status: "dismissed" } })).statusCode).toBe(401);
  expect((await app.inject({ method: "POST", url: "/api/bounty/signals/test/finding", payload: {} })).statusCode).toBe(401);
  const items = (await req("GET", "/api/bounty/signals")).json();
  expect(items).toHaveLength(2); expect(items[0].observations).toHaveLength(2); expect(items[0].status).toBe("pending");
  expect((await req("GET", "/api/bounty/signals?programId=missing")).statusCode).toBe(404);
  await store.mutate(data => { data.runs[0].stages![0].status = "running"; });
  expect((await req("GET", "/api/bounty/signals")).json()).toEqual([]);
});
it("persists investigation, dismissal, notes and restoration without changing source runs", async () => {
  const id = await firstId();
  for (const status of ["investigating", "dismissed", "pending"]) {
    expect((await req("PUT", `/api/bounty/signals/${id}`, { status, note: "Checked fixture context" })).statusCode).toBe(200);
    expect(reviewSignals(await store.read()).find(item => item.id === id)?.status).toBe(status);
  }
  expect((await store.read()).runs[0]).toEqual(run);
  expect((await req("PUT", `/api/bounty/signals/${id}`, { status: "validated" })).statusCode).toBe(400);
});
it("creates one unvalidated hypothesis per group with bounded original evidence and idempotent retries", async () => {
  const items = (await req("GET", "/api/bounty/signals")).json();
  const first = (await req("POST", `/api/bounty/signals/${items[0].id}/finding`, {})).json();
  expect(first.status).toBe("hypothesis"); expect(first.reproductionConfirmed).toBe(false); expect(first.severity).toBe("informational");
  expect((await req("POST", `/api/bounty/signals/${items[0].id}/finding`, {})).json().id).toBe(first.id);
  expect((await req("PUT", `/api/bounty/signals/${items[0].id}`, { status: "dismissed" })).statusCode).toBe(409);
  const second = (await req("POST", `/api/bounty/signals/${items[1].id}/finding`, {})).json();
  expect(second.id).not.toBe(first.id);
  const data = await store.read(); expect(data.findings).toHaveLength(2); expect(data.evidence).toHaveLength(2);
  expect(data.evidence[0].kind).toBe("tool-output"); expect(data.evidence[0].content).toContain(run.stages![0].output);
  const preview = (await req("GET", `/api/bounty/findings/${first.id}/report/preview`)).json();
  expect(preview.approved).toBe(false); expect(preview.gaps.join(" ")).toContain("reprodução");
});
it("rejects stale or excluded targets before creating a finding while allowing review metadata", async () => {
  const id = await firstId();
  await store.mutate(data => { data.programs[0].scopeVersion++; });
  expect((await req("POST", `/api/bounty/signals/${id}/finding`, {})).statusCode).toBe(409);
  expect((await req("PUT", `/api/bounty/signals/${id}`, { status: "dismissed" })).statusCode).toBe(200);
  expect((await store.read()).findings).toHaveLength(0);
  await store.mutate(data => { data.programs[0].scopeVersion = run.scopeVersion; data.programs[0].outOfScope = [run.target]; });
  expect((await req("POST", `/api/bounty/signals/${id}/finding`, {})).statusCode).toBe(409);
  expect((await store.read()).evidence).toHaveLength(0);
});
