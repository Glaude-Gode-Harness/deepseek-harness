/* ============================================================================
   AI OS Desktop — desktop-first concept prototype (vanilla JS, no network).
   Everything here is synthetic: workspace names, container ids, chat text,
   reviews and leaderboards are invented. No real user data is included.

   State model
     off[]       canvases switched off by their number (1–4)
     active      desktop shown on Canvas 2 (Screen 1)         1..4
     companion   desktop shown on Canvas 4 (Screen 2)         1..4
     screen      0|1 — which desktop screen is shown when the viewport is
                 too narrow for both screens side by side
     open{}      per-desktop open child-container window (app id or null)
     mode{}      per-desktop Developer | Player mode
     review{}    per-desktop chosen owner option in Watchdog Reviews
     extras{}    in-memory chat messages typed during this visit
   ========================================================================== */
(() => {
'use strict';

/* ------------------------------- data ---------------------------------- */
const STAGES = ['Concept', 'Compose', 'Review', 'Publish'];
const STAGE_DOT = { Publish: '#6ff2c4', Compose: '#ffd166', Review: '#ffc24b' };
const COMMON = ['containers', 'project-manager', 'watchdog', 'chat-browser', 'chat-canvas', 'video-reviewer'];

const APPS = {
  'will-run': {
    name: 'Will Run', icon: 'bolt', tag: 'Courier run · Player Mode', desc: 'Courier run · play & publish', stage: 'Publish',
    tile: ['#ffd166', '#f59e0b'], art: ['#2a1a08', '#7a3f0e', '#d97706'], gold: '#ffcf5c',
    title: { a: 'WILL', b: 'RUN', icon: 'bolt' }, kicker: 'Pure presents · playtest build', tagline: 'Deliver the news. Bank the chaos.',
    board: { title: 'LOCAL LEGENDS', sub: 'top runs on this desktop', rows: [['COURIER 01', '0 signs', '$17,642'], ['COURIER 02', '0 signs', '$17,642'], ['COURIER 03', '0 signs', '$17,642'], ['COURIER 04', '0 signs', '$17,632'], ['COURIER 05', '0 signs', '$17,632']], stats: [['24', 'runs'], ['0', 'best signs']] }
  },
  'just-kidding': {
    name: 'Just Kidding', icon: 'cards', tag: 'Party bluff · offer draft', desc: 'Party bluff · offer draft', stage: 'Compose',
    tile: ['#e9b8ff', '#c05cf0'], art: ['#1d1233', '#4c1d95', '#9d2bc0'], gold: '#f3b8ff',
    title: { a: 'JUST', b: 'KIDDING' }, kicker: 'Pure presents · offer draft', tagline: 'Bluff, bid, and keep a straight face.',
    board: { title: 'TABLE LEADERS', sub: 'best bluffs this week', rows: [['PLAYER 01', '2 wins', '1,240'], ['PLAYER 02', '2 wins', '1,180'], ['PLAYER 03', '1 win', '980'], ['PLAYER 04', '1 win', '940'], ['PLAYER 05', '0 wins', '860']], stats: [['5', 'tables'], ['1', 'draft']] }
  },
  'client-portal': {
    name: 'Client Portal', icon: 'briefcase', tag: 'Onboarding & requests · Review', desc: 'Onboarding & client requests', stage: 'Review',
    tile: ['#a8dcff', '#3b82f6'], art: ['#0b1e33', '#124a72', '#2b8fc7'], gold: '#ffe08a'
  },
  'proposal-studio': {
    name: 'Proposal Studio', icon: 'doc', tag: 'Offers, scopes & drafts · Compose', desc: 'Offers, scopes & drafts', stage: 'Compose',
    tile: ['#c3c8ff', '#6d6ff5'], art: ['#191333', '#3b2a7a', '#6d4fd6'], gold: '#ffe08a'
  },
  'portfolio': {
    name: 'Portfolio', icon: 'monitor', tag: 'Public site & case links · Publish', desc: 'Public site & case links', stage: 'Publish',
    tile: ['#9bf5df', '#14b8a6'], art: ['#062a2a', '#0f4f4f', '#1d8f7a'], gold: '#ffe08a'
  },
  'case-studies': {
    name: 'Case Studies', icon: 'layers', tag: 'Proof & outcomes · Compose', desc: 'Proof, outcomes & write-ups', stage: 'Compose',
    tile: ['#ffe0a3', '#e2a336'], art: ['#221a0a', '#5c3d0e', '#b07a1a'], gold: '#ffe08a'
  },
  'containers': { name: 'Containers', icon: 'cube', tag: 'Super + child containers', desc: 'Super + child containers', tile: ['#7df3cc', '#14b8a6'] },
  'project-manager': { name: 'Project Manager', icon: 'board', tag: 'Board · child containers by stage', desc: 'Board, tasks & stages', tile: ['#a9ccff', '#4f7cff'] },
  'watchdog': { name: 'Watchdog Reviews', icon: 'shield', tag: 'Content-first review gate', desc: 'Review gate · 1 blocked', tile: ['#ffd88a', '#f08a24'] },
  'chat-browser': { name: 'Chat + Browser', icon: 'browser', tag: 'Browse with the agent', desc: 'Browse with the agent', tile: ['#a5e3ff', '#3b82f6'] },
  'chat-canvas': { name: 'Chat + Canvas', icon: 'pen', tag: 'Notes & editable canvas', desc: 'Notes & editable canvas', tile: ['#d3c4ff', '#8b6bf5'] },
  'video-reviewer': { name: 'Video Reviewer', icon: 'film', tag: 'Recordings & contact sheets', desc: 'Recordings & contact sheets', tile: ['#ffb4bd', '#ef5a6a'] },
  'deliverables': { name: 'Deliverables', icon: 'tray', tag: 'Changed files & delivery cards', desc: 'Changed files & deliveries', tile: ['#9bf5df', '#22b8a0'] },
  'memory': { name: 'Memory', icon: 'chip', tag: 'Decisions, constraints & knowledge', desc: 'Decisions & knowledge', tile: ['#ffd88a', '#e2a336'] }
};

const PREVIEWS = {
  'client-portal': {
    metrics: [['Clients', '3'], ['Open requests', '2'], ['Stage', 'Review']],
    rows: [['Northwind onboarding', 'client-portal/onboarding · child container', 'in review', 'warn'], ['Harbor proposal', 'client-portal/harbor · draft', 'draft', ''], ['Feedback digest', 'client-portal/feedback · 4 notes', 'captured', 'ok']]
  },
  'proposal-studio': {
    metrics: [['Drafts', '2'], ['Tiers', '3'], ['Stage', 'Compose']],
    rows: [['Friday offer', 'proposal-studio/offer · pricing claims open', 'in compose', 'warn'], ['Scope options', 'proposal-studio/scope · 3 tiers', 'draft', ''], ['Terms appendix', 'proposal-studio/terms · unchanged', 'ready', 'ok']]
  },
  'portfolio': {
    metrics: [['Pages', '4'], ['Checks left', '2'], ['Stage', 'Publish']],
    rows: [['Home — hero updated', 'portfolio/home · child container', 'live', 'ok'], ['Case studies — 2 of 3', 'portfolio/cases · draft', 'draft', ''], ['Contact form', 'portfolio/contact · check pending', 'pending', 'warn']]
  },
  'case-studies': {
    metrics: [['Drafts', '2'], ['Sources', '3'], ['Stage', 'Compose']],
    rows: [['Courier splash — draft', 'case-studies/courier · 420 words', 'draft', ''], ['Client portal — outline', 'case-studies/portal · 6 sections', 'outline', ''], ['Outcome metrics', 'case-studies/metrics · 3 sources', 'sourced', 'ok']]
  },
  'chat-browser': {
    browser: 'local://{ws}/preview',
    metrics: [['Pages', '2'], ['Captures', '1'], ['Session', 'Browser 01']],
    rows: [['Release notes — current build', '{ws}/release · captured', 'captured', 'ok'], ['Preview page', '{ws}/preview · open', 'open', ''], ['Docs snapshot', '{ws}/docs · queued', 'queued', '']]
  },
  'chat-canvas': {
    mini: ['workspace-notes.md', 'checklist.md', 'scratch.json'],
    metrics: [['Buffers', '2'], ['Blocks', '14'], ['Saved', 'now']],
    rows: [['workspace-notes.md', '12 blocks · editable · preview', 'saved', 'ok'], ['checklist.md', '6 checks · editable', 'saved', 'ok'], ['scratch.json', 'read-only preview', 'locked', '']]
  },
  'video-reviewer': {
    metrics: [['Recordings', '3'], ['Ready', '1'], ['Pending', '1']],
    rows: [['walkthrough-01.mp4', '00:42 · contact sheet ready', 'ready', 'ok'], ['flow-review-02.mp4', '01:10 · awaiting review', 'pending', 'warn'], ['kickoff-recording.mp4', '03:26 · archived', 'archived', '']]
  },
  'deliverables': {
    metrics: [['Changed files', '11'], ['Delivery cards', '4'], ['Open items', '1']],
    rows: [['Changed files — 11 files', '+453 / −107 · evidence linked', 'delivered', 'ok'], ['Delivery cards — 4', 'each tied to a child container', 'delivered', 'ok'], ['Review packet', 'blocked by 1 open item', 'blocked', 'warn']]
  },
  'memory': {
    metrics: [['Decisions', '6'], ['Constraints', '4'], ['Open questions', '1']],
    rows: [['Decision — pin a build to a stage before publish', 'owner-approved · synthetic record', 'recorded', 'ok'], ['Constraint — no public publish without owner approval', 'scope · containers', 'active', 'ok'], ['Open question — pricing claim source', 'watchdog · review gate', 'open', 'warn']]
  }
};

const DESKTOPS = {
  1: {
    name: 'Personal', container: 'cnt_personal_4c1a', color: '#3fe6ab', color2: '#1fc9bd', glyph: 'home', tagline: 'Everyday builds, games & notes',
    featured: ['will-run', 'just-kidding'], apps: COMMON, flagship: 'will-run', stage: 3, pipeState: 'Live',
    board: {
      'Backlog': [{ t: 'Playtest checklist for the courier splash', app: 'will-run', tag: 'Publish' }, { t: 'Weekend notes — capture ideas', app: 'chat-canvas', tag: 'Idea' }],
      'In progress': [{ t: 'Leaderboard seed data', app: 'will-run', tag: 'Child task' }, { t: 'Splash copy pass', app: 'just-kidding', tag: 'Compose' }],
      'Review': [{ t: 'Courier splash build', app: 'will-run', tag: 'Blocked', review: true }]
    },
    review: {
      title: 'Review · courier splash build', meta: 'target ' + 'cnt_willrun' + ' · review gate · completed work · owner decision',
      blocker: 'The pricing claim on the offer card has no cited source. The review gate cannot pass until a source is attached or an owner waiver is recorded.',
      reasoning: 'This is a real blocker: the gate is the independent authority for completed work. While the claim is unsourced, a fresh pass would either be refused or would contradict the ledger. The recommended path keeps the evidence chain intact; a waiver is legitimate owner authority, but it must be recorded as a decision rather than applied by an agent.',
      options: [
        { t: 'Attach a source', rec: true, s: 'Link the claim to a workspace source and re-run the review gate.' },
        { t: 'Record an owner waiver', s: 'Note the waiver against the build and re-review with the exception recorded.' },
        { t: 'Defer — keep the build in Compose', s: 'Costs no risk and makes no false claim, but the gate stays blocked.' }
      ]
    }
  },
  2: {
    name: 'Business', container: 'cnt_business_9d2e', color: '#f7ad31', color2: '#ff8a3d', glyph: 'briefcase', tagline: 'Offers, pipeline & operations',
    featured: ['just-kidding', 'will-run'], apps: COMMON, flagship: 'just-kidding', stage: 1, pipeState: 'In compose',
    board: {
      'Backlog': [{ t: 'Pricing claims source list', app: 'just-kidding', tag: 'Compose' }, { t: 'Offer landing copy', app: 'chat-canvas', tag: 'Idea' }],
      'In progress': [{ t: 'Friday offer — draft', app: 'just-kidding', tag: 'Compose' }, { t: 'Scope options review', app: 'project-manager', tag: 'Child task' }],
      'Review': [{ t: 'Pricing claims on the offer', app: 'just-kidding', tag: 'Blocked', review: true }]
    },
    review: {
      title: 'Review · Friday offer — pricing claims', meta: 'target cnt_justkidd · review gate · completed work · owner decision',
      blocker: 'Two pricing claims on the Friday offer have no cited source. The review gate cannot pass until a source is attached or an owner waiver is recorded.',
      reasoning: 'The offer is ready to publish except for the two unsourced claims. Publishing with them would put an unverifiable number in front of a customer; the gate is right to block. Attaching sources is the clean fix and is what I recommend; a recorded waiver is acceptable only if the owner accepts the risk explicitly.',
      options: [
        { t: 'Attach sources to both claims', rec: true, s: 'Link each claim to a workspace source and re-run the review gate.' },
        { t: 'Record an owner waiver', s: 'Accept the risk explicitly and re-review with the exception recorded.' },
        { t: 'Defer — keep the offer in Compose', s: 'Nothing is published; the offer stays a draft until you decide.' }
      ]
    }
  },
  3: {
    name: 'Clients', container: 'cnt_clients_2b7c', color: '#6aa9ff', color2: '#4f7cff', glyph: 'users', tagline: 'Portals, proposals & client work',
    featured: ['client-portal', 'proposal-studio'], apps: COMMON, flagship: 'client-portal', stage: 2, pipeState: 'In review',
    board: {
      'Backlog': [{ t: 'Onboarding checklist copy', app: 'client-portal', tag: 'Review' }, { t: 'Feedback digest for Northwind', app: 'chat-browser', tag: 'Child task' }],
      'In progress': [{ t: 'Client portal — onboarding flow', app: 'client-portal', tag: 'Review' }, { t: 'Harbor proposal — scope', app: 'proposal-studio', tag: 'Compose' }],
      'Review': [{ t: 'Harbor proposal — offer terms', app: 'proposal-studio', tag: 'Blocked', review: true }]
    },
    review: {
      title: 'Review · client portal — onboarding flow', meta: 'target cnt_clientpo · review gate · completed work · owner decision',
      blocker: 'The onboarding flow references a plan tier that does not match the current offer sheet. The gate cannot pass until the copy is corrected or the mismatch is waived.',
      reasoning: 'A client reading the portal would see a tier name the offer sheet no longer uses. That is a correctness problem, not a style preference. Aligning the copy is a small fix and keeps the review clean; deferring leaves the portal in review without losing any work.',
      options: [
        { t: 'Align the plan tier copy', rec: true, s: 'Update the onboarding copy to the current tier names and re-run the gate.' },
        { t: 'Record an owner waiver', s: 'Keep the copy as-is and record the exception against the build.' },
        { t: 'Defer — keep the portal in Review', s: 'No change is published; the build waits for your decision.' }
      ]
    }
  },
  4: {
    name: 'Job', container: 'cnt_job_5e8a', color: '#b79cff', color2: '#8f6bf5', glyph: 'badge', tagline: 'Portfolio, case studies & search',
    featured: ['portfolio', 'case-studies'], apps: COMMON, flagship: 'portfolio', stage: 3, pipeState: 'Live',
    board: {
      'Backlog': [{ t: 'Case study — courier splash', app: 'case-studies', tag: 'Compose' }, { t: 'Contact form destination check', app: 'portfolio', tag: 'Publish' }],
      'In progress': [{ t: 'Portfolio — hero update', app: 'portfolio', tag: 'Publish' }, { t: 'Case studies — 2 of 3', app: 'case-studies', tag: 'Compose' }],
      'Review': [{ t: 'Portfolio — publish check', app: 'portfolio', tag: 'Blocked', review: true }]
    },
    review: {
      title: 'Review · portfolio — publish check', meta: 'target cnt_portfoli · review gate · completed work · owner decision',
      blocker: 'The contact form posts to an unverified destination and the second case study is still a draft. The gate cannot pass until both are resolved or explicitly waived.',
      reasoning: 'A live portfolio that silently drops enquiries is worse than one that is late. Verifying the destination is a one-step fix; the case study can be finished or the publish can be scoped to the pages that are ready. I recommend verifying the form and re-running the gate.',
      options: [
        { t: 'Verify the form destination', rec: true, s: 'Confirm the endpoint receives test submissions, then re-run the gate.' },
        { t: 'Record an owner waiver', s: 'Publish with the draft case study and the unverified form, recorded explicitly.' },
        { t: 'Defer — keep the portfolio in Publish check', s: 'Nothing goes live until the checks are resolved.' }
      ]
    }
  }
};

Object.entries(DESKTOPS).forEach(([id, d]) => { d.id = +id; });

const CHAT = {
  1: [
    { role: 'user', text: 'Open Will Run and stage the courier splash for Friday’s playtest.' },
    { role: 'assistant', text: 'Will Run is open on the Personal desktop in Player Mode. I pinned the splash build to Publish and queued the playtest checklist for the child container.', card: { app: 'will-run', rows: [['courier-splash.stage', 'ready', 1], ['playtest-checklist.md', '6 checks', 0], ['leaderboard-seed.json', '24 runs', 0]] } },
    { role: 'user', text: 'Keep Just Kidding on Compose until the review is clean.' },
    { role: 'assistant', text: 'Noted — Just Kidding stays in Compose. Watchdog Reviews has one open item waiting on screen two.' }
  ],
  2: [
    { role: 'user', text: 'Draft the Friday offer in the Business workspace and keep it in Compose.' },
    { role: 'assistant', text: 'Draft saved to Just Kidding in Compose. Publish stays locked until Watchdog Reviews clears the pricing claims.', card: { app: 'just-kidding', rows: [['offer-draft.md', 'ready', 1], ['pricing-claims.md', 'needs source', 0], ['scope-options.md', '3 tiers', 0]] } },
    { role: 'user', text: 'What’s blocking publish?' },
    { role: 'assistant', text: 'One review item: two pricing claims need a source. Open Watchdog Reviews to attach a source, record a waiver, or defer.' }
  ],
  3: [
    { role: 'user', text: 'Where does the Client Portal build stand?' },
    { role: 'assistant', text: 'Client Portal is in Review. The onboarding flow is complete; one review item is open, and I’ve pinned the build notes to the client container.', card: { app: 'client-portal', rows: [['onboarding-flow.md', 'in review', 0], ['harbor-proposal.md', 'draft', 0], ['build-notes.md', 'pinned', 1]] } },
    { role: 'user', text: 'Move it back to Compose if the review finds anything.' },
    { role: 'assistant', text: 'It stays in Review until the open item is resolved. Nothing publishes without your approval.' }
  ],
  4: [
    { role: 'user', text: 'Check the Portfolio build and list what’s left before publish.' },
    { role: 'assistant', text: 'Portfolio is at Publish with two checks left: the contact form destination and the second case study. Both are queued as child tasks.', card: { app: 'portfolio', rows: [['contact-form.check', 'pending', 0], ['case-studies.md', '2 of 3', 0], ['publish-checklist.md', '4 checks', 1]] } },
    { role: 'user', text: 'Post the review link here when it’s ready.' },
    { role: 'assistant', text: 'Queued. I’ll drop the Watchdog Reviews link here as soon as the gate signs off.' }
  ]
};

const MENU_ITEMS = [
  { id: 'desktop', label: 'Desktop', icon: 'monitor', action: 'desktop' },
  { id: 'containers', label: 'Containers', icon: 'cube' },
  { id: 'project-manager', label: 'Project Manager', icon: 'board' },
  { id: 'watchdog', label: 'Watchdog Reviews', icon: 'shield', meta: '1' },
  { id: 'chat-browser', label: 'Chat + Browser', icon: 'browser' },
  { id: 'chat-canvas', label: 'Chat + Canvas', icon: 'pen' },
  { id: 'video-reviewer', label: 'Video Reviewer', icon: 'film' },
  { id: 'deliverables', label: 'Deliverables', icon: 'tray' },
  { id: 'memory', label: 'Memory', icon: 'chip' }
];
const SESSIONS = [
  { title: 'Courier splash playtest', time: '2m ago' },
  { title: 'Offer draft — Friday', time: '18m ago' },
  { title: 'Review: client portal', time: '1h ago' }
];
const SUGGESTIONS = ['Summarize', 'Review status', 'Compose status'];

/* decorative vector art for featured child containers (no external assets) */
const ART = {
  'will-run': `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="332" cy="44" r="58" fill="rgba(255,255,255,.13)"/><circle cx="332" cy="44" r="34" fill="rgba(255,226,140,.34)"/>
    <path d="M-10 206 C 110 150, 220 220, 416 126" stroke="rgba(12,8,4,.55)" stroke-width="34" fill="none"/>
    <path d="M-10 206 C 110 150, 220 220, 416 126" stroke="rgba(255,228,160,.8)" stroke-width="2.6" stroke-dasharray="15 14" fill="none"/>
    <path d="M262 118 l-30 56 h27 l-10 48 48 -66 h-29 l13 -38z" fill="rgba(255,238,176,.92)" transform="rotate(9 272 170)"/>
    <path d="M64 40 l4 12 12 4 -12 4 -4 12 -4 -12 -12 -4 12 -4z" fill="rgba(255,255,255,.34)"/>
    <path d="M124 96 l2.4 7 7 2.4 -7 2.4 -2.4 7 -2.4 -7 -7 -2.4 7 -2.4z" fill="rgba(255,255,255,.22)"/>
    <path d="M20 128 h64 M20 140 h38" stroke="rgba(255,255,255,.2)" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  'just-kidding': `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="84" cy="44" r="74" fill="rgba(255,255,255,.10)"/>
    <g transform="rotate(-15 282 140)"><rect x="236" y="88" width="76" height="106" rx="13" fill="rgba(20,10,40,.4)" stroke="rgba(255,255,255,.42)" stroke-width="2"/><text x="274" y="160" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-weight="800" font-size="50" fill="rgba(255,255,255,.88)">?</text></g>
    <g transform="rotate(10 330 140)"><rect x="302" y="70" width="72" height="102" rx="13" fill="rgba(20,10,40,.55)" stroke="rgba(255,255,255,.46)" stroke-width="2"/><circle cx="338" cy="106" r="7" fill="rgba(255,255,255,.85)"/><circle cx="338" cy="132" r="7" fill="rgba(255,255,255,.85)"/><circle cx="326" cy="119" r="7" fill="rgba(255,255,255,.55)"/><circle cx="350" cy="119" r="7" fill="rgba(255,255,255,.55)"/></g>
    <path d="M60 186 q28 -26 56 0 t56 0 t56 0" stroke="rgba(255,255,255,.24)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M62 46 l3.4 10 10 3.4 -10 3.4 -3.4 10 -3.4 -10 -10 -3.4 10 -3.4z" fill="rgba(255,255,255,.3)"/>
  </svg>`,
  'client-portal': `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="336" cy="40" r="60" fill="rgba(255,255,255,.10)"/>
    <g transform="rotate(-5 286 128)"><rect x="212" y="62" width="154" height="114" rx="13" fill="rgba(5,15,28,.52)" stroke="rgba(255,255,255,.44)" stroke-width="2"/><path d="M212 76a13 13 0 0 1 13-14h128a13 13 0 0 1 13 14v12H212z" fill="rgba(255,255,255,.14)"/><circle cx="228" cy="75" r="3.5" fill="rgba(255,255,255,.72)"/><circle cx="240" cy="75" r="3.5" fill="rgba(255,255,255,.5)"/><rect x="228" y="100" width="62" height="9" rx="4.5" fill="rgba(255,255,255,.68)"/><rect x="228" y="118" width="114" height="6" rx="3" fill="rgba(255,255,255,.3)"/><rect x="228" y="131" width="94" height="6" rx="3" fill="rgba(255,255,255,.23)"/><rect x="228" y="149" width="46" height="17" rx="8.5" fill="rgba(255,255,255,.58)"/></g>
    <path d="M44 178 q26 -32 52 0 t52 0" stroke="rgba(255,255,255,.2)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="82" cy="62" r="20" fill="rgba(255,255,255,.14)"/>
  </svg>`,
  'proposal-studio': `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="70" cy="48" r="60" fill="rgba(255,255,255,.09)"/>
    <g transform="rotate(6 300 128)"><rect x="242" y="48" width="120" height="150" rx="13" fill="rgba(13,9,38,.55)" stroke="rgba(255,255,255,.44)" stroke-width="2"/><rect x="261" y="72" width="58" height="10" rx="5" fill="rgba(255,255,255,.74)"/><rect x="261" y="96" width="84" height="6" rx="3" fill="rgba(255,255,255,.3)"/><rect x="261" y="110" width="70" height="6" rx="3" fill="rgba(255,255,255,.24)"/><rect x="261" y="124" width="80" height="6" rx="3" fill="rgba(255,255,255,.24)"/><rect x="261" y="150" width="42" height="26" rx="7" fill="rgba(255,255,255,.17)"/><rect x="310" y="150" width="40" height="26" rx="7" fill="rgba(255,255,255,.1)"/></g>
    <path d="M52 176 l36 -38 24 24 34 -44" stroke="rgba(255,255,255,.36)" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="146" cy="118" r="4.5" fill="rgba(255,255,255,.6)"/>
  </svg>`,
  'portfolio': `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="334" cy="42" r="60" fill="rgba(255,255,255,.10)"/>
    <rect x="212" y="64" width="158" height="108" rx="13" fill="rgba(4,22,22,.56)" stroke="rgba(255,255,255,.46)" stroke-width="2"/>
    <rect x="226" y="80" width="60" height="38" rx="7" fill="rgba(255,255,255,.22)"/><rect x="294" y="80" width="64" height="9" rx="4.5" fill="rgba(255,255,255,.72)"/><rect x="294" y="97" width="50" height="6" rx="3" fill="rgba(255,255,255,.32)"/><rect x="294" y="109" width="58" height="6" rx="3" fill="rgba(255,255,255,.24)"/>
    <rect x="226" y="130" width="130" height="26" rx="7" fill="rgba(255,255,255,.12)"/><rect x="258" y="172" width="68" height="8" rx="4" fill="rgba(255,255,255,.34)"/><rect x="278" y="181" width="28" height="6" rx="3" fill="rgba(255,255,255,.2)"/>
    <path d="M40 180 q26 -34 52 0 t52 0" stroke="rgba(255,255,255,.22)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="74" cy="60" r="22" fill="rgba(255,255,255,.13)"/>
  </svg>`,
  'case-studies': `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="338" cy="40" r="56" fill="rgba(255,255,255,.10)"/>
    <g transform="rotate(-7 288 130)"><rect x="222" y="70" width="112" height="144" rx="12" fill="rgba(24,16,4,.42)" stroke="rgba(255,255,255,.34)" stroke-width="2"/></g>
    <g transform="rotate(4 300 130)"><rect x="242" y="56" width="114" height="146" rx="12" fill="rgba(24,16,4,.62)" stroke="rgba(255,255,255,.48)" stroke-width="2"/><rect x="259" y="78" width="56" height="10" rx="5" fill="rgba(255,255,255,.76)"/><rect x="259" y="100" width="82" height="6" rx="3" fill="rgba(255,255,255,.3)"/><rect x="259" y="114" width="66" height="6" rx="3" fill="rgba(255,255,255,.24)"/><rect x="259" y="128" width="76" height="6" rx="3" fill="rgba(255,255,255,.24)"/><rect x="259" y="150" width="82" height="32" rx="7" fill="rgba(255,255,255,.13)"/></g>
    <path d="M46 174 l30 -30 20 18 28 -34" stroke="rgba(255,255,255,.3)" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
};

/* ------------------------------- helpers -------------------------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (name, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const cid = (deskId, appId) => {
  let h = 0;
  const s = deskId + ':' + appId;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return 'cnt_' + appId.replace(/[^a-z0-9]/g, '').slice(0, 8) + '_' + h.toString(16).padStart(4, '0').slice(-4);
};
const slug = (s) => s.toLowerCase();
const nextDesk = (id) => (id % 4) + 1;
const bp = () => ({ wide: window.innerWidth >= 1400, narrow: window.innerWidth <= 900 });

/* ------------------------------- state ---------------------------------- */
const KEY = 'aios.desktop.prototype.v1';
let state = null;
let savedOnce = false;
let toastTimer = null;
let replyTimer = null;

function defaultState() {
  const narrow = window.innerWidth <= 900;
  return {
    off: narrow ? [3, 4] : [],
    active: 1, companion: 2, screen: 0,
    open: { 1: null, 2: null, 3: null, 4: null },
    mode: { 1: 'player', 2: 'developer', 3: 'developer', 4: 'developer' },
    review: {}, extras: {}
  };
}
function loadState() {
  let s = defaultState();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      s = { ...s, ...p, open: { ...s.open, ...(p.open || {}) }, mode: { ...s.mode, ...(p.mode || {}) }, review: { ...(p.review || {}) }, off: Array.isArray(p.off) ? p.off.filter((n) => n >= 1 && n <= 4) : s.off };
      savedOnce = true;
    }
  } catch (e) { /* file:// or private mode: run without persistence */ }
  applyURL(s);
  return s;
}
function applyURL(s) {
  const q = new URLSearchParams(location.search);
  if (q.has('canvas')) {
    const c = q.get('canvas');
    if (c === 'chat') s.off = [1, 2, 4];
    else if (c === 'desktop') s.off = [1, 3, 4];
    else if (c === 'all') s.off = [];
  }
  if (q.has('off')) {
    const v = (q.get('off') || '').trim();
    s.off = (v === '' || v === 'none') ? [] : v.split(',').map(Number).filter((n) => n >= 1 && n <= 4);
  }
  if (q.has('desktop')) { const n = +q.get('desktop'); if (DESKTOPS[n]) s.active = n; }
  if (q.has('side')) { const n = +q.get('side'); if (DESKTOPS[n]) s.companion = n; }
  if (q.has('screen')) s.screen = q.get('screen') === 'side' ? 1 : 0;
  if (s.active === s.companion) s.companion = nextDesk(s.active);
  if (q.has('app')) { const a = q.get('app'); if (APPS[a]) s.open[s.active] = a; }
  if (q.has('sideapp')) { const a = q.get('sideapp'); if (APPS[a]) s.open[s.companion] = a; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ off: state.off, active: state.active, companion: state.companion, screen: state.screen, open: state.open, mode: state.mode, review: state.review })); savedOnce = true; } catch (e) { /* ignore */ }
}
const onCanvas = (id) => !state.off.includes(id);
function visibleDeskId() {
  const { wide } = bp();
  if (!wide && onCanvas(2) && onCanvas(4)) return state.screen === 1 ? state.companion : state.active;
  if (onCanvas(2)) return state.active;
  if (onCanvas(4)) return state.companion;
  return state.active;
}
const visibleDesk = () => DESKTOPS[visibleDeskId()];

