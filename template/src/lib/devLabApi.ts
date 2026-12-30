import type { DevTraceStep, PlannerSlide } from "../types/devLab";

export interface PlannerApiResponse {
  reply: string;
  updateCanvas: boolean;
  deckTitle: string;
  slides: Omit<PlannerSlide, "id">[];
}

export interface DeveloperApiResponse {
  reply: string;
  updateBrowser: boolean;
  pageTitle: string;
  html: string;
  steps: DevTraceStep[];
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function requestDevLabPlanner(payload: {
  projectName: string;
  projectDescription: string;
  message: string;
  currentSlides: PlannerSlide[];
  history: Array<{ role: "user" | "assistant"; text: string }>;
}): Promise<PlannerApiResponse> {
  return postJson<PlannerApiResponse>("/api/devlab/planner", payload);
}

export function requestDevLabDeveloper(payload: {
  projectName: string;
  projectDescription: string;
  message: string;
  currentHtml: string;
  currentUrl: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
}): Promise<DeveloperApiResponse> {
  return postJson<DeveloperApiResponse>("/api/devlab/developer", payload);
}
