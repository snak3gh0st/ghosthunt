import { createHash, randomUUID } from "node:crypto";
import { BountyError, findingInput, type Workspace } from "./model.js";
import { inScope, requireScope } from "./scope.js";

export interface ReviewSignal {
  id: string;
  programId: string;
  programName: string;
  runId: string;
  stageId: string;
  tool: string;
  source: string;
  observations: string[];
  nextStep: string;
  scopeCurrent: boolean;
  status: "pending" | "investigating" | "dismissed" | "documented";
  note: string;
  findingId?: string;
  createdAt: string;
}

export function reviewSignals(data: Workspace): ReviewSignal[] {
  const items: ReviewSignal[] = [];
  for (const run of data.runs) {
    const program = data.programs.find(p => p.id === run.programId);
    if (!program) continue;
    for (const stage of run.stages || []) {
      if (stage.status !== "completed" || !stage.output?.trim()) continue;
      const groups = new Map<string, string[]>();
      for (const observation of stage.signals || []) {
        const source = observation.match(/^([^\s]+?):\d+(?:\s|$)/)?.[1] || stage.label;
        groups.set(source, [...(groups.get(source) || []), observation]);
      }
      for (const [source, observations] of groups) {
        const id = createHash("sha256").update(JSON.stringify([run.id, stage.id, source])).digest("hex");
        const review = data.signalReviews?.[id];
        const finding = data.findings.find(f => f.sourceSignalId === id || (!f.sourceSignalId && f.sourceRunId === run.id && f.sourceStageId === stage.id));
        items.push({ id, programId: program.id, programName: program.name, runId: run.id, stageId: stage.id, tool: stage.tool, source, observations,
          nextStep: ["repo-secrets", "repo-trufflehog"].includes(stage.tool)
            ? "Confira se o texto é exemplo, chave pública ou segredo. Documente o contexto e o impacto demonstrável antes de registrar uma falha."
            : stage.tool.startsWith("repo-")
              ? "Leia o trecho e suas chamadas. Identifique quem controla a entrada, a proteção esperada e como demonstrar uma violação dessa proteção."
              : "Compare a observação com o comportamento esperado em um fluxo permitido. Guarde uma reprodução independente antes de confirmar impacto.",
          scopeCurrent: program.scopeConfirmed && run.scopeVersion === program.scopeVersion && inScope(run.target, program),
          status: finding ? "documented" : review?.status || "pending", note: review?.note || "", findingId: finding?.id, createdAt: run.createdAt });
      }
    }
  }
  const order = { investigating: 0, pending: 1, documented: 2, dismissed: 3 };
  return items.sort((a, b) => order[a.status] - order[b.status] || b.createdAt.localeCompare(a.createdAt));
}

export function documentSignal(data: Workspace, id: string, note?: string) {
  const item = reviewSignals(data).find(item => item.id === id);
  if (!item) throw new BountyError(404, "Sinal não encontrado.");
  if (!item.scopeCurrent) throw new BountyError(409, "O escopo mudou. Revise o ativo antes de reutilizar esta observação.");
  const program = data.programs.find(p => p.id === item.programId)!;
  const run = data.runs.find(r => r.id === item.runId)!;
  requireScope(program, run.target);
  const existing = data.findings.find(f => f.id === item.findingId);
  if (existing) return existing;
  const stamp = new Date().toISOString();
  if (note !== undefined) (data.signalReviews ??= {})[id] = { status: "investigating", note, updatedAt: stamp };
  const finding = { ...findingInput.parse({ title: `Hipótese: ${item.source}`.slice(0, 200), target: run.target, category: "Other", severity: "informational", summary: `Observações para validar, sem vulnerabilidade confirmada:\n${item.observations.join("\n")}\n\nPróxima verificação: ${item.nextStep}` }),
    id: randomUUID(), programId: program.id, sourceRunId: run.id, sourceStageId: item.stageId, sourceSignalId: id, status: "hypothesis" as const, scopeVersion: program.scopeVersion, createdAt: stamp, updatedAt: stamp, reportUrl: "", rewardCents: 0, currency: "USD", minutesSpent: 0 };
  const stage = run.stages!.find(s => s.id === item.stageId)!;
  const content = `Execução: ${run.id}\nEtapa: ${stage.id}\nEscopo: v${run.scopeVersion}\nOrigem: ${item.source}\n\nObservações selecionadas:\n${item.observations.join("\n")}\n\nAnotação da revisão: ${note ?? item.note}\n\nSaída original:\n${stage.output}`.slice(0, 250000);
  data.findings.unshift(finding);
  data.evidence.push({ id: randomUUID(), findingId: finding.id, title: `Observação ${item.tool} · ${item.source}`.slice(0, 150), kind: "tool-output", content, createdAt: stamp, sha256: createHash("sha256").update(content).digest("hex") });
  return finding;
}