/* ------------------------------- toast ---------------------------------- */
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
}

/* ------------------------------- menu ----------------------------------- */
function renderMenu() {
  const d = DESKTOPS[state.active];
  const openId = state.open[state.active];
  $('#menuNav').innerHTML = MENU_ITEMS.map((m) => {
    const active = m.action === 'desktop' ? !openId : openId === m.id;
    const attrs = m.action === 'desktop' ? `data-menu-action="desktop"` : `data-open-app="${m.id}"`;
    return `<button type="button" class="m-item${active ? ' is-active' : ''}" ${attrs} title="${m.label}" aria-current="${active ? 'page' : 'false'}">
      <span class="m-ic">${ic(m.icon)}</span><span class="m-txt">${m.label}</span>${m.meta ? `<span class="m-meta">${m.meta}</span>` : ''}
    </button>`;
  }).join('');

  $('#menuWorkspaces').innerHTML = Object.entries(DESKTOPS).map(([id, x]) => {
    const isOn = +id === state.active;
    return `<button type="button" class="ws-row${isOn ? ' is-on' : ''}" data-ws="${id}" data-target="main" data-open="${state.open[id] ? 1 : 0}" style="--tw:${x.color}" title="${x.name} — super container ${x.container}">
      <span class="ws-dot"></span><span class="ws-txt"><strong>${x.name}</strong><small>${x.container}</small></span><span class="ws-flag" aria-hidden="true"></span>
    </button>`;
  }).join('');

  $('#menuSessions').innerHTML = SESSIONS.map((s) => `<button type="button" class="sess-row" data-menu-action="chat" title="Open this session in Canvas 3 — Default – Chat">
      ${ic('chat')}<span class="sess-txt"><strong>${s.title}</strong><small>${s.time} · synthetic</small></span>
    </button>`).join('');
  // keep the "New session" affordance honest in the dock
  const newBtn = $('.new-session');
  if (newBtn) newBtn.title = `Start a fresh ${d.name} chat and open Canvas 3`;
}

