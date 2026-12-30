import type { PersistedStageState } from "../../shared/rallyStageSpec";

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchRallyStageState(): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/state");
  return parseJson<PersistedStageState>(res);
}

export async function runServerSectorProbe(
  sectorIndex: number,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/probe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectorIndex, actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function ingestSectorResponse(
  sectorIndex: number,
  payload: Record<string, unknown>,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/ingest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectorIndex, payload, actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function passStageGate(
  sectorIndex: number,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/pass", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectorIndex, actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function failStageGate(
  sectorIndex: number,
  reason: string,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/fail", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectorIndex, reason, actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function retryStageSector(
  sectorIndex: number,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/retry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectorIndex, actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function rerunStaleStageSector(
  sectorIndex: number,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/rerun-stale", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectorIndex, actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function resetRallyStage(actor: string): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function notifyLeavingRallyStage(): Promise<void> {
  try {
    await fetch("/api/rally-stage/leave", {
      method: "POST",
      keepalive: true,
    });
  } catch {
    // Best-effort keepalive when navigating away
  }
}

export async function acknowledgeIgnoredStageBlock(): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/ack-ignored", { method: "POST" });
  return parseJson<PersistedStageState>(res);
}

export async function simulateStageCheckError(
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/simulate-error", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function advanceStageScopeRevision(
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/advance-scope", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actor }),
  });
  return parseJson<PersistedStageState>(res);
}

export async function updateStageEntitlement(
  granted: boolean,
  actor: string
): Promise<PersistedStageState> {
  const res = await fetch("/api/rally-stage/entitlement", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ granted, actor }),
  });
  return parseJson<PersistedStageState>(res);
}
