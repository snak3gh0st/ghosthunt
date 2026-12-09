import { chromium } from "playwright";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { BountyStore } from "../dist/bounty/store.js";
import { buildBountyApp } from "../dist/bounty/server.js";

// These runtime responses are deliberate UI fixtures. No Docker, VPN, AI or target
// execution is performed, and the personal workspace is never opened for writing.
const directory = await mkdtemp(join(tmpdir(), "ghosthunt-usability-test-"));
const output = resolve(".bounty/web/verification/usability-fixes");
await mkdir(output, { recursive: true });
const store = new BountyStore(directory); await store.init();
const key = randomUUID(), headers = { "x-api-key": key };
const imageId = `sha256:${"a".repeat(64)}`;
let executions = 0, runtime = "offline";
const app = await buildBountyApp({ store, apiKey: key, dashboard: resolve("dashboard/dist"), runner: async () => { executions++; throw new Error("This UI test must not execute tools"); } });
await app.listen({ host: "127.0.0.1", port: 0 });
const base = `http://127.0.0.1:${app.server.address().port}`;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome", headless: true });
const errors = [], captures = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
page.setDefaultTimeout(15000); page.on("pageerror", error => errors.push(error.message));
async function request(method, path, payload) {
  const response = await app.inject({ method, url: `/api/bounty${path}`, headers, ...(payload ? { payload } : {}) });
  assert.ok(response.statusCode < 400, response.body); return response.json();
}
async function capture(name) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${name} viewport overflow`);
  await page.screenshot({ path: join(output, `${name}.png`), fullPage: true }); captures.push(name);
}
try {
  const source = await request("POST", "/programs", { name: "Source fixture", url: "https://hackerone.com/source-example", offersBounties: true, inScope: ["https://github.com/example/source"], scopeReferences: [], scopeConfirmed: true, automationAllowed: true, policy: "Synthetic data only. No target requests." });
  const other = await request("POST", "/programs", { name: "Other fixture", url: "https://hackerone.com/other-example", offersBounties: true, inScope: ["https://app.example.test/account"], scopeReferences: [], scopeConfirmed: true, policy: "Synthetic data only." });
  const input = { target: source.inScope[0], objective: "Review ownership checks in a source fixture", workflow: "Fluxo de leitura do recurso de teste", hypothesis: "A proteção deve limitar a leitura ao proprietário", impactGoal: "Comprovar uma leitura indevida com duas contas controladas", timeBudgetMinutes: 60, access: "public", policyReviewed: true, limits: "Synthetic fixture only; no target requests." };
  const evaluation = await request("POST", `/programs/${source.id}/assessment`, input);
  assert.equal(evaluation.assessment.recommendation, "review");
  await request("POST", `/programs/${source.id}/assessment/approve`, { assessmentId: evaluation.assessment.id });
  await mkdir(join(directory, "runtime")); await mkdir(join(directory, "pentests"));
  await writeFile(join(directory, "runtime/config.json"), JSON.stringify({ imageId, vpnImageId: `sha256:${"b".repeat(64)}` }));
  await writeFile(join(directory, "pentests", `${source.id}.json`), JSON.stringify({ id: randomUUID(), programId: source.id, scopeVersion: source.scopeVersion, installed: true, imageId, status: "ready", blockers: [], updatedAt: new Date().toISOString() }));
  const runId = randomUUID();
  await store.mutate(data => data.runs.unshift({ id: runId, programId: source.id, tool: "investigation", target: source.inScope[0], scopeVersion: source.scopeVersion, status: "completed", createdAt: new Date().toISOString(), output: "Fixture observations only", stages: [{ id: "repo-review", tool: "repo-review", label: "Revisão estática do repositório", phase: "Código", status: "completed", output: "src/owner.ts:7 fixture context\nsrc/owner.ts:8 fixture context\nsrc/input.ts:4 fixture context", signals: ["src/owner.ts:7 [Input] controlled fixture observation", "src/owner.ts:8 [Input] second controlled observation", "src/input.ts:4 [Input] separate observation"] }] }));
  await page.route("**/api/bounty/integrations?refresh=true", route => route.fulfill({ json: {
    tools: [], integrations: [], advisorAvailable: false, claudeAvailable: false, openai: { configured: false, model: "fixture" }, burp: { online: false, tools: [], mode: "read-only", url: null }, metasploit: { catalogInstalled: false, mode: "metadata", consoleInstalled: false }, localModels: [], localRuntimes: [], defaultProvider: "local", advisorBudgetUsd: 0, skills: [],
    isolation: { engine: "docker", checkedAt: new Date().toISOString(), inventoryVerified: runtime !== "offline", dockerReady: runtime !== "offline", imageReady: runtime !== "offline", conda: runtime !== "offline", networkReady: runtime === "online", vpnReady: runtime === "online", wireguardConfigured: true, installedTools: {}, reason: runtime === "offline" ? "Inicie o Docker Desktop." : runtime === "online" ? "Synthetic protected runtime ready" : "VPN pendente" },
  } }));
  await page.goto(base); await page.getByLabel("Chave de acesso", { exact: true }).fill(key); await page.getByRole("button", { name: "Entrar no workspace", exact: true }).click();
  await page.getByRole("heading", { name: "Command center", exact: true }).waitFor();
  await page.goto(`${base}/?program=${source.id}`);
  const start = () => page.getByRole("button", { name: "Iniciar investigação por etapas", exact: true });
  await page.getByText("Abra o Docker Desktop e verifique o estado em Execução protegida.", { exact: true }).waitFor();
  assert.equal(await start().isDisabled(), true);
  await capture("blocked-desktop");
  await page.getByRole("link", { name: "Configurar proteção", exact: true }).first().click();
  await page.getByText(/Inventário ainda não conferido/).waitFor();
  assert.equal(await page.getByText(/0 ferramentas instaladas/).count(), 0);
  runtime = "vpn-pending"; await page.goto(`${base}/?program=${source.id}`);
  await page.getByText("Conecte o gateway VPN e confira a saída em Execução protegida.", { exact: true }).waitFor();
  assert.equal(await start().isDisabled(), true);
  runtime = "online"; await page.goto(`${base}/?program=${source.id}`);
  await page.getByText("Ambiente disponível agora", { exact: true }).waitFor(); assert.equal(await start().isEnabled(), true);
  // Selecting another program must preserve the command-center route.
  await page.getByLabel("Programa da execução", { exact: true }).selectOption(other.id);
  await page.waitForURL(`${base}/?program=${other.id}`); assert.equal(await start().isDisabled(), true);
  await page.goto(`${base}/findings?program=${source.id}#signals`);
  const row = () => page.getByRole("article", { name: "Sinal src/owner.ts", exact: true });
  await row().getByRole("button", { name: "Investigar", exact: true }).click();
  await row().getByText("Em investigação", { exact: true }).first().waitFor();
  await page.reload(); await row().getByRole("button", { name: "Em investigação", exact: true }).waitFor();
  await row().getByRole("button", { name: "Descartar", exact: true }).click();
  await page.getByLabel("Filtrar sinais", { exact: true }).selectOption("dismissed");
  await row().getByRole("button", { name: "Restaurar sinal", exact: true }).click();
  await page.getByLabel("Filtrar sinais", { exact: true }).selectOption("active");
  await row().getByText("Ver observações e anotar revisão", { exact: true }).click();
  await page.getByLabel("Anotação de src/owner.ts", { exact: true }).fill("Controlled fixture requires independent reproduction.");
  await row().getByRole("button", { name: "Registrar hipótese", exact: true }).click();
  await page.getByRole("heading", { name: "Hipótese: src/owner.ts", exact: true }).waitFor();
  const finding = (await store.read()).findings[0]; assert.equal(finding.reproductionConfirmed, false); assert.equal(finding.status, "hypothesis");
  assert.ok((await store.read()).evidence[0].content.includes("Controlled fixture requires independent reproduction."));
  await page.getByRole("button", { name: "Revisar relatório", exact: true }).click();
  await page.getByRole("heading", { name: /Pendências para aprovação/ }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Baixar relatório aprovado", exact: true }).isDisabled(), true);
  await page.goto(`${base}/findings?program=${source.id}#signals`);
  await page.getByLabel("Filtrar sinais", { exact: true }).selectOption("documented");
  await row().getByRole("link", { name: "Abrir hipótese", exact: true }).waitFor();
  await page.goto(`${base}/programs/${other.id}#assessment`);
  await page.getByLabel("Fluxo ou trecho a investigar", { exact: true }).fill(input.workflow);
  await page.getByLabel("Hipótese a verificar", { exact: true }).fill(input.hypothesis);
  await page.getByLabel("Impacto que precisaria demonstrar", { exact: true }).fill(input.impactGoal);
  await page.getByLabel("Acesso necessário", { exact: true }).selectOption("test-accounts");
  await page.getByLabel("Elegibilidade para recompensa", { exact: true }).selectOption("eligible");
  await page.getByLabel("Condições de recompensa publicadas", { exact: true }).fill("Synthetic published conditions for the exact selected asset.");
  await page.getByLabel("Revisei a política oficial e a elegibilidade do ativo selecionado", { exact: true }).check();
  await page.getByRole("button", { name: "Analisar viabilidade", exact: true }).click();
  await page.getByText("Plano focado com recompensa documentada por você", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Aprovar plano e liberar pentest", exact: true }).click();
  await page.getByText("Plano aprovado", { exact: true }).waitFor();
  await page.goto(`${base}/programs`); await page.getByRole("heading", { name: "Comparar seus programas", exact: true }).waitFor();
  await page.getByRole("cell", { name: /Conferida por você/ }).waitFor();
  assert.equal(await page.getByText("Elegibilidade desconhecida", { exact: true }).count(), 1);
  await capture("comparison-desktop");
  for (const width of [1440, 834, 390]) {
    await page.setViewportSize({ width, height: 1000 }); await page.goto(`${base}/findings?program=${source.id}#signals`);
    await page.getByLabel("Filtrar sinais", { exact: true }).waitFor(); await capture(`queue-${width}`);
    await page.goto(`${base}/programs`); await page.getByRole("heading", { name: "Comparar seus programas", exact: true }).waitFor(); await capture(`comparison-${width}`);
  }
  assert.equal(executions, 0); assert.deepEqual(errors, []);
  await writeFile(join(output, "result.json"), JSON.stringify({ verifiedAt: new Date().toISOString(), syntheticRuntimeFixtures: true, executions, errors, captures, tested: ["runtime blocked/recovered", "inventory unknown vs absent", "program selection preserves route", "triage persistence and restore", "linked unvalidated hypothesis", "report gaps enforced", "structured assessment", "documented vs unknown reward eligibility", "responsive layouts"] }, null, 2));
  console.log("PASS: usability workflow, durable signal triage, clear runtime states and focused reward assessment; zero tool executions, target requests or paid calls. Runtime UI states use explicit fixtures.");
} catch (error) {
  await page.screenshot({ path: join(output, "failure.png"), fullPage: true }).catch(() => {});
  await writeFile(join(output, "failure.txt"), await page.locator("body").innerText().catch(() => "Page unavailable"));
  throw error;
} finally { await browser.close(); await app.close(); await store.close(); await rm(directory, { recursive: true, force: true }); }