/* ---------------------------- desktop render ---------------------------- */
function stageBadge(stage) {
  return `<span class="stage-badge"><i style="--sd:${STAGE_DOT[stage] || '#ffd166'}"></i>${stage}</span>`;
}
function featCard(d, id) {
  const a = APPS[id];
  return `<button type="button" class="feat" data-app="${id}" style="--a1:${a.art[0]};--a2:${a.art[1]};--a3:${a.art[2]}" aria-label="Open ${a.name} — child container of ${d.name}">
    <span class="feat-art" aria-hidden="true">${ART[id] || ''}</span>
    <span class="feat-top"><span class="tile-ic">${ic(a.icon)}</span>${a.stage ? stageBadge(a.stage) : ''}</span>
    <span class="feat-copy"><span class="feat-title">${a.name}</span><span class="feat-tag">${a.tag}</span></span>
    <span class="feat-foot"><span>Open child container</span>${ic('arrow')}</span>
  </button>`;
}
function appTile(d, id) {
  const a = APPS[id];
  return `<button type="button" class="app-tile" data-app="${id}" style="--a1:${a.tile[0]};--a2:${a.tile[1]}" aria-label="Open ${a.name} — child container of ${d.name}">
    <span class="tile-top"><span class="tile-ic">${ic(a.icon)}</span><span class="tile-open">${ic('external')}</span></span>
    <strong>${a.name}</strong><span class="app-desc">${a.desc}</span>
    <span class="app-aff"><i></i>child of <b>${d.name}</b></span>
  </button>`;
}
function pipeline(d) {
  const f = APPS[d.flagship];
  const steps = STAGES.map((s, i) => {
    const cls = i < d.stage ? 'done' : (i === d.stage ? 'current' : '');
    return `<li class="${cls}"${i === d.stage ? ' aria-current="step"' : ''}><span class="node">${i < d.stage ? ic('check') : ''}</span>${s}</li>`;
  }).join('');
  return `<div class="pipeline" title="Concept → publish pipeline for the flagship child container of ${d.name}">
    <div class="pipe-id"><span class="pipe-glyph" style="--g1:${f.tile[0]};--g2:${f.tile[1]}">${ic(f.icon)}</span><div><strong>${f.name}</strong><span>flagship build · concept → publish</span></div></div>
    <ol class="pipe-stages" aria-label="Concept to publish pipeline">${steps}</ol>
    <span class="pipe-state"><i></i>${d.pipeState}</span>
  </div>`;
}
function renderHome(d) {
  return `<div class="desk-home">
    ${pipeline(d)}
    <div class="featured" aria-label="Featured child containers">${d.featured.map((id) => featCard(d, id)).join('')}</div>
    <div class="sec-head"><h3>Child containers</h3><span>${d.apps.length} apps · of ${d.name}</span></div>
    <div class="apps">${d.apps.map((id) => appTile(d, id)).join('')}</div>
    <p class="desk-note">${ic('cube')}<span><strong>${d.name}</strong> is the super container on this desktop · every app opens as its own child container window</span></p>
  </div>`;
}

