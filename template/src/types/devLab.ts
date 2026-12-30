export type DevLabWorkspaceView = "projects" | "planner" | "developer" | "spec";

export interface PlannerSlideColumn {
  heading: string;
  body: string;
  checkpoint: string;
}

export interface PlannerSlide {
  id: string;
  eyebrow: string;
  brand: string;
  headline: string;
  columns: PlannerSlideColumn[];
  footerNote: string;
}

export interface PlannerArtifact {
  id: string;
  title: string;
  kind: "slides" | "doc" | "tracker";
  slides: PlannerSlide[];
  docMarkdown?: string;
}

export interface PlannerMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  artifactRef?: {
    artifactId: string;
    title: string;
    subtitle: string;
  };
  statusNote?: string;
}

export interface DevTraceStep {
  id: string;
  kind: "tool" | "shell" | "grep" | "read" | "write" | "fetch";
  label: string;
  detail: string;
}

export interface DevMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  durationSec?: number;
  steps?: DevTraceStep[];
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  html: string;
  isExternalUrl?: boolean;
}

export interface DevLabProject {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  updatedAt: string;
  plannerSessionTitle: string;
  artifacts: PlannerArtifact[];
  activeArtifactId: string;
  plannerMessages: PlannerMessage[];
  devMessages: DevMessage[];
  browserTabs: BrowserTab[];
  activeBrowserTabId: string;
  stats: {
    turns: number;
    steps: number;
    tokensUsed: number;
  };
}

export const DEV_LAB_STORAGE_KEY = "aios_developer_lab_projects_v1";

export function slugifyProjectName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "workspace-project"
  );
}

