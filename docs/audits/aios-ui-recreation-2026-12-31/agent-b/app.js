/* AI OS Desktop — design proposal (agent-b)
 * Static, self-contained prototype. Synthetic data only. No network, no build step.
 *
 * Model
 *   Canvas 1  Docked menu        – docked app menu + desktops list
 *   Canvas 2  Default — Desktop  – the ACTIVE desktop (super container) for the active workspace
 *   Canvas 3  Default — Chat     – chat scoped to the active desktop's container
 *   Canvas 4  Default — Desktop  – the PAIRED desktop: the next workspace in the 4-desktop ring,
 *                                  so two dedicated workspaces sit side by side ("dual display")
 *   Desktops  Personal, Business, Clients, Job — each bound to a container (sc-…)
 *   Apps      Will Run, Just Kidding, Containers, Project Manager, Watchdog Reviews,
 *             Chat, Browser, Canvas — child containers of their desktop
 *   Pipeline  Concept → Plan → Container → Build → Review → Publish
 */
'use strict';
(function () {
  /* ────────────────────────────── data ────────────────────────────── */
  const STORE_KEY = 'aios-desktop-b-v1';
  const CANVAS_TITLE = { 1: 'Docked menu', 2: 'Default — Desktop', 3: 'Default — Chat', 4: 'Default — Desktop (paired)' };
  const STAGES = ['Concept', 'Plan', 'Container', 'Build', 'Review', 'Publish'];
  const STAGE_TONE = ['concept', 'plan', 'container', 'build', 'review', 'publish'];

  const APPS = {
    'will-run': { name: 'Will Run', icon: 'bolt', kind: 'Game · Player mode' },
    'just-kidding': { name: 'Just Kidding', icon: 'spark', kind: 'Game · Party pack' },
    'containers': { name: 'Containers', icon: 'boxes', kind: 'Super container manager' },
    'project-manager': { name: 'Project Manager', icon: 'bars', kind: 'Projects · Goals · Telemetry' },
    'watchdog-reviews': { name: 'Watchdog Reviews', icon: 'shield', kind: 'Review ledger · Gates' },
    'chat': { name: 'Chat', icon: 'chat', kind: 'Default — Chat canvas' },
    'browser': { name: 'Browser', icon: 'globe', kind: 'Split web surface' },
    'canvas': { name: 'Canvas', icon: 'layers', kind: 'Notes · Code · Preview' }
  };
  const TILE_ORDER = ['will-run', 'just-kidding', 'containers', 'project-manager', 'watchdog-reviews'];
  const SURFACES = ['chat', 'browser', 'canvas'];
  const CHAT_TAB_COUNT = { chat: 0, session: 0 };

  const DESKTOPS = [
    {
      id: 'personal', name: 'Personal', container: 'sc-personal', color: '#35e3b5', rgb: '53,227,181', glyph: 'P',
      summary: 'Games, experiments and personal builds.', featured: 'will-run',
      stage: 3, gate: 'Gate 3 of 5 · review pending', gateShort: 'gate 3/5',
      apps: {
        'will-run': { cid: 'cc-will-run-01', stage: 3, meta: 'Courier run · 0.9.4', detail: 'Player mode · leaderboard on' },
        'just-kidding': { cid: 'cc-just-kidding-07', stage: 4, meta: 'Party pack · 4–8 players', detail: 'Template v2.1 · review open' },
        'containers': { cid: 'cc-containers-02', stage: 5, meta: '8 child containers', detail: 'Super container manager' },
        'project-manager': { cid: 'cc-pm-03', stage: 3, meta: '2 goals · 72% on track', detail: 'Projects · Goals · Telemetry' },
        'watchdog-reviews': { cid: 'cc-reviews-04', stage: 4, meta: '4 reviews · 1 changes', detail: 'Review ledger · gates' },
        'chat': { cid: 'cc-chat-05', stage: 3, meta: '2 sessions', detail: 'Scoped to sc-personal' },
        'browser': { cid: 'cc-browser-06', stage: 3, meta: '3 tabs', detail: 'Split web surface' },
        'canvas': { cid: 'cc-canvas-08', stage: 2, meta: '1 note', detail: 'Notes · code · preview' }
      },
      chat: {
        user: 'Take the courier concept from the board and spin it up as a child container on this desktop. Keep the review gate visible while it builds.',
        lead: 'Done — the courier concept is now a child container of <b>Personal</b>.',
        steps: ['Cloned template <b>Will Run</b> → <code>cc-will-run-01</code>', 'Bound to super container <code>sc-personal</code>', 'Build 0.9.4 · player mode wired, leaderboard on'],
        deliv: { app: 'will-run', sub: 'Child container · cc-will-run-01', files: '4 files · +1,204 −38', tag: 'review pending' },
        running: 'Subagent build-checker is verifying 2 gates',
        session: {
          env: [['Workspace', 'Personal desktop'], ['Super container', 'sc-personal'], ['Worktree', 'desktop/personal']],
          outputs: [['Will Run · build log', '0.9.4'], ['Player-mode preview', 'pass'], ['Gate checklist', '2 pending']],
          sources: [['Courier concept board', '12 items'], ['Game template pack', 'v2.1']],
          subagents: [['build-checker', 'running'], ['qa-runner', 'idle']],
          tasks: [['Review gate · courier run', 'in review'], ['Leaderboard polish', 'queued'], ['Player-mode smoke test', 'done']],
          computer: [['Desktop capture · Will Run', '1h ago']]
        }
      }
    },
    {
      id: 'business', name: 'Business', container: 'sc-business', color: '#6ea8ff', rgb: '110,168,255', glyph: 'B',
      summary: 'Released work and its publish receipts.', featured: 'just-kidding',
      stage: 5, gate: 'Published · rev 7', gateShort: 'published · rev 7',
      apps: {
        'will-run': { cid: 'cc-will-run-12', stage: 5, meta: 'Release 1.0.0', detail: 'Published · courier run' },
        'just-kidding': { cid: 'cc-just-kidding-02', stage: 5, meta: 'Party pack · rev 7', detail: 'Published · 4–8 players' },
        'containers': { cid: 'cc-containers-11', stage: 5, meta: '8 child containers', detail: 'Super container manager' },
        'project-manager': { cid: 'cc-pm-13', stage: 4, meta: '3 goals · 81% on track', detail: 'Projects · Goals · Telemetry' },
        'watchdog-reviews': { cid: 'cc-reviews-14', stage: 5, meta: '6 reviews · 0 changes', detail: 'Review ledger · gates' },
        'chat': { cid: 'cc-chat-15', stage: 5, meta: '5 sessions', detail: 'Scoped to sc-business' },
        'browser': { cid: 'cc-browser-16', stage: 5, meta: '4 tabs', detail: 'Split web surface' },
        'canvas': { cid: 'cc-canvas-18', stage: 4, meta: '2 notes', detail: 'Notes · code · preview' }
      },
      chat: {
        user: 'Prepare the party pack release in Business and publish it under the business container.',
        lead: 'Published — <b>Just Kidding</b> ships to the Business desktop.',
        steps: ['Instantiated from template pack → <code>cc-just-kidding-02</code>', 'Review ledger PASS · evidence attached', 'Published · rev 7 bound to <code>sc-business</code>'],
        deliv: { app: 'just-kidding', sub: 'Child container · cc-just-kidding-02', files: '6 files · +842 −12', tag: 'published · rev 7' },
        running: 'Release watcher is syncing the publish receipt',
        session: {
          env: [['Workspace', 'Business desktop'], ['Super container', 'sc-business'], ['Worktree', 'desktop/business']],
          outputs: [['Just Kidding · release notes', 'rev 7'], ['Party-pack preview', 'pass'], ['Publish receipt', 'verified']],
          sources: [['Release checklist', '6 of 6'], ['Party template pack', 'v2.1']],
          subagents: [['release-watcher', 'running'], ['review-runner', 'idle']],
          tasks: [['Publish party pack rev 7', 'done'], ['Receipt verification', 'done'], ['Post-release smoke', 'queued']],
          computer: [['Desktop capture · Just Kidding', '2h ago']]
        }
      }
    },
    {
      id: 'clients', name: 'Clients', container: 'sc-clients', color: '#ffb454', rgb: '255,180,84', glyph: 'C',
      summary: 'Client builds and previews awaiting review.', featured: 'project-manager',
      stage: 4, gate: 'Changes requested · 1', gateShort: 'changes requested · 1',
      apps: {
        'will-run': { cid: 'cc-will-run-21', stage: 4, meta: 'Client preview · rev 3', detail: 'Changes requested · 1' },
        'just-kidding': { cid: 'cc-just-kidding-27', stage: 3, meta: 'Private build · 0.6.2', detail: 'Client-only build' },
        'containers': { cid: 'cc-containers-22', stage: 5, meta: '8 child containers', detail: 'Super container manager' },
        'project-manager': { cid: 'cc-pm-23', stage: 4, meta: '2 goals · 61% on track', detail: 'Projects · Goals · Telemetry' },
        'watchdog-reviews': { cid: 'cc-reviews-24', stage: 4, meta: '5 reviews · 1 changes', detail: 'Review ledger · gates' },
        'chat': { cid: 'cc-chat-25', stage: 4, meta: '3 sessions', detail: 'Scoped to sc-clients' },
        'browser': { cid: 'cc-browser-26', stage: 4, meta: '5 tabs', detail: 'Split web surface' },
        'canvas': { cid: 'cc-canvas-28', stage: 3, meta: '3 notes', detail: 'Notes · code · preview' }
      },
      chat: {
        user: 'Where do the client builds stand this week? Flag anything waiting on my review.',
        lead: 'Three client containers are in flight — one is waiting on your review.',
        steps: ['<b>Will Run</b> preview <code>cc-will-run-21</code> · changes requested', 'Client onboarding goal · 74% · 3 open tasks', 'Q1 launch review goal · 41% · 1 blocked'],
        deliv: { app: 'project-manager', sub: 'Child container · cc-pm-23', files: '2 goals · 14 tasks', tag: 'review requested' },
        running: 'Subagent qa-runner is compiling the weekly client digest',
        session: {
          env: [['Workspace', 'Clients desktop'], ['Super container', 'sc-clients'], ['Worktree', 'desktop/clients']],
          outputs: [['Client status digest', '09:40'], ['Will Run preview notes', 'changes'], ['Goal rollup', '2 goals']],
          sources: [['Client board', '9 items'], ['Weekly notes', '3 docs']],
          subagents: [['qa-runner', 'running'], ['build-checker', 'idle']],
          tasks: [['Review Will Run preview', 'in review'], ['Client onboarding · 3 open', 'in progress'], ['Q1 launch · unblock', 'blocked']],
          computer: [['Desktop capture · Client preview', '3h ago']]
        }
      }
    },
    {
      id: 'job', name: 'Job', container: 'sc-job', color: '#b18cff', rgb: '177,140,255', glyph: 'J',
      summary: 'A clean scaffold before the first build.', featured: 'containers',
      stage: 2, gate: 'Scaffold bound · 2 gates', gateShort: 'scaffold bound · 2 gates',
      apps: {
        'will-run': { cid: 'cc-will-run-31', stage: 1, meta: 'Scaffold only', detail: 'Plan · not yet built' },
        'just-kidding': { cid: 'cc-just-kidding-37', stage: 0, meta: 'Concept · not instantiated', detail: 'Concept only' },
        'containers': { cid: 'cc-containers-32', stage: 3, meta: '4 child containers', detail: 'Super container manager' },
        'project-manager': { cid: 'cc-pm-33', stage: 2, meta: '1 goal · 12% on track', detail: 'Projects · Goals · Telemetry' },
        'watchdog-reviews': { cid: 'cc-reviews-34', stage: 1, meta: 'Gate plan · 2 pending', detail: 'Review ledger · gates' },
        'chat': { cid: 'cc-chat-35', stage: 2, meta: '1 session', detail: 'Scoped to sc-job' },
        'browser': { cid: 'cc-browser-36', stage: 2, meta: '2 tabs', detail: 'Split web surface' },
        'canvas': { cid: 'cc-canvas-38', stage: 0, meta: 'Empty canvas', detail: 'Notes · code · preview' }
      },
      chat: {
        user: 'Start a fresh job workspace and bind it to a new container. I want a clean scaffold before anything is built.',
        lead: 'Job workspace is live and bound to <code>sc-job</code>.',
        steps: ['Super container <code>sc-job</code> provisioned (4 of 4)', 'Scaffold: DSH shell + AI OS UI kit', 'Plan approved · 2 gates pending before build'],
        deliv: { app: 'containers', sub: 'Super container · sc-job', files: '4 child containers · scaffold', tag: 'plan approved' },
        running: 'Scaffolder is waiting for your go-ahead on gate 2',
        session: {
          env: [['Workspace', 'Job desktop'], ['Super container', 'sc-job'], ['Worktree', 'desktop/job']],
          outputs: [['Scaffold manifest', 'draft'], ['Gate plan', '2 pending'], ['Container tree', '4 children']],
          sources: [['Job brief', 'synthetic'], ['Scaffold template', 'v0.4']],
          subagents: [['scaffolder', 'idle'], ['planner', 'idle']],
          tasks: [['Bind container sc-job', 'done'], ['Approve scaffold', 'in review'], ['First child container', 'queued']],
          computer: [['Desktop capture · none', '—']]
        }
      }
    }
  ];

  /* ────────────────────────────── state ────────────────────────────── */
  const state = {
    active: 0,
    pair: null,                       // URL-only override for Canvas 4; null = next desktop in the ring
    canvases: { 1: true, 2: true, 3: true, 4: true },
    chatTab: 'chat',
    mode: 'player'
  };

  function loadStored() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (Number.isInteger(s.active) && s.active >= 0 && s.active < DESKTOPS.length) state.active = s.active;
      if (s.canvases && typeof s.canvases === 'object') {
        for (const n of [1, 2, 3, 4]) if (typeof s.canvases[n] === 'boolean') state.canvases[n] = s.canvases[n];
      }
      if (s.chatTab === 'session' || s.chatTab === 'chat') state.chatTab = s.chatTab;
      if (s.mode === 'developer' || s.mode === 'player') state.mode = s.mode;
    } catch (_) { /* corrupt storage → defaults */ }
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ active: state.active, canvases: state.canvases, chatTab: state.chatTab, mode: state.mode }));
    } catch (_) { /* storage unavailable → in-memory only */ }
  }

  /* URL hooks: ?desktop=2|business  ?off=1,3  ?on=1,2,3,4  ?canvas=all|chat|desktop|dock|focus|one
   *            ?tab=session  ?pair=clients   (also accepted after '#') */
  function readURL() {
    const q = new URLSearchParams(location.search);
    if (location.hash && location.hash.length > 1) {
      const h = new URLSearchParams(location.hash.slice(1));
      h.forEach((v, k) => { if (!q.has(k)) q.set(k, v); });
    }
    const out = {};
    const preset = q.get('canvas');
    if (preset) {
      const map = {
        all: { 1: true, 2: true, 3: true, 4: true },
        chat: { 1: true, 2: false, 3: true, 4: false },
        desktop: { 1: true, 2: true, 3: false, 4: true },
        dock: { 1: true, 2: false, 3: false, 4: false },
        focus: { 1: false, 2: true, 3: false, 4: false },
        one: { 1: true, 2: true, 3: false, 4: false }
      };
      if (map[preset]) out.canvases = Object.assign({}, map[preset]);
    }
    const on = q.get('on');
    if (on !== null && on !== '') {
      const set = new Set(on.split(',').map(Number));
      out.canvases = { 1: set.has(1), 2: set.has(2), 3: set.has(3), 4: set.has(4) };
    }
    const off = q.get('off');
    if (off !== null && off !== '') {
      out.canvases = Object.assign({ 1: true, 2: true, 3: true, 4: true }, out.canvases || {});
      for (const n of off.split(',').map(Number)) if (n >= 1 && n <= 4) out.canvases[n] = false;
    }
    const d = q.get('desktop');
    if (d) {
      const n = parseInt(d, 10);
      let idx = -1;
      if (n >= 1 && n <= 4) idx = n - 1;
      else idx = DESKTOPS.findIndex(x => x.id === d.toLowerCase() || x.name.toLowerCase() === d.toLowerCase());
      if (idx >= 0) out.active = idx;
    }
    const p = q.get('pair');
    if (p) {
      const idx = DESKTOPS.findIndex(x => x.id === p.toLowerCase() || x.name.toLowerCase() === p.toLowerCase());
      if (idx >= 0) out.pair = idx;
    }
    const t = q.get('tab');
    if (t === 'session' || t === 'chat') out.chatTab = t;
    return out;
  }

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const ic = (name, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"/></svg>';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const activeDesktop = () => DESKTOPS[state.active];
  const pairedIndex = () => (state.pair !== null && state.pair !== state.active) ? state.pair : (state.active + 1) % DESKTOPS.length;
  const pairedDesktop = () => DESKTOPS[pairedIndex()];
  const childCount = (d) => Object.keys(d.apps).length;

  /* ────────────────────────────── small builders ────────────────────────────── */
  function chipHtml(stage) {
    return '<span class="chip chip--' + STAGE_TONE[stage] + '"><i></i>' + STAGES[stage] + '</span>';
  }
  function glyphHtml(id, small) {
    const app = APPS[id];
    return '<span class="glyph glyph--' + id + (small ? ' glyph--sm' : '') + '" aria-hidden="true">' + ic(app.icon) + '</span>';
  }

  /* Will Run poster scene — hand-drawn SVG, synthetic, no external assets. */
  let uid = 0;
  function wrScene() {
    const k = 'wr' + (++uid);
    return '' +
'<svg class="wr-scene" viewBox="0 0 600 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">' +
  '<defs>' +
    '<linearGradient id="' + k + 'sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#100d2b"/><stop offset=".42" stop-color="#2b1950"/><stop offset=".7" stop-color="#7c2c62"/><stop offset=".88" stop-color="#e8604f"/><stop offset="1" stop-color="#ffa052"/></linearGradient>' +
    '<radialGradient id="' + k + 'sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9ad"/><stop offset=".5" stop-color="#ffb45e"/><stop offset="1" stop-color="#ff5e5e" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="' + k + 'road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#40285e"/><stop offset="1" stop-color="#0d0a17"/></linearGradient>' +
    '<linearGradient id="' + k + 'beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8df2ff" stop-opacity=".75"/><stop offset="1" stop-color="#8df2ff" stop-opacity="0"/></linearGradient>' +
  '</defs>' +
  '<rect width="600" height="260" fill="url(#' + k + 'sky)"/>' +
  '<circle cx="446" cy="150" r="128" fill="url(#' + k + 'sun)" opacity=".62"/>' +
  '<circle cx="446" cy="152" r="54" fill="#ffc46b"/>' +
  '<rect x="352" y="130" width="190" height="5" rx="2.5" fill="#ff9a6a" opacity=".55"/>' +
  '<rect x="398" y="141" width="122" height="4" rx="2" fill="#ff8a6a" opacity=".5"/>' +
  '<g fill="#170f2c">' +
    '<rect x="238" y="146" width="16" height="30"/><rect x="256" y="134" width="12" height="42"/><rect x="270" y="150" width="20" height="26"/><rect x="300" y="140" width="10" height="36"/><rect x="322" y="152" width="14" height="24"/>' +
    '<rect x="498" y="144" width="14" height="32"/><rect x="514" y="134" width="18" height="42"/><rect x="534" y="150" width="12" height="26"/><rect x="548" y="142" width="24" height="34"/>' +
  '</g>' +
  '<rect x="0" y="172" width="600" height="88" fill="#120c20"/>' +
  '<polygon points="352,260 446,176 468,176 600,260" fill="url(#' + k + 'road)"/>' +
  '<polygon points="352,260 446,176 452,176 382,260" fill="#ff8a5c" opacity=".38"/>' +
  '<g fill="#ffd28a" opacity=".88">' +
    '<polygon points="456,182 460,182 463,190 457,190"/>' +
    '<polygon points="459,198 465,198 470,212 461,212"/>' +
    '<polygon points="464,222 473,222 481,244 468,244"/>' +
  '</g>' +
  '<g fill="#0c0818">' +
    '<path d="M70 176c2-34 6-52 14-74l5 2c-7 22-10 42-11 72z"/>' +
    '<path d="M84 104c-16-16-34-14-46-6 14-2 26 2 38 12zM84 104c4-20 18-32 36-34-14 6-24 16-30 34zM84 104c18-8 36-2 46 10-14-6-28-6-44-2zM84 104c-8-22-2-40 12-52-6 16-8 34-6 52zM84 104c-20 4-34 16-38 32 10-12 22-18 40-22z"/>' +
    '<path d="M566 176c-2-30-6-48-14-68l-5 2c8 20 11 38 12 66z"/>' +
    '<path d="M547 108c14-14 30-12 42-4-12-2-24 2-34 10zM547 108c-4-18-16-28-32-30 12 6 22 14 26 30zM547 108c-16-6-32 0-40 10 12-6 24-6 38-2z"/>' +
  '</g>' +
  '<g transform="translate(474 96)">' +
    '<g stroke="#ff7ab8" stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M-46 58h22"/><path d="M-58 70h30"/><path d="M-38 84h16"/></g>' +
    '<g stroke="#6ee7ff" stroke-width="1.6" stroke-linecap="round" opacity=".55"><path d="M-52 44h18"/><path d="M-62 100h22"/></g>' +
    '<polygon points="-16,68 56,52 56,92" fill="url(#' + k + 'beam)" opacity=".6"/>' +
    '<circle cx="-52" cy="96" r="25" fill="none" stroke="#0a0714" stroke-width="10"/>' +
    '<circle cx="-52" cy="96" r="25" fill="none" stroke="#b07cff" stroke-width="2" opacity=".85"/>' +
    '<circle cx="-52" cy="96" r="6" fill="#ffb35c"/>' +
    '<circle cx="34" cy="96" r="25" fill="none" stroke="#0a0714" stroke-width="10"/>' +
    '<circle cx="34" cy="96" r="25" fill="none" stroke="#6ee7ff" stroke-width="2" opacity=".9"/>' +
    '<circle cx="34" cy="96" r="6" fill="#ffb35c"/>' +
    '<path d="M-52 96 L-22 66 L14 66 L34 96" fill="none" stroke="#ff9a5c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M-22 66 L4 92" fill="none" stroke="#ff9a5c" stroke-width="3.5" stroke-linecap="round"/>' +
    '<path d="M14 66 L20 44" fill="none" stroke="#ffd28a" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M10 42 L34 40" fill="none" stroke="#ffd28a" stroke-width="4" stroke-linecap="round"/>' +
    '<rect x="-72" y="36" width="40" height="34" rx="7" fill="#2b1d55" stroke="#ffb35c" stroke-width="2"/>' +
    '<path d="M-58 45l-7 11h6l-2 8 9-12h-6z" fill="#ffd166"/>' +
    '<path d="M-60 70v-8" stroke="#ff8a5c" stroke-width="2" opacity=".6"/>' +
    '<path d="M-34 62 C-30 46 -20 34 -8 30 L2 40 C-8 46 -14 56 -18 68 Z" fill="#4b2a8c"/>' +
    '<path d="M-34 62 L-26 84 L-34 98" fill="none" stroke="#221845" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M-26 84 L-6 80" fill="none" stroke="#221845" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M-8 32 L6 40" fill="none" stroke="#4b2a8c" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M2 40 L14 42" fill="none" stroke="#6ee7ff" stroke-width="8" stroke-linecap="round"/>' +
    '<circle cx="-6" cy="22" r="15" fill="#1a1238" stroke="#ffb35c" stroke-width="2"/>' +
    '<path d="M-16 20c6-6 16-6 24-2l-2 7c-7-3-14-3-21 0z" fill="#6ee7ff"/>' +
    '<path d="M-34 58 C-30 44 -20 34 -10 30" fill="none" stroke="#ff7ab8" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>' +
  '</g>' +
'</svg>';
  }

  const JK_FACE = '' +
'<svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">' +
  '<circle cx="80" cy="80" r="70" fill="#fff3c9"/>' +
  '<circle cx="80" cy="80" r="70" fill="none" stroke="#241638" stroke-width="6"/>' +
  '<path d="M42 62c8-14 24-14 32 0" stroke="#241638" stroke-width="8" fill="none" stroke-linecap="round"/>' +
  '<path d="M88 62c8-14 24-14 32 0" stroke="#241638" stroke-width="8" fill="none" stroke-linecap="round"/>' +
  '<path d="M40 92c12 26 68 26 80 0z" fill="#241638"/>' +
  '<path d="M58 112c8 10 36 10 44 0z" fill="#ff6b8a"/>' +
  '<path d="M28 96c-8 4-10 12-6 18" stroke="#6ee7ff" stroke-width="7" fill="none" stroke-linecap="round"/>' +
  '<path d="M132 96c8 4 10 12 6 18" stroke="#6ee7ff" stroke-width="7" fill="none" stroke-linecap="round"/>' +
  '<circle cx="44" cy="94" r="7" fill="#ff7a5c" opacity=".55"/><circle cx="116" cy="94" r="7" fill="#ff7a5c" opacity=".55"/>' +
'</svg>';

  /* ────────────────────────────── featured (hero) art per app ────────────────────────────── */
  function featuredHtml(d) {
    const id = d.featured;
    const a = d.apps[id];
    const pillLeft = '<span class="featpill">' + ic('boxes') + '<span>Child container · ' + a.cid + '</span></span>';
    const pillRight = '<span class="featpill featpill--stage">' + chipHtml(a.stage) + '</span>';
    const top = '<div class="feat__top">' + pillLeft + pillRight + '</div>';

    if (id === 'will-run') {
      return '<article class="feat feat--wr" data-app="will-run" aria-label="Will Run — child container ' + a.cid + '">' +
        wrScene() +
        '<div class="wr-scrim" aria-hidden="true"></div>' +
        top +
        '<div class="feat__body wr-copy">' +
          '<span class="wr-kicker"><i></i>Pure Presents · Country Club Chase</span>' +
          '<h3 class="wr-title">WILL<span class="wr-bolt">' + ic('bolt') + '</span>RUN</h3>' +
          '<p class="wr-tag">Deliver the news. Bank the chaos.</p>' +
          '<div class="wr-cta">' +
            '<button class="btn btn--gold" type="button" data-toast="Will Run opens as a child container of ' + d.name + ' — play is a prototype stub.">' + ic('play') + '<span>Play game</span></button>' +
            '<button class="btn btn--glass" type="button" data-toast="Runs, best signs and courier rank are synthetic sample data.">Leaderboard</button>' +
          '</div>' +
          '<div class="wr-stats"><span><i>Runs</i><b>24</b></span><span><i>Best signs</i><b>0</b></span><span><i>Courier</i><b>#03</b></span><em>Player mode · 0.9.4</em></div>' +
        '</div>' +
      '</article>';
    }

    if (id === 'just-kidding') {
      return '<article class="feat feat--jk" data-app="just-kidding" aria-label="Just Kidding — child container ' + a.cid + '">' +
        '<div class="jk-burst" aria-hidden="true"></div>' +
        top +
        '<div class="feat__body jk-body">' +
          '<div class="jk-copy">' +
            '<span class="jk-kicker">Party pack · 4–8 players</span>' +
            '<h3 class="jk-title">JUST<br>KIDDING</h3>' +
            '<p class="jk-tag">Bluff, dare and laugh your way around the table.</p>' +
            '<div class="jk-cta">' +
              '<button class="btn btn--ink" type="button" data-toast="Just Kidding opens as a child container of ' + d.name + ' — play is a prototype stub.">' + ic('play') + '<span>Open game</span></button>' +
              '<button class="btn btn--inkline" type="button" data-toast="Party pack rules are synthetic placeholder content.">How to play</button>' +
            '</div>' +
          '</div>' +
          '<div class="jk-fan" aria-hidden="true">' +
            '<span class="jk-card jk-card--1"><i>Dare</i><b>03</b></span>' +
            '<span class="jk-card jk-card--2"><i>Bluff</i><b>07</b></span>' +
            '<span class="jk-card jk-card--3"><i>Laugh</i><b>12</b></span>' +
          '</div>' +
          '<div class="jk-art" aria-hidden="true">' +
            '<span class="jk-sticker">New round</span>' +
            '<div class="jk-face">' + JK_FACE + '</div>' +
            '<span class="jk-c jk-c1"></span><span class="jk-c jk-c2"></span><span class="jk-c jk-c3"></span><span class="jk-c jk-c4"></span>' +
            '<span class="jk-c jk-c5"></span><span class="jk-c jk-c6"></span><span class="jk-c jk-c7"></span><span class="jk-c jk-c8"></span>' +
          '</div>' +
        '</div>' +
      '</article>';
    }

    if (id === 'project-manager') {
      const goals = d.id === 'clients'
        ? [['Client onboarding', 74, '9 of 12 tasks · 3 open'], ['Q1 launch review', 41, '5 of 12 tasks · 1 blocked']]
        : [['Client onboarding', 74, '9 of 12 tasks · 3 open'], ['Q1 launch review', 41, '5 of 12 tasks · 1 blocked']];
      return '<article class="feat feat--pm" data-app="project-manager" aria-label="Project Manager — child container ' + a.cid + '">' +
        top +
        '<div class="feat__body pm-body">' +
          '<div class="pm-copy">' +
            '<span class="kicker">Project Manager · ' + d.name + '</span>' +
            '<h3 class="pm-title">Client work,<br>on the rails.</h3>' +
            '<p class="pm-tag">Goals, tasks and telemetry roll up per desktop — no cross-workspace bleed.</p>' +
            '<div class="feat__cta">' +
              '<button class="btn btn--ws" type="button" data-toast="Project Manager opens as a child container of ' + d.name + ' — menu-first Projects / Goals / Telemetry in the live app.">Open manager ' + ic('arrow-right') + '</button>' +
              '<button class="btn btn--outline" type="button" data-toast="Goal detail is synthetic sample data.">View goals</button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-goals">' +
            goals.map(function (g) {
              return '<div class="goal"><div class="goal__top"><b>' + g[0] + '</b><span>' + g[1] + '%</span></div><div class="bar"><i style="width:' + g[1] + '%"></i></div><div class="goal__meta">' + g[2] + '</div></div>';
            }).join('') +
            '<div class="goal pm-extra"><div class="goal__top"><b>Weekly client digest</b><span>58%</span></div><div class="bar"><i style="width:58%"></i></div><div class="goal__meta">4 of 7 sections · draft</div></div>' +
            '<div class="goal__note">' + ic('check') + '<span>Telemetry · 7d spend synced</span></div>' +
            '<div class="pm-tele pm-extra"><span class="pm-tele__cap">7d tokens</span><span class="pm-bars" aria-hidden="true"><i style="height:38%"></i><i style="height:56%"></i><i style="height:44%"></i><i style="height:72%"></i><i style="height:62%"></i><i style="height:88%"></i><i style="height:70%"></i></span><span class="pm-tele__val">1.24M</span></div>' +
          '</div>' +
        '</div>' +
      '</article>';
    }

    /* containers */
    const kids = ['will-run', 'project-manager', 'watchdog-reviews'].map(function (kid) {
      const ka = d.apps[kid];
      return '<div class="ct-kid">' + glyphHtml(kid, true) + '<span class="ct-kid__txt"><b>' + APPS[kid].name + '</b><code>' + ka.cid + '</code></span>' + chipHtml(ka.stage) + '</div>';
    }).join('');
    return '<article class="feat feat--ct" data-app="containers" aria-label="Containers — child container ' + a.cid + '">' +
      top +
      '<div class="feat__body ct-body">' +
        '<div class="ct-copy">' +
          '<span class="kicker">Containers · Super container manager</span>' +
          '<h3 class="ct-title">Every desktop is a super container.</h3>' +
          '<p class="ct-tag">Apps become child containers. Each keeps its own scaffold, gates and evidence.</p>' +
          '<div class="feat__cta">' +
            '<button class="btn btn--ws" type="button" data-toast="Containers opens as a child container of ' + d.name + ' — add desktop or add child container from a template in the live app.">Open manager ' + ic('arrow-right') + '</button>' +
            '<button class="btn btn--outline" type="button" data-toast="Template picker (Will Run, Just Kidding, …) is a prototype stub.">Provision from template</button>' +
          '</div>' +
        '</div>' +
        '<div class="ct-tree">' +
          '<div class="ct-node ct-node--super">' + glyphHtml('containers', true) + '<span class="ct-node__txt"><b>' + d.name + '</b><i>super container · ' + d.container + '</i></span>' + chipHtml(d.stage) + '</div>' +
          '<div class="ct-links" aria-hidden="true"><i></i><i></i><i></i></div>' +
          '<div class="ct-kids">' + kids + '<div class="ct-more">+ ' + (childCount(d) - 3) + ' more child containers</div></div>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  /* ────────────────────────────── desktop pieces ────────────────────────────── */
  function headHtml(d, mode) {
    return '<div class="desk__head">' +
      '<div class="desk__id"><span class="supertag">' + ic('boxes') + '<span>Super container</span></span><b class="desk__name">' + d.name + '</b><code class="desk__hash">' + d.container + '</code></div>' +
      '<div class="desk__headright">' +
        (mode === 'secondary'
          ? '<button class="mini-btn" type="button" data-activate-paired title="Make ' + d.name + ' the active desktop on Canvas 2"><svg class="ic" aria-hidden="true"><use href="#i-swap"/></svg><span>Make active</span></button>'
          : '') +
        '<span class="desk__live"><i></i>' + childCount(d) + ' child containers</span>' +
      '</div>' +
    '</div>';
  }

  function railTabsHtml() {
    const pairIdx = pairedIndex();
    const c4on = !!state.canvases[4];
    return '<div class="deskrail" role="tablist" aria-label="Desktops — up to 4, each bound to a container">' +
      DESKTOPS.map(function (x, i) {
        const isA = i === state.active;
        const isP = i === pairIdx && !isA;
        let badge = '';
        if (isA) badge = '<span class="cbadge" title="Shown on Canvas 2">C2</span>';
        else if (isP && c4on) badge = '<span class="cbadge cbadge--pair" title="Shown on Canvas 4 (paired display)">C4</span>';
        return '<button class="dtab' + (isA ? ' is-active' : '') + (isP ? ' is-paired' : '') + '" type="button" role="tab" aria-selected="' + isA + '" data-desktop="' + i + '" style="--d:' + x.color + ';--d-rgb:' + x.rgb + '" title="' + x.name + ' — dedicated workspace bound to container ' + x.container + (isA ? ' · active on Canvas 2' : isP ? ' · paired on Canvas 4' : '') + '">' +
          '<span class="dtab__top"><span class="dtab__idx">0' + (i + 1) + '</span><span class="dtab__name">' + x.name + '</span>' + badge + '</span>' +
          '<span class="dtab__sub"><i class="dtab__dot"></i><span class="dtab__ct">' + x.container + '</span></span>' +
        '</button>';
      }).join('') +
    '</div>';
  }

  function tileHtml(d, id) {
    const a = d.apps[id];
    return '<button class="tile" type="button" data-app="' + id + '" title="' + APPS[id].name + ' — child container ' + a.cid + ' of ' + d.container + '">' +
      glyphHtml(id) +
      '<span class="tile__body">' +
        '<span class="tile__row"><b>' + APPS[id].name + '</b>' + chipHtml(a.stage) + '</span>' +
        '<span class="tile__meta"><code>' + a.cid + '</code><i>·</i><span>' + a.meta + '</span></span>' +
      '</span>' +
      ic('arrow-right', 'tile__go') +
    '</button>';
  }
  function tilesHtml(d) {
    const order = TILE_ORDER.filter(function (id) { return id !== d.featured; });
    return '<div class="tiles">' + order.map(function (id) { return tileHtml(d, id); }).join('') + '</div>';
  }
  function surfacesHtml(d) {
    return '<div class="surfaces" aria-label="Surface child containers">' +
      SURFACES.map(function (id) {
        const a = d.apps[id];
        return '<button class="surface" type="button" data-surface="' + id + '" title="' + APPS[id].name + ' — ' + a.detail + ' · ' + a.cid + '">' + ic(APPS[id].icon) + '<span>' + APPS[id].name + '</span><i>' + a.meta + '</i></button>';
      }).join('') +
    '</div>';
  }
  function railHtml(d) {
    return '<div class="rail" aria-label="Concept to publish pipeline for ' + d.name + '">' +
      '<div class="rail__meta"><span class="rail__label">Concept ' + ic('arrow-right') + ' Publish</span><span class="rail__gate"><i></i>' + d.gate + '</span></div>' +
      '<ol class="rail__steps">' +
        STAGES.map(function (s, i) {
          const cls = i < d.stage ? 'is-done' : i === d.stage ? 'is-now' : '';
          return '<li class="' + cls + '"><span class="rdot">' + (i < d.stage ? ic('check') : '') + '</span><span class="rlab">' + s + '</span></li>';
        }).join('') +
      '</ol>' +
    '</div>';
  }
  /* Container-binding card (paired display): makes desktop ↔ container ↔ evidence explicit. */
  function bindingHtml(d) {
    return '<div class="bindcard" aria-label="Container binding for ' + d.name + '">' +
      '<div class="bindcard__cap">' + ic('link') + '<span>Container binding</span></div>' +
      '<div class="bindcard__row"><span>Super container</span><code>' + d.container + '</code></div>' +
      '<div class="bindcard__row"><span>Child containers</span><span>' + childCount(d) + ' bound · <code>' + d.apps[d.featured].cid + '</code> featured</span></div>' +
      '<div class="bindcard__row"><span>Gate</span><span class="bindcard__gate"><i></i>' + d.gate + '</span></div>' +
    '</div>';
  }
  function crowHtml(d, id) {
    const a = d.apps[id];
    return '<button class="crow" type="button" data-app="' + id + '" title="' + APPS[id].name + ' — child container ' + a.cid + ' of ' + d.container + '">' +
      glyphHtml(id, true) +
      '<span class="crow__body"><b>' + APPS[id].name + '</b><code>' + a.cid + '</code></span>' +
      chipHtml(a.stage) +
    '</button>';
  }

  function renderDesktop() {
    const d = activeDesktop();
    const p = pairedDesktop();
    const c2 = $('#canvas2'), c4 = $('#canvas4');
    c2.style.setProperty('--ws', d.color); c2.style.setProperty('--ws-rgb', d.rgb);
    c4.style.setProperty('--ws', p.color); c4.style.setProperty('--ws-rgb', p.rgb);

    $('#deskPrimary').innerHTML = headHtml(d, 'primary') + railTabsHtml() + featuredHtml(d) + tilesHtml(d) + surfacesHtml(d) + railHtml(d);

    const pairIds = TILE_ORDER.filter(function (id) { return id !== p.featured; });
    $('#deskSecondary').innerHTML = headHtml(p, 'secondary') +
      '<div class="deskbody">' +
        '<div class="deskbody__main">' + featuredHtml(p) + surfacesHtml(p) + '</div>' +
        '<div class="deskbody__side">' +
          '<div class="sidecap"><span>' + ic('boxes') + ' Child containers</span><span class="sidecap__n">' + childCount(p) + '</span></div>' +
          '<div class="clist">' + pairIds.map(function (id) { return crowHtml(p, id); }).join('') + '</div>' +
          railHtml(p) +
          bindingHtml(p) +
        '</div>' +
      '</div>';
  }

  /* ────────────────────────────── chrome, dock, chat ────────────────────────────── */
  function renderChrome() {
    const d = activeDesktop();
    const p = pairedDesktop();
    const root = document.documentElement.style;
    root.setProperty('--ws', d.color); root.setProperty('--ws-rgb', d.rgb);

    $('#crumbName').textContent = d.name;
    $('#crumbHash').textContent = d.container;
    $('#crumbDot').style.background = d.color;
    $('#crumbDot').style.boxShadow = '0 0 0 4px rgba(' + d.rgb + ',.16)';

    $('#c2ctx').textContent = d.name + ' · ' + d.container;
    $('#c2pill').textContent = STAGES[d.stage];
    $('#c2pill').className = 'cbar__pill cbar__pill--' + STAGE_TONE[d.stage];
    $('#c2dot').style.background = d.color;

    $('#c4ctx').textContent = p.name + ' · ' + p.container;
    $('#c4dot').style.background = p.color;
    $('#c4pill').title = 'Paired display — the next workspace in the 4-desktop ring. Click "Make active" inside to swap it onto Canvas 2.';

    $('#c3ctx').textContent = d.name + ' · ' + d.container;
    $('#c3dot').style.background = d.color;
    $('#chatScope').textContent = d.container;
    $('#composerScope').textContent = d.name + ' · ' + d.container;

    $('#topStageName').textContent = STAGES[d.stage];
    $('#topStageGate').textContent = '· ' + d.gateShort;
    $('#topStageDot').style.background = d.color;

    const input = $('#chatInput');
    input.placeholder = 'Message ' + d.name + '…';
    input.setAttribute('aria-label', 'Message the ' + d.name + ' workspace');
    document.title = 'AI OS — ' + d.name + ' · Default Desktop';
  }

  function renderDock() {
    const d = activeDesktop();
    const p = pairedDesktop();
    const pairIdx = pairedIndex();

    $('#dockActive').innerHTML =
      '<div class="dock__activeTop">' +
        '<span class="wsglyph" aria-hidden="true">' + d.glyph + '</span>' +
        '<div class="dock__activeTxt"><b>' + d.name + '</b><i>Super container</i></div>' +
        '<span class="wsstate" title="Workspace live"><i></i></span>' +
      '</div>' +
      '<p class="dock__activeDesc">' + d.summary + '</p>' +
      '<div class="dock__activeFoot">' + chipHtml(d.stage) + '<code class="dock__code" title="Bound container">' + d.container + '</code><span class="dock__activeCount">' + childCount(d) + ' child</span></div>';

    $('#dockDesks').innerHTML =
      '<div class="dock__cap"><span>Desktops</span><span class="dock__capnote">' + DESKTOPS.length + ' / 4 · container-bound</span></div>' +
      DESKTOPS.map(function (x, i) {
        const isA = i === state.active;
        const isP = i === pairIdx;
        return '<button class="drow' + (isA ? ' is-active' : '') + '" type="button" data-desktop="' + i + '" aria-pressed="' + isA + '" style="--d:' + x.color + ';--d-rgb:' + x.rgb + '" title="' + x.name + ' — bound to ' + x.container + (isA ? ' · active on Canvas 2' : isP ? ' · paired on Canvas 4' : '') + '">' +
          '<span class="drow__dot" aria-hidden="true"></span>' +
          '<span class="drow__body"><b>' + x.name + '</b><i>' + x.container + ' · ' + childCount(x) + ' child</i></span>' +
          '<span class="drow__badge">' + (isA ? 'C2' : (isP && state.canvases[4] ? 'C4' : '')) + '</span>' +
        '</button>';
      }).join('') +
      '<button class="dadd" type="button" disabled title="Up to 4 desktops — all four are in use"><span class="dadd__ic">' + ic('plus') + '</span><span>Add desktop</span><em>4 / 4</em></button>';
  }

  /* chat thread */
  function userMsgHtml(text, time) {
    return '<div class="msg msg--user"><div class="msg__head"><span class="msg__who">User</span><span class="msg__time">' + time + '</span></div><div class="msg__bubble">' + text + '</div></div>';
  }
  function aiHeadHtml(d, time) {
    return '<div class="msg__head"><span class="ai-av">' + ic('spark') + '</span><span class="msg__who">AI OS</span><span class="msg__ctx">' + d.name + ' · ' + d.container + '</span><span class="msg__time">' + time + '</span></div>';
  }
  function renderChat() {
    const d = activeDesktop();
    const c = d.chat;
    const dv = c.deliv;
    const da = d.apps[dv.app];
    const thread = $('#chatThread');
    thread.innerHTML =
      userMsgHtml(esc(c.user), '09:41') +
      '<div class="msg msg--ai">' + aiHeadHtml(d, '09:42') +
        '<div class="msg__body">' +
          '<p>' + c.lead + '</p>' +
          '<ul class="steps">' + c.steps.map(function (s) { return '<li><span class="steps__ic">' + ic('check') + '</span><span>' + s + '</span></li>'; }).join('') + '</ul>' +
          '<div class="deliv">' +
            '<div class="deliv__main">' + glyphHtml(dv.app, true) + '<div class="deliv__txt"><b>' + APPS[dv.app].name + '</b><i>' + dv.sub + '</i></div>' + chipHtml(da.stage) + '</div>' +
            '<div class="deliv__meta"><span>' + dv.files + '</span><span>' + dv.tag + '</span></div>' +
            '<div class="deliv__actions">' +
              '<button class="btn btn--sm btn--ws" type="button" data-focus-app="' + dv.app + '">Open container</button>' +
              '<button class="btn btn--sm btn--ghost" type="button" data-toast="Review gate · shown as context only in this prototype.">Review gate</button>' +
            '</div>' +
          '</div>' +
          '<div class="running"><span class="spin" aria-hidden="true"></span><span>' + esc(c.running) + '</span></div>' +
        '</div>' +
      '</div>';
    thread.scrollTop = 0;
    $('#sessionCount').textContent = c.session.outputs.length;
  }

  function renderSession() {
    const d = activeDesktop();
    const s = d.chat.session;
    function sec(title, icon, rows, n) {
      return '<section class="ssec"><h4>' + ic(icon) + '<span>' + title + '</span>' + (n != null ? '<em>' + n + '</em>' : '') + '</h4>' + rows + '</section>';
    }
    $('#chatSession').innerHTML =
      '<div class="sgrid">' +
        sec('Environment', 'monitor', s.env.map(function (r) { return '<div class="srow"><span>' + r[0] + '</span><code>' + r[1] + '</code></div>'; }).join('')) +
        sec('Outputs', 'doc', s.outputs.map(function (r) { return '<div class="srow"><span>' + r[0] + '</span><em>' + r[1] + '</em></div>'; }).join(''), s.outputs.length) +
        sec('Subagents', 'spark', s.subagents.map(function (r) { return '<div class="srow"><span>' + r[0] + '</span><span class="spill' + (r[1] === 'running' ? ' spill--run' : '') + '"><i></i>' + r[1] + '</span></div>'; }).join(''), s.subagents.length) +
        sec('Sources', 'link', s.sources.map(function (r) { return '<div class="srow"><span>' + r[0] + '</span><em>' + r[1] + '</em></div>'; }).join(''), s.sources.length) +
        sec('Shared tasks', 'bars', s.tasks.map(function (r) { return '<div class="srow"><span>' + r[0] + '</span><em>' + r[1] + '</em></div>'; }).join(''), s.tasks.length) +
        sec('Computer use', 'monitor', s.computer.map(function (r) { return '<div class="srow"><span>' + r[0] + '</span><em>' + r[1] + '</em></div>'; }).join('')) +
      '</div>' +
      '<p class="snote">' + ic('spark') + '<span>Session panel follows DSH’s Chat aside: Environment, Outputs, Subagents, Sources — scoped to <code>' + d.container + '</code>.</span></p>';
  }

  function applyChatTab() {
    const session = state.chatTab === 'session';
    $('#tabChat').classList.toggle('is-on', !session);
    $('#tabChat').setAttribute('aria-selected', String(!session));
    $('#tabSession').classList.toggle('is-on', session);
    $('#tabSession').setAttribute('aria-selected', String(session));
    $('#chatThread').hidden = session;
    $('#chatSession').hidden = !session;
    if (!session) $('#chatThread').scrollTop = 0;
    else $('#chatSession').scrollTop = 0;
  }
  function setChatTab(tab) {
    state.chatTab = tab === 'session' ? 'session' : 'chat';
    applyChatTab(); save();
  }

  function applyCanvasVisibility() {
    for (const n of [1, 2, 3, 4]) {
      const el = document.getElementById('canvas' + n);
      if (el) el.classList.toggle('is-off', !state.canvases[n]);
    }
    $$('.ckey').forEach(function (k) {
      const n = +k.getAttribute('data-canvas');
      const on = !!state.canvases[n];
      k.classList.toggle('is-on', on);
      k.setAttribute('aria-pressed', String(on));
      k.title = 'Canvas ' + n + ' — ' + CANVAS_TITLE[n] + ' · click or press ' + n + ' to turn ' + (on ? 'off' : 'on');
    });
    const desksOn = state.canvases[2] || state.canvases[4];
    $('#frames').classList.toggle('no-desks', !desksOn);
    $('#stage').classList.toggle('is-empty', !desksOn);
    $('#frames').classList.toggle('no-chat', !state.canvases[3]);
    $('#frames').classList.toggle('no-dock', !state.canvases[1]);
  }

  function renderAll() {
    renderChrome();
    renderDock();
    renderDesktop();
    renderChat();
    renderSession();
    applyChatTab();
    applyCanvasVisibility();
    $$('.modebtn').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-mode') === state.mode); });
  }

  /* ────────────────────────────── toast ────────────────────────────── */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2200);
  }

  /* ────────────────────────────── actions ────────────────────────────── */
  const narrow = () => window.matchMedia('(max-width: 980px)').matches;
  function scrollCanvas(n) {
    if (!narrow()) return;
    const el = document.getElementById('canvas' + n);
    if (el && !el.classList.contains('is-off')) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function pulse(el) {
    if (!el) return;
    el.classList.remove('is-pulse');
    void el.offsetWidth;
    el.classList.add('is-pulse');
    setTimeout(function () { el.classList.remove('is-pulse'); }, 1800);
  }

  function setCanvas(n, on, opts) {
    opts = opts || {};
    state.canvases[n] = !!on;
    applyCanvasVisibility();
    if (n === 4) { renderDesktop(); renderDock(); }
    save();
    if (!opts.silent) toast('Canvas ' + n + ' · ' + CANVAS_TITLE[n] + (on ? ' on' : ' off'));
    if (opts.focusKey) { const k = document.querySelector('.ckey[data-canvas="' + n + '"]'); if (k) k.focus({ preventScroll: true }); }
    if (on && opts.reveal) scrollCanvas(n);
  }
  function toggleCanvas(n, opts) {
    opts = opts || {};
    const next = !state.canvases[n];
    setCanvas(n, next, opts);
    if (next && opts.fromKey) scrollCanvas(n);
  }

  function setDesktop(i) {
    const n = DESKTOPS.length;
    i = ((i % n) + n) % n;
    const changed = i !== state.active;
    state.active = i;
    const input = $('#chatInput'); if (input) input.value = '';
    renderAll(); save();
    if (changed) {
      const d = activeDesktop();
      toast('Desktop ' + (i + 1) + ' · ' + d.name + ' → Canvas 2 · bound to ' + d.container);
      const c2 = document.getElementById('canvas2');
      if (narrow() && state.canvases[2]) c2.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function focusApp(id) {
    const d = activeDesktop();
    if (!state.canvases[2]) setCanvas(2, true, { silent: true });
    const el = document.querySelector('#deskPrimary [data-app="' + id + '"], #deskPrimary [data-surface="' + id + '"]');
    if (el) {
      pulse(el);
      if (narrow()) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const cid = d.apps[id] ? d.apps[id].cid : '';
    toast(APPS[id].name + ' · child container ' + cid + ' of ' + d.container);
  }

  function openApp(id) {
    const d = activeDesktop();
    if (id === 'desktop') {
      if (!state.canvases[2]) setCanvas(2, true, { silent: true });
      scrollCanvas(2);
      toast('Canvas 2 · ' + d.name + ' — Default Desktop');
      return;
    }
    if (id === 'chat') {
      if (!state.canvases[3]) setCanvas(3, true, { silent: true });
      setChatTab('chat'); scrollCanvas(3);
      toast('Canvas 3 · Default Chat — scoped to ' + d.container);
      return;
    }
    if (id === 'settings') {
      toast('Settings · prototype stub — design controls live in the app’s Admin drawer in the real build.');
      return;
    }
    focusApp(id);
  }

  /* ────────────────────────────── events ────────────────────────────── */
  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('button') : null;
    if (!el) return;

    if (el.classList.contains('ckey')) { toggleCanvas(+el.getAttribute('data-canvas'), { fromKey: true }); return; }
    if (el.hasAttribute('data-toggle-canvas')) { toggleCanvas(+el.getAttribute('data-toggle-canvas'), { focusKey: true }); return; }
    if (el.hasAttribute('data-desktop')) { setDesktop(+el.getAttribute('data-desktop')); return; }
    if (el.hasAttribute('data-activate-paired')) { setDesktop(pairedIndex()); return; }
    if (el.hasAttribute('data-open-app')) { openApp(el.getAttribute('data-open-app')); return; }
    if (el.hasAttribute('data-focus-app')) { focusApp(el.getAttribute('data-focus-app')); return; }

    if (el.classList.contains('tile') || el.classList.contains('crow')) {
      const id = el.getAttribute('data-app');
      const d = activeDesktop();
      pulse(el);
      toast(APPS[id].name + ' · child container ' + d.apps[id].cid + ' of ' + d.container);
      return;
    }
    if (el.classList.contains('surface')) {
      const id = el.getAttribute('data-surface');
      const d = activeDesktop();
      if (id === 'chat') { openApp('chat'); return; }
      pulse(el);
      toast(APPS[id].name + ' · ' + d.apps[id].detail + ' · ' + d.apps[id].cid);
      return;
    }
    if (el.classList.contains('ctab')) { setChatTab(el.getAttribute('data-chattab')); return; }
    if (el.classList.contains('modebtn')) {
      state.mode = el.getAttribute('data-mode');
      $$('.modebtn').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      save();
      toast(state.mode === 'player' ? 'Work mode → Player · games first, with the desktop as home.' : 'Work mode → Developer · full desktop tools.');
      return;
    }
    if (el.id === 'ctxCrumb') { setDesktop(state.active + 1); return; }
    if (el.id === 'cmdBtn') { toast('Command palette · prototype stub — try keys 1–4 to toggle canvases and [ ] to switch desktops.'); return; }
    if (el.id === 'avatarBtn') { toast('User · Owner · local profile (synthetic).'); return; }
    if (el.hasAttribute('data-toast')) { toast(el.getAttribute('data-toast')); return; }
  });

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const tag = t && t.tagName ? t.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key >= '1' && e.key <= '4' && e.key.length === 1) {
      e.preventDefault();
      toggleCanvas(Number(e.key), { fromKey: true });
    } else if (e.key === '[') {
      e.preventDefault(); setDesktop(state.active - 1);
    } else if (e.key === ']') {
      e.preventDefault(); setDesktop(state.active + 1);
    }
  });

  /* composer */
  const input = $('#chatInput');
  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 132) + 'px';
  }
  input.addEventListener('input', autoGrow);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#composer').requestSubmit(); }
  });
  $('#composer').addEventListener('submit', function (e) {
    e.preventDefault();
    const v = input.value.trim();
    if (!v) { input.focus(); return; }
    const d = activeDesktop();
    const thread = $('#chatThread');
    thread.insertAdjacentHTML('beforeend', userMsgHtml(esc(v).replace(/\n/g, '<br>'), 'now'));
    thread.insertAdjacentHTML('beforeend',
      '<div class="msg msg--ai">' + aiHeadHtml(d, 'now') +
        '<div class="msg__body"><p>Queued in <code>' + d.container + '</code>. This prototype has no runtime, so this reply is synthetic — in the live app the prompt runs in the ' + d.name + ' desktop’s session and reports back to this canvas.</p>' +
        '<div class="running"><span class="spin" aria-hidden="true"></span><span>Synthetic reply · no live session attached</span></div></div>' +
      '</div>');
    input.value = ''; autoGrow();
    thread.scrollTop = thread.scrollHeight;
    input.focus();
  });

  /* ────────────────────────────── boot ────────────────────────────── */
  function boot() {
    loadStored();
    const u = readURL();
    if (u.active != null) state.active = u.active;
    if (u.canvases) state.canvases = u.canvases;
    if (u.chatTab) state.chatTab = u.chatTab;
    if (u.pair != null) state.pair = u.pair;
    renderAll();
    if (new URLSearchParams(location.search).get('debug') === '1') {
      setTimeout(function () {
        try {
          var r = function (el) { var b = el.getBoundingClientRect(); return [el.id || String(el.className).slice(0, 26), Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
          var out = { iw: window.innerWidth, ih: window.innerHeight, bodySW: document.body.scrollWidth, docSW: document.documentElement.scrollWidth, bodyCW: document.body.clientWidth, els: ['sysbar', 'frames', 'canvas1', 'stage', 'canvas2', 'canvas4', 'canvas3', 'canvasbar', 'deskPrimary', 'deskSecondary'].map(function (id) { var el = document.getElementById(id); return el ? r(el) : [id, 'missing']; }) };
          out.overflowing = Array.from(document.querySelectorAll('*')).map(function (e) { return { e: e, b: e.getBoundingClientRect() }; }).filter(function (x) { return x.b.right > window.innerWidth + 2 && x.b.width > 0; }).slice(0, 24).map(function (x) { return [x.e.tagName, String(x.e.className || '').slice(0, 34), Math.round(x.b.left), Math.round(x.b.right), Math.round(x.b.width)]; });
          var pre = document.createElement('pre'); pre.id = '__debug'; pre.style.cssText = 'position:fixed;left:0;top:0;z-index:999;background:#000;color:#0f0;font:10px monospace;white-space:pre-wrap;max-width:100vw;max-height:100vh;overflow:hidden;margin:0;padding:4px';
          pre.textContent = JSON.stringify(out, null, 1);
          document.body.appendChild(pre);
        } catch (err) { document.title = 'ERR ' + err; }
      }, 120);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
