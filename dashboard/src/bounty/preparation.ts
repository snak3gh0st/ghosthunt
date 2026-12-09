import type { Integrations } from "./types";

export function investigationBlocker(data: Integrations | undefined, installed: boolean, approved: boolean) {
  if (!approved) return "Complete a avaliação e aprove o plano deste ativo.";
  const state = data?.isolation;
  if (!state) return "Confira o estado atual do ambiente antes de investigar.";
  if (state.checkedAt && Date.now() - Date.parse(state.checkedAt) > 45000) return "A conferência do ambiente expirou. Verifique o estado novamente.";
  if (!state.dockerReady) return "Abra o Docker Desktop e verifique o estado em Execução protegida.";
  if (!state.imageReady || !state.conda || !installed) return "Prepare o ambiente para o escopo atual antes de investigar.";
  if (!state.networkReady) return "Conecte o gateway VPN e confira a saída em Execução protegida.";
  return null;
}