/* ---------------------------- child windows ----------------------------- */
function winHead(d, a, id) {
  return `<header class="win-head">
    <div class="win-id"><span class="tile-ic" style="--a1:${a.tile[0]};--a2:${a.tile[1]}">${ic(a.icon)}</span>
      <div class="win-txt"><div class="win-title"><h3>${a.name}</h3>${a.stage ? `<span class="badge stage">${a.stage}</span>` : ''}</div>
        <p><span class="child-aff">↳ child container</span><code>${cid(d.id, id)}</code><span>of ${d.name}</span></p></div></div>
    <div class="win-actions"><button type="button" class="btn-ghost" data-act="home" title="Back to the desktop home (Esc)">${ic('monitor')}Desktop</button><button type="button" class="icon-btn" data-act="home" aria-label="Close window" title="Close window (Esc)">${ic('close')}</button></div>
  </header>`;
}
function winGame(d, a, id) {
  const b = a.board;
  const title = `<span>${a.title.a}</span>${a.title.icon ? `<svg class="gw-bolt" aria-hidden="true"><use href="#i-${a.title.icon}"/></svg>` : ''}<span>${a.title.b}</span>`;
  const rows = b.rows.map((r, i) => `<li><span class="rank">${String(i + 1).padStart(2, '0')}</span><span class="nm"><strong>${r[0]}</strong><small>${r[1]}</small></span><b>${r[2]}</b></li>`).join('');
  return `<div class="game-win" style="--a1:${a.art[0]};--a2:${a.art[1]};--a3:${a.art[2]};--gold:${a.gold}">
    <div class="game-art" aria-hidden="true">${ART[id] || ''}</div>
    <div class="gw-copy">
      <div class="gw-kicker"><i></i>${a.kicker}</div>
      <h2 class="gw-title">${title}</h2>
      <p class="gw-tag">${a.tagline}</p>
      <div class="gw-actions"><span class="btn-gold" title="Game runtime is not part of this static prototype">${ic('play')}Play game</span><span class="btn-outline" title="Illustrative only in this static prototype">Watch demo</span></div>
      <p class="gw-meta"><span>child container</span><code>${cid(d.id, id)}</code><span>· ${a.stage} stage</span><span>· Player Mode</span></p>
    </div>
    <aside class="gw-board" aria-label="Synthetic leaderboard"><div class="gwb-head"><span>${b.title}</span><small>${b.sub}</small></div><ol class="gwb-list">${rows}</ol><div class="gwb-stats">${b.stats.map((s) => `<div><strong>${s[0]}</strong><span>${s[1]}</span></div>`).join('')}</div></aside>
  </div>`;
}
function winContainers(d) {
  const kids = [...d.featured, ...d.apps].map((id) => {
    const a = APPS[id];
    const badge = a.stage ? `<span class="badge stage">${a.stage}</span>` : '<span class="badge muted">workspace</span>';
    return `<div class="crow crow-child"><span class="tile-ic xs" style="--a1:${a.tile[0]};--a2:${a.tile[1]}">${ic(a.icon)}</span><div class="cr-txt"><strong>${a.name}</strong><small>${a.stage ? 'Content child' : 'Support child'} · <code>${cid(d.id, id)}</code></small></div>${badge}<span class="cr-meta">active</span></div>`;
  }).join('');
  return `<div class="win-pane">
    <div class="pane-head"><div><h3>Containers</h3><p>One super container per desktop, one child container per app — shown for <strong>${d.name}</strong>.</p></div><span class="badge ok"><i></i>all active</span></div>
    <div class="ctree">
      <div class="crow crow-super"><span class="tile-ic sm" style="--a1:${d.color};--a2:${d.color2}">${ic('cube')}</span><div class="cr-txt"><strong>${d.name} · super container</strong><small>Desktop workspace · <code>${d.container}</code></small></div><span class="badge ok"><i></i>active</span><span class="cr-meta">${d.featured.length + d.apps.length} children · 2 agents</span></div>
      ${kids}
    </div>
    <p class="pane-note">Synthetic rows. In the product each child container is a first-class kernel object with its own policy, MCP connections and attachments; the desktop binds them into one workspace.</p>
  </div>`;
}
function winBoard(d) {
  const cols = ['Backlog', 'In progress', 'Review'].map((name) => {
    const cards = (d.board[name] || []).map((c) => `<div class="kcard${c.review ? ' is-review' : ''}"><strong>${c.t}</strong><div class="kmeta"><span class="ktag">${APPS[c.app].name}</span><span class="ktag">${c.tag}</span><span>${cid(d.id, c.app)}</span></div></div>`).join('');
    return `<div class="kcol"><div class="khead"><span>${name}</span><em>${(d.board[name] || []).length}</em></div>${cards}</div>`;
  }).join('');
  return `<div class="win-pane">
    <div class="pane-head"><div><h3>Project Manager</h3><p>Child containers by stage · <strong>${d.name}</strong> — synthetic board</p></div><span class="badge">${d.board['Backlog'].length + d.board['In progress'].length + d.board['Review'].length} cards</span></div>
    <div class="kanban">${cols}</div>
    <p class="pane-note">Board columns mirror the concept → compose → review → publish pipeline. The amber card is the item blocking the review gate.</p>
  </div>`;
}
function winReview(d) {
  const r = d.review;
  let meta = r.meta.replace('cnt_willrun', cid(d.id, 'will-run')).replace('cnt_justkidd', cid(d.id, 'just-kidding')).replace('cnt_clientpo', cid(d.id, 'client-portal')).replace('cnt_portfoli', cid(d.id, 'portfolio'));
  const chosen = state.review[d.id];
  const opts = r.options.map((o, i) => `<button type="button" class="rv-opt${chosen === i ? ' is-chosen' : ''}" data-review-opt="${i}" aria-pressed="${chosen === i}"><span class="rv-radio"></span><span><strong>${o.t}${o.rec ? ' <em>Recommended</em>' : ''}</strong><small>${o.s}</small></span></button>`).join('');
  return `<div class="win-pane review-pane">
    <div class="pane-head"><div><h3>Watchdog Reviews</h3><p>Content-first review · no embedded chat — <strong>${d.name}</strong></p></div><span class="badge warn">${ic('warn')}1 blocked</span></div>
    <article class="review-card">
      <div class="rv-top"><div><h4>${r.title}</h4><p class="rv-meta">${meta}</p></div><span class="badge warn">blocked</span></div>
      <div class="rv-blocker"><span class="rv-label">${ic('warn')}Blocker</span><p>${r.blocker}</p></div>
      <div class="rv-section"><h5>Reasoning</h5><p>${r.reasoning}</p></div>
      <div class="rv-section"><h5>Owner options</h5><div class="rv-opts">${opts}</div></div>
      <p class="rv-note${chosen != null ? ' ok' : ''}">${chosen != null ? `Owner decision recorded locally: “${r.options[chosen].t}” — synthetic prototype, nothing was published or sent.` : 'Synthetic review record · choosing an owner option records it locally to show the decided state.'}</p>
    </article>
  </div>`;
}
function winGeneric(d, a, id) {
  const p = PREVIEWS[id] || { metrics: [], rows: [] };
  const ws = slug(d.name);
  const fill = (s) => String(s).replace(/\{ws\}/g, ws);
  const browser = p.browser ? `<div class="mini-browser"><span class="mb-dots"><i></i><i></i><i></i></span><span class="mb-url">${fill(p.browser)}</span><span class="badge ok">${ic('check')}capture ready</span></div>` : '';
  const mini = p.mini ? `<div class="canvas-mini">${p.mini.map((m) => `<span>${m}</span>`).join('')}</div>` : '';
  const metrics = p.metrics.length ? `<div class="metric-row">${p.metrics.map((m) => `<div class="metric"><strong>${m[1]}</strong><span>${m[0]}</span></div>`).join('')}</div>` : '';
  const rows = p.rows.map((r) => `<div class="lrow"><span class="l-bullet" style="--tone:${r[3] === 'ok' ? '#3fe6ab' : r[3] === 'warn' ? '#f7ad31' : 'var(--dsw-static-neutral-bluish-700)'}"></span><div class="l-txt"><strong>${fill(r[0])}</strong><small>${fill(r[1])}</small></div>${r[2] ? `<span class="badge ${r[3] === 'ok' ? 'ok' : r[3] === 'warn' ? 'warn' : 'muted'}">${r[2]}</span>` : ''}</div>`).join('');
  return `<div class="win-pane">
    <div class="pane-head"><div><h3>${a.name}</h3><p>${a.tag} · <strong>${d.name}</strong></p></div>${a.stage ? `<span class="badge stage">${a.stage}</span>` : `<span class="badge muted">child container</span>`}</div>
    ${browser}${mini}
    ${metrics}
    <div class="list-card">${rows}</div>
    <p class="pane-note">Synthetic preview content. In the product this window carries its own chat composer on the left and this content on the right; here the workspace chat lives in Canvas 3.</p>
  </div>`;
}
function renderWindow(d, id) {
  const a = APPS[id];
  let body;
  if (id === 'will-run' || id === 'just-kidding') body = winGame(d, a, id);
  else if (id === 'containers') body = winContainers(d);
  else if (id === 'project-manager') body = winBoard(d);
  else if (id === 'watchdog') body = winReview(d);
  else body = winGeneric(d, a, id);
  return `<div class="appwin" data-app="${id}">${winHead(d, a, id)}<div class="win-body">${body}</div></div>`;
}

