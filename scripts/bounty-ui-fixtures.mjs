// UI-only runtime snapshots for synthetic browser tests. These do not verify
// Docker, VPN egress, tool installation or actual cloud-provider availability.
export function runtimeFixture(state = "online") {
  return {
    tools: [], integrations: [], advisorAvailable: false, claudeAvailable: false,
    openai: { configured: false, model: "fixture" },
    burp: { online: false, tools: [], mode: "read-only", url: null },
    metasploit: { catalogInstalled: false, mode: "metadata", consoleInstalled: false },
    localModels: [], localRuntimes: [], defaultProvider: "local", advisorBudgetUsd: 0, skills: [],
    isolation: { engine: "docker", checkedAt: new Date().toISOString(), inventoryVerified: state !== "offline", dockerReady: state !== "offline", imageReady: state !== "offline", conda: state !== "offline", networkReady: state === "online", vpnReady: state === "online", wireguardConfigured: true, installedTools: {}, reason: state === "offline" ? "Inicie o Docker Desktop." : state === "online" ? "Synthetic protected runtime ready" : "VPN pendente" },
  };
}
