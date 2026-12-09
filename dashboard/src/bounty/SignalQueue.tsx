import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useReviewSignals } from "./data";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { ErrorNote, Loading } from "./shared";
import type { Finding } from "./types";
import type { ReviewSignal } from "../../../src/bounty/signals";

const labels = { pending: "Para revisar", investigating: "Em investigação", documented: "Hipótese registrada", dismissed: "Descartado" };
export default function SignalQueue({ programId, compact = false }: { programId?: string; compact?: boolean }) {
  const query = useReviewSignals(programId);
  const [filter, setFilter] = useState("active");
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNote error={query.error} />;
  const active = query.data.filter(item => ["pending", "investigating"].includes(item.status));
  const filtered = query.data.filter(item => filter === "all" || (filter === "active" ? ["pending", "investigating"].includes(item.status) : item.status === filter));
  if (compact && !query.data.length) return null;
  const visible = compact ? filtered.slice(0, 2) : filtered;
  return <section className="b-section b-signal-queue" id="signals" aria-label="Fila de validação de sinais">
    <div className="b-section-head"><h2>Sinais para validar <span>{active.length}</span></h2>{compact ? <Link to={`/findings${programId ? `?program=${programId}` : ""}#signals`}>Abrir fila completa</Link> : <label className="b-signal-filter">Mostrar<select aria-label="Filtrar sinais" value={filter} onChange={e => setFilter(e.target.value)}><option value="active">Para revisar e em investigação</option><option value="pending">Para revisar</option><option value="investigating">Em investigação</option><option value="documented">Hipóteses registradas</option><option value="dismissed">Descartados</option><option value="all">Todos os sinais</option></select></label>}</div>
    <p className="b-help b-padded">Observações agrupadas por origem e ferramenta. Escolha uma verificação de cada vez; uma observação ainda precisa de reprodução e impacto demonstrado.</p>
    <ErrorNote error={query.error} />
    {visible.map(item => <SignalRow key={item.id} item={item} />)}
    {!visible.length && <p className="b-padded b-muted">{query.data.length ? "Nenhum sinal nesta seleção. Use o filtro para consultar decisões anteriores." : "Nenhum sinal coletado. As observações das etapas concluídas aparecerão aqui."}</p>}
    {compact && filtered.length > visible.length && <p className="b-help b-padded">Mais {filtered.length - visible.length} origens na fila completa.</p>}
  </section>;
}

function SignalRow({ item }: { item: ReviewSignal }) {
  const query = useQueryClient(), navigate = useNavigate();
  const refresh = () => query.invalidateQueries({ predicate: q => ["bounty-signals", "bounty-workspace"].includes(String(q.queryKey[0])) });
  const [note, setNote] = useState(item.note), [busy, setBusy] = useState(false), [error, setError] = useState<unknown>(null);
  async function act(action: "pending" | "investigating" | "dismissed" | "document") {
    setBusy(true); setError(null);
    try {
      if (action === "document") {
        const finding = await api.post<Finding>(`/bounty/signals/${item.id}/finding`, { note });
        await refresh(); navigate(`/findings/${finding.id}?tab=edit`);
      } else { await api.put(`/bounty/signals/${item.id}`, { status: action, note }); await refresh(); }
    } catch (e) { setError(e); } finally { setBusy(false); }
  }
  return <article className="b-signal-row" aria-label={`Sinal ${item.source}`}>
    <div className="b-signal-title"><h3>{item.source}</h3><span className="b-badge">{labels[item.status]}</span></div>
    <p className="b-help">{item.programName} · {item.tool} · {item.observations.length} {item.observations.length === 1 ? "observação" : "observações"}</p>
    <p className="b-signal-preview">{item.observations[0]}</p>
    <p className="b-signal-next"><strong>Próxima verificação</strong>{item.nextStep}</p>
    {!item.scopeCurrent && <p className="b-notice">O escopo mudou ou está pendente. Revise o ativo antes de registrar uma hipótese desta execução.</p>}
    <details className="b-signal-notes"><summary>Ver observações e anotar revisão</summary><ul>{item.observations.map((observation, index) => <li key={index}>{observation}</li>)}</ul><label>Anotação da revisão<textarea aria-label={`Anotação de ${item.source}`} maxLength={2000} rows={2} value={note} disabled={busy || !!item.findingId} onChange={e => setNote(e.target.value)} placeholder="O que você conferiu e qual evidência ainda precisa obter?" /></label></details>
    <ErrorNote error={error} />
    <div className="b-signal-actions">{item.findingId ? <Link className="b-button" to={`/findings/${item.findingId}`}>Abrir hipótese</Link> : <>
      <button className="b-button b-secondary" disabled={busy || item.status === "investigating"} onClick={() => void act("investigating")}>{item.status === "investigating" ? "Em investigação" : "Investigar"}</button>
      <button className="b-button" disabled={busy || !item.scopeCurrent} onClick={() => void act("document")}>Registrar hipótese</button>
      <button className="b-button b-secondary" disabled={busy} onClick={() => void act(item.status === "dismissed" ? "pending" : "dismissed")}>{item.status === "dismissed" ? "Restaurar sinal" : "Descartar"}</button>
    </>}<Link to={`/programs/${item.programId}#run-${item.runId}`}>Ver saída original</Link></div>
  </article>;
}