function renderDesk(slot) {
  const isMain = slot === 'main';
  const deskId = isMain ? state.active : state.companion;
  const d = DESKTOPS[deskId];
  const root = document.getElementById(isMain ? 'deskMain' : 'deskSide');
  root.dataset.deskId = deskId;
  const openId = state.open[deskId];
  const mode = state.mode[deskId] || 'developer';
  const both = onCanvas(2) && onCanvas(4);
  const switchable = !bp().wide && both;
  const screenSwitch = `<div class="screen-switch" role="tablist" aria-label="Desktop screens"${switchable ? '' : ' hidden'}>
      <button type="button" role="tab" data-screen="0" aria-selected="${state.screen === 0}" class="${state.screen === 0 ? 'is-on' : ''}" style="--tw:${DESKTOPS[state.active].color}"><i></i>Screen 1 · ${DESKTOPS[state.active].name}</button>
      <button type="button" role="tab" data-screen="1" aria-selected="${state.screen === 1}" class="${state.screen === 1 ? 'is-on' : ''}" style="--tw:${DESKTOPS[state.companion].color}"><i></i>Screen 2 · ${DESKTOPS[state.companion].name}</button>
    </div>`;
  const tabs = Object.entries(DESKTOPS).map(([id, x]) => {
    const on = +id === deskId;
    return `<button type="button" class="ws-tab${on ? ' is-on' : ''}" data-ws="${id}" data-target="${isMain ? 'main' : 'side'}" style="--tw:${x.color}" title="${x.name} — container ${x.container} · press Shift+${id} to show on Screen 1" aria-pressed="${on}"><i></i><span>${x.name}</span>${state.open[id] ? '<em title="A child container window is open on this desktop"></em>' : ''}</button>`;
  }).join('');
  root.innerHTML = `
    <header class="desk-head">
      <div class="desk-id">
        <span class="ws-glyph" aria-hidden="true">${ic(d.glyph)}</span>
        <div class="desk-name">
          <div class="dn-row"><h2>${d.name}</h2><span class="screen-tag">${isMain ? 'Screen 1' : 'Screen 2'} · ${isMain ? 'main' : 'companion'}</span></div>
          <p><span class="dn-layout">Default – Desktop</span><span class="dn-tag"> · ${d.tagline}</span></p>
        </div>
      </div>
      <div class="desk-tools">
        ${screenSwitch}
        <div class="mode-seg" role="group" aria-label="Desktop mode">
          <button type="button" class="mode-btn${mode === 'developer' ? ' is-on' : ''}" data-mode="developer" aria-pressed="${mode === 'developer'}" title="Full desktop with developer tools and every app">Developer</button>
          <button type="button" class="mode-btn${mode === 'player' ? ' is-on' : ''}" data-mode="player" aria-pressed="${mode === 'player'}" title="Game-first view with Play, Learn, Build and sharing">Player</button>
        </div>
      </div>
    </header>
    <div class="desk-sub">
      <nav class="ws-tabs" aria-label="${isMain ? 'Workspaces on Screen 1' : 'Workspaces on Screen 2'}">${tabs}</nav>
      <span class="container-chip" title="${d.name} is bound to container ${d.container}. This desktop is the super container; every app is its child container.">${ic('cube')}<span class="cc-label">Super container</span><code>${d.container}</code><i class="live" aria-hidden="true"></i></span>
    </div>
    <div class="desk-body">${openId && APPS[openId] ? renderWindow(d, openId) : renderHome(d)}</div>`;
}