export function buildDefaultPreviewHtml(
  projectName: string,
  tagline: string,
  accentLabel = "AI OS LIVE PREVIEW"
): string {
  const safeName = projectName.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeTagline = tagline.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeName}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
    background: #07101e;
    color: #e2e8f0;
    min-height: 100vh;
    line-height: 1.5;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 28px;
    border-bottom: 1px solid rgba(255,255,255,0.08);
    background: rgba(11, 19, 34, 0.9);
    position: sticky;
    top: 0;
  }
  .brand { font-weight: 700; font-size: 15px; letter-spacing: -0.02em; color: #f8fafc; }
  .brand span { color: #10b981; }
  .nav-btn {
    border: 1px solid rgba(255,255,255,0.14);
    background: rgba(255,255,255,0.05);
    color: #e2e8f0;
    padding: 7px 14px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .hero {
    padding: 56px 28px 44px;
    background: radial-gradient(ellipse 75% 80% at 75% 30%, rgba(16,185,129,0.16), transparent 65%),
                linear-gradient(180deg, #0b1628 0%, #07101e 100%);
    border-bottom: 1px solid rgba(255,255,255,0.08);
  }
  .eyebrow {
    font-size: 11px;
    letter-spacing: 0.14em;
    font-weight: 700;
    color: #34d399;
    margin-bottom: 14px;
    text-transform: uppercase;
  }
  h1 {
    font-size: clamp(28px, 4.5vw, 44px);
    line-height: 1.1;
    font-weight: 800;
    letter-spacing: -0.03em;
    max-width: 680px;
    color: #f8fafc;
    margin-bottom: 16px;
  }
  .lead {
    color: #94a3b8;
    max-width: 560px;
    font-size: 15px;
    margin-bottom: 26px;
  }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; }
  .btn-primary {
    background: #10b981;
    color: #022c22;
    border: none;
    padding: 11px 18px;
    border-radius: 10px;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
  }
  .btn-primary:hover { background: #34d399; }
  .btn-secondary {
    background: rgba(255,255,255,0.06);
    color: #f8fafc;
    border: 1px solid rgba(255,255,255,0.14);
    padding: 11px 18px;
    border-radius: 10px;
    font-weight: 600;
    font-size: 13px;
    cursor: pointer;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
    padding: 32px 28px;
  }
  .card {
    background: rgba(15, 26, 46, 0.85);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 14px;
    padding: 20px;
  }
  .card h3 { font-size: 14px; color: #f8fafc; margin-bottom: 8px; }
  .card p { font-size: 13px; color: #94a3b8; }
  .metric { font-size: 24px; font-weight: 700; color: #34d399; margin-bottom: 6px; font-variant-numeric: tabular-nums; }
  .status-bar {
    margin: 0 28px 32px;
    padding: 14px 18px;
    border-radius: 12px;
    background: rgba(16, 185, 129, 0.1);
    border: 1px solid rgba(52, 211, 153, 0.25);
    font-size: 13px;
    color: #a7f3d0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
</style>
</head>
<body>
  <header>
    <div class="brand">${safeName} <span>· Preview</span></div>
    <button class="nav-btn" onclick="toggleNotice()">Interactive Test</button>
  </header>
  <section class="hero">
    <div class="eyebrow">${accentLabel}</div>
    <h1>${safeName}</h1>
    <p class="lead">${safeTagline}</p>
    <div class="actions">
      <button class="btn-primary" onclick="incrementClicks()">Launch Workflow</button>
      <button class="btn-secondary" onclick="toggleNotice()">Inspect Contract</button>
    </div>
  </section>
  <section class="grid">
    <div class="card">
      <div class="metric" id="clickCount">01</div>
      <h3>Structured Inputs</h3>
      <p>Validated schema contracts keep every planner milestone and runtime route aligned.</p>
    </div>
    <div class="card">
      <div class="metric">100%</div>
      <h3>Governed Execution</h3>
      <p>Permissions and concurrency ceilings are checked before dispatching multi-agent jobs.</p>
    </div>
    <div class="card">
      <div class="metric">Live</div>
      <h3>Instant Browser Preview</h3>
      <p>Ask the Developer chat on the left to redesign sections, add forms, or wire new interactions.</p>
    </div>
  </section>
  <div class="status-bar" id="statusBar">
    <span>Preview bundle ready in AI OS Developer Lab.</span>
    <strong id="statusBadge">Idle</strong>
  </div>
  <script>
    let count = 1;
    function incrementClicks() {
      count += 1;
      document.getElementById('clickCount').textContent = String(count).padStart(2, '0');
      document.getElementById('statusBadge').textContent = 'Workflow triggered (' + count + ')';
    }
    function toggleNotice() {
      const el = document.getElementById('statusBadge');
      el.textContent = el.textContent === 'Contract verified' ? 'Ready' : 'Contract verified';
    }
  </script>
</body>
</html>`;
}

export function createStarterProject(
  name: string,
  description: string,
  category = "Product Launch"
): DevLabProject {
  const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const slug = slugifyProjectName(name);
  const nowIso = new Date().toISOString();
  const timeLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const slides: PlannerSlide[] = [
    {
      id: `${id}-s1`,
      eyebrow: "OVERVIEW",
      brand: name.toUpperCase(),
      headline: `${name} — Execution Blueprint`,
      columns: [
        {
          heading: "Core Value",
          body: description || "Deliver a focused, high-trust customer workflow with measurable outcomes.",
          checkpoint: "Checkpoint: validated customer problem statement",
        },
        {
          heading: "Target Audience",
          body: "Early design partners and high-intent operators ready for weekly feedback loops.",
          checkpoint: "Checkpoint: 5 partner interviews logged",
        },
        {
          heading: "Delivery Horizon",
          body: "Structured 90-day release plan from interactive prototype to governed launch.",
          checkpoint: "Checkpoint: milestone gates approved",
        },
      ],
      footerNote: "Generated inside AI OS Developer Lab · Press Edit to customize any field directly.",
    },
    {
      id: `${id}-s2`,
      eyebrow: "THE PLAN",
      brand: name.toUpperCase(),
      headline: "What ships each month, and how we'll know it worked",
      columns: [
        {
          heading: "Month 1",
          body: "Discovery research complete, core data contract locked, and live prototype preview deployed.",
          checkpoint: "Checkpoint: baseline experience everyone trusts",
        },
        {
          heading: "Month 2",
          body: "Guided onboarding flow live for 100% of pilot signups with telemetry and feedback capture.",
          checkpoint: "Checkpoint: activation at 50%+ or re-scope",
        },
        {
          heading: "Month 3",
          body: "Governance rules, marketplace packaging, and customer retention loops active.",
          checkpoint: "Checkpoint: repeatable acquisition & <5% churn",
        },
      ],
      footerNote: "Team allocation: Product Lead, Systems Engineer, Design Partner Advisory.",
    },
    {
      id: `${id}-s3`,
      eyebrow: "RISKS & THE ASK",
      brand: name.toUpperCase(),
      headline: "Key constraints, mitigations, and the next decision",
      columns: [
        {
          heading: "Adoption Friction",
          body: "Eliminate manual setup steps by shipping opinionated defaults and instant preview sandboxes.",
          checkpoint: "Mitigation: <3 min time-to-first-value",
        },
        {
          heading: "Scope Creep",
          body: "Keep v1 tightly scoped around the primary outcome; defer secondary integrations to Phase 2.",
          checkpoint: "Mitigation: weekly gate review",
        },
        {
          heading: "Next Decision",
          body: "Approve the Month 1 prototype spec and hand off directly to Developer + Browser mode.",
          checkpoint: "Decision owner: Project Lead",
        },
      ],
      footerNote: "Use the Planner chat on the left to add slides, adjust checkpoints, or rewrite the narrative.",
    },
  ];

  const deckId = `${id}-deck`;
  const docId = `${id}-doc`;

  return {
    id,
    name,
    slug,
    description,
    category,
    updatedAt: nowIso,
    plannerSessionTitle: "Planning deck",
    artifacts: [
      {
        id: deckId,
        title: `${name} — Deck`,
        kind: "slides",
        slides,
      },
      {
        id: docId,
        title: `${name} One-Pager`,
        kind: "doc",
        slides: [],
        docMarkdown: `# ${name}\n\n## Objective\n${description}\n\n## Milestones\n- **Month 1:** Schema & live interactive prototype\n- **Month 2:** Guided pilot onboarding & feedback loop\n- **Month 3:** Governed marketplace launch\n\n## Open Questions\n1. What specific friction does the first workflow eliminate?\n2. Which customer segment sees immediate payback?`,
      },
    ],
    activeArtifactId: deckId,
    plannerMessages: [
      {
        id: `${id}-pm1`,
        role: "assistant",
        text: `Built an initial 3-slide planning deck for ${name}:\n\n1. Overview — core value, target audience, and delivery horizon\n2. The Plan — Month 1 / Month 2 / Month 3 deliverables with checkpoints\n3. Risks & the Ask — constraints, mitigations, and next approval decision\n\nAsk me to expand the deck, adjust milestones, or rewrite any slide for your specific audience.`,
        timestamp: timeLabel,
        artifactRef: {
          artifactId: deckId,
          title: `${name} — Deck`,
          subtitle: "Slides · Click to open",
        },
        statusNote: "Initial blueprint synced to canvas",
      },
    ],
    devMessages: [
      {
        id: `${id}-dm1`,
        role: "assistant",
        text: `Workspace preview initialized for ${name}. Describe any layout, interactive feature, or visual update and I will generate and hot-load it in the browser pane.`,
        timestamp: timeLabel,
        durationSec: 2,
        steps: [
          {
            id: `${id}-st1`,
            kind: "tool",
            label: "workspace.init_project",
            detail: slug,
          },
          {
            id: `${id}-st2`,
            kind: "write",
            label: "Write",
            detail: `projects/${slug}/index.html`,
          },
          {
            id: `${id}-st3`,
            kind: "fetch",
            label: "Preview",
            detail: `https://preview.aios.local/${slug}`,
          },
        ],
      },
    ],
    browserTabs: [
      {
        id: `${id}-tab1`,
        title: name,
        url: `https://preview.aios.local/${slug}`,
        html: buildDefaultPreviewHtml(name, description),
      },
    ],
    activeBrowserTabId: `${id}-tab1`,
    stats: {
      turns: 1,
      steps: 3,
      tokensUsed: 1420,
    },
  };
}

export const INITIAL_DEV_LAB_PROJECTS: DevLabProject[] = [
  {
    id: "proj-q3-planning",
    name: "Q3 Planning Workspace",
    slug: "q3-planning-workspace",
    description:
      "Quarterly roadmap, activation checkpoints, and interactive executive launch dashboard for Driftboard.",
    category: "Product Strategy",
    updatedAt: "2026-12-15T22:15:00.000Z",
    plannerSessionTitle: "Planning deck",
    artifacts: [
      {
        id: "art-q3-deck",
        title: "Q3 Planning — Driftboard",
        kind: "slides",
        slides: [
          {
            id: "s-1",
            eyebrow: "COVER",
            brand: "DRIFTBOARD · AI OS",
            headline: "Driftboard: Q3 Planning & Activation Recovery",
            columns: [
              {
                heading: "Primary Objective",
                body: "Convert steady inbound workspace signups into activated weekly teams without expanding headcount.",
                checkpoint: "Target: 60% first-week activation",
              },
              {
                heading: "Strategic Theme",
                body: "Remove setup friction on day one and make template-to-workflow handoff instantaneous.",
                checkpoint: "Target: <4 min time-to-first-board",
              },
              {
                heading: "Review Scope",
                body: "Q2 metrics review, customer signals, P0/P1 priorities, monthly checkpoints, and resource ask.",
                checkpoint: "Decision: lock July sprint allocation",
              },
            ],
            footerNote: "Prepared in AI OS Developer Lab · Select any slide below or prompt the Planner.",
          },
          {
            id: "s-2",
            eyebrow: "THE PLAN",
            brand: "DRIFTBOARD · AI OS",
            headline: "What ships each month, and how we'll know it worked",
            columns: [
              {
                heading: "July",
                body: "Onboarding research complete, template gallery ships, activation instrumentation live.",
                checkpoint: "Checkpoint: baseline dashboard everyone trusts",
              },
              {
                heading: "August",
                body: "Guided first-board flow to 100% of signups. Ticket sync in private beta with 10 design partners.",
                checkpoint: "Checkpoint: activation at 52% or we re-scope",
              },
              {
                heading: "September",
                body: "Integrations GA, SSO and roles to all paid plans, churn-save outreach for at-risk teams.",
                checkpoint: "Checkpoint: activation 60%, churn under 5%",
              },
            ],
            footerNote:
              "Team: 6 engineers, 1 designer, 1 PM. Two engineers on onboarding, three on integrations, one on admin controls.",
          },
          {
            id: "s-3",
            eyebrow: "RISKS & THE ASK",
            brand: "DRIFTBOARD · AI OS",
            headline: "Two execution risks and one clear decision to walk out with",
            columns: [
              {
                heading: "Instrumentation Drift",
                body: "Teams disagreeing on activation definitions could stall August iteration cycles.",
                checkpoint: "Mitigation: freeze schema in Week 1",
              },
              {
                heading: "Integration Queue",
                body: "Custom enterprise connectors could absorb core onboarding capacity mid-quarter.",
                checkpoint: "Mitigation: cap beta at 10 partners",
              },
              {
                heading: "The Ask",
                body: "Approve the 2-3-1 engineering split and freeze non-P0 requests until August checkpoint.",
                checkpoint: "Decision: sign off today",
              },
            ],
            footerNote: "Ready to prototype? Switch to Developer + Browser to build the live activation flow.",
          },
        ],
      },
      {
        id: "art-q3-onepager",
        title: "Q3 Plan One-Pager",
        kind: "doc",
        slides: [],
        docMarkdown: `# Driftboard Q3 Execution One-Pager\n\n## Diagnosis\nDemand and top-of-funnel signups are healthy, but activation leaks between workspace creation and first shared artifact.\n\n## Monthly Checkpoints\n- **July:** Template gallery + trusted activation instrumentation\n- **August:** Guided first-board flow (52% activation gate)\n- **September:** Integrations GA + SSO/roles (60% activation, <5% churn)\n\n## Explicit Not-This-Quarter\n- Native mobile offline editor\n- Custom white-label billing engine`,
      },
    ],
    activeArtifactId: "art-q3-deck",
    plannerMessages: [
      {
        id: "pm-q3-1",
        role: "assistant",
        text: `Built a structured Q3 planning deck for Driftboard:\n\n1. Cover — "Driftboard: Q3 Planning & Activation Recovery"\n2. The Plan — July / August / September deliverables with a checkpoint under each, plus team allocation\n3. Risks & the Ask — two execution risks with mitigations and one clear decision\n\nWant me to add a Signals slide, adjust the checkpoints, or tailor this deck for a different product?`,
        timestamp: "04:07 PM",
        artifactRef: {
          artifactId: "art-q3-deck",
          title: "Q3 Planning — Driftboard",
          subtitle: "Slides · Click to open",
        },
        statusNote: "Jason reviewed draft checkpoints",
      },
    ],
    devMessages: [
      {
        id: "dm-q3-1",
        role: "assistant",
        text: "Loaded the interactive Platform Economics & AI Governance portal preview. Ask me to modify sections, inspect components, or build a brand new interface for Q3 Planning Workspace.",
        timestamp: "12/15 20:29",
        durationSec: 4,
        steps: [
          {
            id: "st-q3-1",
            kind: "tool",
            label: "plugin_manager · list_bundles",
            detail: "3 workspace bundles active",
          },
          {
            id: "st-q3-2",
            kind: "grep",
            label: "Grep",
            detail: "setBundleEnabled|reconcileProfile|previewRoute",
          },
          {
            id: "st-q3-3",
            kind: "read",
            label: "Read",
            detail: "packages/boot/plugin-manager/src/index.ts",
          },
          {
            id: "st-q3-4",
            kind: "fetch",
            label: "Fetch",
            detail: "https://preview.aios.local/q3-planning-workspace",
          },
        ],
      },
    ],
    browserTabs: [
      {
        id: "tab-q3-1",
        title: "Platform Economics · Live Preview",
        url: "https://preview.aios.local/q3-planning-workspace",
        html: buildDefaultPreviewHtml(
          "Who sets the rules when AI shapes the marketplace?",
          "Make the rules visible, protect the value people create, and keep choice in their hands.",
          "PLATFORM ECONOMICS / AI GOVERNANCE"
        ),
      },
    ],
    activeBrowserTabId: "tab-q3-1",
    stats: {
      turns: 4,
      steps: 14,
      tokensUsed: 18420,
    },
  },
  createStarterProject(
    "Vertical Marketplace Plugin",
    "Governed vertical SDK plugin with structured input/output contracts and live preview runner.",
    "Developer SDK"
  ),
];

export function loadDevLabProjects(): DevLabProject[] {
  try {
    const raw = window.localStorage.getItem(DEV_LAB_STORAGE_KEY);
    if (!raw) return INITIAL_DEV_LAB_PROJECTS;
    const parsed = JSON.parse(raw) as DevLabProject[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to initial starter projects
  }
  return INITIAL_DEV_LAB_PROJECTS;
}

export function saveDevLabProjects(projects: DevLabProject[]): void {
  try {
    window.localStorage.setItem(DEV_LAB_STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore quota errors
  }
}
