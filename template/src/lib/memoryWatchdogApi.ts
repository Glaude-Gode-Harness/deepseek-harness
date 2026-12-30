import type {
  GlobalMemoryCore,
  MemoryAmendment,
  MemoryProfileId,
  MemoryRuleClass,
  MemoryWatchdogSnapshot,
  WatchdogChatTurnResponse,
  WatchdogMode,
  WatchdogSecretRecord,
  WatchdogWorkerRecord,
} from "../../shared/memoryWatchdogTypes";

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchMemoryWatchdogState(): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch("/api/memory-watchdog/state");
  return parseJson<MemoryWatchdogSnapshot>(res);
}

export async function recompileD1Artifacts(): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch("/api/memory-watchdog/recompile", { method: "POST" });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function createMemoryAmendment(payload: {
  ruleClass: MemoryRuleClass;
  profileScope: MemoryProfileId;
  actionType?: MemoryAmendment["actionType"];
  targetRuleId?: string | null;
  title: string;
  description: string;
  justification: string;
  applyWhen: string;
  rationale: string;
  autoApproveAsOwner?: boolean;
}): Promise<{ amendment: MemoryAmendment; snapshot: MemoryWatchdogSnapshot }> {
  const res = await fetch("/api/memory-watchdog/amendments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJson<{ amendment: MemoryAmendment; snapshot: MemoryWatchdogSnapshot }>(res);
}

export async function reviewAmendment(
  amendmentId: string,
  approve: boolean
): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch(`/api/memory-watchdog/amendments/${encodeURIComponent(amendmentId)}/review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ approve }),
  });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function patchGlobalMemory(payload: {
  space?: Partial<GlobalMemoryCore["space"]>;
  time?: Partial<GlobalMemoryCore["time"]>;
  toggleMcpId?: string;
  toggleLlmId?: string;
  addShellCapability?: string;
  addHarnessCapability?: string;
}): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch("/api/memory-watchdog/global-memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function switchWatchdogMode(mode: WatchdogMode): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch("/api/memory-watchdog/watchdog/mode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function decideWatchdogApproval(
  requestId: string,
  decision: "approved" | "denied"
): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch(`/api/memory-watchdog/watchdog/approvals/${encodeURIComponent(requestId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision }),
  });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function setWorkerRuntimeStatus(
  workerId: string,
  status: WatchdogWorkerRecord["status"]
): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch(`/api/memory-watchdog/watchdog/workers/${encodeURIComponent(workerId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function setAutomationEnabled(
  automationId: string,
  enabled: boolean
): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch(
    `/api/memory-watchdog/watchdog/automations/${encodeURIComponent(automationId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    }
  );
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function mutateVaultSecret(payload: {
  action: "create" | "rotate" | "revoke";
  secretId?: string;
  label?: string;
  namespace?: string;
  category?: WatchdogSecretRecord["category"];
  secretValue?: string;
}): Promise<MemoryWatchdogSnapshot> {
  const res = await fetch("/api/memory-watchdog/watchdog/vault", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ snapshot: MemoryWatchdogSnapshot }>(res);
  return data.snapshot;
}

export async function sendWatchdogChat(
  message: string,
  history: Array<{ role: "user" | "watchdog"; text: string }>
): Promise<WatchdogChatTurnResponse> {
  const res = await fetch("/api/memory-watchdog/watchdog/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });
  return parseJson<WatchdogChatTurnResponse>(res);
}