/* -------------------------------- chat ---------------------------------- */
function fillComposer(text) {
  const ta = $('#chatInput');
  ta.value = text;
  ta.focus();
  autoGrow(ta);
}
function autoGrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = Math.min(ta.scrollHeight, 92) + 'px';
}
function chatMessages(d) {
  return [...(CHAT[d.id] || []), ...((state.extras && state.extras[d.id]) || [])];
}
function renderChat(scrollToEnd = true) {
  const d = visibleDesk();
  const m = chatMessages(d);
  const f = APPS[d.flagship];
  $('#chatSub').textContent = `${d.name} · Session 01 · ${d.id === 1 ? '2 subagents' : '1 subagent'}`;
  $('#chatCtx').innerHTML = `<span class="ctx-pill"><span class="ctx-dot" style="--accent:${d.color}"></span>${d.name}</span><span class="ctx-pill">${ic('cube')}<code>${d.container}</code></span><span class="ctx-pill">${ic('spark')}${d.id === 1 ? '2 subagents' : '1 subagent'}</span>`;
  const parts = m.map((msg) => {
    if (msg.role === 'user') return `<div class="msg msg-user"><div class="bubble">${esc(msg.text)}</div></div>`;
    let card = '';
    if (msg.card) {
      const a = APPS[msg.card.app] || f;
      card = `<div class="deliv"><div class="deliv-head"><span class="tile-ic xs" style="--a1:${a.tile[0]};--a2:${a.tile[1]}">${ic(a.icon)}</span><div><strong>${a.name} · child container</strong><small>${cid(d.id, msg.card.app)} · of ${d.name}</small></div></div><div class="deliv-rows">${msg.card.rows.map((r) => `<div class="drow"><code>${r[0]}</code><span class="${r[2] ? 'ok' : ''}">${r[1]}</span></div>`).join('')}</div></div>`;
    }
    return `<div class="msg msg-ai"><span class="ai-mark" aria-hidden="true">${ic('spark')}</span><div class="msg-body"><p>${esc(msg.text)}</p>${card}</div></div>`;
  }).join('');
  $('#chatThread').innerHTML = parts;
  $('#chatSuggest').innerHTML = SUGGESTIONS.map((s) => `<button type="button" class="chip" data-chip="${s}">${s}</button>`).join('');
  const ctx = $('#composerCtx');
  if (ctx) ctx.innerHTML = `<span class="ctx-dot" style="--accent:${d.color}"></span>${d.name}`;
  if (scrollToEnd) { const t = $('#chatThread'); t.scrollTop = t.scrollHeight; }
}
function sendChat(text) {
  const d = visibleDesk();
  (state.extras[d.id] = state.extras[d.id] || []).push({ role: 'user', text });
  renderChat();
  const thread = $('#chatThread');
  const typing = document.createElement('div');
  typing.className = 'msg msg-ai';
  typing.innerHTML = `<span class="ai-mark" aria-hidden="true">${ic('spark')}</span><div class="msg-body"><span class="typing"><i></i><i></i><i></i>Working in ${esc(d.name)}…</span></div>`;
  thread.appendChild(typing);
  thread.scrollTop = thread.scrollHeight;
  clearTimeout(replyTimer);
  replyTimer = setTimeout(() => {
    (state.extras[d.id] = state.extras[d.id] || []).push({ role: 'assistant', text: `Queued in ${d.name}. I’ll keep the desktop in sync and report back here when the child container updates.` });
    renderChat();
  }, 750);
}

