import { Link } from "react-router-dom";
import { useAssessment, date } from "./data";
import type { Program } from "./types";
import { External } from "./shared";

export default function ProgramComparison({ programs }: { programs: Program[] }) {
  if (!programs.length) return null;
  return <section className="b-section b-program-comparison" aria-label="Comparar programas para pesquisa">
    <div className="b-section-head"><h2>Comparar seus programas</h2></div>
    <p className="b-help b-padded">Compare um ativo e um fluxo de cada vez. Condições e acesso são declarados por você; campos desconhecidos não entram como previsão de retorno.</p>
    <div className="b-comparison-scroll"><table><thead><tr><th>Programa</th><th>Recompensa do ativo</th><th>Acesso e esforço</th><th>Próximo passo</th></tr></thead><tbody>{programs.map(program => <ComparisonRow key={program.id} program={program} />)}</tbody></table></div>
  </section>;
}
function ComparisonRow({ program }: { program: Program }) {
  const query = useAssessment(program.id), assessment = query.data?.assessment;
  const input = query.data?.current ? assessment?.input : undefined;
  const documented = program.offersBounties && input?.rewardEligibility === "eligible" && !!input.rewardSource && !!input.rewardTerms;
  return <tr><td><Link to={`/programs/${program.id}#assessment`}>{program.name}</Link><small>{input?.workflow || "Fluxo específico ainda não definido"}</small></td>
    <td><strong>{documented ? "Conferida por você" : !program.offersBounties || input?.rewardEligibility === "ineligible" ? "Pesquisa de prática" : "Elegibilidade desconhecida"}</strong><small>{documented ? input.rewardTerms : "Confira condições e elegibilidade do ativo na política."}</small>{documented && <><External href={input.rewardSource}>Fonte da recompensa</External><small>Registro: {date(assessment!.createdAt)}</small></>}</td>
    <td><span>{input?.access === "test-accounts" ? "Contas de teste declaradas" : input?.access === "public" ? "Material público" : "Acesso por definir"}</span><small>{input ? `${input.timeBudgetMinutes} min de orçamento inicial` : "Esforço por definir"}</small></td>
    <td><Link className="b-button b-secondary" to={`/programs/${program.id}#assessment`}>{query.isPending ? "Conferindo plano…" : !query.data?.current ? "Definir investigação" : !documented ? "Conferir elegibilidade" : query.data.approved ? "Abrir plano" : "Revisar plano"}</Link></td></tr>;
}