/* ---------------------------- chrome + layout --------------------------- */
function applyVisibility() {
  const { wide, narrow } = bp();
  const show2 = onCanvas(2) && (wide || !onCanvas(4) || state.screen === 0);
  const show4 = onCanvas(4) && (wide || !onCanvas(2) || state.screen === 1);
  document.getElementById('canvas-1').hidden = !onCanvas(1);
  document.getElementById('canvas-2').hidden = !show2;
  document.getElementById('canvas-3').hidden = !onCanvas(3);
  document.getElementById('canvas-4').hidden = !show4;
  document.documentElement.dataset.layout = wide ? 'wide' : (narrow ? 'narrow' : 'mid');
}
function syncChrome() {
  const d = visibleDesk();
  const root = document.documentElement;
  root.style.setProperty('--accent', d.color);
  root.style.setProperty('--accent-2', d.color2);
  document.getElementById('canvas-2').style.setProperty('--wc', DESKTOPS[state.active].color);
  document.getElementById('canvas-4').style.setProperty('--wc', DESKTOPS[state.companion].color);
  const chatEl = document.getElementById('canvas-3');
  chatEl.style.setProperty('--wc', d.color);
  chatEl.style.setProperty('--accent', d.color);

  $('#ctxDot').style.setProperty('--accent', d.color);
  $('#ctxName').textContent = d.name;
  $('#ctxContainer').textContent = `◇ super container · ${d.container}`;
  const { wide } = bp();
  const bothOn = onCanvas(2) && onCanvas(4);
  const sc = $('#ctxScreen');
  if (!wide && bothOn) { sc.hidden = false; sc.textContent = state.screen === 1 ? 'Screen 2' : 'Screen 1'; }
  else if (!onCanvas(2) && onCanvas(4)) { sc.hidden = false; sc.textContent = 'Screen 2'; }
  else sc.hidden = true;

  $$('.canvas-toggle').forEach((b) => {
    const n = +b.dataset.canvas;
    b.setAttribute('aria-pressed', String(onCanvas(n)));
  });

  const count = state.off.length === 0 ? 4 : 4 - state.off.length;
  const screens = wide ? ((onCanvas(2) ? 1 : 0) + (onCanvas(4) ? 1 : 0)) : ((onCanvas(2) || onCanvas(4)) ? 1 : 0);
  $('#sbLeft').textContent = `${count} canvas${count === 1 ? '' : 'es'} on · ${screens} desktop screen${screens === 1 ? '' : 's'} · all containers active`;

  renderMenu();
  renderDesk('main');
  renderDesk('side');
  renderChat();
}
function renderAll() {
  applyVisibility();
  syncChrome();
}

/* ------------------------------ actions --------------------------------- */
function toggleCanvas(n) {
  const i = state.off.indexOf(n);
  if (i >= 0) {
    state.off.splice(i, 1);
    if (n === 2 && !bp().wide && onCanvas(4)) state.screen = 0;
    if (n === 4 && !bp().wide && onCanvas(2)) state.screen = 1;
  } else {
    state.off.push(n);
  }
  state.off.sort();
  save();
  renderAll();
}
function setActive(id) {
  if (!DESKTOPS[id]) return;
  if (id !== state.active) {
    if (id === state.companion) state.companion = state.active;
    state.active = id;
  }
  state.screen = 0;
  state.off = state.off.filter((n) => n !== 2);
  save();
  renderAll();
}
function setCompanion(id) {
  if (!DESKTOPS[id]) return;
  if (id !== state.companion) {
    if (id === state.active) state.active = state.companion;
    state.companion = id;
  }
  state.screen = 1;
  state.off = state.off.filter((n) => n !== 4);
  save();
  renderAll();
}
function openApp(deskId, appId) {
  if (!APPS[appId]) return;
  state.open[deskId] = appId;
  // make sure the desktop that owns the click is visible
  if (deskId === state.active) { state.off = state.off.filter((n) => n !== 2); state.screen = 0; }
  if (deskId === state.companion) { state.off = state.off.filter((n) => n !== 4); if (!bp().wide) state.screen = 1; }
  save();
  renderAll();
  const body = document.querySelector(deskId === state.active ? '#deskMain .desk-body' : '#deskSide .desk-body');
  if (body) body.scrollTop = 0;
}
function closeApp(deskId) {
  state.open[deskId] = null;
  save();
  renderAll();
}
function menuOpenApp(appId) {
  const id = state.active;
  state.open[id] = appId;
  state.off = state.off.filter((n) => n !== 2);
  if (!bp().wide && onCanvas(4)) state.screen = 0;
  save();
  renderAll();
  const body = $('#deskMain .desk-body');
  if (body) body.scrollTop = 0;
  const narrow = bp().narrow;
  if (narrow) {
    const c = $('#canvas-2');
    if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast(`Opened ${APPS[appId].name} on ${DESKTOPS[id].name}`);
  }
}

/* ------------------------------ events ---------------------------------- */
document.addEventListener('click', (e) => {
  const t = e.target instanceof Element ? e.target : null;
  if (!t) return;

  const toggle = t.closest('.canvas-toggle');
  if (toggle) { toggleCanvas(+toggle.dataset.canvas); return; }

  const screenBtn = t.closest('[data-screen]');
  if (screenBtn) { state.screen = +screenBtn.dataset.screen; save(); renderAll(); return; }

  const ws = t.closest('.ws-tab, .ws-row');
  if (ws) {
    const id = +ws.dataset.ws;
    const target = ws.dataset.target || 'main';
    if (ws.classList.contains('ws-row') || target === 'main') setActive(id); else setCompanion(id);
    return;
  }

  const appBtn = t.closest('[data-app]');
  if (appBtn && !appBtn.closest('.appwin')) {
    const root = appBtn.closest('[data-desk-id]');
    if (root) { openApp(+root.dataset.deskId, appBtn.dataset.app); return; }
  }

  const act = t.closest('[data-act="home"]');
  if (act) {
    const root = act.closest('[data-desk-id]');
    if (root) closeApp(+root.dataset.deskId);
    return;
  }

  const modeBtn = t.closest('[data-mode]');
  if (modeBtn) {
    const root = modeBtn.closest('[data-desk-id]');
    if (root) {
      const id = +root.dataset.deskId;
      state.mode[id] = modeBtn.dataset.mode;
      save();
      renderDesk(id === state.active && !(onCanvas(4) && !onCanvas(2)) ? 'main' : (id === state.companion ? 'side' : 'main'));
      const card = document.getElementById(id === state.active ? 'canvas-2' : 'canvas-4');
      // re-render both so a swapped desktop stays consistent
      renderDesk('main'); renderDesk('side');
      toast(`${DESKTOPS[id].name} · ${state.mode[id] === 'player' ? 'Player' : 'Developer'} Mode`);
    }
    return;
  }

  const rv = t.closest('[data-review-opt]');
  if (rv) {
    const root = rv.closest('[data-desk-id]');
    if (root) {
      const id = +root.dataset.deskId;
      state.review[id] = +rv.dataset.reviewOpt;
      save();
      renderDesk('main'); renderDesk('side');
      toast('Owner decision recorded locally — synthetic prototype');
    }
    return;
  }

  const menuApp = t.closest('[data-open-app]');
  if (menuApp) { menuOpenApp(menuApp.dataset.openApp); return; }

  const menuAct = t.closest('[data-menu-action]');
  if (menuAct) {
    e.preventDefault();
    const a = menuAct.dataset.menuAction;
    if (a === 'desktop') {
      state.off = state.off.filter((n) => n !== 2);
      if (!bp().wide && onCanvas(4)) state.screen = 0;
      save(); renderAll();
    } else if (a === 'chat') {
      state.off = state.off.filter((n) => n !== 3);
      save(); renderAll();
      if (bp().narrow) { const c = $('#canvas-3'); if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    } else if (a === 'new-session') {
      const d = visibleDesk();
      state.extras[d.id] = [];
      state.off = state.off.filter((n) => n !== 3);
      save(); renderAll();
      setTimeout(() => { const ta = $('#chatInput'); if (ta) { ta.focus(); if (bp().narrow) { const c = $('#canvas-3'); if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } }, 30);
      toast(`Fresh ${d.name} session — Canvas 3`);
    }
    return;
  }

  const chip = t.closest('[data-chip]');
  if (chip) { fillComposer(chip.dataset.chip); return; }
});

/* chat composer */
const composer = $('#composer');
const input = $('#chatInput');
input.addEventListener('input', () => autoGrow(input));
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); composer.requestSubmit ? composer.requestSubmit() : composer.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
});
composer.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  input.value = '';
  autoGrow(input);
  sendChat(text);
});

/* keyboard: 1–4 toggle canvases · Shift+1–4 switch workspace on Screen 1 · Esc back to desktop */
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
    if (e.key === 'Escape') { t.blur(); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const m = /^Digit([1-4])$/.exec(e.code || '') || /^([1-4])$/.exec(e.key || '');
  if (m) {
    const n = +m[1];
    e.preventDefault();
    if (e.shiftKey) {
      setActive(n);
      if (!bp().wide && onCanvas(4) === false) { /* Screen 1 stays visible */ }
      toast(`Screen 1 → ${DESKTOPS[n].name}`);
    } else {
      toggleCanvas(n);
    }
    return;
  }
  if (e.key === 'Escape') {
    const d = visibleDesk();
    if (state.open[d.id]) { closeApp(d.id); return; }
    if (!bp().wide && onCanvas(2) && onCanvas(4)) { state.screen = 0; save(); renderAll(); }
  }
});

/* resize: recompute which desktop screen is shown; re-render headers for the screen switch */
let rAF = null;
window.addEventListener('resize', () => {
  if (rAF) cancelAnimationFrame(rAF);
  rAF = requestAnimationFrame(() => {
    // if a viewport grows wide, both screens show — keep state.screen for when it shrinks again
    applyVisibility();
    renderDesk('main');
    renderDesk('side');
    syncChromeLite();
  });
});
function syncChromeLite() {
  // cheap refresh of context + toggles after resize
  const savedOpen = state.open;
  const d = visibleDesk();
  const root = document.documentElement;
  root.style.setProperty('--accent', d.color);
  root.style.setProperty('--accent-2', d.color2);
  $('#ctxDot').style.setProperty('--accent', d.color);
  $('#ctxName').textContent = d.name;
  $('#ctxContainer').textContent = `◇ super container · ${d.container}`;
  const { wide } = bp();
  const bothOn = onCanvas(2) && onCanvas(4);
  const sc = $('#ctxScreen');
  if (!wide && bothOn) { sc.hidden = false; sc.textContent = state.screen === 1 ? 'Screen 2' : 'Screen 1'; }
  else if (!onCanvas(2) && onCanvas(4)) { sc.hidden = false; sc.textContent = 'Screen 2'; }
  else sc.hidden = true;
  const count = 4 - state.off.length;
  const screens = wide ? ((onCanvas(2) ? 1 : 0) + (onCanvas(4) ? 1 : 0)) : ((onCanvas(2) || onCanvas(4)) ? 1 : 0);
  $('#sbLeft').textContent = `${count} canvas${count === 1 ? '' : 'es'} on · ${screens} desktop screen${screens === 1 ? '' : 's'} · all containers active`;
  void savedOpen;
}

/* ------------------------------- boot ----------------------------------- */
if (new URLSearchParams(location.search).has('still')) document.documentElement.classList.add('still');
state = loadState();
renderAll();
// put the chat transcript at its latest message once fonts/layout settle
requestAnimationFrame(() => { const t = $('#chatThread'); if (t) t.scrollTop = t.scrollHeight; });
})();
