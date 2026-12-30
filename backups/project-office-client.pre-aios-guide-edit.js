/**
 * Coding Lab — the browser half.
 *
 * Registers one navigation entry (`sidebar.panellist`) and one page in the
 * layout's keyed `main` slot. Both the page and the Host tools read the same
 * document: the page calls this plugin's own route instead of folding session
 * events, so a board opened in one session sees work another session recorded.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-project-office',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'projectOffice'
    const PANEL_ID = 'project-office'
    // A second Coding Lab entry whose board is pinned to the V2 dev harness, so
    // the production surface and the dev surface each have their own entry point.
    const DEV_PANEL_ID = 'project-office-dev'
    const DEV_PROJECT = 'P-6'
    const LIBRARY_ID = 'plugin-library'
    const RUNBOOKS_ID = 'runbooks'
    // The docked Projects surface: a right-Sidebar tab type, not a main panel.
    const PROJECTS_TAB_ID = '@local/dsh-project-office/projects'
    // The Watchdog conversation view: a tab beside Chat / Trajectory / Statistics.
    const WATCHDOG_VIEW_ID = '@local/dsh-project-office/watchdog'
    const TASK_STATUSES = ['backlog', 'ready', 'in_progress', 'review', 'done']
    const PRIORITIES = ['low', 'normal', 'high', 'urgent']

    const EN = {
      panel: 'Coding Lab',
      panelDev: 'Coding Lab (Dev)',
      title: 'Coding Lab',
      subtitle: 'Goals, board, knowledge, repositories and the watchdog in one place.',
      refresh: 'Refresh',
      newTask: 'New task',
      newGoal: 'New goal',
      loading: 'Loading the board…',
      project: 'Project',
      tabBoard: 'Board',
      tabDashboard: 'Dashboard',
      dashboardSession: 'Session',
      dashboardNoSession: 'No live session. Start a turn in Chat, then come back.',
      dashboardEmpty: 'This session has no steps in the last 400 events.',
      dashboardSummary: 'Summary',
      dashboardPreview: 'Preview',
      dashboardRaw: 'Raw',
      dashboardSteps: 'steps',
      dashboardDuration: 'Duration',
      dashboardTokens: 'Tokens',
      dashboardTool: 'Tool',
      tabGoals: 'Goals',
      tabPlugins: 'Plugins',
      tabLibrary: 'Library',
      tabRepos: 'Workspaces',
      tabWatchdog: 'Watchdog',
      tabAgents: 'Agents',
      noAgent: 'No agent',
      'view.reason': 'Reasoning',
      'view.chat': 'Chat',
      'view.goal': 'Goal',
      'view.pause': 'Pause',
      chatEmpty: 'No messages yet.',
      goalObjective: 'Goal',
      noGoal: 'This agent has no active goal.',
      pauseNow: 'Pause agent now',
      notRunning: 'Not running',
      pauseHint: 'Pausing cancels the current turn. Then use Chat to tell it what to do next.',
      pausedHint: 'Nothing is running. Use Chat to start it with a comment.',
      steerInline: 'Steer this agent — Enter sends, Shift+Enter adds a line',
      send: 'Send',
      'activity.running': 'Working',
      'activity.waiting': 'Waiting',
      'activity.finished': 'Finished',
      'activity.idle': 'Idle',
      planTitle: 'Tasks',
      noPlan: 'No task list yet.',
      roleLabel: 'Agent role',
      'role.auto': 'Auto',
      'role.research': 'Research',
      'role.plan': 'Plan',
      'role.plan_review': 'Plan review',
      'role.coding': 'Coding',
      'role.review': 'Review',
      'role.watchdog': 'Watchdog',
      'role.project_manager': 'Project manager',
      'role.orchestrator': 'Orchestrator',
      'role.lead': 'Lead',
      'role.unclassified': 'Unclassified',
      emptyBoard: 'No tasks yet. Create the first task, or ask the agent to plan the work.',
      emptyGoals: 'No goals yet. A goal carries the acceptance intent every task belongs to.',
      emptyLibrary: 'No notes yet. The agent writes here with pm_knowledge.',
      emptyRepos: 'No workspaces yet. Add a folder, then choose its repository.',
      emptySkills: 'No skills indexed. Run the skills index from the agent, or add a SKILL.md folder.',
      emptyWatchdog: 'No watchdog events. Nothing has been paused or observed.',
      'column.backlog': 'Backlog',
      'column.ready': 'Ready',
      'column.in_progress': 'In progress',
      'column.review': 'Review',
      'column.done': 'Done',
      'priority.low': 'Low',
      'priority.normal': 'Normal',
      'priority.high': 'High',
      'priority.urgent': 'Urgent',
      'goalStatus.planned': 'Planned',
      'goalStatus.active': 'Active',
      'goalStatus.at_risk': 'At risk',
      'goalStatus.done': 'Done',
      goalNone: 'No goal',
      goalProgress: 'progress',
      goalTasks: 'tasks',
      taskGoal: 'Goal',
      taskDetail: 'Detail',
      taskMove: 'Move to',
      taskDelete: 'Delete task',
      taskOwner: 'Owner',
      taskLabels: 'Labels, comma separated',
      taskSave: 'Save changes',
      taskCreate: 'Create task',
      taskTitle: 'Title',
      taskPlaceholder: 'What has to be done, and how completion is proven',
      formGoal: 'Goal',
      formPriority: 'Priority',
      formColumn: 'Column',
      formCreate: 'Create',
      formCancel: 'Cancel',
      knowledgeSearch: 'Search the library',
      knowledgeNew: 'New note',
      knowledgeTitle: 'Title',
      knowledgeBody: 'Note body (Markdown)',
      knowledgeTags: 'Tags, comma separated',
      knowledgeSave: 'Save note',
      skillsTitle: 'Skills index',
      skillsCount: 'indexed',
      plPlugins: 'plugins',
      plEnabled: 'enabled',
      plOff: 'off',
      plSkills: 'skills',
      plTools: 'tools',
      plSearchPlaceholder: 'Search plugins',
      plHero: 'Find a plugin for the work you are doing.',
      plInstalled: 'Installed',
      plToolsTab: 'Tools',
      plSkillsTab: 'Skills',
      plFavorites: 'Favorites',
      plFavoritePurpose: 'The plugins you keep coming back to.',
      plFavoriteHint: 'Star a plugin to keep it here.',
      plStar: 'Add to favorites',
      plUnstar: 'Remove from favorites',
      plPrimaryTag: 'Primary tag',
      plTags: 'Tags',
      plVia: 'via',
      plConnected: 'connected',
      plNotConnected: 'not connected',
      plInstalledResults: 'matching that search',
      plNoInstalledMatch: 'No installed plugin matches that search.',
      plMarketTitle: 'Marketplace',
      plMarketFor: 'results for',
      plSearchMarket: 'Search the marketplace',
      plSearching: 'Searching the marketplace…',
      plClear: 'Clear search',
      'tag.plan': 'Plan',
      'tag.research': 'Research',
      'tag.coding': 'Coding',
      'tag.review': 'Review',
      'tag.testing': 'Testing',
      'tag.repo': 'Repo management',
      'tag.database': 'Database',
      'tag.llm': 'LLMs',
      'tag.messaging': 'Messaging',
      'tag.shell': 'Shell',
      'tag.integration': 'Shell integrations',
      'tag.system': 'System settings',
      'tag.favorites': 'Favorites',
      'folder.system-shell': 'System shell',
      'folder.settings': 'Settings',
      'folder.harness': 'Harness UI & functionality',
      plMarket: 'Marketplace',
      plMarketHint: 'Search repositories by intent',
      plSearch: 'Search',
      plMarketEmpty: 'Type a keyword and search the GitHub ecosystem for bundles that fit this project.',
      plNoResults: 'Nothing matched that search.',
      plOpen: 'Open',
      plCategory: 'Primary tag',
      plNoTools: 'No tools are published under this package name.',
      plBack: 'Plugins',
      plState: 'State',
      plEntry: 'Patch entry',
      plPhase: 'Phase',
      plNoSkills: 'No skills are registered by this package.',
      addRepo: 'Add workspace',
      repoChoose: 'Choose folder',
      repoPath: 'Absolute path',
      repoName: 'Display name',
      repoRole: 'Role',
      repoAdd: 'Add',
      repoRemove: 'Remove',
      repoStatusRefresh: 'Refresh status',
      preview: 'Preview',
      previewPath: 'Page path',
      previewReload: 'Reload',
      workHere: 'Work here',
      envTitle: 'Environments',
      envDev: 'Workspace dev server URL',
      envProd: 'Public URL (Cloudflare)',
      envSave: 'Save',
      envLocal: 'Workspace',
      envProduction: 'Public',
      cfLoad: 'Load Cloudflare sites',
      cfUse: 'Use',
      cfTitle: 'Cloudflare',
      cfConnected: 'Connected',
      cfNotConnected: 'Not connected',
      cfDisconnect: 'Disconnect',
      cfToken: 'API token',
      cfConnect: 'Connect with token',
      cfOauth: 'Or sign in with OAuth',
      cfOauthNote: 'Requires an OAuth client registered in this Cloudflare account — and registering that client itself needs an API token, so connect by token first. For other people to sign in, the client must be public and carry a callback URL on a domain you own.',
      cfClientId: 'OAuth client ID',
      cfClientSecret: 'OAuth client secret',
      cfSignIn: 'Sign in with Cloudflare',
      cfConnectNow: 'Connect Cloudflare',
      sbTitle: 'Supabase',
      sbToken: 'Access token',
      sbConnect: 'Connect Supabase',
      sbProjects: 'Projects',
      sbSelect: 'Select',
      sbProject: 'Project',
      sbRef: 'Ref',
      sbRegion: 'Region',
      sbDatabase: 'Database',
      sbHint: 'Paste a Supabase personal access token (sbp_…). Choosing a project registers the official Supabase MCP server for the agent and adds a database skill to this workspace.',
      sbMcp: 'MCP server',
      envDomain: 'Public domain to set up',
      openRepo: 'Open repository panel',
      cpLocal: 'Local',
      cpGithub: 'GitHub',
      cpHosting: 'Hosting',
      cpPlugins: 'Expected plugins',
      cpSecrets: 'Secrets',
      cpConnect: 'Connect',
      cpNotConnected: 'Not connected',
      cpPath: 'Path',
      cpBranch: 'Branch',
      cpDirty: 'Dirty',
      cpRemote: 'Remote',
      cpDomain: 'Domain',
      cpPublicServer: 'Public server',
      cpDevServer: 'Dev server',
      cpDatabase: 'Database',
      cpProvider: 'Provider',
      cpConfigure: 'Configure',
      cpSave: 'Save',
      cpAdd: 'Add',
      cpRemove: 'Remove',
      projects: 'Projects',
      projectsHint: 'Open a project to see its board, repositories and agents.',
      projectsTabHint: 'Open a project and its workspaces beside the conversation.',
      codingLab: 'Coding Lab',
      codingLabTabHint: 'The board, workspaces and agents beside the conversation.',
      cpRepos: 'repos',
      cpOpen: 'open',
      ghAccount: 'Account',
      ghScopes: 'Scopes',
      ghSource: 'Credential',
      ghLocal: 'Local folder',
      ghSignedOut: 'not signed in',
      ghChoose: 'Choose repository',
      ghSignIn: 'Sign in with GitHub',
      ghUseToken: 'Use token',
      ghCode: 'One-time code',
      ghOpen: 'Open device page',
      ghCopy: 'Copy code',
      ghCopied: 'Code copied.',
      ghDeviceHint: 'The page opens in your own browser, outside the canvas: GitHub blocks being embedded. Enter the code there, approve, then refresh this panel.',
      ghFilter: 'Filter repositories',
      ghReauth: 'Re-authorize',
      ghSignOut: 'Sign out',
      ghLink: 'Link',
      cpSecretsHint: 'Names only. Values stay in .secrets.env or the harness credential store.',
      cpBack: 'Back',
      fsPick: 'Choose workspace folder',
      fsChange: 'Change',
      fsIgnore: 'Ignore',
      fsIgnoreHint: 'Toggle this path in .gitignore',
      fsName: 'Name',
      fsSize: 'Size',
      fsNewFile: 'New file',
      fsNewFolder: 'New folder',
      fsRename: 'Rename',
      fsDelete: 'Delete',
      cpGithubHint: 'The remote is detected from git. Save a different URL to override it.',
      cpGithubEmpty: 'No remote found in this workspace. Paste the GitHub repository URL to link it.',
      cpHostingHint: 'Point this repository at a domain and the servers behind it. Leave a field empty to skip it.',
      cpPluginsHint: 'Plugins this repository expects when it is worked on.',
      prodNotSet: 'No public URL is set for this repository. Add one in Environments, or pick a Cloudflare deployment.',
      openTab: 'Open in tab',
      repoScan: 'Scan folder',
      repoScanHint: 'Find git repositories under a folder and register every one it finds.',
      repoScanRoot: 'Folder to scan',
      repoScanDepth: 'Folder levels',
      repoScanRun: 'Scan',
      ack: 'Acknowledge',
      ackNote: 'Steering note (optional)',
      ackSave: 'Save',
      acked: 'acknowledged',
      repoBranch: 'Branch',
      repoDirty: 'Changed files',
      repoAhead: 'Ahead',
      repoBehind: 'Behind',
      repoUnavailable: 'Status unavailable',
      watchdogMode: 'Mode',
      watchdogAlerts: 'Execution alerts',
      watchdogEvents: 'Recent pauses and observations',
      watchdogClear: 'Clear',
      watchdogEmptyAlerts: 'No execution alerts.',
      watchdogExpand: 'Show details',
      watchdogCollapse: 'Hide details',
      watchdogReasoning: 'Reasoning',
      watchdogNoReasoning: 'No reasoning was captured for this action.',
      watchdogToolCall: 'Tool call',
      watchdogContext: 'Context',
      watchdogFile: 'File',
      watchdogSteerPlaceholder: 'Tell the agent what to change…',
      watchdogSendSteer: 'Send steer',
      watchdogSteerSent: 'Steer recorded',
      watchdogSteerDelivered: 'Delivered to the agent',
      watchdogSteerQueued: 'Queued — delivered before the next tool call',
      watchdogSessionHistory: 'Session history',
      watchdogSessionHistoryEmpty: 'No session summaries yet. Summarize at the end of a lap.',
      watchdogBlocked: 'blocked',
      watchdogBypassed: 'bypass attempts',
      watchdogAcknowledged: 'acknowledged',
      watchdogSteered: 'steered',
      watchdogWorkspaces: 'Workspace policies',
      watchdogNoWorkspacePolicy: 'no workspace policy — the harness defaults apply',
      watchdogRepeatedCall: 'repeated-call (inline, not in the registry)',
      signalGoalBlocked: 'Goal blocked',
      signalGoalCap: 'Goal round cap',
      signalJobStuck: 'Stuck job',
      signalGateFailed: 'Gate failed',
      signalGateStale: 'Gate stale',
      'decision.asked': 'paused for approval',
      'decision.denied': 'denied',
      'decision.observed': 'observed',
      errorPrefix: 'Request failed',
      close: 'Close',
      goalTitle: 'Goal title',
      goalDetail: 'What done means',
      create: 'Create',
      projectNew: 'Create the first project',
      projectNewHint: 'A project owns the goals and tasks this board shows. Give it a short key and a name; the agent can change everything else later.',
      projectKey: 'Key (for example CORE)',
      projectName: 'Project name',
      projectDescription: 'What is this project for?',
      projectCreate: 'Create project',
      projectNewTile: 'New project',
      tileNoPreview: 'No preview yet',
      tabBrowser: 'Browser',
      browserLabel: 'Preview browser',
      browserTabs: 'Open previews',
      browserEmpty: 'No preview is open.',
      browserCloseTab: 'Close preview',
      // Plugin Marketplace — the first-level catalog page.
      libraryPanel: 'Plugin Marketplace',
      libraryTitle: 'Plugin Marketplace',
      librarySubtitle: 'Find, compare and attach the plugins this work needs.',
      libraryHero: 'Find the right plugin for the work',
      librarySearch: 'Search plugins',
      libraryRefresh: 'Refresh',
      libraryLoading: 'Loading the Plugin Marketplace…',
      libraryLoadError: 'The Plugin Marketplace could not load',
      libraryShowSystem: 'Show harness internals',
      libraryHideSystem: 'Hide harness internals',
      libraryOnlyInternals: 'Only internals',
      libraryTags: 'Tags',
      libraryShowing: 'Showing',
      libraryRetry: 'Retry',
      libraryReviewsUnavailable: 'Reviews are unavailable',
      libraryYourRating: 'Your rating',
      libraryReview: 'Your review',
      libraryAll: 'All',
      libraryOf: 'of',
      libraryAllTags: 'All tags',
      libraryPermission: 'Permission',
      libraryVerification: 'Verification',
      librarySort: 'Sort',
      librarySortRecommended: 'Recommended',
      librarySortName: 'Name',
      librarySortNewest: 'Newest',
      libraryNoResults: 'No plugins match these filters. Clear the search or pick another tag.',
      libraryLoadMore: 'Load more',
      libraryAddToProject: 'Add to project',
      libraryAdd: 'Add',
      libraryAddedTo: 'Added to',
      libraryChooseProject: 'Choose a project',
      libraryLocalNote: 'saved to this project; sign in to share',
      libraryRemove: 'Remove',
      libraryTools: 'Tools',
      libraryNoTools: 'No tools are published for this plugin.',
      libraryGates: 'Gates',
      libraryNoGates: 'No gates are declared.',
      libraryEntitlements: 'Required entitlements',
      libraryNoEntitlements: 'No extra entitlements are required.',
      librarySource: 'Source',
      libraryOpenSource: 'Open source link',
      libraryNoDescription: 'This plugin has no description yet.',
      libraryBack: 'Plugin Marketplace',
      librarySignIn: 'Sign in',
      librarySignOut: 'Sign out',
      libraryAccountTitle: 'Sign in or create an account',
      libraryEmail: 'Email',
      libraryPassword: 'Password',
      libraryDisplayName: 'Display name',
      libraryFree: 'Accounts are free.',
      libraryCreateAccount: 'Create account',
      libraryWorking: 'One moment…',
      libraryServiceOff: 'The Plugin Marketplace service is not configured.',
      libraryServiceOffHint: 'You can browse the local catalog. Signing in, ratings and reviews need the service.',
      libraryReviews: 'Reviews',
      libraryAverage: 'average',
      libraryRatings: 'ratings',
      libraryNoReviews: 'No reviews yet. Be the first to rate this plugin.',
      librarySignInToRate: 'Sign in to rate this plugin',
      libraryWriteReview: 'Write a review',
      libraryReviewPlaceholder: 'What should another team know about this plugin? (max 2000 characters)',
      libraryPostReview: 'Post review',
      libraryPosting: 'Posting…',
      libraryRatingRequired: 'Choose a rating from 1 to 5.',
      librarySortRecent: 'Most recent',
      librarySortHelpful: 'Most helpful',
      librarySortVerified: 'Verified projects',
      libraryHelpful: 'Helpful',
      libraryReply: 'Reply',
      libraryReplyPlaceholder: 'Reply to this review…',
      librarySendReply: 'Send reply',
      libraryVerifiedProject: 'Verified project',
      libraryStars: 'stars',
      libraryReviewsError: 'Reviews are unavailable right now.',
      'verification.gate-verified': 'Gate verified',
      'verification.association-approved': 'Association approved',
      'verification.community': 'Community',
      'verification.unverified': 'Unverified',
      'tier.marketplace.read': 'Read only',
      'tier.workspace.write': 'Workspace write',
      // Project Runbook — the plugins this project actually uses.
      tabRunbook: 'Runbook',
      runbookTitle: 'Runbook',
      runbookHint: 'The plugins this project needs when it is worked on.',
      runbookEmpty: 'No plugins attached. Open Plugin Marketplace in the sidebar to add the plugins this project\'s coding runbook needs.',
      runbookCopy: 'Copy runbook',
      runbookCopied: 'Copied',
      runbookRemove: 'Remove',
      runbookTools: 'Tools',
      runbookWhy: 'Why',
      runbookNote: 'Note',
      runbookNoNote: '—',
      runbookNotInCatalog: 'not in the local catalog',
      runbookUnknown: 'unknown',
      runbookCount: 'attached',
      runbookFallback: 'Copy is unavailable. Select the runbook below and copy it manually.',
      // Runbooks — the first-level library of outcome loops and procedures.
      runbooksPanel: 'Runbooks',
      runbooksTitle: 'Runbooks',
      runbooksSubtitle: 'The outcome loops and procedures this harness can run — indexed, categorized, and one click from a new session.',
      runbooksSearch: 'Search runbooks',
      runbooksAll: 'All',
      runbooksLoading: 'Reading runbooks/index.json…',
      runbooksError: 'The runbook index could not be loaded',
      runbooksRetry: 'Retry',
      runbooksRefresh: 'Refresh',
      runbooksEmpty: 'No runbooks are indexed yet. Run node tools/index-runbooks.mjs, then refresh.',
      runbooksNoMatch: 'No runbook matches this search and category.',
      runbooksRun: 'Run',
      runbooksRunning: 'Opening…',
      runbooksOpened: 'New session opened with the runbook prompt loaded. Review it and press Enter to start.',
      runbooksCopied: 'The prompt was copied to the clipboard. Paste it into a new session.',
      runbooksRunFailed: 'Neither a new session nor the clipboard was available.',
      runbooksWords: 'words',
      runbooksMinutes: 'min read',
      runbooksReferences: 'Reference records',
      runbooksReferencesHint: 'Reviews, verification and notes — not runbooks.',
      runbooksShowing: 'Showing',
      runbooksOf: 'of',
      runbooksStatus: 'Status',
      // Project Lab — the right-split project menus ported from the Linux client.
      'lab.panel': 'Project Lab',
      'lab.guide': 'Projects, menus and their pages beside the conversation.',
      'lab.phase': 'Live board',
      'lab.crumb.label': 'Breadcrumb',
      'lab.crumb.home': 'Project Lab',
      'lab.board.title': 'Projects',
      'lab.board.subtitle': 'The projects the board is running. Open one to see its menus.',
      'lab.board.live': 'Live from the board: projects, goals, tasks and repositories come from the same document the pm_* tools write.',
      'lab.board.count': 'projects',
      'lab.board.empty': 'No projects yet. Create one from the Coding Lab page.',
      'lab.project.subtitle': 'Every menu opens a page beside the conversation.',
      'lab.project.banner': 'The menus are read from the live board. A page shows live data where the board has it and a scaffold where it does not.',
      'lab.project.menus': 'Project menus',
      'lab.project.menusHint': 'The pit wall for this project.',
      'lab.group.workers.note': 'Lands as the agent roster, filterable by working or idle; Research also filters paused.',
      'lab.group.loops.note': 'Each loop is a pit stop bundle: runbook, knowledge library, skills, workflows, and automations. One round of work is a lap.',
      'lab.page.placeholder': 'Placeholder',
      'lab.page.what': 'What lands here',
      'lab.page.body': 'This surface is not wired to the board yet. The menu and its data contract are in place.',
      'lab.page.back': 'Back',
      'lab.status.active': 'Active',
      'lab.status.archived': 'Archived',
      'lab.meta.repos': 'repos',
      'lab.meta.open': 'open',
      'lab.meta.tasks': 'tasks',
      'lab.meta.goals': 'goals',
      'lab.meta.agents': 'agents',
      'lab.meta.items': 'items',
      'lab.live.title': 'Now in the board',
      'lab.live.empty': 'The board has nothing recorded for this page yet.',
      'lab.live.progress': 'progress',
      'lab.live.mode': 'Watchdog mode',
      'lab.live.enabled': 'Watchdog',
      'lab.live.alerts': 'Execution alerts',
      'lab.live.events': 'Recent pauses',
      'lab.live.on': 'on',
      'lab.live.off': 'off',
      'lab.live.noRemote': 'no remote',
      'lab.bullets.worker1': 'All agents, filtered by working or idle',
      'lab.bullets.workerResearch1': 'All agents, filtered by working, idle, or paused',
      'lab.bullets.worker2': 'Agent chat + trajectory',
      'lab.bullets.worker3': 'Runs on automations',
      'lab.bullets.loop1': 'Bundle: runbook, knowledge library, skills, workflows, automations',
      'lab.bullets.loop2': 'One round of work is a lap',
      'lab.section.projectManager.title': 'Project Manager',
      'lab.section.projectManager.description': 'Owns the project plan, status, and the team operating picture.',
      'lab.section.projectManager.b1': 'Project overview and status',
      'lab.section.projectManager.b2': 'Team focus and priorities',
      'lab.section.projectManager.b3': 'Decisions and escalations',
      'lab.section.agentLab.title': 'Agent Lab',
      'lab.section.agentLab.description': 'Guide the team, research and plan projects, monitor autonomous agents, steer, view activity, and access tools. All agents run on automations.',
      'lab.section.agentLab.b1': 'Research and plan projects',
      'lab.section.agentLab.b2': 'Monitor autonomous agents',
      'lab.section.agentLab.b3': 'Steer, view activity, and access tools',
      'lab.section.agentLab.b4': 'Every agent runs on an automation',
      'lab.section.advisory.title': 'Advisory Team',
      'lab.section.advisory.description': 'The strategic bench: focus, identity and opportunity, and the offer.',
      'lab.section.management.title': 'Project Management',
      'lab.section.management.description': 'The pit wall: supervision, automations, fuel, laps, and coaching.',
      'lab.section.workers.title': 'The Workers',
      'lab.section.workers.description': 'The pit crew: agents that do the work across every stage.',
      'lab.section.loops.title': 'Loops Lab',
      'lab.section.loops.description': 'Pit stops: the environments where each round of work is a lap.',
      'lab.section.browser.title': 'Web Browser',
      'lab.section.browser.description': 'Launch the browser and manage the agents that operate it.',
      'lab.section.files.title': 'File Systems',
      'lab.section.files.description': 'Workspace and GitHub repository bindings.',
      'lab.leaf.advisory.business.title': 'Business Advisor',
      'lab.leaf.advisory.business.description': 'Manages focus and priority.',
      'lab.leaf.advisory.business.b1': 'Focus and priority',
      'lab.leaf.advisory.business.b2': 'Agent chat',
      'lab.leaf.advisory.business.b3': 'Trajectory',
      'lab.leaf.advisory.marketing.title': 'Marketing Advisor',
      'lab.leaf.advisory.marketing.description': 'Owns identity, opportunity, and the customer journey.',
      'lab.leaf.advisory.marketing.b1': 'Identity and opportunity',
      'lab.leaf.advisory.marketing.b2': 'Vertical market and business model',
      'lab.leaf.advisory.marketing.b3': 'Target customer and desired outcomes',
      'lab.leaf.advisory.marketing.b4': 'Undesirable outcomes and the customer journey',
      'lab.leaf.advisory.marketing.b5': 'Agent chat + trajectory',
      'lab.leaf.advisory.sales.title': 'Sales Advisor',
      'lab.leaf.advisory.sales.description': 'Owns the product, the offer, and where value is added.',
      'lab.leaf.advisory.sales.b1': 'Product and services; value added in the journey',
      'lab.leaf.advisory.sales.b2': 'Competition and irresistible offers',
      'lab.leaf.advisory.sales.b3': 'Frictionless onboarding and incremental value',
      'lab.leaf.advisory.sales.b4': 'Network effects and platform economics',
      'lab.leaf.advisory.sales.b5': 'Agent chat + trajectory',
      'lab.leaf.management.roles.title': 'Roles & Runbooks',
      'lab.leaf.management.roles.description': 'The goals on the board, with their acceptance intent and progress, as the current role contract.',
      'lab.leaf.management.supervisor.title': 'Project Supervisor',
      'lab.leaf.management.supervisor.description': 'Project watchdog.',
      'lab.leaf.management.supervisor.b1': 'Watches the project for drift',
      'lab.leaf.management.supervisor.b2': 'Agent chat + trajectory',
      'lab.leaf.management.manager.title': 'Manager',
      'lab.leaf.management.manager.description': 'Manages automations.',
      'lab.leaf.management.manager.b1': 'Owns automation definitions',
      'lab.leaf.management.manager.b2': 'Agent chat + trajectory',
      'lab.leaf.management.fuel.title': 'Fuel Manager',
      'lab.leaf.management.fuel.description': 'Manages LLMs.',
      'lab.leaf.management.fuel.b1': 'Model selection and capacity',
      'lab.leaf.management.fuel.b2': 'Fuel per lap and cost',
      'lab.leaf.management.fuel.b3': 'Agent chat + trajectory',
      'lab.leaf.management.pitcrew.title': 'Pit Crew Manager',
      'lab.leaf.management.pitcrew.description': 'Manages race laps.',
      'lab.leaf.management.pitcrew.b1': 'Lap planning and pace',
      'lab.leaf.management.pitcrew.b2': 'Pit stop sequencing',
      'lab.leaf.management.pitcrew.b3': 'Agent chat + trajectory',
      'lab.leaf.management.coach.title': 'Coach',
      'lab.leaf.management.coach.description': 'Analyzes telemetry and improves systems.',
      'lab.leaf.management.coach.b1': 'Telemetry review',
      'lab.leaf.management.coach.b2': 'System improvements',
      'lab.leaf.management.coach.b3': 'Agent chat + trajectory',
      'lab.leaf.workers.research.title': 'Research',
      'lab.leaf.workers.research.description': 'Pit crew agent: research.',
      'lab.leaf.workers.review.title': 'Review',
      'lab.leaf.workers.review.description': 'Pit crew agent: review.',
      'lab.leaf.workers.coding.title': 'Coding',
      'lab.leaf.workers.coding.description': 'Pit crew agent: coding.',
      'lab.leaf.workers.staging.title': 'Staging',
      'lab.leaf.workers.staging.description': 'Pit crew agent: staging.',
      'lab.leaf.workers.publishing.title': 'Publishing',
      'lab.leaf.workers.publishing.description': 'Pit crew agent: publishing.',
      'lab.leaf.workers.marketing.title': 'Marketing',
      'lab.leaf.workers.marketing.description': 'Pit crew agent: marketing.',
      'lab.leaf.workers.sales.title': 'Sales',
      'lab.leaf.workers.sales.description': 'Pit crew agent: sales.',
      'lab.leaf.workers.monitoring.title': 'Monitoring',
      'lab.leaf.workers.monitoring.description': 'Pit crew agent: monitoring.',
      'lab.leaf.loops.research.title': 'Research',
      'lab.leaf.loops.research.description': 'Pit stop environment: research.',
      'lab.leaf.loops.planning.title': 'Planning',
      'lab.leaf.loops.planning.description': 'Pit stop environment: planning.',
      'lab.leaf.loops.review.title': 'Review',
      'lab.leaf.loops.review.description': 'Pit stop environment: review.',
      'lab.leaf.loops.staging.title': 'Staging',
      'lab.leaf.loops.staging.description': 'Pit stop environment: staging.',
      'lab.leaf.loops.publishing.title': 'Publishing',
      'lab.leaf.loops.publishing.description': 'Pit stop environment: publishing.',
      'lab.leaf.loops.marketing.title': 'Marketing',
      'lab.leaf.loops.marketing.description': 'Pit stop environment: marketing.',
      'lab.leaf.loops.sales.title': 'Sales',
      'lab.leaf.loops.sales.description': 'Pit stop environment: sales.',
      'lab.leaf.loops.monitoring.title': 'Monitoring',
      'lab.leaf.loops.monitoring.description': 'Pit stop environment: monitoring.',
      'lab.leaf.browser.launch.title': 'Launch Browser',
      'lab.leaf.browser.launch.description': 'Open the managed browser for this project.',
      'lab.leaf.browser.launch.b1': 'Launch control',
      'lab.leaf.browser.launch.b2': 'Session isolation',
      'lab.leaf.browser.agents.title': 'Browser Agents',
      'lab.leaf.browser.agents.description': 'Agents that operate the browser.',
      'lab.leaf.browser.agents.b1': 'Browser agent roster',
      'lab.leaf.browser.agents.b2': 'Status filters',
      'lab.leaf.browser.agents.b3': 'Agent chat + trajectory',
      'lab.leaf.files.workspace.title': 'Workspace',
      'lab.leaf.files.workspace.description': 'The local workspace this project develops in.',
      'lab.leaf.files.workspace.b1': 'Workspace binding',
      'lab.leaf.files.workspace.b2': 'Working directory policy',
      'lab.leaf.files.github.title': 'GitHub Repo',
      'lab.leaf.files.github.description': 'The repository this project publishes to.',
      'lab.leaf.files.github.b1': 'Repository binding',
      'lab.leaf.files.github.b2': 'Branch and PR flow',
      'lab.leaf.files.github.b3': 'Publish loop integration',
    }

    const ZH = {
      panel: 'Coding Lab',
      panelDev: 'Coding Lab（开发）',
      title: 'Coding Lab',
      subtitle: '目标、看板、知识、仓库与看门狗集中在一处。',
      refresh: '刷新',
      newTask: '新建任务',
      newGoal: '新建目标',
      loading: '正在加载看板…',
      project: '项目',
      tabBoard: '看板',
      tabDashboard: '仪表盘',
      dashboardSession: '会话',
      dashboardNoSession: '没有活动会话。先在对话中开始一轮，然后返回。',
      dashboardEmpty: '该会话在最近 400 条事件中没有步骤。',
      dashboardSummary: '摘要',
      dashboardPreview: '预览',
      dashboardRaw: '原始',
      dashboardSteps: '步骤',
      dashboardDuration: '耗时',
      dashboardTokens: '令牌',
      dashboardTool: '工具',
      tabGoals: '目标',
      tabPlugins: '插件',
      tabLibrary: '知识库',
      tabRepos: '工作区',
      tabWatchdog: '看门狗',
      tabAgents: '智能体',
      noAgent: '无智能体',
      'view.reason': '推理',
      'view.chat': '对话',
      'view.goal': '目标',
      'view.pause': '暂停',
      chatEmpty: '还没有消息。',
      goalObjective: '目标',
      noGoal: '该智能体没有进行中的目标。',
      pauseNow: '立即暂停智能体',
      notRunning: '未运行',
      pauseHint: '暂停会取消当前回合，然后用「对话」告诉它接下来做什么。',
      pausedHint: '当前没有运行。用「对话」发送评论即可启动。',
      steerInline: '指导该智能体 —— Enter 发送，Shift+Enter 换行',
      send: '发送',
      'activity.running': '正在工作',
      'activity.waiting': '等待中',
      'activity.finished': '已完成',
      'activity.idle': '空闲',
      planTitle: '任务',
      noPlan: '还没有任务列表。',
      roleLabel: '智能体角色',
      'role.auto': '自动',
      'role.research': '研究',
      'role.plan': '规划',
      'role.plan_review': '方案评审',
      'role.coding': '编码',
      'role.review': '评审',
      'role.watchdog': '看门狗',
      'role.project_manager': '项目经理',
      'role.orchestrator': '编排者',
      'role.lead': '负责人',
      'role.unclassified': '未分类',
      emptyBoard: '还没有任务。创建第一个任务，或让智能体规划工作。',
      emptyGoals: '还没有目标。目标是每个任务的验收意图。',
      emptyLibrary: '还没有笔记。智能体会用 pm_knowledge 写入。',
      emptyRepos: '还没有登记仓库。把项目涉及的仓库都加进来。',
      emptySkills: '还没有索引技能。可让智能体运行技能索引，或放入 SKILL.md 目录。',
      emptyWatchdog: '没有看门狗事件：没有暂停或观察记录。',
      'column.backlog': '待办',
      'column.ready': '就绪',
      'column.in_progress': '进行中',
      'column.review': '评审',
      'column.done': '完成',
      'priority.low': '低',
      'priority.normal': '普通',
      'priority.high': '高',
      'priority.urgent': '紧急',
      'goalStatus.planned': '计划',
      'goalStatus.active': '进行中',
      'goalStatus.at_risk': '有风险',
      'goalStatus.done': '完成',
      goalNone: '不关联目标',
      goalProgress: '进度',
      goalTasks: '任务',
      taskGoal: '目标',
      taskDetail: '详情',
      taskMove: '移动到',
      taskDelete: '删除任务',
      taskOwner: '负责人',
      taskLabels: '标签，用逗号分隔',
      taskSave: '保存修改',
      taskCreate: '创建任务',
      taskTitle: '标题',
      taskPlaceholder: '要做什么，以及如何证明完成',
      formGoal: '目标',
      formPriority: '优先级',
      formColumn: '列',
      formCreate: '创建',
      formCancel: '取消',
      knowledgeSearch: '搜索知识库',
      knowledgeNew: '新建笔记',
      knowledgeTitle: '标题',
      knowledgeBody: '笔记正文（Markdown）',
      knowledgeTags: '标签，用逗号分隔',
      knowledgeSave: '保存笔记',
      skillsTitle: '技能索引',
      skillsCount: '已索引',
      plPlugins: '个插件',
      plEnabled: '启用',
      plOff: '关闭',
      plSkills: '技能',
      plTools: '工具',
      plSearchPlaceholder: '搜索插件',
      plHero: '按你正在做的工作查找插件。',
      plInstalled: '已安装',
      plToolsTab: '工具',
      plSkillsTab: '技能',
      plFavorites: '收藏',
      plFavoritePurpose: '你经常使用的插件。',
      plFavoriteHint: '点击星标即可把插件放进收藏。',
      plStar: '加入收藏',
      plUnstar: '取消收藏',
      plPrimaryTag: '主要标签',
      plTags: '标签',
      plVia: '来自',
      plConnected: '已连接',
      plNotConnected: '未连接',
      plInstalledResults: '个匹配结果',
      plNoInstalledMatch: '没有匹配的已安装插件。',
      plMarketTitle: '插件市场',
      plMarketFor: '搜索结果：',
      plSearchMarket: '搜索插件市场',
      plSearching: '正在搜索插件市场…',
      plClear: '清除搜索',
      'tag.plan': '规划',
      'tag.research': '研究',
      'tag.coding': '编码',
      'tag.review': '评审',
      'tag.testing': '测试',
      'tag.repo': '代码库管理',
      'tag.database': '数据库',
      'tag.llm': '大模型',
      'tag.messaging': '消息',
      'tag.shell': '外壳',
      'tag.integration': '外壳集成',
      'tag.system': '系统设置',
      'tag.favorites': '收藏',
      'folder.system-shell': '系统外壳',
      'folder.settings': '设置',
      'folder.harness': '框架界面与功能',
      plMarket: '市场',
      plMarketHint: '按意图搜索仓库',
      plSearch: '搜索',
      plMarketEmpty: '输入关键词，在 GitHub 生态中搜索适合该项目的插件包。',
      plNoResults: '没有匹配结果。',
      plOpen: '打开',
      plCategory: '主要标签',
      plNoTools: '该包名下没有工具。',
      plBack: '插件',
      plState: '状态',
      plEntry: '补丁条目',
      plPhase: '阶段',
      plNoSkills: '该包未注册技能。',
      addRepo: '添加工作区',
      repoChoose: '选择文件夹',
      repoPath: '绝对路径',
      repoName: '显示名称',
      repoRole: '用途',
      repoAdd: '添加',
      repoRemove: '移除',
      repoStatusRefresh: '刷新状态',
      preview: '预览',
      previewPath: '页面路径',
      previewReload: '重新加载',
      workHere: '在此工作',
      envTitle: '环境',
      envDev: '工作区开发服务器 URL',
      envProd: '公开 URL（Cloudflare）',
      envSave: '保存',
      envLocal: '工作区',
      envProduction: '公开',
      cfLoad: '加载 Cloudflare 站点',
      cfUse: '使用',
      cfTitle: 'Cloudflare',
      cfConnected: '已连接',
      cfNotConnected: '未连接',
      cfDisconnect: '断开连接',
      cfToken: 'API 令牌',
      cfConnect: '使用令牌连接',
      cfOauth: '或使用 OAuth 登录',
      cfOauthNote: '需要先在此 Cloudflare 账户中注册 OAuth 客户端，而注册本身需要 API 令牌，因此请先用令牌连接。若要让其他人登录，客户端必须是公开的，并带有你自有域名上的回调地址。',
      cfClientId: 'OAuth 客户端 ID',
      cfClientSecret: 'OAuth 客户端密钥',
      cfSignIn: '使用 Cloudflare 登录',
      cfConnectNow: '连接 Cloudflare',
      sbTitle: 'Supabase',
      sbToken: '访问令牌',
      sbConnect: '连接 Supabase',
      sbProjects: '项目',
      sbSelect: '选择',
      sbProject: '项目',
      sbRef: '引用',
      sbRegion: '区域',
      sbDatabase: '数据库',
      sbHint: '粘贴 Supabase 个人访问令牌（sbp_…）。选择项目后会为智能体注册官方 Supabase MCP 服务器，并为本工作区添加数据库技能。',
      sbMcp: 'MCP 服务器',
      envDomain: '要配置的公开域名',
      openRepo: '打开仓库面板',
      cpLocal: '本地',
      cpGithub: 'GitHub',
      cpHosting: '托管',
      cpPlugins: '期望插件',
      cpSecrets: '密钥',
      cpConnect: '连接',
      cpNotConnected: '未连接',
      cpPath: '路径',
      cpBranch: '分支',
      cpDirty: '变更',
      cpRemote: '远程',
      cpDomain: '域名',
      cpPublicServer: '公开服务器',
      cpDevServer: '开发服务器',
      cpDatabase: '数据库',
      cpProvider: '提供方',
      cpConfigure: '配置',
      cpSave: '保存',
      cpAdd: '添加',
      cpRemove: '移除',
      projects: '项目',
      projectsHint: '打开项目以查看其看板、仓库与智能体。',
      projectsTabHint: '在对话旁打开项目及其仓库。',
      codingLab: '编码实验室',
      codingLabTabHint: '在对话旁显示看板、工作区与智能体。',
      cpRepos: '仓库',
      cpOpen: '待办',
      ghAccount: '账号',
      ghScopes: '权限',
      ghSource: '凭据来源',
      ghLocal: '本地文件夹',
      ghSignedOut: '未登录',
      ghChoose: '选择仓库',
      ghSignIn: '使用 GitHub 登录',
      ghUseToken: '使用令牌',
      ghCode: '一次性代码',
      ghOpen: '打开验证页面',
      ghCopy: '复制代码',
      ghCopied: '已复制。',
      ghDeviceHint: '打开链接，输入代码并授权，然后刷新面板。',
      ghFilter: '筛选仓库',
      ghReauth: '重新授权',
      ghSignOut: '退出登录',
      ghLink: '关联',
      cpSecretsHint: '仅记录名称，值保存在 .secrets.env 或凭据库中。',
      cpBack: '返回',
      fsPick: '选择工作区文件夹',
      fsChange: '更改',
      fsIgnore: '忽略',
      fsIgnoreHint: '在 .gitignore 中切换该路径',
      fsName: '名称',
      fsSize: '大小',
      fsNewFile: '新建文件',
      fsNewFolder: '新建文件夹',
      fsRename: '重命名',
      fsDelete: '删除',
      cpGithubHint: '远程地址从 git 自动读取。保存其他 URL 可覆盖。',
      cpGithubEmpty: '此工作区没有远程地址。粘贴 GitHub 仓库 URL 以关联。',
      cpHostingHint: '为该仓库指定域名及其背后的服务器。留空表示跳过。',
      cpPluginsHint: '该仓库在被处理时所需的插件。',
      prodNotSet: '该仓库还没有公开 URL。请在「环境」中填写，或选择一个 Cloudflare 部署。',
      openTab: '新标签打开',
      repoScan: '扫描文件夹',
      repoScanHint: '在文件夹下查找 git 仓库并全部登记。',
      repoScanRoot: '要扫描的文件夹',
      repoScanDepth: '文件夹层级',
      repoScanRun: '扫描',
      ack: '确认',
      ackNote: '指导备注（可选）',
      ackSave: '保存',
      acked: '已确认',
      repoBranch: '分支',
      repoDirty: '变更文件',
      repoAhead: '领先',
      repoBehind: '落后',
      repoUnavailable: '状态不可用',
      watchdogMode: '模式',
      watchdogAlerts: '执行告警',
      watchdogEvents: '最近的暂停与观察',
      watchdogClear: '清空',
      watchdogEmptyAlerts: '没有执行告警。',
      watchdogExpand: '展开详情',
      watchdogCollapse: '收起详情',
      watchdogReasoning: '推理过程',
      watchdogNoReasoning: '此操作没有捕获推理。',
      watchdogToolCall: '工具调用',
      watchdogContext: '上下文',
      watchdogFile: '文件',
      watchdogSteerPlaceholder: '告诉代理要改变什么…',
      watchdogSendSteer: '发送指令',
      watchdogSteerSent: '已记录指令',
      watchdogSteerDelivered: '已送达代理',
      watchdogSteerQueued: '已排队——将在下一次工具调用前送达',
      watchdogSessionHistory: '会话历史',
      watchdogSessionHistoryEmpty: '还没有会话摘要。请在每圈结束时生成摘要。',
      watchdogBlocked: '已阻止',
      watchdogBypassed: '尝试绕过',
      watchdogAcknowledged: '已确认',
      watchdogSteered: '已发送指令',
      watchdogWorkspaces: '工作区策略',
      watchdogNoWorkspacePolicy: '无工作区策略——适用上层默认值',
      watchdogRepeatedCall: 'repeated-call（内联规则，不在注册表中）',
      signalGoalBlocked: '目标受阻',
      signalGoalCap: '目标轮次上限',
      signalJobStuck: '任务卡住',
      signalGateFailed: '评审门禁失败',
      signalGateStale: '评审结果过期',
      'decision.asked': '暂停等待批准',
      'decision.denied': '已拒绝',
      'decision.observed': '已观察',
      errorPrefix: '请求失败',
      close: '关闭',
      goalTitle: '目标标题',
      goalDetail: '完成的定义',
      create: '创建',
      projectNew: '创建第一个项目',
      projectNewHint: '项目拥有看板上的目标与任务。给它一个短键和名称，其余都可以之后由智能体调整。',
      projectKey: '键（例如 CORE）',
      projectName: '项目名称',
      projectDescription: '这个项目用来做什么？',
      projectCreate: '创建项目',
      projectNewTile: '新建项目',
      tileNoPreview: '暂无预览',
      tabBrowser: '浏览器',
      browserLabel: '预览浏览器',
      browserTabs: '已打开的预览',
      browserEmpty: '尚未打开预览。',
      browserCloseTab: '关闭预览',
      // Plugin Marketplace —— 一级目录页面。
      libraryPanel: 'Plugin Marketplace',
      libraryTitle: 'Plugin Marketplace',
      librarySubtitle: '查找、比较并挂载这项工作所需的插件。',
      libraryHero: '为这项工作找到合适的插件',
      librarySearch: '搜索插件',
      libraryRefresh: '刷新',
      libraryLoading: '正在加载Plugin Marketplace…',
      libraryLoadError: 'Plugin Marketplace无法加载',
      libraryShowSystem: '显示框架内部插件',
      libraryHideSystem: '隐藏框架内部插件',
      libraryOnlyInternals: '仅内部插件',
      libraryTags: '标签',
      libraryShowing: '显示',
      libraryRetry: '重试',
      libraryReviewsUnavailable: '暂时无法查看评论',
      libraryYourRating: '你的评分',
      libraryReview: '你的评论',
      libraryAll: '全部',
      libraryOf: '/',
      libraryAllTags: '全部标签',
      libraryPermission: '权限',
      libraryVerification: '验证状态',
      librarySort: '排序',
      librarySortRecommended: '推荐',
      librarySortName: '名称',
      librarySortNewest: '最新',
      libraryNoResults: '没有符合筛选条件的插件。请清除搜索或选择其他标签。',
      libraryLoadMore: '加载更多',
      libraryAddToProject: '加入项目',
      libraryAdd: '添加',
      libraryAddedTo: '已加入',
      libraryChooseProject: '选择项目',
      libraryLocalNote: '已保存到此项目；登录后即可共享',
      libraryRemove: '移除',
      libraryTools: '工具',
      libraryNoTools: '该插件没有公开工具。',
      libraryGates: '门禁',
      libraryNoGates: '没有声明门禁。',
      libraryEntitlements: '所需权限',
      libraryNoEntitlements: '无需额外权限。',
      librarySource: '来源',
      libraryOpenSource: '打开来源链接',
      libraryNoDescription: '该插件还没有描述。',
      libraryBack: 'Plugin Marketplace',
      librarySignIn: '登录',
      librarySignOut: '退出登录',
      libraryAccountTitle: '登录或创建账号',
      libraryEmail: '邮箱',
      libraryPassword: '密码',
      libraryDisplayName: '显示名称',
      libraryFree: '账号免费。',
      libraryCreateAccount: '创建账号',
      libraryWorking: '请稍候…',
      libraryServiceOff: 'Plugin Marketplace服务尚未配置。',
      libraryServiceOffHint: '你可以浏览本地目录；登录、评分和评论需要该服务。',
      libraryReviews: '评论',
      libraryAverage: '平均分',
      libraryRatings: '个评分',
      libraryNoReviews: '还没有评论。成为第一个评分的人。',
      librarySignInToRate: '登录后即可为该插件评分',
      libraryWriteReview: '写评论',
      libraryReviewPlaceholder: '其他团队应该知道这个插件的什么？（最多 2000 字）',
      libraryPostReview: '发布评论',
      libraryPosting: '正在发布…',
      libraryRatingRequired: '请选择 1 到 5 星。',
      librarySortRecent: '最新',
      librarySortHelpful: '最有帮助',
      librarySortVerified: '已验证项目',
      libraryHelpful: '有帮助',
      libraryReply: '回复',
      libraryReplyPlaceholder: '回复这条评论…',
      librarySendReply: '发送回复',
      libraryVerifiedProject: '已验证项目',
      libraryStars: '星',
      libraryReviewsError: '暂时无法读取评论。',
      'verification.gate-verified': '门禁验证',
      'verification.association-approved': '协会认证',
      'verification.community': '社区',
      'verification.unverified': '未验证',
      'tier.marketplace.read': '只读',
      'tier.workspace.write': '工作区写入',
      // 项目运行手册 —— 该项目实际使用的插件。
      tabRunbook: '运行手册',
      runbookTitle: '运行手册',
      runbookHint: '该项目在被处理时所需的插件。',
      runbookEmpty: '尚未挂载插件。打开侧边栏的「Plugin Marketplace」，添加这个项目的编码运行手册所需要的插件。',
      runbookCopy: '复制运行手册',
      runbookCopied: '已复制',
      runbookRemove: '移除',
      runbookTools: '工具',
      runbookWhy: '原因',
      runbookNote: '备注',
      runbookNoNote: '—',
      runbookNotInCatalog: '不在本地目录中',
      runbookUnknown: '未知',
      runbookCount: '个已挂载',
      runbookFallback: '无法使用剪贴板。请选择下面的运行手册并手动复制。',
      // Runbooks —— 一级运行手册库。
      runbooksPanel: 'Runbooks',
      runbooksTitle: 'Runbooks',
      runbooksSubtitle: '这个框架可以执行的成果循环与流程——已索引、已分类，一键打开新会话。',
      runbooksSearch: '搜索运行手册',
      runbooksAll: '全部',
      runbooksLoading: '正在读取 runbooks/index.json…',
      runbooksError: '无法加载运行手册索引',
      runbooksRetry: '重试',
      runbooksRefresh: '刷新',
      runbooksEmpty: '还没有索引任何运行手册。请运行 node tools/index-runbooks.mjs，然后刷新。',
      runbooksNoMatch: '没有符合搜索与分类条件的运行手册。',
      runbooksRun: '运行',
      runbooksRunning: '正在打开…',
      runbooksOpened: '已打开新会话并载入运行手册提示。检查后按 Enter 开始。',
      runbooksCopied: '提示已复制到剪贴板。请粘贴到新会话中。',
      runbooksRunFailed: '既无法打开新会话，也无法使用剪贴板。',
      runbooksWords: '字',
      runbooksMinutes: '分钟阅读',
      runbooksReferences: '参考记录',
      runbooksReferencesHint: '评审、验证与笔记——不是运行手册。',
      runbooksShowing: '显示',
      runbooksOf: '/',
      runbooksStatus: '状态',
      // Project Lab —— 从 Linux 客户端移植的右侧分栏项目菜单。
      'lab.panel': '项目实验室',
      'lab.guide': '对话旁的项目、菜单及其页面。',
      'lab.phase': '实时看板',
      'lab.crumb.label': '面包屑',
      'lab.crumb.home': '项目实验室',
      'lab.board.title': '项目',
      'lab.board.subtitle': '看板正在运行的项目。打开一个以查看其菜单。',
      'lab.board.live': '数据来自看板：项目、目标、任务与仓库都来自 pm_* 工具写入的同一份文档。',
      'lab.board.count': '个项目',
      'lab.board.empty': '还没有项目。请从 Coding Lab 页面创建一个。',
      'lab.project.subtitle': '每个菜单都会在对话旁打开一个页面。',
      'lab.project.banner': '菜单读取自实时看板。看板有数据的页面显示实时数据，没有的显示脚手架占位。',
      'lab.project.menus': '项目菜单',
      'lab.project.menusHint': '该项目的维修墙。',
      'lab.group.workers.note': '将作为智能体名册落地，可按工作中或空闲筛选；研究还可筛选已暂停。',
      'lab.group.loops.note': '每个循环都是一个进站包：运行手册、知识库、技能、工作流与自动化。一轮工作即一圈。',
      'lab.page.placeholder': '占位',
      'lab.page.what': '这里将落地什么',
      'lab.page.body': '该界面尚未接入看板。菜单及其数据契约已经就位。',
      'lab.page.back': '返回',
      'lab.status.active': '活跃',
      'lab.status.archived': '已归档',
      'lab.meta.repos': '仓库',
      'lab.meta.open': '待办',
      'lab.meta.tasks': '任务',
      'lab.meta.goals': '目标',
      'lab.meta.agents': '智能体',
      'lab.meta.items': '项',
      'lab.live.title': '看板现状',
      'lab.live.empty': '看板还没有记录该页面的数据。',
      'lab.live.progress': '进度',
      'lab.live.mode': '看门狗模式',
      'lab.live.enabled': '看门狗',
      'lab.live.alerts': '执行告警',
      'lab.live.events': '最近暂停',
      'lab.live.on': '开启',
      'lab.live.off': '关闭',
      'lab.live.noRemote': '无远程',
      'lab.bullets.worker1': '所有智能体，可按工作中或空闲筛选',
      'lab.bullets.workerResearch1': '所有智能体，可按工作中、空闲或已暂停筛选',
      'lab.bullets.worker2': '智能体对话 + 轨迹',
      'lab.bullets.worker3': '运行在自动化之上',
      'lab.bullets.loop1': '组合：运行手册、知识库、技能、工作流、自动化',
      'lab.bullets.loop2': '一轮工作即一圈',
      'lab.section.projectManager.title': '项目经理',
      'lab.section.projectManager.description': '负责项目计划、状态与团队运作全貌。',
      'lab.section.projectManager.b1': '项目概览与状态',
      'lab.section.projectManager.b2': '团队焦点与优先级',
      'lab.section.projectManager.b3': '决策与升级',
      'lab.section.agentLab.title': '智能体实验室',
      'lab.section.agentLab.description': '指导团队、研究与规划项目、监控自主智能体、引导、查看活动并使用工具。所有智能体都运行在自动化之上。',
      'lab.section.agentLab.b1': '研究与规划项目',
      'lab.section.agentLab.b2': '监控自主智能体',
      'lab.section.agentLab.b3': '引导、查看活动并使用工具',
      'lab.section.agentLab.b4': '每个智能体都运行在自动化之上',
      'lab.section.advisory.title': '顾问团队',
      'lab.section.advisory.description': '战略板凳席：焦点、身份与机会，以及报价。',
      'lab.section.management.title': '项目管理',
      'lab.section.management.description': '维修墙：监督、自动化、燃料、圈数与教练。',
      'lab.section.workers.title': '工人',
      'lab.section.workers.description': '维修团队：在各个环节执行工作的智能体。',
      'lab.section.loops.title': '循环实验室',
      'lab.section.loops.description': '进站：每一轮工作即一圈的环境。',
      'lab.section.browser.title': '网页浏览器',
      'lab.section.browser.description': '启动浏览器并管理操作它的智能体。',
      'lab.section.files.title': '文件系统',
      'lab.section.files.description': '工作区与 GitHub 仓库绑定。',
      'lab.leaf.advisory.business.title': '商业顾问',
      'lab.leaf.advisory.business.description': '管理焦点与优先级。',
      'lab.leaf.advisory.business.b1': '焦点与优先级',
      'lab.leaf.advisory.business.b2': '智能体对话',
      'lab.leaf.advisory.business.b3': '轨迹',
      'lab.leaf.advisory.marketing.title': '营销顾问',
      'lab.leaf.advisory.marketing.description': '负责身份、机会与客户旅程。',
      'lab.leaf.advisory.marketing.b1': '身份与机会',
      'lab.leaf.advisory.marketing.b2': '垂直市场与商业模式',
      'lab.leaf.advisory.marketing.b3': '目标客户与期望成果',
      'lab.leaf.advisory.marketing.b4': '不期望的结果与客户旅程',
      'lab.leaf.advisory.marketing.b5': '智能体对话 + 轨迹',
      'lab.leaf.advisory.sales.title': '销售顾问',
      'lab.leaf.advisory.sales.description': '负责产品、报价与价值增值点。',
      'lab.leaf.advisory.sales.b1': '产品与服务；旅程中的价值增值',
      'lab.leaf.advisory.sales.b2': '竞争与无法抗拒的报价',
      'lab.leaf.advisory.sales.b3': '无摩擦入门与增量价值',
      'lab.leaf.advisory.sales.b4': '网络效应与平台经济学',
      'lab.leaf.advisory.sales.b5': '智能体对话 + 轨迹',
      'lab.leaf.management.roles.title': '角色与运行手册',
      'lab.leaf.management.roles.description': '看板中带验收意图与进度的目标，就是当前的角色契约。',
      'lab.leaf.management.supervisor.title': '项目监督者',
      'lab.leaf.management.supervisor.description': '项目看门狗。',
      'lab.leaf.management.supervisor.b1': '监视项目漂移',
      'lab.leaf.management.supervisor.b2': '智能体对话 + 轨迹',
      'lab.leaf.management.manager.title': '经理',
      'lab.leaf.management.manager.description': '管理自动化。',
      'lab.leaf.management.manager.b1': '拥有自动化定义',
      'lab.leaf.management.manager.b2': '智能体对话 + 轨迹',
      'lab.leaf.management.fuel.title': '燃料经理',
      'lab.leaf.management.fuel.description': '管理 LLM。',
      'lab.leaf.management.fuel.b1': '模型选择与容量',
      'lab.leaf.management.fuel.b2': '每圈燃料与成本',
      'lab.leaf.management.fuel.b3': '智能体对话 + 轨迹',
      'lab.leaf.management.pitcrew.title': '维修团队经理',
      'lab.leaf.management.pitcrew.description': '管理比赛圈数。',
      'lab.leaf.management.pitcrew.b1': '圈数规划与节奏',
      'lab.leaf.management.pitcrew.b2': '进站排序',
      'lab.leaf.management.pitcrew.b3': '智能体对话 + 轨迹',
      'lab.leaf.management.coach.title': '教练',
      'lab.leaf.management.coach.description': '分析遥测并改进系统。',
      'lab.leaf.management.coach.b1': '遥测复盘',
      'lab.leaf.management.coach.b2': '系统改进',
      'lab.leaf.management.coach.b3': '智能体对话 + 轨迹',
      'lab.leaf.workers.research.title': '研究',
      'lab.leaf.workers.research.description': '维修团队智能体：研究。',
      'lab.leaf.workers.review.title': '复审',
      'lab.leaf.workers.review.description': '维修团队智能体：复审。',
      'lab.leaf.workers.coding.title': '编码',
      'lab.leaf.workers.coding.description': '维修团队智能体：编码。',
      'lab.leaf.workers.staging.title': '预发',
      'lab.leaf.workers.staging.description': '维修团队智能体：预发。',
      'lab.leaf.workers.publishing.title': '发布',
      'lab.leaf.workers.publishing.description': '维修团队智能体：发布。',
      'lab.leaf.workers.marketing.title': '营销',
      'lab.leaf.workers.marketing.description': '维修团队智能体：营销。',
      'lab.leaf.workers.sales.title': '销售',
      'lab.leaf.workers.sales.description': '维修团队智能体：销售。',
      'lab.leaf.workers.monitoring.title': '监控',
      'lab.leaf.workers.monitoring.description': '维修团队智能体：监控。',
      'lab.leaf.loops.research.title': '研究',
      'lab.leaf.loops.research.description': '进站环境：研究。',
      'lab.leaf.loops.planning.title': '规划',
      'lab.leaf.loops.planning.description': '进站环境：规划。',
      'lab.leaf.loops.review.title': '复审',
      'lab.leaf.loops.review.description': '进站环境：复审。',
      'lab.leaf.loops.staging.title': '预发',
      'lab.leaf.loops.staging.description': '进站环境：预发。',
      'lab.leaf.loops.publishing.title': '发布',
      'lab.leaf.loops.publishing.description': '进站环境：发布。',
      'lab.leaf.loops.marketing.title': '营销',
      'lab.leaf.loops.marketing.description': '进站环境：营销。',
      'lab.leaf.loops.sales.title': '销售',
      'lab.leaf.loops.sales.description': '进站环境：销售。',
      'lab.leaf.loops.monitoring.title': '监控',
      'lab.leaf.loops.monitoring.description': '进站环境：监控。',
      'lab.leaf.browser.launch.title': '启动浏览器',
      'lab.leaf.browser.launch.description': '为该打开受管浏览器。',
      'lab.leaf.browser.launch.b1': '启动控制',
      'lab.leaf.browser.launch.b2': '会话隔离',
      'lab.leaf.browser.agents.title': '浏览器智能体',
      'lab.leaf.browser.agents.description': '操作浏览器的智能体。',
      'lab.leaf.browser.agents.b1': '浏览器智能体名册',
      'lab.leaf.browser.agents.b2': '状态筛选',
      'lab.leaf.browser.agents.b3': '智能体对话 + 轨迹',
      'lab.leaf.files.workspace.title': '工作区',
      'lab.leaf.files.workspace.description': '该项目开发所用的本地工作区。',
      'lab.leaf.files.workspace.b1': '工作区绑定',
      'lab.leaf.files.workspace.b2': '工作目录策略',
      'lab.leaf.files.github.title': 'GitHub 仓库',
      'lab.leaf.files.github.description': '该项目发布的仓库。',
      'lab.leaf.files.github.b1': '仓库绑定',
      'lab.leaf.files.github.b2': '分支与 PR 流程',
      'lab.leaf.files.github.b3': '发布循环集成',
    }

    const CSS = `
.po-root { position:relative; display:flex; flex-direction:column; height:100%; min-height:0; background:var(--dsw-alias-bg-base, Canvas); color:var(--dsw-alias-label-primary, CanvasText); font-size:13px; color-scheme:light; }
/* Native select popups, checkboxes and scrollbars follow the app theme. */
[data-ds-dark-theme] .po-root { color-scheme:dark; }
.po-root option { background:var(--dsw-alias-bg-layer-1, Canvas); color:var(--dsw-alias-label-primary, CanvasText); }
.po-header { position:sticky; top:0; z-index:30; flex:none; display:flex; align-items:center; gap:10px; padding:16px 20px 12px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); background:var(--dsw-alias-bg-base, Canvas); }
.po-titles { display:flex; flex-direction:column; gap:2px; margin-right:auto; min-width:0; }
.po-title { font-size:16px; font-weight:600; display:flex; align-items:center; gap:8px; }
.po-subtitle { font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-badge { font-size:11px; font-weight:500; padding:1px 7px; border-radius:999px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.15)); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); text-transform:lowercase; }
.po-badge.pause { color:var(--dsw-alias-state-warn-primary, #b26b00); border-color:currentColor; }
.po-badge.deny { color:var(--dsw-alias-state-error-primary, #c02a2a); border-color:currentColor; }
.po-badge.observe { color:var(--dsw-alias-state-success-primary, #1f7a3d); border-color:currentColor; }
.po-select, .po-input, .po-textarea { font:inherit; color:inherit; background:var(--dsw-alias-bg-base, Canvas); border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.15)); border-radius:8px; padding:5px 8px; outline:none; }
.po-select:focus-visible, .po-input:focus-visible, .po-textarea:focus-visible, .po-button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary, #3964fe); outline-offset:1px; }
.po-button { font:inherit; color:var(--dsw-alias-label-primary, CanvasText); background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.15)); border-radius:8px; padding:5px 10px; cursor:pointer; white-space:nowrap; }
.po-button:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.04)); }
.po-button.primary { background:var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary, #3964fe)); border-color:transparent; color:var(--dsw-alias-bg-base, #fff); }
.po-button.primary:hover { background:var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary, #3964fe)); }
.po-button.danger { color:var(--dsw-alias-state-error-primary, #c02a2a); }
.po-button:disabled { opacity:.5; cursor:default; }
.po-tabs { display:flex; gap:2px; padding:8px 20px 0; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); overflow-x:auto; }
.po-tab { font:inherit; border:0; background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); padding:7px 10px; border-radius:8px 8px 0 0; cursor:pointer; border-bottom:2px solid transparent; }
.po-tab[aria-selected="true"] { color:var(--dsw-alias-label-primary, CanvasText); border-bottom-color:var(--dsw-alias-brand-primary, #3964fe); font-weight:500; }

.po-body { flex:1; min-height:0; overflow:auto; padding:16px 20px 28px; }
/* The preview browser owns its canvas: the iframe stack supplies the height. */
.po-body.browser { padding:0; overflow:hidden; display:flex; flex-direction:column; }
.po-error { margin:0 0 12px; padding:8px 10px; border-radius:8px; border:0.5px solid var(--dsw-alias-state-error-primary, #c02a2a); color:var(--dsw-alias-state-error-primary, #c02a2a); font-size:12px; }
.po-board { display:grid; grid-template-columns:repeat(5, minmax(180px, 1fr)); gap:12px; align-items:start; }
@media (max-width: 1100px) { .po-board { grid-template-columns:repeat(2, minmax(180px, 1fr)); } }
.po-column { background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:12px; padding:10px; min-height:120px; display:flex; flex-direction:column; gap:8px; }
.po-column-head { display:flex; align-items:center; gap:6px; padding:2px 2px 4px; }
.po-column-name { font-weight:600; font-size:12px; letter-spacing:.02em; text-transform:uppercase; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-count { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin-right:auto; }
.po-add { border:0; background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); cursor:pointer; font-size:15px; line-height:1; padding:2px 5px; border-radius:6px; }
.po-add:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.06)); }
.po-card { text-align:left; font:inherit; color:inherit; background:var(--dsw-alias-bg-layer-2, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:10px; padding:8px 9px; cursor:pointer; display:flex; flex-direction:column; gap:5px; }
.po-card:hover { border-color:var(--dsw-alias-border-l2, rgba(0,0,0,.16)); }
.po-card.dragging { opacity:.4; }
.po-card.drop { border-color:var(--dsw-alias-brand-primary, #3964fe); box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary, #3964fe); }
.po-column.drop { border-color:var(--dsw-alias-brand-primary, #3964fe); background:var(--dsw-alias-bg-layer-2, Canvas); }
.po-card-top { display:flex; align-items:center; gap:6px; }
.po-id { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-variant-numeric:tabular-nums; }
.po-dot { width:6px; height:6px; border-radius:50%; flex:none; }
.po-dot.high { background:var(--dsw-alias-state-warn-primary, #b26b00); }
.po-dot.urgent { background:var(--dsw-alias-state-error-primary, #c02a2a); }
.po-dot.low { background:var(--dsw-alias-state-idle-primary, rgba(0,0,0,.3)); }
.po-dot.normal { background:var(--dsw-alias-brand-primary, #3964fe); }
.po-card-title { font-size:13px; line-height:1.35; }
.po-card-meta { display:flex; flex-wrap:wrap; gap:4px; }
.po-chip { font-size:11px; padding:1px 6px; border-radius:999px; background:var(--dsw-alias-bg-module-platform, rgba(0,0,0,.05)); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-empty { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:12px; padding:14px 4px; text-align:center; }
.po-goals { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:12px; }
.po-goal { background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:12px; padding:12px 14px; display:flex; flex-direction:column; gap:8px; }
.po-goal-head { display:flex; align-items:center; gap:8px; }
.po-repo-ident { min-width:0; margin-right:auto; }
.po-repo-path { display:flex; gap:10px; margin-top:3px; font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow:hidden; }
.po-repo-local { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-repo-remote { color:#3FB950; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-goal-title { font-weight:600; font-size:14px; margin-right:auto; }
.po-progress { height:6px; border-radius:999px; background:var(--dsw-alias-bg-module-platform, rgba(0,0,0,.06)); overflow:hidden; }
.po-progress > span { display:block; height:100%; background:var(--dsw-alias-state-success-primary, #1f7a3d); border-radius:999px; }
.po-goal-detail { font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); white-space:pre-wrap; }
.po-row { display:flex; align-items:center; gap:8px; font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-section-title { font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:.04em; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); margin:4px 0 8px; }
.po-list { display:flex; flex-direction:column; gap:8px; }
.po-note { background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:10px; padding:10px 12px; cursor:pointer; text-align:left; font:inherit; color:inherit; }
.po-note:hover { border-color:var(--dsw-alias-border-l2, rgba(0,0,0,.16)); }
.po-note-title { font-weight:500; }
.po-note-excerpt { font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); margin-top:3px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.po-watchdog-detail { padding:2px 0 12px 18px; }
.po-pre { max-height:220px; overflow:auto; margin:0; padding:10px 12px; border-radius:8px; background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; line-height:1.5; white-space:pre-wrap; word-break:break-word; }
.po-code { max-height:220px; overflow:auto; margin:0; padding:10px 12px; border-radius:8px; background:var(--dsw-alias-bg-layer-2, rgba(0,0,0,.04)); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; line-height:1.5; }
.po-link { font-size:11.5px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); text-decoration:underline; }
.po-repo { display:flex; flex-direction:column; gap:4px; padding:21px 24px 21px 16px; }
.po-repo .po-goal-head { gap:12px; }
.po-repo .po-repo-ident { min-width:0; margin-right:auto; }
.po-repo-path { display:flex; gap:10px; margin-top:3px; font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow:hidden; }
.po-repo-local { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-repo-remote { color:#3FB950; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-goal-title { font-size:15px; }
.po-repo .po-icon-btn { font-size:17px; }
.po-repo-row { width:100%; text-align:left; cursor:pointer; font:inherit; color:inherit; }
.po-repo-row:hover { border-color:rgba(63,185,80,.45); }
.po-repo-row:focus-visible { outline:2px solid #3FB950; outline-offset:2px; }
.po-group { margin-bottom:18px; }
.po-group-head { display:flex; align-items:baseline; gap:8px; margin:0 0 8px; padding-bottom:6px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-group-name { font-size:12px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); }
.po-group-count { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-market-row { display:flex; align-items:center; gap:12px; padding:12px 14px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:10px; }
.po-segs { display:flex; gap:4px; background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.04)); padding:3px; border-radius:8px; }
.po-seg { border:0; background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); font:inherit; font-size:12px; padding:5px 10px; border-radius:6px; cursor:pointer; }
.po-seg.on { background:var(--dsw-alias-bg-layer-2, Canvas); color:var(--dsw-alias-label-primary, #111); box-shadow:0 1px 2px rgba(0,0,0,.08); }
.po-tool-row { display:flex; flex-direction:column; gap:3px; padding:10px 12px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:8px; }
.po-tool-desc { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-plugin-row { display:flex; align-items:center; gap:12px; width:100%; text-align:left; padding:14px 16px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.02)); border-radius:10px; color:inherit; font:inherit; cursor:pointer; }
.po-plugin-row:hover { border-color:rgba(63,185,80,.45); }
.po-dot { width:8px; height:8px; border-radius:50%; background:var(--dsw-alias-label-tertiary, rgba(0,0,0,.3)); flex:none; }
.po-dot.on { background:#3FB950; }
.po-plugin-ident { display:flex; flex-direction:column; gap:2px; min-width:0; margin-right:auto; }
.po-plugin-name { font-size:13.5px; font-weight:500; }
.po-plugin-module { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-plugin-skills { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-plugin-detail { margin-top:12px; padding:16px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:12px; }
.po-plugin-detail-title { font-size:17px; font-weight:600; margin-bottom:2px; }
.po-plugin-skill { padding:10px 12px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:8px; }
.po-plugin-skill-desc { font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); margin-top:3px; }
/* Plugin index: a search-first page, then folders tagged by the work they serve. */
.po-hero { display:flex; flex-direction:column; align-items:center; gap:12px; padding:14px 0 4px; }
.po-hero-title { font-size:14px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); text-align:center; }
.po-search { display:flex; align-items:center; gap:6px; width:min(680px, 100%); padding:0 7px 0 18px; height:52px; border-radius:999px; border:1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); background:var(--dsw-alias-bg-layer-2, Canvas); box-shadow:0 1px 3px rgba(0,0,0,.06); }
.po-search:focus-within { border-color:#3FB950; box-shadow:0 2px 8px rgba(63,185,80,.16); }
.po-search-ico { flex:none; display:flex; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-search-input { flex:1; min-width:0; height:100%; border:0; outline:none; background:transparent; font:inherit; font-size:15px; color:inherit; padding:0; }
.po-search-input::placeholder { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-search-input::-webkit-search-cancel-button { display:none; }
.po-search-clear { flex:none; width:28px; height:28px; border:0; border-radius:50%; background:transparent; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:16px; line-height:1; cursor:pointer; }
.po-search-clear:hover { background:rgba(0,0,0,.06); }
.po-search-go { flex:none; width:38px; height:38px; border:0; border-radius:50%; background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); display:flex; align-items:center; justify-content:center; cursor:pointer; }
.po-search-go:hover { background:rgba(63,185,80,.12); color:#3FB950; }
.po-search-go[disabled] { opacity:.35; cursor:default; }
.po-scopes { display:flex; justify-content:center; gap:2px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); width:100%; }
.po-scope { border:0; background:transparent; font:inherit; font-size:13px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); padding:8px 14px; border-bottom:2px solid transparent; cursor:pointer; }
.po-scope:hover { color:var(--dsw-alias-label-primary, #111); }
.po-scope.on { color:var(--dsw-alias-label-primary, #111); border-bottom-color:#3FB950; font-weight:600; }
.po-folder { margin:0 0 14px; }
.po-folder-head { display:flex; align-items:center; gap:10px; width:100%; padding:0 0 7px; margin:0 0 8px; border:0; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); background:transparent; font:inherit; color:inherit; text-align:left; cursor:pointer; }
.po-folder-static { cursor:default; }
.po-folder-name { font-size:13px; font-weight:600; letter-spacing:.02em; flex:none; }
.po-folder-count { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); flex:none; }
.po-folder-purpose { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin-right:auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-folder-chev { flex:none; width:8px; height:8px; margin-right:3px; border-right:1.5px solid var(--dsw-alias-label-secondary, rgba(0,0,0,.55)); border-bottom:1.5px solid var(--dsw-alias-label-secondary, rgba(0,0,0,.55)); transform:rotate(45deg); }
.po-folder-chev.open { transform:rotate(-135deg); }
.po-subfolder { margin:2px 0 12px 8px; padding-left:12px; border-left:1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-subfolder-head { display:flex; align-items:baseline; gap:8px; margin:0 0 6px; }
.po-subfolder-name { font-size:11.5px; font-weight:600; letter-spacing:.04em; text-transform:uppercase; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-subfolder-count { font-size:10.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-subfolder-purpose { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin-right:auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-plugin-row { display:flex; align-items:center; gap:8px; width:100%; padding:0; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.02)); border-radius:10px; color:inherit; }
.po-plugin-row:hover { border-color:rgba(63,185,80,.45); }
.po-plugin-hit { display:flex; align-items:center; gap:10px; flex:1; min-width:0; padding:12px 4px 12px 14px; border:0; background:transparent; font:inherit; color:inherit; text-align:left; cursor:pointer; }
.po-plugin-chev { flex:none; padding:0 12px 0 2px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.4)); font-size:15px; line-height:1; }
.po-plugin-tags { display:flex; gap:4px; flex:none; }
.po-tag { font-size:10.5px; padding:1px 7px; border-radius:999px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); white-space:nowrap; }
.po-plugin-tags-detail { flex-wrap:wrap; margin-top:2px; }
.po-star { flex:none; width:34px; height:34px; margin-right:6px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:16px; line-height:1; cursor:pointer; }
.po-star:hover { background:rgba(63,185,80,.1); color:#3FB950; }
.po-star.on { color:#d9a300; }
.po-star[disabled] { opacity:.45; cursor:default; }
.po-result-note { font-size:12px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin:0 0 8px; }
.po-market { margin-top:18px; }
.po-connections { display:flex; flex-direction:column; gap:8px; margin:0 0 12px; }
.po-connection-row { display:flex; align-items:center; gap:10px; padding:10px 14px; border:0.5px dashed var(--dsw-alias-border-l1, rgba(0,0,0,.14)); border-radius:10px; }
.po-repo-open { font-size:30px; line-height:1; opacity:.55; padding:0 4px; transition:opacity .15s, color .15s; }
.po-repo-open:hover { opacity:1; }
.po-mono { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; overflow-wrap:anywhere; }
.po-split { display:grid; grid-template-columns:minmax(0, 3fr) minmax(240px, 2fr); gap:20px; }
@media (max-width: 980px) { .po-split { grid-template-columns:1fr; } }
.po-alert { display:flex; gap:8px; align-items:flex-start; padding:7px 9px; border-radius:8px; border:0.5px solid var(--dsw-alias-state-warn-primary, #b26b00); font-size:12px; }
.po-alert.high { border-color:var(--dsw-alias-state-error-primary, #c02a2a); }
.po-event { display:grid; grid-template-columns:auto 1fr auto; gap:8px; align-items:start; padding:7px 0; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); font-size:12px; }
.po-event:last-child { border-bottom:0; }
.po-overlay { position:absolute; inset:0; background:rgba(0,0,0,.28); display:flex; justify-content:flex-end; z-index:60; }
.po-drawer { width:min(460px, 92vw); height:100%; overflow:auto; background:var(--dsw-alias-bg-layer-1, Canvas); border-left:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.15)); padding:18px 20px; display:flex; flex-direction:column; gap:12px; box-shadow:-8px 0 24px rgba(0,0,0,.12); }
.po-drawer-head { display:flex; align-items:flex-start; gap:8px; }
.po-drawer-title { font-size:15px; font-weight:600; margin-right:auto; }
.po-field { display:flex; flex-direction:column; gap:4px; }
.po-label { font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.04em; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-textarea { min-height:90px; resize:vertical; }
.po-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:auto; padding-top:8px; }
.po-modal { margin:auto; width:min(520px, 92vw); background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.12)); border-radius:14px; padding:18px 20px; display:flex; flex-direction:column; gap:10px; box-shadow:0 16px 48px rgba(0,0,0,.24); }
.po-modal .po-overlay { position:static; }
.po-banner { display:flex; align-items:center; justify-content:center; height:100%; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
/* The preview browser is a canvas surface: a tab strip over one live iframe per
   open view. It is never an overlay, so it cannot cover the page header. */
.po-browser { display:flex; flex-direction:column; flex:1; min-height:0; height:100%; }
.po-browser-tabs { display:flex; align-items:flex-end; gap:4px; padding:8px 12px 0; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); overflow-x:auto; flex:none; background:var(--dsw-alias-bg-layer-1, Canvas); }
.po-browser-tab { display:flex; align-items:center; border:0.5px solid transparent; border-bottom:0; border-radius:9px 9px 0 0; padding:0 0 0 2px; flex:none; }
.po-browser-tab.active { background:var(--dsw-alias-bg-base, Canvas); border-color:var(--dsw-alias-border-l1, rgba(0,0,0,.12)); }
.po-browser-tabbtn { display:flex; align-items:center; gap:7px; font:inherit; font-size:12px; border:0; background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); padding:7px 6px 7px 9px; cursor:pointer; border-radius:9px 0 0 0; max-width:260px; }
.po-browser-tab.active .po-browser-tabbtn { color:var(--dsw-alias-label-primary, CanvasText); font-weight:500; }
.po-browser-tabdot { width:7px; height:7px; border-radius:50%; flex:none; background:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-browser-tabdot[data-mode="production"] { background:var(--dsw-alias-brand-primary, #3964fe); }
.po-browser-tabname { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-browser-tabmode { font-size:10px; text-transform:uppercase; letter-spacing:.05em; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-browser-tabclose { font:inherit; border:0; background:transparent; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); cursor:pointer; padding:4px 9px 4px 3px; border-radius:0 9px 0 0; line-height:1; font-size:13px; }
.po-browser-tabclose:hover { color:var(--dsw-alias-state-error-primary, #c02a2a); }
.po-browser-bar { display:flex; align-items:center; gap:8px; padding:8px 12px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); flex:none; }
.po-browser-path { flex:1; display:flex; gap:6px; }
.po-browser-path input { flex:1; }
.po-browser-url { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:11px; }
.po-browser-views { position:relative; flex:1; min-height:0; background:#fff; }
.po-browser-view { position:absolute; inset:0; display:flex; }
.po-browser-view[hidden] { display:none; }
.po-browser-frame { flex:1; width:100%; height:100%; border:0; background:#fff; }
.po-browser-empty { display:flex; align-items:center; justify-content:center; height:100%; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-browser-note { display:flex; align-items:center; gap:10px; padding:18px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); }
.po-env-switch { border:0; padding:0; }
.po-icon-btn { border:0; background:transparent; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); cursor:pointer; font-size:14px; line-height:1; padding:2px 5px; border-radius:5px; }
.po-icon-btn:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.06)); color:var(--dsw-alias-label-primary, #111); }
.po-cp-scrim { position:absolute; inset:0; background:rgba(0,0,0,.35); z-index:85; display:flex; justify-content:flex-end; }
.po-cp { width:min(600px, 96vw); height:100%; background:var(--dsw-alias-bg-base, Canvas); border-left:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.15)); display:flex; flex-direction:column; box-shadow:-24px 0 60px rgba(0,0,0,.35); }
/* Docked in a right-Sidebar pane: fills the pane, no scrim, no drop shadow.
   The shell wraps a body in .tabBody (flex column, height:100 per cent), but the
   slot may interpose its own element, so the host claims BOTH a definite height
   and flex growth: the percentage stops the collapse when the wrapper is a plain
   block, flex stops it when the wrapper is a flex container. The opaque ground
   means a kept-mounted neighbour tab can never show through an empty pane. */
.po-cp-docked { width:100%; border-left:0; box-shadow:none; }
.po-cp-docked-host {
  flex:1 1 auto; height:100%; min-height:0; min-width:0;
  display:flex; flex-direction:column;
  background:var(--dsw-alias-bg-base, Canvas); overflow:hidden;
}
.po-cp-docked-host > .po-cp-bar { flex:none; }
.po-cp-docked-host > .po-cp-home,
.po-cp-docked-host > .po-projects-docked,
.po-cp-docked-host > .po-empty,
.po-cp-docked-host > .po-error { flex:1 1 auto; min-height:0; overflow:auto; }
/* The docked pane is ~360px wide. The wide-page header (title + back + select +
   three buttons on one line) cannot fit there: .po-titles shrank to min-content
   and the title wrapped one word per line. Give the title its own row and let the
   controls share the next. Scoped to the docked host so the main page is untouched. */
.po-cp-docked-host .po-header { flex-wrap:wrap; padding:12px 12px 8px; gap:8px; align-items:flex-start; }
.po-cp-docked-host .po-titles { flex:1 1 100%; margin-right:0; }
.po-cp-docked-host .po-title { font-size:15px; flex-wrap:wrap; overflow-wrap:anywhere; }
.po-cp-docked-host .po-subtitle {
  display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;
}
.po-cp-docked-host .po-header > .po-select { flex:1 1 120px; min-width:0; }
.po-cp-docked-host .po-header > .po-button { flex:0 0 auto; }
.po-cp-docked-host .po-tabs { overflow-x:auto; flex-wrap:nowrap; }
.po-watchdog-tab { height:100%; min-height:0; overflow:auto; padding:10px 14px; display:flex; flex-direction:column; gap:10px; }
.po-watchdog-tab .po-watchdog-workspaces { display:flex; flex-direction:column; gap:6px; }
.po-dashboard { display:flex; flex-direction:column; gap:8px; }
.po-dashboard-bar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.po-dashboard-bar .po-select { flex:1 1 160px; min-width:0; }
.po-dashboard-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
/* The request detail panel: label/value rows and the Request Timing group, as in
   the Trajectory request view. */
.po-tr-head { display:flex; align-items:center; gap:8px; padding-bottom:6px; }
.po-tr-badge {
  font-size:10px; font-weight:600; letter-spacing:.04em; padding:2px 6px; border-radius:4px;
  background:#3b2a52; color:#d9c7f5; text-transform:uppercase;
}
.po-tr-tabs { border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); margin-bottom:8px; }
.po-tr-summary { display:flex; flex-direction:column; gap:4px; max-width:560px; }
.po-tr-row { display:flex; gap:12px; align-items:baseline; }
.po-tr-label { flex:0 0 130px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); font-size:12px; }
.po-tr-value { flex:1 1 auto; min-width:0; font-size:13px; }
.po-tr-group { margin-top:10px; font-size:12px; font-weight:600; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.7)); }
.po-tr-preview { font-size:13px; line-height:1.45; white-space:pre-wrap; overflow-wrap:anywhere; }
/* The trajectory ledger: turn headers, ASSISTANT rows, and their TOOL rows. */
.po-ledger-step { display:flex; flex-direction:column; gap:2px; padding:2px 0; }
.po-tr-turn {
  font-size:11px; font-weight:600; letter-spacing:.03em; text-transform:uppercase;
  color:var(--dsw-alias-label-secondary, rgba(0,0,0,.55)); padding:8px 0 2px;
}
.po-ledger-row { display:flex; align-items:baseline; gap:8px; padding:3px 6px; border-radius:4px; }
.po-ledger-row:hover { background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.04)); }
.po-ledger-row.tool { padding-left:18px; }
.po-tr-badge.tool { background:#1f3b2e; color:#9fe8a8; }
.po-tr-step { font-size:11px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.55)); flex:0 0 auto; }
.po-tr-tool { font-size:12px; font-family:ui-monospace, Menlo, monospace; flex:0 0 auto; }
.po-tr-args {
  flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  font-size:11px; font-family:ui-monospace, Menlo, monospace;
  color:var(--dsw-alias-label-secondary, rgba(0,0,0,.55));
}
.po-ledger-row .po-tr-preview {
  flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
}
.po-projects-docked { grid-template-columns:1fr; padding:12px; gap:10px; }
.po-cp-bar { display:flex; align-items:center; gap:8px; padding:11px 14px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-cp-grid { flex:1; min-height:0; overflow:auto; display:grid; grid-template-columns:1fr 1fr; gap:10px; padding:12px; align-content:start; }
.po-cp-col { display:flex; flex-direction:column; gap:10px; min-width:0; }
.po-cp-card { border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.02)); border-radius:10px; padding:8px 10px; display:flex; flex-direction:column; gap:6px; min-width:0; }
.po-cp-head { display:flex; align-items:center; gap:6px; }
.po-cp-icon { opacity:.45; font-size:13px; }
.po-cp-title { font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin-right:auto; }
.po-cp-body { display:flex; flex-direction:column; gap:5px; min-width:0; }
.po-cp-row { display:flex; gap:8px; align-items:baseline; font-size:12px; min-width:0; }
.po-cp-key { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); flex:none; width:78px; }
.po-cp-row > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-cp-empty { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-cp-actions { display:flex; gap:6px; margin-top:6px; }
.po-cp-form { display:flex; gap:6px; margin-top:6px; }
.po-cp-home { flex:1; min-height:0; overflow:auto; padding:12px; display:flex; flex-direction:column; gap:8px; }
.po-drill-row { display:flex; align-items:center; gap:16px; width:100%; text-align:left; padding:14px 18px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.02)); border-radius:10px; color:inherit; font:inherit; cursor:pointer; min-height:84px; }
.po-drill-row:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.05)); }
.po-drill-icon { flex:none; opacity:.4; color:var(--dsw-alias-label-primary, #111); }
.po-drill-row:hover .po-drill-icon { opacity:.65; }
.po-drill-text { display:flex; flex-direction:column; gap:2px; min-width:0; flex:1; }
.po-drill-title { font-size:13px; font-weight:600; }
.po-drill-state { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-drill-chev { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:18px; line-height:1; }
.po-cp-detail { flex:1; min-height:0; overflow:auto; padding:20px; }
.po-cp-detail-body { display:flex; flex-direction:column; gap:16px; }
.po-cp-hint { margin:0; font-size:13px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); line-height:1.5; }
.po-cp-facts { display:flex; flex-direction:column; gap:8px; }
.po-cp-fact { display:flex; justify-content:space-between; gap:12px; font-size:13px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); padding-bottom:10px; }
.po-cp-fact > span:first-child { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-cp-field { display:flex; flex-direction:column; gap:5px; font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-cp-buttons { display:flex; gap:8px; margin-top:4px; }
.po-cp-split { display:flex; gap:8px; }
.po-cp-list { display:flex; flex-direction:column; gap:6px; }
.po-cp-item { display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12px; padding:6px 8px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:8px; }
.po-cp-foot { margin-top:auto; padding-top:10px; display:flex; }
.po-fs { display:flex; flex-direction:column; gap:10px; }
.po-fs-head { display:flex; align-items:flex-start; gap:12px; padding:2px 2px 0; }
.po-fs-headtext { flex:1; min-width:0; }
.po-fs-system { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:12.5px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-fs-relative { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin-top:3px; }
.po-fs-crumbs { display:flex; flex-wrap:wrap; align-items:center; gap:2px; font-size:12.5px; }
.po-crumb { border:0; background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); font:inherit; padding:3px 6px; border-radius:5px; cursor:pointer; }
.po-crumb:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.06)); color:var(--dsw-alias-label-primary, #111); }
.po-crumb-group { display:inline-flex; align-items:center; }
.po-crumb-sep { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-fs-list { border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:10px; overflow:hidden; }
.po-fs-row { display:grid; grid-template-columns:22px minmax(0,1fr) 76px 64px 56px; align-items:center; gap:10px; padding:9px 12px; font-size:13px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-fs-row:last-child { border-bottom:0; }
.po-fs-row:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.05)); }
.po-fs-ico { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:12px; }
.po-fs-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-fs-size { text-align:right; font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-fs-ignore { display:flex; justify-content:center; }
.po-fs-up { cursor:pointer; }
.po-code { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:15px; letter-spacing:.14em; }
.po-fs-pick { display:flex; align-items:center; gap:8px; width:100%; text-align:left; border:0; background:transparent; cursor:pointer; padding:0; color:inherit; font:inherit; }
.po-fs-pick:hover .po-fs-path { text-decoration:underline; }
.po-fs-folder { color:#3FB950; font-size:11px; }
.po-fs-path { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-fs-columns { font-size:10.5px; letter-spacing:.08em; text-transform:uppercase; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); background:transparent; }
.po-fs-ignore-head { text-align:center; }
.po-fs-actions { display:flex; justify-content:flex-end; gap:2px; opacity:0; transition:opacity .12s; }
.po-fs-row:hover .po-fs-actions { opacity:1; }
.po-fs-ignored .po-fs-name { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-fs-form { margin-top:6px; }
.po-fs-tools { display:flex; gap:6px; margin-left:auto; }
.po-onboard { max-width:560px; margin:9vh auto; display:flex; flex-direction:column; gap:10px; align-items:flex-start; padding:20px; background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:14px; }
.po-agents { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); grid-template-rows:repeat(2, minmax(0, 1fr)); grid-auto-rows:minmax(0, 1fr); gap:10px; flex:1; min-height:0; }
/* The wall owns the panel height: two equal rows, each pane scrolling inside. */
.po-body.agents { display:flex; flex-direction:column; overflow:hidden; }
.po-projects { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:18px; padding:6px 0; }
.po-project-tile { display:flex; flex-direction:column; text-align:left; padding:0; border-radius:16px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); background:var(--dsw-alias-bg-layer-1, rgba(0,0,0,.03)); color:inherit; font:inherit; cursor:pointer; overflow:hidden; transition:border-color .15s, background .15s; }
.po-project-tile:hover { border-color:rgba(63,185,80,.5); background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.05)); }
.po-tile-cover { position:relative; display:block; aspect-ratio:16 / 10; overflow:hidden; background:linear-gradient(135deg, rgba(63,185,80,.16), rgba(63,185,80,.04) 55%, rgba(0,0,0,.05)); }
.po-tile-shot { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; display:block; }
.po-tile-fallback { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; color:#3FB950; }
.po-tile-fallback-key { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:24px; font-weight:700; letter-spacing:.2em; text-indent:.2em; }
.po-tile-note { position:absolute; left:10px; bottom:8px; font-size:10.5px; padding:2px 8px; border-radius:999px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); background:var(--dsw-alias-bg-base, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); }
.po-tile-body { display:flex; flex-direction:column; gap:5px; padding:12px 14px 14px; min-width:0; }
.po-tile-top { display:flex; align-items:center; gap:8px; }
.po-tile-key { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; letter-spacing:.1em; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); margin-right:auto; }
.po-tile-name { font-size:16px; font-weight:600; line-height:1.25; overflow-wrap:anywhere; }
.po-tile-meta { font-size:12px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-project-new { border-style:dashed; }
.po-project-new .po-tile-cover { background:transparent; }
.po-project-new:hover .po-tile-cover { background:rgba(63,185,80,.06); }
.po-tile-plus { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:44px; line-height:1; color:#3FB950; }
.po-project-new .po-tile-name { font-size:15px; }
.po-welcome { position:relative; min-height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:9px; padding:40px 24px; }
.po-welcome-mark { margin-bottom:8px; }
.po-welcome-eyebrow { font-size:10.5px; letter-spacing:.34em; text-transform:uppercase; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-welcome-title { margin:0; font-size:40px; line-height:1.1; font-weight:700; letter-spacing:.05em; }
.po-welcome-line { margin:0; font-size:14px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-welcome-tag { margin:14px 0 2px; font-size:11.5px; letter-spacing:.09em; color:#3FB950; }
/* Brand watermark: present enough to set the room, faint enough to read over. */
.po-body.repos, .po-body.projects { position:relative; }
.po-body.repos::before, .po-body.projects::before, .po-welcome::before {
  content:''; position:absolute; inset:0; z-index:0; pointer-events:none;
  background:url('/project-office/asset/brand') center / contain no-repeat;
  opacity:.05;
  -webkit-mask-image:radial-gradient(ellipse 70% 65% at 50% 45%, #000 35%, transparent 78%);
  mask-image:radial-gradient(ellipse 70% 65% at 50% 45%, #000 35%, transparent 78%);
}
.po-body.repos > *, .po-body.projects > *, .po-welcome > * { position:relative; z-index:1; }@media (max-width:1200px) { .po-body.agents { overflow:auto; } .po-agents { flex:none; grid-template-columns:repeat(2, minmax(0, 1fr)); grid-template-rows:none; grid-auto-rows:minmax(200px, 1fr); } }
@media (max-width:640px) { .po-agents { grid-template-columns:1fr; } }
.po-pane { background:var(--dsw-alias-bg-layer-1, Canvas); border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); border-radius:10px; display:flex; flex-direction:column; min-height:0; overflow:hidden; }
.po-pane.running { border-color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-pane.empty { border-style:dashed; opacity:.55; }
.po-pane-head { display:flex; align-items:center; gap:6px; padding:7px 8px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-pane-id { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; margin-right:auto; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-role { font:inherit; font-size:10px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); background:transparent; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:6px; padding:1px 3px; max-width:132px; }
.po-pane-body { flex:1; overflow:auto; padding:8px 9px; font-size:11.5px; line-height:1.45; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); white-space:pre-wrap; overflow-wrap:anywhere; }
.po-pane-foot { padding:6px 9px; border-top:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.po-pane-empty { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); padding:8px; text-align:center; font-size:12px; }
.po-switch { display:flex; gap:2px; padding:4px 6px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-switch-btn { font:inherit; font-size:10px; padding:2px 6px; border:0; border-radius:5px; background:transparent; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); cursor:pointer; text-transform:uppercase; letter-spacing:.03em; }
.po-switch-btn:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.06)); }
.po-switch-btn.active { background:var(--dsw-alias-bg-module-platform, rgba(0,0,0,.06)); color:var(--dsw-alias-label-primary, CanvasText); }
.po-chat { padding:8px 9px; display:flex; flex-direction:column; gap:6px; }
.po-msg-role { font-size:9.5px; text-transform:uppercase; letter-spacing:.05em; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-msg-body { font-size:11.5px; white-space:pre-wrap; overflow-wrap:anywhere; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.7)); }
.po-compose { display:flex; gap:6px; padding:6px 8px; border-top:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); align-items:flex-end; }
.po-compose textarea { flex:1; min-height:36px; max-height:110px; font-size:11.5px; padding:4px 6px; }
.po-pause { padding:10px; display:flex; flex-direction:column; gap:8px; align-items:flex-start; }
.po-chip.po-activity.waiting { color:var(--dsw-alias-state-warn-primary, #b26b00); border:0.5px solid currentColor; background:transparent; }
.po-chip.po-activity.finished { color:var(--dsw-alias-state-success-primary, #1f7a3d); border:0.5px solid currentColor; background:transparent; }
.po-activity-line { font-size:11.5px; font-weight:600; text-transform:uppercase; letter-spacing:.04em; }
.po-activity-line.waiting { color:var(--dsw-alias-state-warn-primary, #b26b00); }
.po-activity-line.finished { color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-plan { display:flex; flex-direction:column; gap:3px; }
.po-plan-item { display:flex; gap:6px; align-items:flex-start; font-size:11.5px; line-height:1.35; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.7)); }
.po-plan-item input { margin:2px 0 0; accent-color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-plan-text.done { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); text-decoration:line-through; }
/* Plugin Marketplace: a search-first catalog with a facet rail, a card grid and a detail view. */
.po-lib-root { position:relative; display:flex; flex-direction:column; height:100%; min-height:0; overflow:auto; background:var(--dsw-alias-bg-base, Canvas); color:var(--dsw-alias-label-primary, CanvasText); font-size:13px; color-scheme:light; }
[data-ds-dark-theme] .po-lib-root { color-scheme:dark; }
.po-lib-root option { background:var(--dsw-alias-bg-layer-1, Canvas); color:var(--dsw-alias-label-primary, CanvasText); }
.po-lib-header { display:flex; align-items:center; gap:10px; padding:16px 20px 12px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); }
.po-lib-titles { display:flex; flex-direction:column; gap:2px; margin-right:auto; min-width:0; }
.po-lib-account { display:flex; align-items:center; gap:8px; }
.po-lib-account-name { font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-lib-main { flex:1; min-height:0; padding:16px 20px 28px; }
.po-lib-inner { max-width:1180px; margin:0 auto; display:flex; flex-direction:column; gap:14px; }
.po-lib-service { display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding:8px 12px; border:0.5px dashed var(--dsw-alias-state-warn-primary, #b26b00); border-radius:8px; font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); }
.po-lib-service strong { font-weight:600; color:var(--dsw-alias-state-warn-primary, #b26b00); }
.po-lib-facets { display:flex; flex-direction:column; gap:10px; padding:4px 0 2px; }
.po-lib-tagrail { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.po-lib-tagbtn { font:inherit; font-size:12px; display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); background:var(--dsw-alias-bg-layer-1, Canvas); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.7)); cursor:pointer; }
.po-lib-tagbtn:hover { border-color:rgba(63,185,80,.45); }
.po-lib-tagbtn.on { border-color:#3FB950; color:var(--dsw-alias-label-primary, CanvasText); background:rgba(63,185,80,.1); }
.po-lib-count { font-size:10.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-variant-numeric:tabular-nums; }
.po-lib-filterrow { display:flex; flex-wrap:wrap; gap:10px 22px; align-items:center; }
.po-lib-group { display:flex; align-items:center; gap:6px; }
.po-lib-grouplabel { font-size:10.5px; font-weight:600; letter-spacing:.05em; text-transform:uppercase; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-lib-summary { display:flex; align-items:center; gap:10px; margin-left:auto; font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-lib-summary-count { font-variant-numeric:tabular-nums; }
.po-lib-systembtn { font:inherit; font-size:11.5px; padding:3px 9px; border-radius:999px; border:0.5px dashed var(--dsw-alias-border-l2, rgba(0,0,0,.2)); background:transparent; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); cursor:pointer; }
.po-lib-systembtn.on { border-style:solid; border-color:#3FB950; color:#1f7a3d; }
.po-lib-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:12px; }
@media (max-width: 900px) { .po-lib-grid { grid-template-columns:1fr; } }
.po-lib-card { display:flex; flex-direction:column; gap:8px; min-width:0; padding:14px 15px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:12px; background:var(--dsw-alias-bg-layer-1, Canvas); cursor:pointer; transition:border-color .15s, background .15s; }
.po-lib-card:hover { border-color:rgba(63,185,80,.45); background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.03)); }
.po-lib-card:focus-visible { outline:2px solid #3FB950; outline-offset:2px; }
.po-lib-card-top { display:flex; align-items:flex-start; gap:8px; min-width:0; }
.po-lib-card-name { flex:1; min-width:0; border:0; background:transparent; padding:0; font:inherit; font-weight:600; font-size:14px; line-height:1.3; color:inherit; text-align:left; cursor:pointer; overflow-wrap:anywhere; }
.po-lib-version { flex:none; }
.po-lib-publisher { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-lib-metarow { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:11.5px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-lib-verify { font-size:10.5px; font-weight:500; padding:1px 7px; border-radius:999px; border:0.5px solid currentColor; }
.po-lib-verify.gate-verified { color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-lib-verify.association-approved { color:var(--dsw-alias-brand-primary, #3964fe); }
.po-lib-verify.community { color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-lib-verify.unverified { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-lib-rating { color:#b8860b; font-variant-numeric:tabular-nums; white-space:nowrap; }
.po-lib-stars { color:#d9a300; letter-spacing:.06em; font-size:12px; }
.po-lib-card-tags { display:flex; flex-wrap:wrap; gap:4px; }
.po-lib-card-desc { margin:0; font-size:12px; line-height:1.45; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
.po-lib-card-foot { margin-top:auto; padding-top:9px; border-top:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); display:flex; align-items:center; gap:6px; }
.po-lib-add { display:flex; align-items:center; gap:6px; width:100%; }
.po-lib-project { flex:1; min-width:0; font-size:11.5px; padding:4px 6px; }
.po-lib-added { font-size:11.5px; color:var(--dsw-alias-state-success-primary, #1f7a3d); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-lib-loadmore { display:flex; justify-content:center; padding:6px 0 2px; }
.po-lib-detail { display:flex; flex-direction:column; gap:14px; max-width:920px; }
.po-lib-detail-head { display:flex; flex-direction:column; gap:6px; }
.po-lib-detail-title { font-size:20px; font-weight:600; line-height:1.25; overflow-wrap:anywhere; }
.po-lib-detail-meta { display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-lib-desc { margin:0; padding:14px 16px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:12px; background:var(--dsw-alias-bg-layer-1, Canvas); font-size:13px; line-height:1.6; white-space:pre-wrap; overflow-wrap:anywhere; }
.po-lib-section { display:flex; flex-direction:column; gap:6px; }
.po-lib-chips { display:flex; flex-wrap:wrap; gap:4px; }
.po-lib-link { color:var(--dsw-alias-brand-primary, #3964fe); font-size:12.5px; cursor:pointer; text-decoration:none; }
.po-lib-link:hover { text-decoration:underline; }
.po-lib-reviews { display:flex; flex-direction:column; gap:14px; padding-top:14px; border-top:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); }
.po-lib-review-summary { display:grid; grid-template-columns:auto minmax(0, 1fr); gap:22px; align-items:center; }
.po-lib-avg { display:flex; flex-direction:column; gap:2px; align-items:center; }
.po-lib-avg-num { font-size:36px; font-weight:700; line-height:1; font-variant-numeric:tabular-nums; }
.po-lib-bars { display:flex; flex-direction:column; gap:4px; min-width:0; }
.po-lib-bar-row { display:grid; grid-template-columns:26px minmax(0, 1fr) 34px; gap:8px; align-items:center; font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-lib-bar { height:6px; border-radius:999px; background:var(--dsw-alias-bg-module-platform, rgba(0,0,0,.06)); overflow:hidden; }
.po-lib-bar > span { display:block; height:100%; border-radius:999px; background:#d9a300; }
.po-lib-reviewform { display:flex; flex-direction:column; gap:8px; padding:12px 14px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:12px; background:var(--dsw-alias-bg-layer-1, Canvas); }
.po-lib-starpick { display:flex; align-items:center; gap:2px; }
.po-lib-starbtn { border:0; background:transparent; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.35)); font-size:20px; line-height:1; padding:0 2px; cursor:pointer; }
.po-lib-starbtn:hover { color:#d9a300; }
.po-lib-starbtn.on { color:#d9a300; }
.po-lib-list { display:flex; flex-direction:column; gap:10px; }
.po-lib-review { display:flex; flex-direction:column; gap:6px; padding:12px 14px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:12px; background:var(--dsw-alias-bg-layer-1, Canvas); }
.po-lib-review.reply { margin-left:28px; background:var(--dsw-alias-bg-layer-2, rgba(0,0,0,.02)); }
.po-lib-review-head { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:12px; }
.po-lib-author { font-weight:600; color:var(--dsw-alias-label-primary, CanvasText); }
.po-lib-date { font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-lib-verified { font-size:10.5px; color:var(--dsw-alias-state-success-primary, #1f7a3d); border:0.5px solid currentColor; border-radius:999px; padding:0 6px; }
.po-lib-review-body { margin:0; font-size:12.5px; line-height:1.5; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.7)); white-space:pre-wrap; overflow-wrap:anywhere; }
.po-lib-review-actions { display:flex; align-items:center; gap:8px; }
.po-lib-reply { display:flex; flex-direction:column; gap:6px; margin-top:2px; }
.po-lib-hint { margin:0; font-size:11.5px; line-height:1.5; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-lib-notice { font-size:11.5px; color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-lib-auth-tabs { display:flex; gap:2px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); }
.po-lib-authform { display:flex; flex-direction:column; gap:10px; }
/* Project Runbook: one row per attached plugin, plus the copyable block. */
.po-runbook { display:flex; flex-direction:column; gap:14px; max-width:1100px; }
.po-runbook-head { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.po-runbook-count { font-size:12px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-runbook-list { display:flex; flex-direction:column; gap:10px; }
.po-runbook-row { display:grid; grid-template-columns:minmax(0, 1.5fr) minmax(0, 1fr) auto; gap:14px; align-items:start; padding:14px 16px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:12px; background:var(--dsw-alias-bg-layer-1, Canvas); }
@media (max-width: 900px) { .po-runbook-row { grid-template-columns:1fr; } }
.po-runbook-ident { display:flex; flex-direction:column; gap:3px; min-width:0; }
.po-runbook-name { font-size:14px; font-weight:600; overflow-wrap:anywhere; }
.po-runbook-tags { display:flex; flex-wrap:wrap; gap:4px; margin-top:2px; }
.po-runbook-tools { display:flex; flex-direction:column; gap:3px; min-width:0; font-size:11.5px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); }
.po-runbook-toolnames { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow-wrap:anywhere; }
.po-runbook-note { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow-wrap:anywhere; }
.po-runbook-actions { display:flex; align-items:center; gap:6px; }
.po-runbook-fallback { width:100%; min-height:120px; resize:vertical; font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11.5px; }
/* Library accessibility pass.
   Contrast: the gold is #8a5a00 (5.9:1 on white) instead of #d9a300 (2.2:1), and
   tertiary text is rgba(0,0,0,.58) (5.3:1) instead of .45 (3.3:1). Both stay
   decorative where the numeric value carries the meaning. */
.po-lib-overlay { position:fixed; inset:0; background:rgba(0,0,0,.32); display:flex; align-items:center; justify-content:center; z-index:200; }
.po-lib-overlay .po-modal { margin:0; max-height:min(86vh, 720px); overflow:auto; }
.po-lib-locked { overflow:hidden; }
.po-lib-root { --dsw-alias-label-tertiary:rgba(0,0,0,.58); }
[data-ds-dark-theme] .po-lib-root { --dsw-alias-label-tertiary:rgba(255,255,255,.62); }
.po-lib-root h1 { margin:0; font-size:16px; font-weight:600; line-height:1.25; }
.po-lib-root h2 { margin:0; font-size:12px; font-weight:600; letter-spacing:.04em; text-transform:uppercase; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.po-lib-root h2.po-lib-detail-title { margin:0; font-size:20px; font-weight:600; letter-spacing:0; text-transform:none; line-height:1.25; color:var(--dsw-alias-label-primary, CanvasText); overflow-wrap:anywhere; }
.po-lib-root h3 { margin:0; font-size:12px; font-weight:600; }
.po-lib-titles p { margin:0; }
.po-drawer-head h2 { margin:0; }
/* The dialog lives inside the library root, whose h2 rule is a section label;
   the dialog title is a name, not a section heading. */
.po-lib-root h2.po-drawer-title { margin:0; font-size:15px; font-weight:600; letter-spacing:0; text-transform:none; color:var(--dsw-alias-label-primary, CanvasText); }
.po-hero-title { margin:0; font-size:20px; font-weight:600; line-height:1.3; color:var(--dsw-alias-label-primary, CanvasText); }
.po-search-input::placeholder { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.58)); }
.po-search-ico, .po-search-clear { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.58)); }
.po-lib-rating { color:#8a5a00; }
.po-lib-ratingnum { font-variant-numeric:tabular-nums; }
.po-lib-stars { display:inline-flex; align-items:center; gap:1px; color:#8a5a00; letter-spacing:0; }
.po-lib-star { color:#8a5a00; }
.po-lib-star.empty { color:rgba(0,0,0,.22); }
.po-lib-star.half { color:#8a5a00; }
/* A half star is clipped text where the browser supports it and a full star
   where it does not, so the glyph never disappears. */
@supports ((-webkit-background-clip:text) or (background-clip:text)) {
  .po-lib-star.half { color:transparent; background:linear-gradient(90deg, #8a5a00 50%, rgba(0,0,0,.22) 50%); -webkit-background-clip:text; background-clip:text; }
}
.po-lib-bar > span, .po-lib-barfill { background:#8a5a00; }
.po-lib-barcount { text-align:right; font-variant-numeric:tabular-nums; }
.po-lib-starbtn.on, .po-lib-starbtn:hover { color:#8a5a00; }
.po-lib-desc, .po-lib-review-body { max-width:68ch; }
.po-lib-sr { position:absolute; width:1px; height:1px; margin:-1px; padding:0; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; border:0; }
.po-lib-tagbtn.system { border-style:dashed; }
.po-lib-tagbtn.system.on { border-color:#8a5a00; color:#8a5a00; background:rgba(138,90,0,.12); }
.po-lib-tagtoggle { display:none; font-size:12px; }
.po-lib-taghint { margin:0; font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.58)); }
@media (max-width:1000px) {
  .po-lib-tagtoggle { display:inline-flex; align-items:center; gap:6px; }
  .po-lib-tagrail { display:none; }
  .po-lib-tagrail.open { display:flex; }
}
.po-lib-showing { font-size:11.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.58)); }
.po-lib-results { display:flex; flex-direction:column; gap:10px; }
.po-lib-tier { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:10.5px; }
.po-lib-addwrap { display:flex; flex-direction:column; gap:6px; width:100%; }
.po-lib-addedrow { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.po-lib-remove { font-size:11px; padding:3px 7px; }
.po-lib-add { display:flex; align-items:center; gap:6px; width:100%; }
.po-lib-errorpanel { display:flex; flex-direction:column; gap:10px; padding:16px; border:0.5px solid var(--dsw-alias-state-error-primary, #c02a2a); border-radius:12px; }
.po-lib-errorpanel .po-lib-hint, .po-lib-reviews-off .po-lib-hint { color:var(--dsw-alias-label-secondary, rgba(0,0,0,.66)); }
.po-lib-reviews-off { display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:12px 14px; border:0.5px dashed var(--dsw-alias-border-l2, rgba(0,0,0,.2)); border-radius:12px; font-size:12.5px; }
.po-lib-offtext { font-weight:600; }
.po-lib-field { display:flex; flex-direction:column; gap:5px; }
.po-lib-formtitle { font-size:13px; font-weight:600; }
.po-lib-reviewinput { min-height:84px; }
.po-lib-charcount { align-self:flex-end; font-variant-numeric:tabular-nums; }
.po-lib-reviewrating { display:inline-flex; align-items:center; gap:4px; }
.po-lib-avgstars { font-size:14px; }
.po-lib-notice { font-size:11.5px; color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-runbook-name-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.po-runbook-verify { align-self:flex-start; flex:none; }
[data-ds-dark-theme] .po-lib-rating,
[data-ds-dark-theme] .po-lib-stars,
[data-ds-dark-theme] .po-lib-star { color:#e3b341; }
[data-ds-dark-theme] .po-lib-star.empty { color:rgba(255,255,255,.28); }
[data-ds-dark-theme] .po-lib-bar > span,
[data-ds-dark-theme] .po-lib-barfill { background:#e3b341; }
/* Runbooks: a categorized card grid over the generated index. */
.po-rb-root { display:flex; flex-direction:column; height:100%; min-height:0; overflow-y:auto; background:var(--dsw-alias-bg-base, Canvas); color:var(--dsw-alias-label-primary, CanvasText); font-size:13px; scrollbar-gutter:stable; }
.po-rb-head { display:flex; align-items:flex-start; gap:16px; padding:20px 22px 14px; border-bottom:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); flex-wrap:wrap; }
.po-rb-headtext { flex:1; min-width:240px; }
.po-rb-title { margin:0; font-size:22px; font-weight:650; letter-spacing:-0.01em; }
.po-rb-sub { margin:5px 0 0; max-width:660px; font-size:12.5px; line-height:1.5; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); }
.po-rb-controls { display:flex; align-items:center; gap:8px; }
.po-rb-main { flex:1; padding:16px 22px 36px; }
.po-rb-inner { max-width:1180px; margin:0 auto; display:flex; flex-direction:column; gap:14px; }
.po-rb-toolbar { display:flex; flex-wrap:wrap; align-items:center; gap:10px 12px; }
.po-rb-search { flex:1 1 260px; min-width:220px; }
.po-rb-chips { display:flex; flex-wrap:wrap; gap:6px; }
.po-rb-chip { font:inherit; font-size:12px; display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); background:var(--dsw-alias-bg-layer-1, Canvas); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.7)); cursor:pointer; }
.po-rb-chip:hover { border-color:rgba(63,185,80,.45); }
.po-rb-chip[aria-pressed="true"] { border-color:#3FB950; color:var(--dsw-alias-label-primary, CanvasText); background:rgba(63,185,80,.1); }
.po-rb-chipcount { font-size:10.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-variant-numeric:tabular-nums; }
.po-rb-summary { margin-left:auto; font-size:11.5px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); font-variant-numeric:tabular-nums; }
.po-rb-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:12px; }
@media (max-width: 720px) { .po-rb-grid { grid-template-columns:1fr; } .po-rb-head { padding:16px 16px 12px; } .po-rb-main { padding:14px 16px 28px; } }
.po-rb-card { display:flex; flex-direction:column; gap:9px; min-width:0; padding:15px 16px; border:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.1)); border-radius:12px; background:var(--dsw-alias-bg-layer-1, Canvas); transition:border-color .15s, background .15s; }
.po-rb-card:hover { border-color:rgba(63,185,80,.45); background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.03)); }
.po-rb-cardtop { display:flex; align-items:flex-start; gap:10px; }
.po-rb-cardtitle { flex:1; min-width:0; margin:0; font-size:14.5px; font-weight:650; line-height:1.3; overflow-wrap:anywhere; }
.po-rb-cat { flex:none; font-size:10px; text-transform:uppercase; letter-spacing:.06em; font-weight:650; padding:2px 7px; border-radius:999px; border:0.5px solid currentColor; white-space:nowrap; }
.po-rb-cat.cat-kickoff { color:#2f855a; }
.po-rb-cat.cat-infrastructure { color:#2b6cb0; }
.po-rb-cat.cat-security { color:#b7791f; }
.po-rb-cat.cat-vertical-outcomes { color:#6b46c1; }
[data-ds-dark-theme] .po-rb-cat.cat-kickoff { color:#68d391; }
[data-ds-dark-theme] .po-rb-cat.cat-infrastructure { color:#90cdf4; }
[data-ds-dark-theme] .po-rb-cat.cat-security { color:#f6e05e; }
[data-ds-dark-theme] .po-rb-cat.cat-vertical-outcomes { color:#d6bcfa; }
.po-rb-desc { margin:0; font-size:12.5px; line-height:1.5; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.65)); display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
.po-rb-tags { display:flex; flex-wrap:wrap; gap:4px; }
.po-rb-meta { display:flex; flex-wrap:wrap; gap:4px 10px; font-size:11px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.po-rb-foot { margin-top:auto; padding-top:10px; border-top:0.5px solid var(--dsw-alias-border-l1, rgba(0,0,0,.08)); display:flex; align-items:center; gap:8px; }
.po-rb-path { min-width:0; margin-right:auto; font-size:10.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.po-rb-run { flex:none; }
.po-rb-notice { font-size:11.5px; line-height:1.5; color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.po-rb-notice.bad { color:var(--dsw-alias-state-error-primary, #c02a2a); }
.po-rb-section { display:flex; flex-direction:column; gap:10px; padding-top:6px; }
.po-rb-sectionhead { display:flex; align-items:baseline; gap:10px; }
.po-rb-sectiontitle { margin:0; font-size:13px; font-weight:650; letter-spacing:.01em; }
.po-rb-refs { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:8px; }
.po-rb-ref { display:flex; flex-direction:column; gap:2px; padding:9px 11px; border:0.5px dashed var(--dsw-alias-border-l1, rgba(0,0,0,.14)); border-radius:9px; }
.po-rb-reftitle { font-size:12px; font-weight:600; overflow-wrap:anywhere; }
.po-rb-refpath { font-size:10.5px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); overflow-wrap:anywhere; }
.po-rb-empty { padding:22px 12px; text-align:center; border:0.5px dashed var(--dsw-alias-border-l1, rgba(0,0,0,.14)); border-radius:12px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); font-size:12.5px; }
.po-rb-skel { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:12px; }
.po-rb-skelcard { height:172px; border-radius:12px; background:linear-gradient(90deg, rgba(0,0,0,.04), rgba(120,120,120,.10), rgba(0,0,0,.04)); background-size:200% 100%; animation:po-rb-shimmer 1.4s infinite; }
@keyframes po-rb-shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
.po-sr { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
/* ---- Project Lab: the right-split project menus ------------------------- */
/* Ported from the Linux Harness client's rt-* block and re-pointed at the
   plugin's own theme variables. The pane is a right-Sidebar tab: the page owns
   the height and only its content column scrolls. */
.po-cp-docked-host > .rt-page { flex:1 1 auto; min-height:0; }
.rt-page, .rt-page *, .rt-page *::before, .rt-page *::after { box-sizing:border-box; }
.rt-page { display:flex; flex-direction:column; width:100%; height:100%; position:relative; min-width:0; min-height:0; color:var(--dsw-alias-label-primary, CanvasText); background:var(--dsw-alias-bg-base, Canvas); font-size:13px; line-height:1.55; }
.rt-header { flex:none; padding:14px 16px 12px; border-bottom:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); }
.rt-headerTop { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:20px; }
.rt-crumbs { display:flex; align-items:center; flex-wrap:wrap; gap:3px; min-width:0; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:11px; line-height:18px; }
.rt-crumb { padding:0; border:0; border-radius:var(--dsw-radius-sm, 4px); background:none; color:inherit; font:inherit; cursor:pointer; }
@media (hover: hover) { .rt-crumb:hover { color:var(--dsw-alias-label-primary, CanvasText); } }
.rt-crumbCurrent { overflow:hidden; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); text-overflow:ellipsis; white-space:nowrap; }
.rt-crumbSep { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.rt-headerActions { display:flex; flex:none; align-items:center; gap:6px; }
.rt-phase { padding:2px 7px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:999px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:9px; letter-spacing:.04em; text-transform:uppercase; white-space:nowrap; }
.rt-heading { display:flex; align-items:center; gap:8px; margin-top:8px; }
.rt-heading h1 { min-width:0; margin:0; overflow:hidden; color:var(--dsw-alias-label-primary, CanvasText); font-size:17px; font-weight:500; line-height:22px; text-overflow:ellipsis; white-space:nowrap; }
.rt-subtitle { display:-webkit-box; overflow:hidden; margin:3px 0 0; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:12px; line-height:1.45; -webkit-box-orient:vertical; -webkit-line-clamp:3; }
.rt-metaRow { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:8px; }
.rt-scroll { flex:1; min-height:0; overflow:auto; scrollbar-gutter:stable; }
.rt-content { padding:12px 16px 28px; }
.rt-menuBlock { margin-top:18px; }
.rt-menuBlock:first-child { margin-top:0; }
.rt-menuHead { display:flex; align-items:baseline; justify-content:space-between; gap:8px; margin-bottom:8px; }
.rt-menuHeading { margin:0; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); font-size:12px; font-weight:500; }
.rt-menuHint { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:10px; }
.rt-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap:10px; }
.rt-menuCard { display:flex; align-items:flex-start; gap:12px; min-height:62px; padding:12px; border:0.5px solid var(--dsw-alias-border-l3, rgba(0,0,0,.2)); border-radius:var(--dsw-radius-lg, 8px); background:var(--dsw-alias-bg-layer-1, Canvas); color:inherit; font:inherit; text-align:left; cursor:pointer; transition:background .12s ease, border-color .12s ease; }
@media (hover: hover) { .rt-menuCard:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.04)); border-color:var(--dsw-alias-border-l4, rgba(0,0,0,.3)); } }
.rt-menuIcon { display:flex; flex:none; align-items:center; justify-content:center; width:22px; height:22px; margin-top:1px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.rt-menuText { display:flex; flex-direction:column; gap:2px; min-width:0; }
.rt-menuTitleRow { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
.rt-menuTitle { color:var(--dsw-alias-label-primary, CanvasText); font-size:13px; font-weight:500; line-height:1.35; }
.rt-menuDesc { display:-webkit-box; overflow:hidden; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:11px; line-height:1.4; -webkit-box-orient:vertical; -webkit-line-clamp:2; }
.rt-countChip { padding:2px 6px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:999px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:9.5px; white-space:nowrap; }
.rt-pill { display:inline-flex; align-items:center; gap:3px; padding:3px 7px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:999px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:9px; letter-spacing:.05em; line-height:1; text-transform:uppercase; white-space:nowrap; }
.rt-pillActive { border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary, #1f7a3d) 35%, transparent); color:var(--dsw-alias-state-success-primary, #1f7a3d); }
.rt-banner { display:flex; align-items:flex-start; gap:8px; margin-bottom:12px; padding:9px 10px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:var(--dsw-radius-md, 6px); background:var(--dsw-alias-bg-layer-1, Canvas); color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:11px; line-height:1.45; }
.rt-bannerIcon { flex:none; margin-top:1px; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); }
.rt-button { display:inline-flex; align-items:center; gap:4px; height:26px; padding:0 9px; border:0.5px solid var(--dsw-alias-border-l3, rgba(0,0,0,.2)); border-radius:var(--dsw-radius-lg, 8px); background:var(--dsw-alias-bg-layer-2, Canvas); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); font:inherit; font-size:11px; line-height:18px; cursor:pointer; }
@media (hover: hover) { .rt-button:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.04)); color:var(--dsw-alias-label-primary, CanvasText); } }
.rt-button:disabled { opacity:.55; cursor:not-allowed; }
.rt-emptyText { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:12px; padding:14px 4px; }
.rt-error { margin:0 0 10px; padding:8px 10px; border:0.5px solid var(--dsw-alias-state-error-primary, #c02a2a); border-radius:var(--dsw-radius-md, 6px); color:var(--dsw-alias-state-error-primary, #c02a2a); font-size:11.5px; }
.rt-placeholder { display:flex; flex-direction:column; gap:14px; }
.rt-placeholderCard { display:flex; flex-direction:column; gap:14px; padding:16px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:var(--dsw-radius-lg, 8px); background:var(--dsw-alias-bg-layer-1, Canvas); }
.rt-placeholderHead { display:flex; align-items:center; gap:12px; min-width:0; }
.rt-placeholderGlyph { display:flex; flex:none; align-items:center; justify-content:center; width:36px; height:36px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:var(--dsw-radius-md, 6px); background:var(--dsw-alias-bg-layer-2, Canvas); color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); }
.rt-placeholderTitleRow { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
.rt-placeholderHeading { margin:0; }
.rt-sectionLabel { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:9.5px; letter-spacing:.08em; text-transform:uppercase; }
.rt-bullets { display:grid; gap:6px; margin:0; padding:0; list-style:none; }
.rt-bullets li { display:flex; align-items:flex-start; gap:8px; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); font-size:12px; line-height:1.45; }
.rt-bulletDot { flex:none; width:4px; height:4px; margin-top:6px; border-radius:50%; background:var(--dsw-alias-state-success-primary, #1f7a3d); }
.rt-placeholderNote { margin:0; padding-top:10px; border-top:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:10.5px; line-height:1.45; }
.rt-backRow { display:flex; }
.rt-live { display:flex; flex-direction:column; gap:8px; margin-bottom:14px; padding:12px 14px; border:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.16)); border-radius:var(--dsw-radius-lg, 8px); background:var(--dsw-alias-bg-layer-1, Canvas); }
.rt-liveHead { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:9.5px; letter-spacing:.08em; text-transform:uppercase; }
.rt-liveGrid { display:grid; grid-template-columns:repeat(auto-fit, minmax(84px, 1fr)); gap:8px; }
.rt-liveStat { display:flex; flex-direction:column; gap:1px; min-width:0; }
.rt-liveValue { color:var(--dsw-alias-label-primary, CanvasText); font-size:15px; font-weight:500; line-height:1.2; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
.rt-liveLabel { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:9.5px; text-transform:uppercase; letter-spacing:.04em; }
.rt-liveList { display:flex; flex-direction:column; gap:6px; }
.rt-liveRow { display:flex; align-items:baseline; justify-content:space-between; gap:8px; min-width:0; font-size:11.5px; }
.rt-liveName { min-width:0; overflow:hidden; color:var(--dsw-alias-label-secondary, rgba(0,0,0,.6)); text-overflow:ellipsis; white-space:nowrap; }
.rt-liveMeta { flex:none; max-width:55%; overflow:hidden; color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:10.5px; text-overflow:ellipsis; white-space:nowrap; }
.rt-liveEmpty { color:var(--dsw-alias-label-tertiary, rgba(0,0,0,.45)); font-size:11.5px; }
@media (prefers-reduced-motion: reduce) { .rt-menuCard, .rt-button { transition:none; } }
.rt-crumb:focus-visible, .rt-menuCard:focus-visible, .rt-button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary, #3964fe); outline-offset:2px; }
`

    /** One JSON call to this plugin's board route. */
    async function request(base, path, init) {
      const response = await fetch(`${base}${path}`, {
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        ...init,
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || payload === null || payload.ok !== true) {
        throw new Error(payload?.error ?? `HTTP ${response.status}`)
      }
      return payload
    }

    const statusLabel = (t, status) => t(`column.${status}`)
    const severityClass = (severity) => (severity === 'high' ? 'high' : severity === 'medium' ? 'medium' : 'low')

    function OfficeIcon({ size }) {
      const edge = typeof size === 'number' ? size : 16
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('rect', { x: 1.8, y: 2.4, width: 3.2, height: 11.2, rx: 1 }),
        h('rect', { x: 6.4, y: 2.4, width: 3.2, height: 7.2, rx: 1 }),
        h('rect', { x: 11, y: 2.4, width: 3.2, height: 9.2, rx: 1 }),
      )
    }

    /** A stack of cards on a shelf: the marketplace, a sibling of the lab. */
    function LibraryIcon({ size }) {
      const edge = typeof size === 'number' ? size : 16
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('path', { d: 'M3.2 2.6h8.4' }),
        h('rect', { x: 2.2, y: 4.4, width: 11.6, height: 8.2, rx: 1.4 }),
        h('path', { d: 'M3.6 7.4h6.2' }),
        h('path', { d: 'M2.2 12.6h11.6' }),
      )
    }

    function Badge({ tone, children }) {
      return h('span', { className: `po-badge ${tone ?? ''}` }, children)
    }

    function Field({ label, children }) {
      return h('label', { className: 'po-field' },
        h('span', { className: 'po-label' }, label),
        children,
      )
    }

    let dialogSeq = 0

    /**
     * A modal dialog.
     *
     * Focus lands on the first field, Tab cycles inside the dialog, Escape closes
     * it, and closing returns focus to whatever opened it. The title is wired to
     * the dialog with `aria-labelledby`, so a screen reader announces the dialog
     * by its name rather than by its first control. `fixed` pins the overlay to
     * the viewport for a page whose own root is the scroll container.
     */
    function Dialog({ title, onClose, children, footer, t, fixed, trapFocus, returnFocus, restoreTo }) {
      const modalRef = useRef(null)
      const closeRef = useRef(onClose)
      const previousFocus = useRef(null)
      const restoreRef = useRef(restoreTo)
      const idRef = useRef(null)
      if (idRef.current === null) {
        dialogSeq += 1
        idRef.current = `po-dialog-${dialogSeq}`
      }
      const titleId = `${idRef.current}-title`

      useEffect(() => { closeRef.current = onClose })
      useEffect(() => { restoreRef.current = restoreTo })

      useEffect(() => {
        const node = modalRef.current
        const doc = node?.ownerDocument ?? document
        previousFocus.current = doc.activeElement ?? null
        const focusable = () => (node === null || node === undefined
          ? []
          : [...node.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
            .filter((element) => element.disabled !== true && element.getAttribute('tabindex') !== '-1'))
        const field = node?.querySelector('input, select, textarea')
        const target = field ?? focusable()[0] ?? node
        if (target !== null && target !== undefined) target.focus?.()

        const onKey = (event) => {
          if (event.key !== 'Tab' || trapFocus !== true) return
          const items = focusable()
          if (items.length === 0) return
          const first = items[0]
          const last = items[items.length - 1]
          const active = doc.activeElement
          const outside = node === null || node === undefined || !node.contains(active)
          if (event.shiftKey === true) {
            if (outside || active === first) { event.preventDefault(); last.focus() }
          } else if (outside || active === last) {
            event.preventDefault()
            first.focus()
          }
        }
        const onWindowKey = (event) => { if (event.key === 'Escape') closeRef.current?.() }
        if (node !== null && node !== undefined) node.addEventListener('keydown', onKey)
        window.addEventListener('keydown', onWindowKey)
        return () => {
          if (node !== null && node !== undefined) node.removeEventListener('keydown', onKey)
          window.removeEventListener('keydown', onWindowKey)
          const back = returnFocus === false ? null : (restoreRef.current ?? previousFocus.current)
          if (back !== null && back !== undefined && typeof back.focus === 'function'
            && (back.isConnected === undefined || back.isConnected === true)) {
            back.focus()
          }
        }
      }, [trapFocus, returnFocus])

      return h('div', {
        className: `po-overlay${fixed === true ? ' po-lib-overlay' : ''}`,
        role: 'presentation',
        onMouseDown: (event) => { if (event.target === event.currentTarget) closeRef.current?.() },
      },
        h('div', {
          className: 'po-modal', role: 'dialog', 'aria-modal': 'true',
          'aria-labelledby': titleId, tabIndex: -1, ref: modalRef,
        },
          h('div', { className: 'po-drawer-head' },
            h('h2', { className: 'po-drawer-title', id: titleId }, title),
            h('button', { type: 'button', className: 'po-button', onClick: () => closeRef.current?.(), 'aria-label': t('close') }, '✕'),
          ),
          children,
          footer,
        ),
      )
    }

    function TaskDrawer({ task, goals, base, t, onClose, onChanged }) {
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [title, setTitle] = useState(task.title)
      const [detail, setDetail] = useState(task.detail)
      const [owner, setOwner] = useState(task.owner ?? '')
      const [priority, setPriority] = useState(task.priority)
      const [goalId, setGoalId] = useState(task.goalId ?? '')
      const [labels, setLabels] = useState(task.labels.join(', '))

      const move = async (status) => {
        if (status === task.status) return
        setBusy(true); setError(null)
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'task.move', id: task.id, status }) })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      const save = async () => {
        if (title.trim() === '') return
        setBusy(true); setError(null)
        try {
          await request(base, '/action', {
            method: 'POST',
            body: JSON.stringify({
              action: 'task.update',
              id: task.id,
              title,
              detail,
              owner,
              priority,
              goal: goalId,
              labels,
            }),
          })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      const remove = async () => {
        if (!window.confirm(`${t('taskDelete')} ${task.id}?`)) return
        setBusy(true); setError(null)
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'task.delete', id: task.id }) })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h('div', { className: 'po-overlay', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() } },
        h('aside', { className: 'po-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': task.title },
          h('div', { className: 'po-drawer-head' },
            h('div', { className: 'po-drawer-title' }, `${task.id} · ${statusLabel(t, task.status)}`),
            h('button', { className: 'po-button', onClick: onClose, 'aria-label': t('close') }, '✕'),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h(Field, { label: t('taskTitle') },
            h('input', { className: 'po-input', value: title, onChange: (event) => setTitle(event.target.value) }),
          ),
          h(Field, { label: t('taskDetail') },
            h('textarea', { className: 'po-textarea', value: detail, onChange: (event) => setDetail(event.target.value) }),
          ),
          h(Field, { label: t('formGoal') },
            h('select', { className: 'po-select', value: goalId, onChange: (event) => setGoalId(event.target.value) },
              h('option', { value: '' }, t('goalNone')),
              goals.map((goal) => h('option', { key: goal.id, value: goal.id }, `${goal.id} · ${goal.title}`)),
            ),
          ),
          h(Field, { label: t('formPriority') },
            h('select', { className: 'po-select', value: priority, onChange: (event) => setPriority(event.target.value) },
              PRIORITIES.map((value) => h('option', { key: value, value }, t(`priority.${value}`))),
            ),
          ),
          h(Field, { label: t('taskOwner') },
            h('input', { className: 'po-input', value: owner, onChange: (event) => setOwner(event.target.value) }),
          ),
          h(Field, { label: t('taskLabels') },
            h('input', { className: 'po-input', value: labels, onChange: (event) => setLabels(event.target.value), placeholder: 'ui, api' }),
          ),
          h('div', { className: 'po-field' },
            h('span', { className: 'po-label' }, t('taskMove')),
            h('div', { className: 'po-actions' },
              TASK_STATUSES.map((status) => h('button', {
                key: status, className: `po-button${status === task.status ? ' primary' : ''}`,
                disabled: busy || status === task.status, onClick: () => move(status),
              }, statusLabel(t, status))),
            ),
          ),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', disabled: busy || title.trim() === '' || title === task.title && detail === task.detail && owner === (task.owner ?? '') && priority === task.priority && goalId === (task.goalId ?? '') && labels === task.labels.join(', '), onClick: save }, t('taskSave')),
            h('button', { className: 'po-button danger', disabled: busy, onClick: remove }, t('taskDelete')),
          ),
        ),
      )
    }

    function NewTaskDialog({ base, goals, initialStatus, t, onClose, onChanged }) {
      const [title, setTitle] = useState('')
      const [detail, setDetail] = useState('')
      const [goalId, setGoalId] = useState('')
      const [priority, setPriority] = useState('normal')
      const [status, setStatus] = useState(initialStatus)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const submit = async (event) => {
        event.preventDefault()
        if (title.trim() === '') return
        setBusy(true); setError(null)
        try {
          await request(base, '/action', {
            method: 'POST',
            body: JSON.stringify({ action: 'task.create', title, detail, goal: goalId, priority, status }),
          })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h(Dialog, { title: t('taskCreate'), onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h(Field, { label: t('taskTitle') },
            h('input', { className: 'po-input', value: title, onChange: (event) => setTitle(event.target.value), placeholder: t('taskPlaceholder'), autoFocus: true }),
          ),
          h(Field, { label: t('taskDetail') },
            h('textarea', { className: 'po-textarea', value: detail, onChange: (event) => setDetail(event.target.value) }),
          ),
          h(Field, { label: t('formGoal') },
            h('select', { className: 'po-select', value: goalId, onChange: (event) => setGoalId(event.target.value) },
              h('option', { value: '' }, t('goalNone')),
              goals.map((goal) => h('option', { key: goal.id, value: goal.id }, `${goal.id} · ${goal.title}`)),
            ),
          ),
          h(Field, { label: t('formPriority') },
            h('select', { className: 'po-select', value: priority, onChange: (event) => setPriority(event.target.value) },
              PRIORITIES.map((value) => h('option', { key: value, value }, t(`priority.${value}`))),
            ),
          ),
          h(Field, { label: t('formColumn') },
            h('select', { className: 'po-select', value: status, onChange: (event) => setStatus(event.target.value) },
              TASK_STATUSES.map((value) => h('option', { key: value, value }, statusLabel(t, value))),
            ),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy || title.trim() === '' }, t('formCreate')),
          ),
        ),
      )
    }

    function NewGoalDialog({ base, t, onClose, onChanged }) {
      const [title, setTitle] = useState('')
      const [detail, setDetail] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const submit = async (event) => {
        event.preventDefault()
        if (title.trim() === '') return
        setBusy(true); setError(null)
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'goal.create', title, detail }) })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h(Dialog, { title: t('newGoal'), onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h(Field, { label: t('goalTitle') },
            h('input', { className: 'po-input', value: title, onChange: (event) => setTitle(event.target.value), autoFocus: true }),
          ),
          h(Field, { label: t('goalDetail') },
            h('textarea', { className: 'po-textarea', value: detail, onChange: (event) => setDetail(event.target.value) }),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy || title.trim() === '' }, t('create')),
          ),
        ),
      )
    }

    function NewNoteDialog({ base, t, onClose, onChanged }) {
      const [title, setTitle] = useState('')
      const [body, setBody] = useState('')
      const [tags, setTags] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const submit = async (event) => {
        event.preventDefault()
        if (title.trim() === '') return
        setBusy(true); setError(null)
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'knowledge.write', title, body, tags }) })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h(Dialog, { title: t('knowledgeNew'), onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h(Field, { label: t('knowledgeTitle') },
            h('input', { className: 'po-input', value: title, onChange: (event) => setTitle(event.target.value), autoFocus: true }),
          ),
          h(Field, { label: t('knowledgeBody') },
            h('textarea', { className: 'po-textarea', value: body, onChange: (event) => setBody(event.target.value), style: { minHeight: 140 } }),
          ),
          h(Field, { label: t('knowledgeTags') },
            h('input', { className: 'po-input', value: tags, onChange: (event) => setTags(event.target.value) }),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy || title.trim() === '' }, t('knowledgeSave')),
          ),
        ),
      )
    }

    function AddRepoDialog({ base, t, onClose, onChanged, onCreated }) {
      const [path, setPath] = useState('')
      const [name, setName] = useState('')
      const [role, setRole] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const submit = async (event) => {
        event.preventDefault()
        if (path.trim() === '') return
        setBusy(true); setError(null)
        try {
          const created = await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.add', path, name, role }) })
          await onChanged()
          onClose()
          if (onCreated !== undefined) onCreated(created)
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h(Dialog, { title: t('addRepo'), onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h(Field, { label: t('repoPath') },
            h('div', { className: 'po-cp-split' },
              h('input', { className: 'po-input po-mono', value: path, onChange: (event) => setPath(event.target.value), autoFocus: true, placeholder: 'C:\\work\\service-api' }),
              h('button', {
                className: 'po-button',
                type: 'button',
                onClick: async () => {
                  try {
                    const chosen = await request(base, '/fs/pick', { method: 'POST', body: JSON.stringify({}) })
                    if (chosen.cancelled !== true && typeof chosen.path === 'string') setPath(chosen.path)
                  } catch (problem) { setError(problem.message) }
                },
              }, t('repoChoose')),            ),
          ),
          h(Field, { label: t('repoName') },
            h('input', { className: 'po-input', value: name, onChange: (event) => setName(event.target.value) }),
          ),
          h(Field, { label: t('repoRole') },
            h('input', { className: 'po-input', value: role, onChange: (event) => setRole(event.target.value) }),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy || path.trim() === '' }, t('repoAdd')),
          ),
        ),
      )
    }

    function NewProjectDialog({ base, t, onClose, onCreated }) {
      const [key, setKey] = useState('')
      const [name, setName] = useState('')
      const [description, setDescription] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const submit = async (event) => {
        event.preventDefault()
        if (name.trim() === '' || key.trim() === '') return
        setBusy(true); setError(null)
        try {
          const payload = await request(base, '/action', {
            method: 'POST',
            body: JSON.stringify({ action: 'project.create', key, name, description }),
          })
          await onCreated(payload.result.id)
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h(Dialog, { title: t('projectNew'), onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h('p', { className: 'po-goal-detail', style: { margin: 0 } }, t('projectNewHint')),
          h(Field, { label: t('projectKey') },
            h('input', { className: 'po-input po-mono', value: key, onChange: (event) => setKey(event.target.value.toUpperCase()), autoFocus: true, maxLength: 24 }),
          ),
          h(Field, { label: t('projectName') },
            h('input', { className: 'po-input', value: name, onChange: (event) => setName(event.target.value) }),
          ),
          h(Field, { label: t('projectDescription') },
            h('textarea', { className: 'po-textarea', value: description, onChange: (event) => setDescription(event.target.value) }),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy || name.trim() === '' || key.trim() === '' }, t('projectCreate')),
          ),
        ),
      )
    }

    function ScanReposDialog({ base, t, onClose, onChanged }) {
      const [root, setRoot] = useState('')
      const [depth, setDepth] = useState('2')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [result, setResult] = useState(null)
      const submit = async (event) => {
        event.preventDefault()
        if (root.trim() === '') return
        setBusy(true); setError(null); setResult(null)
        try {
          const payload = await request(base, '/action', {
            method: 'POST',
            body: JSON.stringify({ action: 'repo.scan', root, depth: Number(depth) }),
          })
          setResult(payload.result)
          await onChanged()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      return h(Dialog, { title: t('repoScan'), onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h('p', { className: 'po-goal-detail', style: { margin: 0 } }, t('repoScanHint')),
          h(Field, { label: t('repoScanRoot') },
            h('input', { className: 'po-input po-mono', value: root, onChange: (event) => setRoot(event.target.value), autoFocus: true, placeholder: 'C:\\work' }),
          ),
          h(Field, { label: t('repoScanDepth') },
            h('input', { className: 'po-input', type: 'number', min: 1, max: 4, value: depth, onChange: (event) => setDepth(event.target.value) }),
          ),
          result === null ? null : h('div', { className: 'po-row' },
            h('span', { className: 'po-chip' }, `${result.added.length} / ${result.found}`),
            h('span', null, t('repoScanResult')),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy || root.trim() === '' }, t('repoScanRun')),
          ),
        ),
      )
    }

    function BoardView({ data, t, onOpenTask, onCreate, onMove }) {
      const tasks = data.board.tasks
      const [dragId, setDragId] = useState(null)
      const [overId, setOverId] = useState(null)

      const drop = (event, status, beforeId) => {
        event.preventDefault()
        event.stopPropagation()
        const id = event.dataTransfer?.getData('text/plain') || dragId
        setDragId(null)
        setOverId(null)
        if (typeof id === 'string' && id !== '' && id !== beforeId) onMove(id, status, beforeId)
      }

      return h('div', { className: 'po-board' },
        TASK_STATUSES.map((status) => {
          const column = tasks.filter((task) => task.status === status)
          return h('section', {
            key: status,
            className: `po-column${overId === `col:${status}` ? ' drop' : ''}`,
            'aria-label': statusLabel(t, status),
            onDragOver: (event) => { event.preventDefault(); setOverId(`col:${status}`) },
            onDragLeave: () => setOverId((current) => (current === `col:${status}` ? null : current)),
            onDrop: (event) => drop(event, status, null),
          },
            h('div', { className: 'po-column-head' },
              h('span', { className: 'po-column-name' }, statusLabel(t, status)),
              h('span', { className: 'po-count' }, String(column.length)),
              h('button', { className: 'po-add', onClick: () => onCreate(status), 'aria-label': `${t('newTask')} — ${statusLabel(t, status)}` }, '+'),
            ),
            column.map((task) => {
              const goal = data.board.goals.find((entry) => entry.id === task.goalId)
              const dragging = dragId === task.id
              return h('button', {
                key: task.id,
                className: `po-card${dragging ? ' dragging' : ''}${overId === task.id ? ' drop' : ''}`,
                draggable: true,
                onDragStart: (event) => {
                  event.dataTransfer?.setData('text/plain', task.id)
                  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
                  setDragId(task.id)
                },
                onDragEnd: () => { setDragId(null); setOverId(null) },
                onDragOver: (event) => { event.preventDefault(); event.stopPropagation(); setOverId(task.id) },
                onDrop: (event) => drop(event, status, task.id),
                onClick: () => onOpenTask(task),
              },
                h('div', { className: 'po-card-top' },
                  h('span', { className: `po-dot ${task.priority}` }),
                  h('span', { className: 'po-id' }, task.id),
                  task.owner === null ? null : h('span', { className: 'po-chip' }, task.owner),
                ),
                h('div', { className: 'po-card-title' }, task.title),
                goal === undefined && task.labels.length === 0 ? null : h('div', { className: 'po-card-meta' },
                  goal === undefined ? null : h('span', { className: 'po-chip' }, goal.title),
                  task.labels.map((label) => h('span', { key: label, className: 'po-chip' }, label)),
                ),
              )
            }),
          )
        }),
        tasks.length === 0 ? h('div', { className: 'po-empty', style: { gridColumn: '1 / -1' } }, t('emptyBoard')) : null,
      )
    }

    function GoalsView({ data, t, onCreate, onStatus }) {
      if (data.board.goals.length === 0) {
        return h('div', null,
          h('div', { className: 'po-empty' }, t('emptyGoals')),
          h('div', { style: { textAlign: 'center' } }, h('button', { className: 'po-button primary', onClick: onCreate }, t('newGoal'))),
        )
      }
      return h('div', { className: 'po-goals' },
        data.board.goals.map((goal) => h('article', { key: goal.id, className: 'po-goal' },
          h('div', { className: 'po-goal-head' },
            h('span', { className: 'po-goal-title' }, goal.title),
            h('span', { className: 'po-chip' }, goal.id),
            h('select', {
              className: 'po-select',
              value: goal.status,
              'aria-label': t('goalStatus.active'),
              onChange: (event) => onStatus(goal.id, event.target.value),
            }, ['planned', 'active', 'at_risk', 'done'].map((value) => h('option', { key: value, value }, t(`goalStatus.${value}`)))),
          ),
          h('div', { className: 'po-progress', role: 'progressbar', 'aria-valuenow': goal.progress, 'aria-valuemin': 0, 'aria-valuemax': 100 },
            h('span', { style: { width: `${goal.progress}%` } }),
          ),
          h('div', { className: 'po-row' },
            h('span', null, `${goal.progress}% ${t('goalProgress')}`),
            h('span', null, `${goal.doneCount}/${goal.taskCount} ${t('goalTasks')}`),
            goal.targetDate === null ? null : h('span', null, goal.targetDate),
          ),
          goal.detail === '' ? null : h('div', { className: 'po-goal-detail' }, goal.detail),
        )),
      )
    }

    function LibraryView({ data, t, onNewNote }) {
      const [query, setQuery] = useState('')
      const [copied, setCopied] = useState(false)
      const notes = useMemo(() => {
        const needle = query.trim().toLowerCase()
        if (needle === '') return data.knowledge
        return data.knowledge.filter((entry) => `${entry.title}\n${entry.excerpt}\n${entry.tags.join(' ')}`.toLowerCase().includes(needle))
      }, [data.knowledge, query])
      return h('div', { className: 'po-split' },
        h('div', null,
          h('div', { className: 'po-row', style: { marginBottom: 8 } },
            h('input', { className: 'po-input', style: { flex: 1 }, placeholder: t('knowledgeSearch'), value: query, onChange: (event) => setQuery(event.target.value), 'aria-label': t('knowledgeSearch') }),
            h('button', { className: 'po-button primary', onClick: onNewNote }, t('knowledgeNew')),
          ),
          notes.length === 0
            ? h('div', { className: 'po-empty' }, t('emptyLibrary'))
            : h('div', { className: 'po-list' }, notes.map((entry) => h('article', { key: entry.id, className: 'po-note' },
              h('div', { className: 'po-row' },
                h('span', { className: 'po-note-title' }, entry.title),
                h('span', { className: 'po-chip' }, entry.id),
                entry.tags.map((tag) => h('span', { key: tag, className: 'po-chip' }, tag)),
              ),
              h('div', { className: 'po-note-excerpt' }, entry.excerpt),
            ))),
        ),
        h('div', null,
          h('div', { className: 'po-section-title' }, `${t('skillsTitle')} · ${data.skills.length} ${t('skillsCount')}`),
          data.skills.length === 0
            ? h('div', { className: 'po-empty' }, t('emptySkills'))
            : h('div', { className: 'po-list' }, data.skills.map((skill) => h('div', { key: skill.id ?? skill.name, className: 'po-note' },
              h('div', { className: 'po-row' },
                h('span', { className: 'po-note-title' }, skill.name),
                h('span', { className: 'po-chip' }, skill.origin ?? 'skill'),
              ),
              h('div', { className: 'po-note-excerpt' }, skill.description || skill.whenToUse || ''),
            ))),
        ),
      )
    }

    /**
     * Live wall of agent panes: a 4x2 grid over the streamed snapshot. Each pane
     * switches between reasoning, chat, goal and pause; steering happens inline
     * in the chat view, so a pause never opens a modal over the wall.
     */
    const AGENT_VIEWS = ['reason', 'chat', 'goal', 'pause']
    const AGENT_ROLES = ['project_manager', 'research', 'plan', 'plan_review', 'coding', 'review', 'watchdog', 'orchestrator', 'lead']
    // The wall is a team roster: one project manager and seven specialists, with
    // two coding seats. A seat with no matching agent stays visible as a gap.
    const TEAM_SEATS = ['project_manager', 'research', 'plan', 'plan_review', 'coding', 'coding', 'review', 'watchdog']

    function AgentsGrid({ base, t, initial }) {
      const [snapshot, setSnapshot] = useState(initial ?? { agents: [] })
      const [modes, setModes] = useState({})
      const [drafts, setDrafts] = useState({})
      const [busy, setBusy] = useState(null)

      useEffect(() => {
        let source = null
        let timer = null
        let cancelled = false
        const load = async () => {
          try {
            const payload = await request(base, '/agents', { method: 'GET' })
            if (!cancelled) setSnapshot(payload)
          } catch { /* keep the last snapshot */ }
        }
        if (typeof EventSource === 'function') {
          source = new EventSource(`${base}/agents/stream`)
          source.onmessage = (event) => {
            if (cancelled) return
            try { setSnapshot(JSON.parse(event.data)) } catch { /* ignore a malformed frame */ }
          }
          source.onerror = () => { if (!cancelled) load() }
        } else {
          load()
          timer = setInterval(load, 3000)
        }
        return () => { cancelled = true; source?.close(); clearInterval(timer) }
      }, [base])

      const modeOf = (id) => modes[id] ?? 'reason'
      const setMode = (id, mode) => setModes((current) => ({ ...current, [id]: mode }))

      const setRole = async (sessionId, role) => {
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'agent.role', sessionId, role }) })
        } catch { /* the next tick keeps the previous label */ }
      }

      const pause = async (sessionId) => {        setBusy(sessionId)
        try {
          await request(base, '/control', { method: 'POST', body: JSON.stringify({ action: 'pause', sessionId }) })
          setMode(sessionId, 'chat')
        } catch { /* the next tick shows the truth */ } finally {
          setBusy(null)
        }
      }

      const steer = async (sessionId) => {
        const text = (drafts[sessionId] ?? '').trim()
        if (text === '') return
        setBusy(sessionId)
        try {
          await request(base, '/control', { method: 'POST', body: JSON.stringify({ action: 'steer', sessionId, text }) })
          setDrafts((current) => ({ ...current, [sessionId]: '' }))
          setMode(sessionId, 'chat')
        } catch { /* leave the draft in place so it can be retried */ } finally {
          setBusy(null)
        }
      }

      const agents = snapshot.agents ?? []
      const pool = [...agents]
      const seats = TEAM_SEATS.map((role) => {
        const index = pool.findIndex((agent) => (agent.role?.key ?? 'unclassified') === role)
        return index >= 0 ? pool.splice(index, 1)[0] : null
      })
      // Anything left over fills a gap rather than disappearing.
      for (let index = 0; index < seats.length && pool.length > 0; index += 1) {
        if (seats[index] === null) seats[index] = pool.shift()
      }
      return h('div', { className: 'po-agents' },
        seats.map((agent, index) => {
          const seatRole = TEAM_SEATS[index]
          if (agent === null) {
            return h('div', { key: `empty-${index}`, className: 'po-pane empty' },
              h('div', { className: 'po-pane-empty', style: { fontSize: 11 } }, t(`role.${seatRole}`)),
              h('div', { className: 'po-pane-empty', style: { fontSize: 10 } }, t('noAgent')),
            )
          }
          const id = agent.sessionId ?? `agent-${index}`
          const short = id.replace(/^session-/, '').slice(0, 8)
          const running = agent.status === 'running'
          const mode = modeOf(id)
          const activity = agent.activity ?? { kind: running ? 'running' : 'idle', done: 0, total: 0 }
          const activityText = `${t(`activity.${activity.kind}`)}${activity.total > 0 ? ` ${activity.done}/${activity.total}` : ''}`

          let body
          if (mode === 'chat') {
            body = h('div', { className: 'po-chat' },
              (agent.transcript ?? []).length === 0
                ? h('div', { className: 'po-pane-empty' }, t('chatEmpty'))
                : (agent.transcript ?? []).map((entry, position) => h('div', { key: `${id}-msg-${position}`, className: 'po-msg' },
                  h('div', { className: 'po-msg-role' }, entry.role),
                  h('div', { className: 'po-msg-body' }, entry.text),
                )),
            )
          } else if (mode === 'goal') {
            const plan = agent.plan ?? { items: [], done: 0, total: 0 }
            body = h('div', { className: 'po-chat' },
              h('div', { className: `po-activity-line ${activity.kind}` }, activityText),
              agent.goal
                ? h('div', null,
                  h('div', { className: 'po-msg-role' }, t('goalObjective')),
                  h('div', { className: 'po-msg-body' }, agent.goal.objective),
                  h('div', { className: 'po-row' },
                    h('span', { className: 'po-chip' }, `phase: ${agent.goal.phase ?? '—'}`),
                    h('span', { className: 'po-chip' }, `rounds: ${agent.goal.roundsStarted ?? 0}/${agent.goal.maxGoalRounds ?? '—'}`),
                  ),
                  agent.goal.blockerReason ? h('div', { className: 'po-alert high' }, agent.goal.blockerReason) : null,
                )
                : h('div', { className: 'po-pane-empty' }, t('noGoal')),
              h('div', { className: 'po-msg-role' }, t('planTitle')),
              plan.items.length === 0
                ? h('div', { className: 'po-pane-empty' }, t('noPlan'))
                : h('div', { className: 'po-plan' }, plan.items.map((item, position) => h('label', { key: `${id}-plan-${position}`, className: 'po-plan-item' },
                  h('input', { type: 'checkbox', checked: item.status === 'completed', disabled: true, readOnly: true }),
                  h('span', { className: item.status === 'completed' ? 'po-plan-text done' : 'po-plan-text' }, item.content),
                ))),
            )
          } else if (mode === 'pause') {
            body = h('div', { className: 'po-pause' },
              h('div', { className: 'po-row' }, h('span', { className: 'po-chip' }, agent.status)),
              h('button', {
                className: 'po-button primary',
                disabled: !running || busy === id,
                onClick: () => pause(id),
              }, running ? t('pauseNow') : t('notRunning')),
              h('div', { className: 'po-pane-empty' }, running ? t('pauseHint') : t('pausedHint')),
            )
          } else {
            body = h('div', { className: 'po-pane-body' }, agent.reasoning === '' ? (running ? '…' : '—') : agent.reasoning)
          }

          return h('section', { key: id, className: `po-pane${running ? ' running' : ''}` },
            h('div', { className: 'po-pane-head' },
              h('span', { className: `po-dot ${running ? 'normal' : 'low'}` }),
              h('span', { className: 'po-pane-id' }, short),
              h('select', {
                className: 'po-role',
                value: agent.role?.source === 'manual' ? agent.role.key : '',
                'aria-label': t('roleLabel'),
                title: agent.role?.evidence ? `${agent.role.source}: ${agent.role.evidence}` : t('roleLabel'),
                onChange: (event) => setRole(id, event.target.value),
              },
                h('option', { value: '' }, `${t('role.auto')} · ${t(`role.${agent.role?.key ?? 'unclassified'}`)}`),
                AGENT_ROLES.map((role) => h('option', { key: role, value: role }, t(`role.${role}`))),
              ),
              h('span', { className: `po-chip po-activity ${activity.kind}` }, activityText),
            ),
            h('div', { className: 'po-switch', role: 'tablist' },
              AGENT_VIEWS.map((view) => h('button', {
                key: view, role: 'tab', 'aria-selected': mode === view ? 'true' : 'false',
                className: `po-switch-btn${mode === view ? ' active' : ''}`,
                onClick: () => setMode(id, view),
              }, t(`view.${view}`))),
            ),
            mode === 'reason' ? body : h('div', { className: 'po-pane-body', style: { padding: 0 } }, body),
            mode === 'chat'
              ? h('div', { className: 'po-compose' },
                h('textarea', {
                  className: 'po-textarea', value: drafts[id] ?? '',
                  placeholder: t('steerInline'), 'aria-label': t('steerInline'),
                  onChange: (event) => setDrafts((current) => ({ ...current, [id]: event.target.value })),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); steer(id) }
                  },
                }),
                h('button', {
                  className: 'po-button primary', disabled: busy === id || (drafts[id] ?? '').trim() === '',
                  onClick: () => steer(id),
                }, t('send')),
              )
              : null,
            h('div', { className: 'po-pane-foot' },
              agent.tool ? `⚙ ${agent.tool.name ?? 'tool'}` : (agent.text ?? ''),
            ),
          )
        }),
      )
    }

    /** The URL one browser view should load. Empty means "nothing to show yet". */
    function browserViewSrc(base, view) {
      if (view.mode === 'production') return view.prodUrl ?? ''
      if (view.devUrl !== '') return view.devUrl
      const encoded = String(view.path ?? '').split('/').filter(Boolean).map(encodeURIComponent).join('/')
      return `${base}/preview/${encodeURIComponent(view.repoId)}/${encoded === '' ? '' : encoded}`
    }

    /**
     * The preview browser: a tab strip over one live iframe per open view.
     *
     * It is a canvas surface, not a modal — it renders inside `main`, below the
     * fixed page header, so no page content can ever appear above the header.
     * Every view stays mounted; switching tabs only toggles `hidden`, so a
     * preview keeps its scroll position and running state.
     */
    function PreviewBrowser({ base, views, activeId, t, onActivate, onClose, onMode, onPath, onReload, onConnect }) {
      const active = views.find((view) => view.id === activeId) ?? views[0]
      const [draft, setDraft] = useState(active?.path ?? '')
      useEffect(() => { setDraft(active?.path ?? '') }, [active?.id, active?.path])
      const activeIndex = active === undefined ? -1 : views.findIndex((view) => view.id === active.id)
      const src = active === undefined ? '' : browserViewSrc(base, active)
      const move = (step) => {
        if (views.length === 0) return
        const next = views[(activeIndex + step + views.length) % views.length]
        if (next !== undefined) onActivate(next.id)
      }
      const tab = (view, index) => h('div', {
        key: view.id,
        className: `po-browser-tab${active !== undefined && view.id === active.id ? ' active' : ''}`,
      },
        h('button', {
          type: 'button', role: 'tab', id: `po-browser-tab-${index}`,
          'aria-selected': active !== undefined && view.id === active.id ? 'true' : 'false',
          'aria-controls': `po-browser-panel-${index}`,
          tabIndex: active !== undefined && view.id === active.id ? 0 : -1,
          className: 'po-browser-tabbtn',
          onClick: () => onActivate(view.id),
          onKeyDown: (event) => {
            if (event.key === 'ArrowRight') { event.preventDefault(); move(1) }
            if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1) }
          },
        },
          h('span', { className: 'po-browser-tabdot', 'data-mode': view.mode, 'aria-hidden': 'true' }),
          h('span', { className: 'po-browser-tabname' }, view.path === '' ? view.title : `${view.title} · ${view.path}`),
          h('span', { className: 'po-browser-tabmode' }, view.mode === 'production' ? t('envProduction') : t('envLocal')),
        ),
        h('button', {
          type: 'button', className: 'po-browser-tabclose',
          'aria-label': `${t('browserCloseTab')}: ${view.title}`,
          onClick: () => onClose(view.id),
        }, '✕'),
      )
      const panel = (view, index) => {
        const viewSrc = browserViewSrc(base, view)
        const missing = view.mode === 'production' && view.prodUrl === ''
        return h('div', {
          key: `panel-${view.id}`,
          id: `po-browser-panel-${index}`,
          role: 'tabpanel',
          'aria-labelledby': `po-browser-tab-${index}`,
          className: 'po-browser-view',
          hidden: active === undefined || view.id !== active.id,
        }, missing
          ? h('div', { className: 'po-browser-note' },
            h('span', null, t('prodNotSet')),
            h('button', { className: 'po-button primary', type: 'button', onClick: onConnect }, t('cfConnectNow')),
          )
          : h('iframe', {
            key: view.nonce,
            className: 'po-browser-frame',
            src: viewSrc,
            title: view.title,
            sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals',
          }))
      }
      return h('section', { className: 'po-browser', 'aria-label': t('browserLabel') },
        h('div', { className: 'po-browser-tabs', role: 'tablist', 'aria-label': t('browserTabs') },
          views.map(tab),
        ),
        active === undefined
          ? h('div', { className: 'po-browser-empty' }, t('browserEmpty'))
          : h('div', { className: 'po-browser-bar' },
            h('div', { className: 'po-switch po-env-switch', role: 'tablist', 'aria-label': t('preview') },
              h('button', {
                role: 'tab', 'aria-selected': active.mode === 'local' ? 'true' : 'false',
                className: `po-switch-btn${active.mode === 'local' ? ' active' : ''}`,
                onClick: () => onMode(active.id, 'local'),
              }, t('envLocal')),
              h('button', {
                role: 'tab', 'aria-selected': active.mode === 'production' ? 'true' : 'false',
                className: `po-switch-btn${active.mode === 'production' ? ' active' : ''}`,
                onClick: () => onMode(active.id, 'production'),
              }, t('envProduction')),
            ),
            active.mode === 'local' && active.devUrl === ''
              ? h('form', {
                className: 'po-browser-path',
                onSubmit: (event) => { event.preventDefault(); void onPath(active.id, draft.replace(/^\/+/, '')) },
              },
                h('input', {
                  className: 'po-input po-mono',
                  value: draft,
                  placeholder: 'index.html',
                  'aria-label': t('previewPath'),
                  onChange: (event) => setDraft(event.target.value),
                }),
              )
              : h('span', { className: 'po-mono po-browser-url' }, src),
            h('button', { className: 'po-button', type: 'button', onClick: () => onReload(active.id) }, t('previewReload')),
            src === '' ? null : h('a', {
              className: 'po-button', href: src, target: '_blank', rel: 'noreferrer', style: { textDecoration: 'none' },
            }, t('openTab')),
            h('button', { className: 'po-button', type: 'button', onClick: () => onClose(active.id), 'aria-label': t('browserCloseTab') }, '✕'),
          ),
        h('div', { className: 'po-browser-views' }, views.map(panel)),
      )
    }

    /** Cloudflare connection: API token or OAuth client credentials. */
    function CloudflareDialog({ base, t, onClose, onChanged }) {
      const [status, setStatus] = useState(null)
      const [token, setToken] = useState('')
      const [clientId, setClientId] = useState('')
      const [clientSecret, setClientSecret] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const load = async () => {
        try { setStatus(await request(base, '/cloudflare/status', { method: 'GET' })) } catch (problem) { setError(problem.message) }
      }
      useEffect(() => { load() }, [])
      const connectToken = async (event) => {
        event.preventDefault()
        setBusy(true); setError(null)
        try {
          await request(base, '/cloudflare/connect', { method: 'POST', body: JSON.stringify({ method: 'token', token }) })
          await load(); await onChanged()
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const connectOauth = async () => {
        setBusy(true); setError(null)
        try {
          await request(base, '/cloudflare/connect', { method: 'POST', body: JSON.stringify({ method: 'oauth', clientId, clientSecret }) })
          window.open(`${base}/oauth/start`, '_blank', 'noopener')
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const disconnect = async () => {
        setBusy(true); setError(null)
        try {
          await request(base, '/cloudflare/disconnect', { method: 'POST' })
          await load(); await onChanged()
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const connected = status !== null && status.connected === true
      return h(Dialog, { title: t('cfTitle'), onClose, t },
        status === null
          ? h('div', { className: 'po-pane-empty' }, t('loading'))
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 12 } },
            h('div', { className: 'po-row' },
              h('span', { className: `po-chip ${connected ? 'complete' : 'blocked'}` }, connected ? t('cfConnected') : t('cfNotConnected')),
              connected ? h('span', { className: 'po-mono', style: { fontSize: 11 } }, `${status.method ?? ''} · ${status.source ?? ''}`) : null,
              connected ? h('button', { className: 'po-button danger', type: 'button', onClick: disconnect, disabled: busy }, t('cfDisconnect')) : null,
            ),
            connected ? null : h('form', { onSubmit: connectToken, style: { display: 'flex', flexDirection: 'column', gap: 8 } },
              h(Field, { label: t('cfToken') },
                h('input', { className: 'po-input po-mono', type: 'password', value: token, onChange: (event) => setToken(event.target.value), placeholder: 'Cloudflare API token' }),
              ),
              h('button', { className: 'po-button primary', type: 'submit', disabled: busy || token.trim() === '' }, t('cfConnect')),
            ),
            connected ? null : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, borderTop: '0.5px solid var(--dsw-alias-border-l1)', paddingTop: 10 } },
              h('div', { className: 'po-section-title', style: { margin: 0 } }, t('cfOauth')),
              h('p', { className: 'po-goal-detail', style: { margin: 0 } }, t('cfOauthNote')),
              h(Field, { label: t('cfClientId') },
                h('input', { className: 'po-input po-mono', value: clientId, onChange: (event) => setClientId(event.target.value) }),
              ),
              h(Field, { label: t('cfClientSecret') },
                h('input', { className: 'po-input po-mono', type: 'password', value: clientSecret, onChange: (event) => setClientSecret(event.target.value) }),
              ),
              h('button', { className: 'po-button', type: 'button', onClick: connectOauth, disabled: busy || (clientId.trim() === '' && status.hasClient !== true) }, t('cfSignIn')),
            ),
            error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
            h('div', { className: 'po-actions' },
              h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('close')),
            ),
          ),
      )
    }

    function EnvironmentsDialog({ base, repo, t, onClose, onChanged, onCloudflare }) {
      const [devUrl, setDevUrl] = useState(repo.env?.devUrl ?? '')
      const [prodUrl, setProdUrl] = useState(repo.env?.prodUrl ?? '')
      const [publicDomain, setPublicDomain] = useState(repo.env?.publicDomain ?? '')
      const [sites, setSites] = useState(null)
      const [loading, setLoading] = useState(false)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const loadSites = async () => {
        setLoading(true); setError(null)
        try {
          const payload = await request(base, '/cloudflare', { method: 'GET' })
          setSites(payload)
        } catch (problem) {
          setError(problem.message)
        } finally {
          setLoading(false)
        }
      }
      const submit = async (event) => {
        event.preventDefault()
        setBusy(true); setError(null)
        try {
          await request(base, '/action', {
            method: 'POST',
            body: JSON.stringify({ action: 'repo.env', repoId: repo.id, devUrl, prodUrl, publicDomain }),
          })
          await onChanged()
          onClose()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }
      const deployments = sites === null
        ? []
        : [
          ...(sites.pages ?? []).map((site) => ({ ...site, kind: 'pages' })),
          ...(sites.workers ?? []).map((site) => ({ ...site, kind: 'worker' })),
        ].filter((site) => typeof site.url === 'string' && site.url !== '')
      return h(Dialog, { title: `${t('envTitle')} — ${repo.name}`, onClose, t },
        h('form', { onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h(Field, { label: t('envDev') },
            h('input', { className: 'po-input po-mono', value: devUrl, onChange: (event) => setDevUrl(event.target.value), placeholder: 'http://localhost:5173' }),
          ),
          h(Field, { label: t('envProd') },
            h('input', { className: 'po-input po-mono', value: prodUrl, onChange: (event) => setProdUrl(event.target.value), placeholder: 'https://app.example.com' }),
          ),
          h(Field, { label: t('envDomain') },
            h('input', { className: 'po-input po-mono', value: publicDomain, onChange: (event) => setPublicDomain(event.target.value), placeholder: 'dev.hetibank.com' }),
          ),
          h('div', { className: 'po-field' },
            h('div', { className: 'po-row' },
              h('button', { className: 'po-button', type: 'button', onClick: onCloudflare }, t('cfTitle')),
              h('button', { className: 'po-button', type: 'button', onClick: loadSites, disabled: loading }, t('cfLoad')),
              sites === null ? null : h('span', { className: 'po-chip' }, sites.account?.name ?? 'Cloudflare'),
            ),
            deployments.length === 0 ? null : h('div', { className: 'po-list', style: { maxHeight: 180, overflow: 'auto' } },
              deployments.map((site) => h('div', { key: `${site.kind}-${site.name}`, className: 'po-row' },
                h('span', { className: 'po-chip' }, site.kind),
                h('span', { className: 'po-mono', style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' } }, `${site.name} — ${site.url}`),
                h('button', { className: 'po-button', type: 'button', onClick: () => setProdUrl(site.url) }, t('cfUse')),
              )),
            ),
          ),
          error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          h('div', { className: 'po-actions' },
            h('button', { className: 'po-button', type: 'button', onClick: onClose }, t('formCancel')),
            h('button', { className: 'po-button primary', type: 'submit', disabled: busy }, t('envSave')),
          ),
        ),
      )
    }

    /** The local workspace as a file browser: path, tree, git-ignore column, file actions. */
    function LocalWorkspace({ base, repo, t }) {
      const [rel, setRel] = useState('')
      const [listing, setListing] = useState(null)
      const [error, setError] = useState(null)
      const [busy, setBusy] = useState(false)
      const [creating, setCreating] = useState(null)
      const [renaming, setRenaming] = useState(null)
      const [draft, setDraft] = useState('')

      const load = useCallback(async (nextRel) => {
        setBusy(true); setError(null)
        try {
          const payload = await request(base, `/fs?repo=${encodeURIComponent(repo.id)}&path=${encodeURIComponent(nextRel)}`, { method: 'GET' })
          setListing(payload)
          setRel(nextRel)
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }, [base, repo.id])

      useEffect(() => { load('') }, [load, repo.path])

      const parts = rel.split('/').filter(Boolean)
      const join = (name) => (rel === '' ? name : `${rel}/${name}`)

      const chooseFolder = async () => {
        setError(null)
        try {
          const payload = await request(base, '/fs/pick', { method: 'POST', body: JSON.stringify({ repoId: repo.id }) })
          if (payload.cancelled !== true) await load('')
        } catch (problem) {
          setError(problem.message)
        }
      }
      const act = async (body) => {
        setError(null)
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify({ repoId: repo.id, ...body }) })
          await load(rel)
          return true
        } catch (problem) {
          setError(problem.message)
          return false
        }
      }
      const toggle = async (entry) => {
        await act({ action: 'repo.ignore', rel: entry.rel, ignored: entry.ignored !== true })
      }
      const bytes = (size) => {
        if (size === null || size === undefined) return ''
        if (size < 1024) return `${size} B`
        if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
        return `${(size / (1024 * 1024)).toFixed(1)} MB`
      }

      return h('div', { className: 'po-fs' },
        h('div', { className: 'po-fs-head' },
          h('div', { className: 'po-fs-headtext' },
            h('button', { className: 'po-fs-system po-fs-pick', type: 'button', title: t('fsPick'), onClick: chooseFolder },
              h('span', { className: 'po-fs-folder', 'aria-hidden': 'true' }, '▸'),
              h('span', { className: 'po-fs-path' }, repo.path),
            ),
            h('div', { className: 'po-fs-relative' }, `/${rel}`),
          ),
        ),
        h('div', { className: 'po-fs-crumbs' },
          h('button', { className: 'po-crumb', type: 'button', onClick: () => load('') }, listing?.repo?.name ?? repo.name),
          parts.map((part, index) => h('span', { key: `crumb-${index}`, className: 'po-crumb-group' },
            h('span', { className: 'po-crumb-sep' }, '/'),
            h('button', {
              className: 'po-crumb',
              type: 'button',
              onClick: () => load(parts.slice(0, index + 1).join('/')),
            }, part),
          )),
          h('div', { className: 'po-fs-tools' },
            h('button', { className: 'po-button', type: 'button', onClick: () => { setCreating('file'); setDraft('') } }, t('fsNewFile')),
            h('button', { className: 'po-button', type: 'button', onClick: () => { setCreating('dir'); setDraft('') } }, t('fsNewFolder')),
          ),
        ),
        creating === null ? null : h('form', {
          className: 'po-cp-split po-fs-form',
          onSubmit: async (event) => {
            event.preventDefault()
            if (draft.trim() === '') return
            if (await act({ action: creating === 'dir' ? 'fs.mkdir' : 'fs.create', path: join(draft.trim()) })) setCreating(null)
          },
        },
          h('input', { className: 'po-input po-mono', value: draft, placeholder: creating === 'dir' ? 'folder-name' : 'name.ext', autoFocus: true, onChange: (event) => setDraft(event.target.value) }),
          h('button', { className: 'po-button primary', type: 'submit' }, t('cpAdd')),
          h('button', { className: 'po-button', type: 'button', onClick: () => setCreating(null) }, t('formCancel')),
        ),
        error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
        h('div', { className: 'po-fs-list' },
          h('div', { className: 'po-fs-row po-fs-columns' },
            h('span', null, ''),
            h('span', null, t('fsName')),
            h('span', { className: 'po-fs-size' }, t('fsSize')),
            h('span', { className: 'po-fs-ignore-head' }, t('fsIgnore')),
            h('span', null, ''),
          ),
          rel === ''
            ? null
            : h('div', { className: 'po-fs-row po-fs-up', onClick: () => load(parts.slice(0, -1).join('/')) },
              h('span', { className: 'po-fs-ico' }, '↰'),
              h('span', { className: 'po-fs-name' }, '..'),
              h('span', null, ''),
              h('span', null, ''),
              h('span', null, ''),
            ),
          listing === null
            ? h('div', { className: 'po-cp-empty', style: { padding: '10px 12px' } }, busy ? t('loading') : '')
            : listing.entries.map((entry) => (renaming !== null && renaming.rel === entry.rel
              ? h('form', {
                key: entry.rel,
                className: 'po-fs-row',
                onSubmit: async (event) => {
                  event.preventDefault()
                  if (draft.trim() === '') return
                  if (await act({ action: 'fs.rename', from: entry.rel, to: join(draft.trim()) })) setRenaming(null)
                },
              },
                h('span', { className: 'po-fs-ico' }, entry.dir ? '▸' : '·'),
                h('input', { className: 'po-input po-mono', value: draft, autoFocus: true, onChange: (event) => setDraft(event.target.value) }),
                h('span', null, ''),
                h('span', null, ''),
                h('span', null, ''),
              )
              : h('div', {
                key: entry.rel,
                className: `po-fs-row${entry.ignored === true ? ' po-fs-ignored' : ''}`,
                onClick: entry.dir ? () => load(entry.rel) : undefined,
              },
                h('span', { className: 'po-fs-ico' }, entry.dir ? '▸' : '·'),
                h('span', { className: 'po-fs-name', title: entry.rel }, entry.name),
                h('span', { className: 'po-fs-size' }, entry.dir ? '' : bytes(entry.size)),
                h('label', { className: 'po-fs-ignore', title: t('fsIgnoreHint'), onClick: (event) => event.stopPropagation() },
                  h('input', { type: 'checkbox', checked: entry.ignored === true, onChange: () => toggle(entry) }),
                ),
                h('span', { className: 'po-fs-actions' },
                  h('button', {
                    className: 'po-icon-btn', type: 'button', 'aria-label': t('fsRename'),
                    onClick: (event) => { event.stopPropagation(); setRenaming({ rel: entry.rel }); setDraft(entry.name) },
                  }, '✎'),
                  h('button', {
                    className: 'po-icon-btn', type: 'button', 'aria-label': t('fsDelete'),
                    onClick: (event) => {
                      event.stopPropagation()
                      if (!window.confirm(`${t('fsDelete')} ${entry.name}?`)) return
                      act({ action: 'fs.delete', path: entry.rel })
                    },
                  }, '×'),
                ),
              ))),
        ),
      )
    }

    /** Supabase: token, project list, selection, MCP registration. */
    function SupabaseDialog({ base, t, onClose, onChanged }) {
      const [status, setStatus] = useState(null)
      const [token, setToken] = useState('')
      const [projects, setProjects] = useState(null)
      const [busy, setBusy] = useState(false)
      const [note, setNote] = useState(null)
      const [error, setError] = useState(null)
      const load = async () => {
        try { setStatus(await request(base, '/supabase/status', { method: 'GET' })) } catch (problem) { setError(problem.message) }
      }
      useEffect(() => { load() }, [])
      const connect = async (event) => {
        event.preventDefault()
        setBusy(true); setError(null); setNote(null)
        try {
          const payload = await request(base, '/supabase/connect', { method: 'POST', body: JSON.stringify({ token }) })
          setProjects(payload.projects ?? [])
          setStatus({ connected: true })
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const listProjects = async () => {
        setBusy(true); setError(null)
        try { setProjects((await request(base, '/supabase/projects', { method: 'GET' })).projects ?? []) }
        catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const select = async (project) => {
        setBusy(true); setError(null); setNote(null)
        try {
          const payload = await request(base, '/supabase/select', { method: 'POST', body: JSON.stringify({ ref: project.ref }) })
          setStatus({ connected: true, selection: payload.selection })
          setNote(payload.mcp ?? null)
          await onChanged()
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const disconnect = async () => {
        setBusy(true); setError(null)
        try { await request(base, '/supabase/disconnect', { method: 'POST' }); setStatus({ connected: false }); setProjects(null); await onChanged() }
        catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const selection = status?.selection ?? null
      return h(Dialog, { title: t('sbTitle'), onClose, t },
        status === null
          ? h('div', { className: 'po-pane-empty' }, t('loading'))
          : h('div', { className: 'po-cp-detail-body' },
            selection === null
              ? null
              : h('div', { className: 'po-cp-facts' },
                h('div', { className: 'po-cp-fact' }, h('span', null, t('sbProject')), h('span', { className: 'po-mono' }, selection.name)),
                h('div', { className: 'po-cp-fact' }, h('span', null, t('sbRef')), h('span', { className: 'po-mono' }, selection.ref)),
                selection.database === null ? null : h('div', { className: 'po-cp-fact' }, h('span', null, t('sbDatabase')), h('span', { className: 'po-mono' }, selection.database)),
                h('div', { className: 'po-cp-buttons' },
                  h('button', { className: 'po-button', type: 'button', onClick: listProjects, disabled: busy }, t('sbProjects')),
                  h('button', { className: 'po-button danger', type: 'button', onClick: disconnect, disabled: busy }, t('cfDisconnect')),
                ),
              ),
            status.connected !== true
              ? h('form', { onSubmit: connect, className: 'po-cp-detail-body' },
                h('p', { className: 'po-cp-hint' }, t('sbHint')),
                h('input', { className: 'po-input po-mono', type: 'password', value: token, placeholder: 'sbp_…', onChange: (event) => setToken(event.target.value) }),
                h('button', { className: 'po-button primary', type: 'submit', disabled: busy || token.trim() === '' }, t('sbConnect')),
              )
              : null,
            projects === null
              ? null
              : h('div', { className: 'po-fs-list' },
                h('div', { className: 'po-fs-row po-fs-columns' },
                  h('span', null, ''),
                  h('span', null, t('sbProject')),
                  h('span', { className: 'po-fs-size' }, t('sbRegion')),
                  h('span', null, ''),
                  h('span', null, ''),
                ),
                projects.map((project) => h('div', { key: project.ref, className: 'po-fs-row' },
                  h('span', { className: 'po-fs-ico' }, '▸'),
                  h('span', { className: 'po-fs-name', title: project.ref }, project.name),
                  h('span', { className: 'po-fs-size' }, project.region ?? ''),
                  h('span', null, ''),
                  h('span', { className: 'po-fs-actions', style: { opacity: 1 } },
                    h('button', { className: 'po-button', type: 'button', onClick: () => select(project), disabled: busy }, t('sbSelect')),
                  ),
                )),
              ),
            note === null ? null : h('div', { className: 'po-cp-hint' }, `${t('sbMcp')}: ${note}`),
            error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
          ),
      )
    }

    /** Line icons for the repository panel sections, drawn so they scale cleanly. */
    const SECTION_ICONS = {
      folder: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h3.4l1.9 2.1h8.7A2.5 2.5 0 0 1 22 9.6v6.9A2.5 2.5 0 0 1 19.5 19h-14A2.5 2.5 0 0 1 3 16.5z',
      branch: 'M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 8v8M17 8c0 4-3.5 6-7 7',
      cloud: 'M7.5 18h9.2a3.6 3.6 0 0 0 .4-7.1A5.6 5.6 0 0 0 7 10.7 3.9 3.9 0 0 0 7.5 18z',
      cube: 'M12 3.6 20 8.2v7.6L12 20.4 4 15.8V8.2zM4 8.2l8 4.6 8-4.6M12 20.4v-7.6',
      key: 'M15.6 4.2a4.4 4.4 0 1 0-3.1 7.5L4 20.1h3.6v-2.2h2.2v-2.2h2.2l1.2-1.2a4.4 4.4 0 0 0 2.4-10.3z',
    }

    function SectionIcon({ name, size }) {
      const edge = typeof size === 'number' ? size : 40
      const path = SECTION_ICONS[name] ?? SECTION_ICONS.folder
      return h('svg', {
        className: 'po-drill-icon', width: edge, height: edge, viewBox: '0 0 24 24',
        'aria-hidden': 'true', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: path }))
    }

    /** The magnifier inside the plugin search pill. */
    function SearchIcon() {
      return h('svg', {
        width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': 'true',
      },
        h('circle', { cx: 11, cy: 11, r: 7 }),
        h('path', { d: 'm20 20-3.6-3.6' }),
      )
    }

    /**
     * Right-side control panel for one repository, driven by drill-down.
     *
     * The home view lists one row per intent — workspace, GitHub, hosting,
     * plugins, secrets — with its current state. Selecting a row opens that
     * configuration on its own screen, including the next step when empty.
     */
    function RepoPanel({ base, repo, t, onClose, onWorkHere, onPreview, onSave, onEnvSave, onCloudflare, onSupabase, onRemove, onSavePath, onIgnore, docked }) {
      const [view, setView] = useState('home')
      const [busy, setBusy] = useState(false)
      const [github, setGithub] = useState(repo.panel?.githubRemote ?? '')
      const [domain, setDomain] = useState(repo.env?.publicDomain ?? '')
      const [publicUrl, setPublicUrl] = useState(repo.env?.prodUrl ?? '')
      const [devUrl, setDevUrl] = useState(repo.env?.devUrl ?? '')
      const [provider, setProvider] = useState(repo.panel?.database?.provider ?? '')
      const [reference, setReference] = useState(repo.panel?.database?.ref ?? '')
      const [plugin, setPlugin] = useState('')
      const [secret, setSecret] = useState('')

      const status = repo.lastStatus ?? null
      const remote = repo.panel?.githubRemote !== '' ? repo.panel?.githubRemote : (status?.remote ?? '')
      const plugins = repo.panel?.plugins ?? []
      const secrets = repo.panel?.secrets ?? []
      const database = repo.panel?.database ?? { provider: '', ref: '' }

      const run = async (work) => {
        setBusy(true)
        try { await work() } finally { setBusy(false) }
      }
      const save = (patch) => run(async () => { await onSave(repo.id, patch) })

      // One intent per row: icon, title, current state, chevron.
      const rows = [
        {
          id: 'local',
          icon: 'folder',
          title: t('cpLocal'),
          state: repo.path ?? '',
        },
        {
          id: 'github',
          icon: 'branch',
          title: t('cpGithub'),
          state: remote === '' ? '' : remote.replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, ''),
        },
        {
          id: 'hosting',
          icon: 'cloud',
          title: t('cpHosting'),
          state: repo.env?.publicDomain ?? '',
        },
        { id: 'plugins', icon: 'cube', title: t('cpPlugins'), state: plugins.length === 0 ? '' : String(plugins.length) },
        { id: 'secrets', icon: 'key', title: t('cpSecrets'), state: secrets.length === 0 ? '' : String(secrets.length) },
      ]

      const field = (label, value, onChange, placeholder, mono) => h('label', { className: 'po-cp-field' },
        h('span', null, label),
        h('input', {
          className: `po-input${mono === false ? '' : ' po-mono'}`,
          value,
          placeholder,
          onChange: (event) => onChange(event.target.value),
        }),
      )

      const detail = {
        local: h('div', { className: 'po-cp-detail-body' },
          h('div', { className: 'po-cp-facts' },
            h('div', { className: 'po-cp-fact' }, h('span', null, t('cpBranch')), h('span', { className: 'po-mono' }, status?.branch ?? '—')),
            h('div', { className: 'po-cp-fact' }, h('span', null, t('cpDirty')), h('span', null, String(status?.dirty ?? 0))),
            remote === '' ? null : h('div', { className: 'po-cp-fact' }, h('span', null, t('cpRemote')), h('span', { className: 'po-mono' }, remote)),
          ),
          h('div', { className: 'po-cp-buttons' },
            h('button', { className: 'po-button', type: 'button', onClick: () => onPreview(repo) }, t('preview')),
          ),
          h(LocalWorkspace, { base, repo, t }),
        ),
        github: h(GithubLink, { base, repo, t, onLinked: (githubRemote) => save({ githubRemote }) }),
        hosting: h('div', { className: 'po-cp-detail-body' },
          h('p', { className: 'po-cp-hint' }, t('cpHostingHint')),
          field(t('cpDomain'), domain, setDomain, 'dev.example.com'),
          field(t('cpPublicServer'), publicUrl, setPublicUrl, 'https://dev.example.com'),
          field(t('cpDevServer'), devUrl, setDevUrl, 'http://localhost:5173'),
          h('div', { className: 'po-cp-fact' }, h('span', null, t('cpDatabase')), h('span', null, database.provider === '' ? '—' : `${database.provider}${database.ref ? ` · ${database.ref}` : ''}`)),
          h('div', { className: 'po-cp-split' },
            h('select', { className: 'po-select', value: provider, onChange: (event) => setProvider(event.target.value) },
              h('option', { value: '' }, t('cpProvider')),
              h('option', { value: 'supabase' }, 'Supabase'),
              h('option', { value: 'cloudflare' }, 'Cloudflare D1'),
            ),
            h('input', { className: 'po-input po-mono', value: reference, placeholder: 'project ref', onChange: (event) => setReference(event.target.value) }),
          ),
          h('div', { className: 'po-cp-buttons' },
            h('button', {
              className: 'po-button primary',
              type: 'button',
              disabled: busy,
              onClick: () => run(async () => {
                await onEnvSave(repo.id, { publicDomain: domain, prodUrl: publicUrl, devUrl })
                await onSave(repo.id, { databaseProvider: provider, databaseRef: reference })
              }),
            }, t('cpSave')),
            h('button', { className: 'po-button', type: 'button', onClick: onCloudflare }, t('cfTitle')),
            h('button', { className: 'po-button', type: 'button', onClick: onSupabase }, t('sbTitle')),
          ),
        ),
        plugins: h('div', { className: 'po-cp-detail-body' },
          h('p', { className: 'po-cp-hint' }, t('cpPluginsHint')),
          plugins.length === 0 ? null : h('div', { className: 'po-cp-list' }, plugins.map((entry) => h('div', { key: `plugin-${entry}`, className: 'po-cp-item' },
            h('span', { className: 'po-mono' }, entry),
            h('button', { className: 'po-icon-btn', type: 'button', 'aria-label': t('cpRemove'), onClick: () => save({ removePlugin: entry }) }, '×'),
          ))),
          h('div', { className: 'po-cp-split' },
            h('input', { className: 'po-input po-mono', value: plugin, placeholder: 'plugin name', onChange: (event) => setPlugin(event.target.value) }),
            h('button', { className: 'po-button', type: 'button', disabled: busy || plugin.trim() === '', onClick: async () => { await save({ addPlugin: plugin }); setPlugin('') } }, t('cpAdd')),
          ),
        ),
        secrets: h('div', { className: 'po-cp-detail-body' },
          h('p', { className: 'po-cp-hint' }, t('cpSecretsHint')),
          secrets.length === 0 ? null : h('div', { className: 'po-cp-list' }, secrets.map((entry) => h('div', { key: `secret-${entry}`, className: 'po-cp-item' },
            h('span', { className: 'po-mono' }, entry),
            h('button', { className: 'po-icon-btn', type: 'button', 'aria-label': t('cpRemove'), onClick: () => save({ removeSecret: entry }) }, '×'),
          ))),
          h('div', { className: 'po-cp-split' },
            h('input', { className: 'po-input po-mono', value: secret, placeholder: 'SECRET_NAME', onChange: (event) => setSecret(event.target.value) }),
            h('button', { className: 'po-button', type: 'button', disabled: busy || secret.trim() === '', onClick: async () => { await save({ addSecret: secret }); setSecret('') } }, t('cpAdd')),
          ),
        ),
      }

      const current = rows.find((row) => row.id === view)
      // Docked mode fills a right-Sidebar pane instead of covering the page: no
      // scrim, no modal semantics, and the close control still returns to the list.
      const panel = h('aside', docked === true
        ? { className: 'po-cp po-cp-docked', role: 'region', 'aria-label': repo.name }
        : { className: 'po-cp', role: 'dialog', 'aria-modal': 'true', 'aria-label': repo.name },
          h('div', { className: 'po-cp-bar' },
            view === 'home'
              ? h('span', { className: 'po-cp-icon', 'aria-hidden': 'true' }, '☰')
              : h('button', { className: 'po-icon-btn', type: 'button', 'aria-label': t('cpBack'), onClick: () => setView('home') }, '‹'),
            h('span', { className: 'po-pane-title', style: { marginRight: 'auto' } }, view === 'home' ? repo.name : current?.title ?? repo.name),
            h('span', { className: 'po-chip' }, repo.id),
            h('button', { className: 'po-icon-btn', onClick: onClose, 'aria-label': t('close') }, '✕'),
          ),
          view === 'home'
            ? h('div', { className: 'po-cp-home' },
              rows.map((row) => h('button', {
                key: row.id,
                type: 'button',
                className: 'po-drill-row',
                onClick: () => setView(row.id),
              },
                h(SectionIcon, { name: row.icon, size: 40 }),
                h('span', { className: 'po-drill-text' },
                  h('span', { className: 'po-drill-title' }, row.title),
                  h('span', { className: 'po-drill-state' }, row.state),
                ),
                h('span', { className: 'po-drill-chev', 'aria-hidden': 'true' }, '›'),
              )),
              h('div', { className: 'po-cp-foot' },
                h('button', { className: 'po-button danger', type: 'button', onClick: () => onRemove(repo.id) }, t('repoRemove')),
              ),
            )
            : h('div', { className: 'po-cp-detail' }, detail[view]),
      )
      return docked === true
        ? panel
        : h('div', { className: 'po-cp-scrim', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() } }, panel)
    }

    /* ------------------------------------------------------------------ *
     * Plugin Marketplace — first-level beside the Coding Lab.
     *
     * One catalog document feeds the whole page: browse by tag, permission tier
     * and verification, search the whole catalog by name/module/publisher/tags
     * and tools, then open one entry for its description, tools, gates,
     * entitlements and the message board. The harness's own internals are
     * tagged `system`, hidden by default and never hidden from a search.
     *
     * The order below is the order a reader meets it: helpers, the add control,
     * ratings, the auth dialog, the page, then the project runbook that shares
     * the catalog.
     * ------------------------------------------------------------------ */

    const tagLabelOf = (t, facets, id) => {
      // A translation wins; the server label is the fallback for an unknown tag.
      const value = t(`tag.${id}`)
      if (value !== `tag.${id}`) return value
      const facet = (facets?.tags ?? []).find((entry) => entry.id === id)
      return facet?.label ?? id
    }

    const verificationLabel = (t, value) => {
      const key = `verification.${value}`
      const label = t(key)
      return label === key ? String(value ?? '') : label
    }

    const tierLabel = (t, value) => {
      const key = `tier.${value}`
      const label = t(key)
      return label === key ? String(value ?? '') : label
    }

    /**
     * Recommended order: verification first, because almost no catalog entry has
     * a rating yet and an unrated `gate-verified` plugin is a better answer than
     * an unrated `unverified` one. Rating average and count break ties, and the
     * name is the deterministic last key.
     */
    const VERIFICATION_RANK = { 'gate-verified': 0, 'association-approved': 1, community: 2, unverified: 3 }

    const verificationRank = (value) => (
      Object.prototype.hasOwnProperty.call(VERIFICATION_RANK, value) ? VERIFICATION_RANK[value] : 4
    )

    /**
     * Five stars as spans: full, a CSS-clipped half star, then empty ones. The
     * glyphs are decorative; the numeric average beside them carries the meaning,
     * so 4.5 is never rounded into five solid stars.
     */
    const starParts = (value) => {
      const raw = Math.max(0, Math.min(5, Number(value) || 0))
      const full = Math.floor(raw)
      const half = raw - full >= 0.5 ? 1 : 0
      return { full, half, empty: 5 - full - half }
    }

    const starsNode = (value, extraClass) => {
      const parts = starParts(value)
      const nodes = []
      for (let index = 0; index < parts.full; index += 1) {
        nodes.push(h('span', { key: `full-${index}`, className: 'po-lib-star' }, '★'))
      }
      if (parts.half === 1) nodes.push(h('span', { key: 'half', className: 'po-lib-star half' }, '★'))
      for (let index = 0; index < parts.empty; index += 1) {
        nodes.push(h('span', { key: `empty-${index}`, className: 'po-lib-star empty' }, '★'))
      }
      return h('span', {
        className: extraClass === undefined ? 'po-lib-stars' : `po-lib-stars ${extraClass}`,
        'aria-hidden': 'true',
      }, nodes)
    }

    /** "4.5 · 2 ratings" when rated; "0 ratings" when not — never a lone dash. */
    const ratingSummaryText = (average, count, suffix) => (Number(average) > 0
      ? `${Number(average).toFixed(1)} · ${count} ${suffix}`
      : `${count} ${suffix}`)

    /** The first paragraph of a description, flattened to plain text. */
    const firstParagraph = (description) => {
      const text = String(description ?? '').trim()
      if (text === '') return ''
      const [paragraph] = text.split(/\r?\n\s*\r?\n/)
      const flat = paragraph.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== '').join(' ')
      return flat === '' ? text : flat
    }

    /**
     * A card's two-line summary is the `Purpose:` line on its own, with the label
     * stripped. Joining all three labelled lines made every card open with the
     * same boilerplate and pushed the useful sentence past the clamp.
     */
    const cardSummary = (description) => {
      const text = String(description ?? '').trim()
      if (text === '') return ''
      for (const line of text.split(/\r?\n/)) {
        const match = /^\s*purpose\s*:\s*(.*)$/i.exec(line)
        if (match !== null && match[1].trim() !== '') return match[1].trim()
      }
      return firstParagraph(text)
    }

    /**
     * The locale the shell renders in. The locale service binds strings but hands
     * the page no current locale, so the document language is the authority and
     * `Intl` receives it explicitly instead of the host default.
     */
    const activeLocale = () => {
      const declared = typeof document === 'undefined' ? '' : String(document.documentElement?.lang ?? '')
      if (declared !== '') return declared
      const preferred = typeof navigator === 'undefined' ? '' : String(navigator.language ?? '')
      return preferred !== '' ? preferred : 'en-US'
    }

    const shortDate = (value, locale) => {
      const stamp = Date.parse(value)
      if (Number.isNaN(stamp)) return ''
      try {
        return new Intl.DateTimeFormat(locale === undefined ? activeLocale() : locale, {
          year: 'numeric', month: 'short', day: 'numeric',
        }).format(new Date(stamp))
      } catch {
        return new Date(stamp).toLocaleDateString()
      }
    }

    /**
     * Add to project, per project. A slug can belong to several projects at once,
     * so the control lists every project it is already in and keeps a select for
     * the ones it is not. Add stays disabled until a project is chosen, and the
     * select's accessible name carries the plugin because a card grid puts many
     * identical "Choose a project" controls on one page.
     */
    function AddToProject({ projects, slug, name, addedTo, busy, t, onAdd, onRemove }) {
      const [chosen, setChosen] = useState('')
      const listed = Array.isArray(projects) ? projects : []
      const boundTo = Array.isArray(addedTo) ? addedTo.filter((key) => typeof key === 'string' && key !== '') : []
      const nameOf = (key) => listed.find((project) => project.key === key)?.name ?? key
      const free = listed.filter((project) => !boundTo.includes(project.key))
      const label = name === undefined || name === null || name === '' ? slug : `${name} (${slug})`
      const removable = typeof onRemove === 'function'
      if (listed.length === 0 && boundTo.length === 0) return null
      return h('div', { className: 'po-lib-addwrap' },
        boundTo.length === 0
          ? null
          : h('div', { className: 'po-lib-addedrow' },
            h('span', {
              className: 'po-lib-added',
              'data-added-to': boundTo.join(','),
              title: boundTo.map(nameOf).join(', '),
            }, `${t('libraryAddedTo')} ${boundTo.map(nameOf).join(', ')}`),
            removable
              ? boundTo.map((key) => h('button', {
                key: `remove-${key}`,
                type: 'button',
                className: 'po-button danger po-lib-remove',
                'data-remove-project': key,
                disabled: busy === true,
                'aria-label': `${t('libraryRemove')} ${nameOf(key)}: ${label}`,
                onClick: (event) => { event.stopPropagation(); onRemove(slug, key) },
              }, `${t('libraryRemove')} ${nameOf(key)}`))
              : null,
          ),
        free.length === 0
          ? null
          : h('span', { className: 'po-lib-add' },
            h('select', {
              className: 'po-select po-lib-project',
              value: chosen,
              'aria-label': `${t('libraryChooseProject')} — ${label}`,
              title: t('libraryChooseProject'),
              onClick: (event) => event.stopPropagation(),
              onChange: (event) => setChosen(event.target.value),
            },
              h('option', { value: '' }, t('libraryChooseProject')),
              free.map((project) => h('option', { key: project.key, value: project.key }, project.name)),
            ),
            h('button', {
              type: 'button',
              className: 'po-button po-lib-addbtn',
              disabled: busy === true || chosen === '',
              'aria-label': `${t('libraryAddToProject')}: ${label}`,
              title: t('libraryAddToProject'),
              onClick: (event) => { event.stopPropagation(); if (chosen !== '') onAdd(slug, chosen) },
            }, t('libraryAdd')),
          ),
      )
    }

    /**
     * Ratings and the message board for one plugin.
     *
     * Ratings update the aggregate; comments use `rating: 0` and a `parentId`.
     * Replies render one level deep: a reply to a reply is flattened under the
     * top-level review it belongs to.
     *
     * A failed or unconfigured reviews service is a state of its own: showing a
     * 0.0 average, empty bars and "No reviews yet" would claim the plugin has no
     * reviews when the truth is that nobody could ask.
     */
    function ReviewSection({ base, slug, user, configured, locale, t, onChanged, onRequestSignIn, onSummary }) {
      const [reviews, setReviews] = useState([])
      const [summary, setSummary] = useState({ average: 0, count: 0, byStar: {} })
      const [sort, setSort] = useState('recent')
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState(null)
      const [rating, setRating] = useState(0)
      const [body, setBody] = useState('')
      const [posting, setPosting] = useState(false)
      const [formError, setFormError] = useState(null)
      const [replyTo, setReplyTo] = useState(null)
      const [replyBody, setReplyBody] = useState('')

      // The page owns the live average. The sink lives in a ref so `load` keeps a
      // stable identity even though the parent passes a fresh callback per render.
      const summarySink = useRef(onSummary)
      useEffect(() => { summarySink.current = onSummary })

      const publish = (next) => {
        if (next === null || typeof next !== 'object') return
        setSummary(next)
        if (typeof summarySink.current === 'function') summarySink.current(next)
      }

      const load = useCallback(async () => {
        if (configured !== true) return
        setLoading(true); setError(null)
        try {
          const payload = await request(base, `/library/reviews?slug=${encodeURIComponent(slug)}&sort=${encodeURIComponent(sort)}&limit=50`, { method: 'GET' })
          setReviews(Array.isArray(payload.reviews) ? payload.reviews : [])
          publish(payload.summary ?? { average: 0, count: 0, byStar: {} })
        } catch (problem) {
          setError(problem.message)
        } finally {
          setLoading(false)
        }
      }, [base, slug, sort, configured])

      useEffect(() => { load() }, [load])

      const submitReview = async (event) => {
        event.preventDefault()
        if (rating < 1) { setFormError(t('libraryRatingRequired')); return }
        setPosting(true); setFormError(null)
        try {
          const payload = await request(base, '/library/reviews', { method: 'POST', body: JSON.stringify({ slug, rating, body }) })
          setRating(0); setBody('')
          // The service returns the new aggregate; take it now so the header and
          // the summary agree before the slower catalog reload finishes.
          if (payload.summary !== undefined) publish(payload.summary)
          await load()
          if (typeof onChanged === 'function') await onChanged()
        } catch (problem) {
          setFormError(problem.message)
        } finally {
          setPosting(false)
        }
      }

      const submitReply = async (parentId) => {
        const text = replyBody.trim()
        if (text === '') return
        setPosting(true); setFormError(null)
        try {
          await request(base, '/library/reviews', { method: 'POST', body: JSON.stringify({ slug, rating: 0, body: text, parentId }) })
          setReplyTo(null); setReplyBody('')
          await load()
        } catch (problem) {
          setFormError(problem.message)
        } finally {
          setPosting(false)
        }
      }

      const markHelpful = async (id) => {
        setFormError(null)
        try {
          const payload = await request(base, `/library/reviews/${encodeURIComponent(id)}/helpful`, { method: 'POST' })
          const helpful = Number(payload.helpful)
          setReviews((current) => current.map((review) => review.id === id
            ? { ...review, helpfulCount: Number.isFinite(helpful) ? helpful : (Number(review.helpfulCount) || 0) + 1 }
            : review))
        } catch (problem) {
          setFormError(problem.message)
        }
      }

      // Thread one level: every review resolves to its top-level ancestor.
      const byId = new Map(reviews.map((review) => [review.id, review]))
      const rootOf = (review) => {
        let node = review
        for (let depth = 0; depth < 8; depth += 1) {
          const parentId = node?.parentId
          if (parentId === null || parentId === undefined || !byId.has(parentId)) break
          node = byId.get(parentId)
        }
        return node
      }
      const roots = reviews.filter((review) => rootOf(review).id === review.id)
      const repliesOf = (rootId) => reviews.filter((review) => review.id !== rootId && rootOf(review).id === rootId)

      // Distribution: each bar is that star's share of the ratings actually cast,
      // not of the largest bucket. 1x5 + 1x4 is therefore 50% and 50%, and no
      // rating at all is an empty bar rather than a full one.
      const byStar = summary?.byStar ?? {}
      const totalRatings = [1, 2, 3, 4, 5]
        .reduce((sum, star) => sum + (Number(byStar[String(star)]) || 0), 0)
      const shareOf = (star) => (
        totalRatings === 0 ? 0 : Math.round(((Number(byStar[String(star)]) || 0) / totalRatings) * 100)
      )

      const reviewCard = (review, reply) => h('div', {
        key: reply === true ? `reply-${review.id}` : `review-${review.id}`,
        className: `po-lib-review${reply === true ? ' reply' : ''}`,
        'data-review': review.id,
      },
        h('div', { className: 'po-lib-review-head' },
          h('span', { className: 'po-lib-author' }, review.displayName ?? '—'),
          Number(review.rating) > 0
            ? h('span', { className: 'po-lib-reviewrating' },
              starsNode(review.rating),
              h('span', { className: 'po-lib-hint' }, `${Number(review.rating)}/5`))
            : null,
          h('span', { className: 'po-lib-date', 'data-date': String(review.createdAt ?? '') }, shortDate(review.createdAt, locale)),
          review.verifiedProject === true ? h('span', { className: 'po-lib-verified' }, t('libraryVerifiedProject')) : null,
        ),
        String(review.body ?? '') === '' ? null : h('p', { className: 'po-lib-review-body' }, review.body),
        h('div', { className: 'po-lib-review-actions' },
          h('button', {
            type: 'button', className: 'po-button', disabled: configured !== true || user === null,
            onClick: () => markHelpful(review.id),
          }, `${t('libraryHelpful')} ${Number(review.helpfulCount) || 0}`),
          h('button', {
            type: 'button', className: 'po-button', disabled: configured !== true || user === null,
            onClick: () => { setReplyTo(replyTo === review.id ? null : review.id); setReplyBody('') },
          }, t('libraryReply')),
        ),
        replyTo === review.id
          ? h('div', { className: 'po-lib-reply' },
            h('textarea', {
              className: 'po-input po-textarea',
              maxLength: 2000,
              value: replyBody,
              placeholder: t('libraryReplyPlaceholder'),
              'aria-label': t('libraryReplyPlaceholder'),
              onChange: (event) => setReplyBody(event.target.value),
            }),
            h('div', { className: 'po-row' },
              h('button', { type: 'button', className: 'po-button primary', disabled: posting || replyBody.trim() === '', onClick: () => submitReply(review.id) }, t('librarySendReply')),
              h('button', { type: 'button', className: 'po-button', onClick: () => { setReplyTo(null); setReplyBody('') } }, t('formCancel')),
            ),
          )
          : null,
      )

      const summaryNode = h('div', { className: 'po-lib-review-summary' },
        h('div', { className: 'po-lib-avg' },
          h('span', { className: 'po-lib-avg-num' }, (Number(summary?.average) || 0).toFixed(1)),
          starsNode(summary?.average, 'po-lib-avgstars'),
          h('span', { className: 'po-lib-hint' }, `${Number(summary?.count) || totalRatings} ${t('libraryRatings')}`),
        ),
        h('div', { className: 'po-lib-bars' }, [5, 4, 3, 2, 1].map((star) => {
          const count = Number(byStar[String(star)]) || 0
          const share = shareOf(star)
          return h('div', {
            key: `bar-${star}`,
            className: 'po-lib-bar-row',
            'data-star': String(star),
            'data-share': String(share),
          },
            h('span', null, `${star}★`),
            h('span', { className: 'po-lib-bar', 'aria-hidden': 'true' },
              h('span', { className: 'po-lib-barfill', 'data-width': `${share}%`, style: { width: `${share}%` } })),
            h('span', { className: 'po-lib-barcount' }, String(count)),
          )
        })),
      )

      const sortControl = h('label', { className: 'po-lib-group' },
        h('span', { className: 'po-lib-grouplabel' }, t('librarySort')),
        h('select', {
          className: 'po-select', value: sort, 'aria-label': t('librarySort'),
          onChange: (event) => setSort(event.target.value),
        },
          h('option', { value: 'recent' }, t('librarySortRecent')),
          h('option', { value: 'helpful' }, t('librarySortHelpful')),
          h('option', { value: 'verified' }, t('librarySortVerified')),
        ),
      )

      const ratingLabelId = `po-lib-rating-${slug}`
      const bodyId = `po-lib-body-${slug}`
      const formTitleId = `po-lib-formtitle-${slug}`

      const form = user === null
        ? h('div', { className: 'po-lib-reviewform' },
          h('p', { className: 'po-lib-hint' }, t('librarySignInToRate')),
          h('button', { type: 'button', className: 'po-button primary', disabled: configured !== true, onClick: onRequestSignIn }, t('librarySignIn')),
        )
        : h('form', { className: 'po-lib-reviewform', onSubmit: submitReview, 'aria-labelledby': formTitleId },
          h('h3', { id: formTitleId, className: 'po-lib-formtitle' }, t('libraryWriteReview')),
          h('div', { className: 'po-lib-field' },
            h('span', { id: ratingLabelId, className: 'po-lib-grouplabel' }, t('libraryYourRating')),
            h('div', {
              className: 'po-lib-starpick',
              role: 'radiogroup',
              'aria-labelledby': ratingLabelId,
              'data-starfield': 'true',
            },
              [1, 2, 3, 4, 5].map((star) => h('button', {
                key: `pick-${star}`,
                type: 'button',
                role: 'radio',
                className: `po-lib-starbtn${rating >= star ? ' on' : ''}`,
                'aria-checked': rating === star ? 'true' : 'false',
                'aria-label': `${star} ${t('libraryStars')}`,
                'data-star': String(star),
                onClick: () => setRating(star),
              }, '★')),
            ),
          ),
          h('div', { className: 'po-lib-field' },
            h('label', { className: 'po-lib-grouplabel', htmlFor: bodyId }, t('libraryReview')),
            h('textarea', {
              id: bodyId,
              className: 'po-input po-textarea po-lib-reviewinput',
              maxLength: 2000,
              value: body,
              placeholder: t('libraryReviewPlaceholder'),
              onChange: (event) => setBody(event.target.value),
            }),
            h('span', { className: 'po-lib-hint po-lib-charcount', 'data-charcount': String(body.length) }, `${body.length} / 2000`),
          ),
          h('div', { className: 'po-row' },
            h('button', { type: 'submit', className: 'po-button primary', disabled: posting }, posting ? t('libraryPosting') : t('libraryPostReview')),
          ),
        )

      const unavailable = configured !== true || error !== null
      const offNode = h('div', { className: 'po-lib-reviews-off', role: 'status', 'aria-live': 'polite', 'data-reviews-off': 'true' },
        h('span', { className: 'po-lib-offtext' }, t('libraryReviewsUnavailable')),
        h('span', { className: 'po-lib-hint' }, error === null ? t('libraryServiceOffHint') : error),
        h('button', { type: 'button', className: 'po-button', disabled: loading, onClick: () => { load() } }, t('libraryRetry')),
      )

      return h('section', { className: 'po-lib-reviews', 'data-reviews': slug },
        h('div', { className: 'po-row' },
          h('h2', { className: 'po-section-title', style: { margin: 0, marginRight: 'auto' } }, t('libraryReviews')),
          unavailable ? null : sortControl,
        ),
        unavailable ? offNode : summaryNode,
        unavailable ? null : form,
        unavailable || formError === null ? null : h('div', { className: 'po-error', role: 'status', 'aria-live': 'polite' }, formError),
        unavailable ? null : loading && reviews.length === 0
          ? h('div', { className: 'po-empty' }, t('libraryLoading'))
          : null,
        unavailable ? null : roots.length === 0
          ? h('div', { className: 'po-empty' }, t('libraryNoReviews'))
          : h('div', { className: 'po-lib-list' }, roots.map((root) => h('div', { key: `thread-${root.id}`, className: 'po-lib-thread' },
            reviewCard(root, false),
            repliesOf(root.id).map((reply) => reviewCard(reply, true)),
          ))),
      )
    }

    /**
     * Sign in / create account, both against the BFF's proxied Worker routes.
     * The dialog is fixed to the viewport: the library root scrolls, and an
     * absolutely positioned overlay inside it dimmed only the first screenful
     * and scrolled away with the cards.
     */
    function LibraryAuthDialog({ base, t, onClose, onSignedIn, restoreTo }) {
      const [mode, setMode] = useState('signin')
      const [email, setEmail] = useState('')
      const [password, setPassword] = useState('')
      const [displayName, setDisplayName] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)

      const submit = async (event) => {
        event.preventDefault()
        if (busy) return
        setBusy(true); setError(null)
        try {
          const path = mode === 'signin' ? '/library/auth/login' : '/library/auth/signup'
          const body = mode === 'signin'
            ? { email: email.trim(), password }
            : { email: email.trim(), password, displayName: displayName.trim() }
          const payload = await request(base, path, { method: 'POST', body: JSON.stringify(body) })
          onSignedIn(payload.user ?? null)
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(false)
        }
      }

      return h(Dialog, { title: t('libraryAccountTitle'), onClose, t, fixed: true, trapFocus: true, returnFocus: true, restoreTo },
        h('div', { className: 'po-lib-auth-tabs', role: 'tablist' },
          h('button', {
            type: 'button', role: 'tab', className: 'po-tab',
            'aria-selected': mode === 'signin' ? 'true' : 'false',
            onClick: () => { setMode('signin'); setError(null) },
          }, t('librarySignIn')),
          h('button', {
            type: 'button', role: 'tab', className: 'po-tab',
            'aria-selected': mode === 'signup' ? 'true' : 'false',
            onClick: () => { setMode('signup'); setError(null) },
          }, t('libraryCreateAccount')),
        ),
        h('form', { className: 'po-lib-authform', onSubmit: submit },
          h('label', { className: 'po-field' },
            h('span', { className: 'po-label' }, t('libraryEmail')),
            h('input', {
              className: 'po-input', type: 'email', required: true, autoComplete: 'email',
              value: email, onChange: (event) => setEmail(event.target.value),
            }),
          ),
          h('label', { className: 'po-field' },
            h('span', { className: 'po-label' }, t('libraryPassword')),
            h('input', {
              className: 'po-input', type: 'password', required: true,
              autoComplete: mode === 'signin' ? 'current-password' : 'new-password',
              value: password, onChange: (event) => setPassword(event.target.value),
            }),
          ),
          mode === 'signup'
            ? h('label', { className: 'po-field' },
              h('span', { className: 'po-label' }, t('libraryDisplayName')),
              h('input', {
                className: 'po-input', required: true, autoComplete: 'nickname',
                value: displayName, onChange: (event) => setDisplayName(event.target.value),
              }),
            )
            : null,
          error === null ? null : h('div', { className: 'po-error', role: 'status', 'aria-live': 'polite' }, error),
          h('p', { className: 'po-lib-hint' }, t('libraryFree')),
          h('div', { className: 'po-row' },
            h('button', { type: 'submit', className: 'po-button primary', disabled: busy },
              busy ? t('libraryWorking') : (mode === 'signin' ? t('librarySignIn') : t('libraryCreateAccount'))),
            h('button', { type: 'button', className: 'po-button', onClick: onClose }, t('formCancel')),
          ),
        ),
      )
    }

    /** The library page registered at `main` key `plugin-library`. */
    function PluginLibraryPage({ base, t }) {
      const [data, setData] = useState(null)
      const [error, setError] = useState(null)
      const [loading, setLoading] = useState(true)
      const [query, setQuery] = useState('')
      const [needle, setNeedle] = useState('')
      const [tag, setTag] = useState('')
      const [tier, setTier] = useState('')
      const [verification, setVerification] = useState('')
      const [sort, setSort] = useState('recommended')
      const [showSystem, setShowSystem] = useState(false)
      const [railOpen, setRailOpen] = useState(false)
      const [visible, setVisible] = useState(60)
      const [openSlug, setOpenSlug] = useState(null)
      const [authOpen, setAuthOpen] = useState(false)
      const [boundOverrides, setBoundOverrides] = useState({})
      const [busySlug, setBusySlug] = useState(null)
      const [notice, setNotice] = useState(null)
      const [liveSummary, setLiveSummary] = useState(null)
      const alive = useRef(true)
      const scrollRef = useRef(null)
      const searchRef = useRef(null)
      const backRef = useRef(null)
      const savedScroll = useRef(0)
      const lastOpened = useRef(null)
      const boundRef = useRef({})
      const searchFocusPending = useRef(true)
      // The control that opened the auth dialog, so closing it puts focus back
      // exactly there rather than wherever the document happened to be.
      const authTrigger = useRef(null)
      const locale = activeLocale()

      const load = useCallback(async () => {
        setLoading(true)
        try {
          const payload = await request(base, '/library', { method: 'GET' })
          if (!alive.current) return
          setData(payload)
          setError(null)
        } catch (problem) {
          // The last good catalog stays on screen; the failure is an addition to
          // the page, not a replacement for it.
          if (!alive.current) return
          setError(problem.message)
        } finally {
          if (alive.current) setLoading(false)
        }
      }, [base])

      useEffect(() => {
        alive.current = true
        load()
        return () => { alive.current = false }
      }, [load])

      // Search is debounced by 150 ms and runs over the whole catalog, so the
      // page never filters only the cards that happen to be visible.
      useEffect(() => {
        const timer = setTimeout(() => setNeedle(query.trim()), 150)
        return () => clearTimeout(timer)
      }, [query])

      useEffect(() => { setVisible(60) }, [needle, tag, tier, verification, sort, showSystem])

      // Bindings per project: one slug can be in several projects.
      const bound = useMemo(() => {
        const next = {}
        for (const project of data?.projects ?? []) {
          for (const binding of project.plugins ?? []) {
            const slug = binding.slug
            if (typeof slug !== 'string' || slug === '') continue
            next[slug] = [...(next[slug] ?? []), project.key]
          }
        }
        for (const [slug, keys] of Object.entries(boundOverrides)) next[slug] = [...keys]
        return next
      }, [data, boundOverrides])
      useEffect(() => { boundRef.current = bound }, [bound])

      // Opening a detail resets the scroller and moves focus into the detail;
      // closing it puts both the scroll offset and focus back where they were.
      useEffect(() => {
        if (openSlug === null) return
        const scroller = scrollRef.current
        if (scroller !== null && scroller !== undefined) scroller.scrollTop = 0
        if (backRef.current !== null && backRef.current !== undefined) backRef.current.focus?.()
      }, [openSlug])

      useEffect(() => {
        if (openSlug !== null) return
        const scroller = scrollRef.current
        const slug = lastOpened.current
        lastOpened.current = null
        if (slug === null) {
          if (scroller !== null && scroller !== undefined) scroller.scrollTop = 0
          if (searchRef.current !== null && searchRef.current !== undefined) searchRef.current.focus?.()
          return
        }
        if (scroller !== null && scroller !== undefined) scroller.scrollTop = savedScroll.current
        const target = scroller === null || scroller === undefined
          ? null
          : scroller.querySelector(`[data-slug="${slug}"] .po-lib-card-name`)
        if (target !== null && target !== undefined) target.focus?.()
        else if (searchRef.current !== null && searchRef.current !== undefined) searchRef.current.focus?.()
      }, [openSlug])

      // The catalog replaces the loading state, which remounts the hero; a
      // reader who has not moved focus anywhere gets the search box back.
      useEffect(() => {
        if (data === null || openSlug !== null || !searchFocusPending.current) return
        searchFocusPending.current = false
        const active = typeof document === 'undefined' ? null : document.activeElement
        if (active === null || active === undefined || active === document.body || active === searchRef.current) {
          searchRef.current?.focus?.()
        }
      }, [data, openSlug])

      const openCard = (slug) => {
        const scroller = scrollRef.current
        savedScroll.current = scroller === null || scroller === undefined ? 0 : Number(scroller.scrollTop) || 0
        lastOpened.current = slug
        setLiveSummary(null)
        setOpenSlug(slug)
      }

      const openAuth = (event) => {
        const target = event?.currentTarget ?? event?.target ?? null
        authTrigger.current = target !== null && target !== undefined && target.nodeType === 1 ? target : null
        setAuthOpen(true)
      }

      const boundKeysFor = (slug) => {
        const override = boundOverrides[slug]
        if (override !== undefined) return override
        return bound[slug] ?? []
      }

      const bind = async (slug, key) => {
        if (busySlug !== null) return
        setBusySlug(slug); setNotice(null); setError(null)
        try {
          const payload = await request(base, `/library/projects/${encodeURIComponent(key)}/plugins`, {
            method: 'POST',
            body: JSON.stringify({ slug }),
          })
          const keys = boundKeysFor(slug)
          setBoundOverrides((current) => ({
            ...current,
            [slug]: keys.includes(key) ? keys : [...keys, key],
          }))
          if (payload?.remote?.skipped === true) setNotice(t('libraryLocalNote'))
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusySlug(null)
        }
      }

      const unbind = async (slug, key) => {
        if (busySlug !== null) return
        setBusySlug(slug); setNotice(null); setError(null)
        try {
          await request(base, `/library/projects/${encodeURIComponent(key)}/plugins/${encodeURIComponent(slug)}`, { method: 'DELETE' })
          const keys = boundKeysFor(slug)
          setBoundOverrides((current) => ({ ...current, [slug]: keys.filter((entry) => entry !== key) }))
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusySlug(null)
        }
      }

      const signOut = async () => {
        setError(null)
        try {
          await request(base, '/library/auth/logout', { method: 'POST' })
        } catch (problem) {
          setError(problem.message)
        }
        await load()
      }

      const facets = data?.facets ?? { total: 0, tags: [], tiers: [], verifications: [] }
      const projects = Array.isArray(data?.projects) ? data.projects : []
      const entries = Array.isArray(data?.entries) ? data.entries : []
      const configured = data?.configured === true
      const user = data?.user ?? null
      const searching = needle !== ''
      const includeSystem = showSystem || searching || tag === 'system'
      const systemTotal = entries.filter((entry) => (entry.tags ?? []).includes('system')).length
      const words = searching ? needle.toLowerCase().split(/\s+/).filter((word) => word !== '') : []

      const haystackOf = (entry) => [
        entry.name,
        entry.module,
        entry.publisher,
        entry.description,
        ...(entry.tags ?? []).flatMap((id) => [id, tagLabelOf(t, facets, id)]),
        ...(entry.tools ?? []),
      ].join('\n').toLowerCase()

      const filtered = entries.filter((entry) => {
        if (!includeSystem && (entry.tags ?? []).includes('system')) return false
        if (tag !== '' && !(entry.tags ?? []).includes(tag)) return false
        if (tier !== '' && entry.permissionTier !== tier) return false
        if (verification !== '' && entry.verification !== verification) return false
        if (words.length > 0) {
          const haystack = haystackOf(entry)
          if (!words.every((word) => haystack.includes(word))) return false
        }
        return true
      })

      const byName = (left, right) => String(left.name ?? '').localeCompare(String(right.name ?? ''))

      const sorted = [...filtered].sort((left, right) => {
        if (sort === 'name') return byName(left, right)
        if (sort === 'newest') return String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')) || byName(left, right)
        return verificationRank(left.verification) - verificationRank(right.verification)
          || (Number(right.rating?.average) || 0) - (Number(left.rating?.average) || 0)
          || (Number(right.rating?.count) || 0) - (Number(left.rating?.count) || 0)
          || byName(left, right)
      })
      const shown = sorted.slice(0, visible)
      const open = openSlug === null ? null : entries.find((entry) => entry.slug === openSlug) ?? null

      const cardOf = (entry) => {
        const tags = entry.tags ?? []
        const rating = Number(entry.rating?.average) || 0
        const reviews = Number(entry.reviewCount ?? entry.rating?.count) || 0
        return h('article', {
          key: entry.slug,
          className: 'po-lib-card',
          'data-slug': entry.slug,
          'data-system': tags.includes('system') ? 'true' : undefined,
          'data-tags': tags.join(','),
          onClick: () => openCard(entry.slug),
        },
          h('div', { className: 'po-lib-card-top' },
            h('button', { type: 'button', className: 'po-lib-card-name' }, entry.name ?? entry.slug),
            entry.version === null || entry.version === undefined || entry.version === ''
              ? null
              : h('span', { className: 'po-chip po-lib-version' }, `v${entry.version}`),
          ),
          h('div', { className: 'po-lib-publisher' }, entry.publisher ?? ''),
          h('div', { className: 'po-lib-metarow' },
            h('span', { className: `po-lib-verify ${entry.verification}` }, verificationLabel(t, entry.verification)),
            h('span', { className: 'po-tag po-lib-tier', 'data-tier': entry.permissionTier }, tierLabel(t, entry.permissionTier)),
            h('span', { className: 'po-lib-rating' },
              h('span', { className: 'po-lib-ratingnum' }, ratingSummaryText(rating, reviews, t('libraryRatings'))),
              rating > 0 ? starsNode(rating) : null),
          ),
          tags.length === 0 ? null : h('div', { className: 'po-lib-card-tags' },
            tags.slice(0, 3).map((id) => h('span', { key: id, className: 'po-tag' }, tagLabelOf(t, facets, id)))),
          h('p', { className: 'po-lib-card-desc' }, String(entry.description ?? '') === '' ? t('libraryNoDescription') : cardSummary(entry.description)),
          h('div', { className: 'po-lib-card-foot', onClick: (event) => event.stopPropagation() },
            h(AddToProject, {
              projects,
              slug: entry.slug,
              name: entry.name,
              addedTo: bound[entry.slug] ?? [],
              busy: busySlug === entry.slug,
              t,
              onAdd: bind,
            }),
          ),
        )
      }

      const heroNode = h('div', { className: 'po-hero' },
        h('p', { className: 'po-hero-title' }, t('libraryHero')),
        h('div', { className: 'po-search' },
          h('span', { className: 'po-search-ico', 'aria-hidden': 'true' }, h(SearchIcon, null)),
          h('input', {
            className: 'po-search-input',
            type: 'search',
            value: query,
            ref: searchRef,
            placeholder: t('librarySearch'),
            'aria-label': t('librarySearch'),
            autoComplete: 'off',
            spellCheck: false,
            onChange: (event) => setQuery(event.target.value),
          }),
          query === ''
            ? null
            : h('button', {
              type: 'button', className: 'po-search-clear', 'aria-label': t('plClear'), title: t('plClear'),
              onClick: () => setQuery(''),
            }, '×'),
        ),
      )

      // Tag purposes are not a tooltip-only fact: every chip describes itself, and
      // the active tag also states its purpose in visible text.
      const railFacets = Array.isArray(facets.tags) ? facets.tags : []
      const activeFacet = tag === '' ? null : railFacets.find((facet) => facet.id === tag) ?? null
      const railChildren = [
        h('button', {
          key: 'all',
          type: 'button',
          className: `po-lib-tagbtn${tag === '' ? ' on' : ''}`,
          'aria-pressed': tag === '',
          onClick: () => setTag(''),
        }, t('libraryAllTags')),
      ]
      for (const facet of railFacets) {
        const descriptionId = `po-lib-tagdesc-${facet.id}`
        const isSystem = facet.id === 'system'
        railChildren.push(h('button', {
          key: `tag-${facet.id}`,
          type: 'button',
          'data-tag': facet.id,
          'data-system-tag': isSystem ? 'true' : undefined,
          className: `po-lib-tagbtn${tag === facet.id ? ' on' : ''}${isSystem ? ' system' : ''}`,
          title: facet.purpose ?? '',
          'aria-describedby': descriptionId,
          'aria-pressed': tag === facet.id,
          onClick: () => setTag(tag === facet.id ? '' : facet.id),
        },
          h('span', null, isSystem ? t('libraryOnlyInternals') : tagLabelOf(t, facets, facet.id)),
          h('span', { className: 'po-lib-count' }, String(facet.count ?? 0)),
        ))
        railChildren.push(h('span', {
          key: `desc-${facet.id}`,
          id: descriptionId,
          className: 'po-lib-sr',
        }, facet.purpose ?? ''))
      }

      const facetsNode = h('div', { className: 'po-lib-facets' },
        h('div', { className: 'po-lib-tagrailwrap' },
          h('button', {
            type: 'button',
            className: 'po-button po-lib-tagtoggle',
            'aria-expanded': railOpen ? 'true' : 'false',
            'aria-controls': 'po-lib-tagrail',
            'data-tag-toggle': 'true',
            onClick: () => setRailOpen(!railOpen),
          }, `${t('libraryTags')} (${railFacets.length})`),
          h('div', {
            id: 'po-lib-tagrail',
            className: `po-lib-tagrail${railOpen ? ' open' : ''}`,
            'data-open': railOpen ? 'true' : 'false',
          }, railChildren),
        ),
        activeFacet === null ? null : h('p', { className: 'po-lib-taghint' }, activeFacet.purpose ?? ''),
        h('div', { className: 'po-lib-filterrow' },
          h('label', { className: 'po-lib-group' },
            h('span', { className: 'po-lib-grouplabel' }, t('libraryPermission')),
            h('select', {
              className: 'po-select', value: tier, 'aria-label': t('libraryPermission'),
              onChange: (event) => setTier(event.target.value),
            },
              h('option', { value: '' }, t('libraryAll')),
              (facets.tiers ?? []).map((facet) => h('option', { key: facet.id, value: facet.id }, tierLabel(t, facet.id))),
            ),
          ),
          h('label', { className: 'po-lib-group' },
            h('span', { className: 'po-lib-grouplabel' }, t('libraryVerification')),
            h('select', {
              className: 'po-select', value: verification, 'aria-label': t('libraryVerification'),
              onChange: (event) => setVerification(event.target.value),
            },
              h('option', { value: '' }, t('libraryAll')),
              (facets.verifications ?? []).map((facet) => h('option', { key: facet.id, value: facet.id }, verificationLabel(t, facet.id))),
            ),
          ),
          h('label', { className: 'po-lib-group' },
            h('span', { className: 'po-lib-grouplabel' }, t('librarySort')),
            h('select', {
              className: 'po-select', value: sort, 'aria-label': t('librarySort'),
              onChange: (event) => setSort(event.target.value),
            },
              h('option', { value: 'recommended' }, t('librarySortRecommended')),
              h('option', { value: 'name' }, t('librarySortName')),
              h('option', { value: 'newest' }, t('librarySortNewest')),
            ),
          ),
          h('div', { className: 'po-lib-summary' },
            h('span', { className: 'po-lib-summary-count', role: 'status', 'aria-live': 'polite' },
              `${sorted.length} ${t('libraryOf')} ${entries.length}`),
            tag === 'system' || searching || systemTotal === 0
              ? null
              : h('button', {
                type: 'button',
                className: `po-lib-systembtn${showSystem ? ' on' : ''}`,
                'aria-pressed': showSystem,
                'data-hidden-count': String(systemTotal),
                'data-system-toggle': 'true',
                onClick: () => setShowSystem(!showSystem),
              }, showSystem ? t('libraryHideSystem') : `${t('libraryShowSystem')} (${systemTotal})`),
          ),
        ),
      )

      const resultsNode = h('div', {
        className: 'po-lib-results',
        role: 'region',
        'aria-label': t('libraryTitle'),
        'aria-busy': loading ? 'true' : 'false',
        'data-loading': loading ? 'true' : 'false',
      },
        h('div', { className: 'po-lib-showing' }, `${t('libraryShowing')} ${shown.length} ${t('libraryOf')} ${sorted.length}`),
        sorted.length === 0
          ? h('div', { className: 'po-empty' }, t('libraryNoResults'))
          : h('div', { className: 'po-lib-grid' }, shown.map(cardOf)),
        sorted.length > visible
          ? h('div', { className: 'po-lib-loadmore' },
            h('button', {
              type: 'button', className: 'po-button',
              onClick: () => setVisible((current) => current + 60),
            }, `${t('libraryLoadMore')} (${shown.length} ${t('libraryOf')} ${sorted.length})`),
          )
          : null,
      )

      const errorNode = error === null ? null : h('div', {
        className: 'po-error', role: 'status', 'aria-live': 'polite', 'data-load-error': 'true',
      },
        h('span', null, `${t('errorPrefix')}: ${error}`),
        h('button', { type: 'button', className: 'po-button po-lib-retry', disabled: loading, onClick: () => { load() } }, t('libraryRetry')),
      )

      // A failed first load keeps the header, the search and the filters; only the
      // results are replaced, and Retry calls the same loader again.
      const emptyBody = h('div', { className: 'po-lib-state' },
        heroNode,
        facetsNode,
        h('div', { className: 'po-lib-errorpanel', role: 'status', 'aria-live': 'polite' },
          h('h2', { className: 'po-section-title' }, t('libraryLoadError')),
          errorNode === null
            ? h('div', { className: 'po-banner' }, t('libraryLoading'))
            : h('div', null,
              h('p', { className: 'po-lib-hint', 'data-load-error': 'true' }, error),
              h('button', { type: 'button', className: 'po-button primary po-lib-retry', disabled: loading, onClick: () => { load() } }, t('libraryRetry')),
            ),
        ),
      )

      const detailNode = open === null ? null : (() => {
        const tags = open.tags ?? []
        const live = liveSummary !== null && liveSummary.slug === open.slug ? liveSummary.summary : null
        const ratingAvg = live !== null ? Number(live.average) || 0 : Number(open.rating?.average) || 0
        const ratingCount = live !== null
          ? Number(live.count) || 0
          : Number(open.reviewCount ?? open.rating?.count) || 0
        const sourceUrl = String(open.source?.url ?? '')
        const sourceHref = /^https?:\/\//i.test(sourceUrl) ? sourceUrl : null
        return h('div', { className: 'po-lib-detail', 'data-detail': open.slug },
          h('button', {
            type: 'button', className: 'po-button po-lib-back', ref: backRef,
            style: { alignSelf: 'flex-start' },
            onClick: () => setOpenSlug(null),
          }, `← ${t('libraryBack')}`),
          h('div', { className: 'po-lib-detail-head' },
            h('h2', { className: 'po-lib-detail-title' }, open.name ?? open.slug),
            h('div', { className: 'po-lib-detail-meta' },
              h('span', { className: 'po-mono' }, open.module),
              open.version === null || open.version === undefined || open.version === ''
                ? null
                : h('span', { className: 'po-chip' }, `v${open.version}`),
              h('span', null, open.publisher ?? ''),
              h('span', { className: `po-lib-verify ${open.verification}` }, verificationLabel(t, open.verification)),
              h('span', { className: 'po-tag po-lib-tier', 'data-tier': open.permissionTier }, tierLabel(t, open.permissionTier)),
              h('span', { className: 'po-lib-rating', 'data-live-rating': live !== null ? 'true' : 'false' },
                starsNode(ratingAvg),
                h('span', { className: 'po-lib-ratingnum' }, ratingSummaryText(ratingAvg, ratingCount, t('libraryRatings'))),
              ),
            ),
            h('div', { className: 'po-lib-chips' },
              tags.map((id) => h('span', { key: id, className: 'po-tag' }, tagLabelOf(t, facets, id)))),
            h('div', { className: 'po-lib-card-foot', style: { borderTop: 0 } },
              h(AddToProject, {
                projects,
                slug: open.slug,
                name: open.name,
                addedTo: bound[open.slug] ?? [],
                busy: busySlug === open.slug,
                t,
                onAdd: bind,
                onRemove: unbind,
              }),
            ),
          ),
          h('p', { className: 'po-lib-desc' }, String(open.description ?? '') === '' ? t('libraryNoDescription') : open.description),
          h('section', { className: 'po-lib-section' },
            h('h2', { className: 'po-section-title' }, `${t('libraryTools')} (${(open.tools ?? []).length})`),
            (open.tools ?? []).length === 0
              ? h('div', { className: 'po-empty' }, t('libraryNoTools'))
              : h('div', { className: 'po-lib-chips' },
                open.tools.map((tool) => h('span', { key: tool, className: 'po-tag po-mono' }, tool))),
          ),
          h('section', { className: 'po-lib-section' },
            h('h2', { className: 'po-section-title' }, t('libraryGates')),
            (open.gates ?? []).length === 0
              ? h('div', { className: 'po-empty' }, t('libraryNoGates'))
              : h('div', { className: 'po-lib-chips' }, open.gates.map((gate) => h('span', { key: gate, className: 'po-tag' }, gate))),
          ),
          h('section', { className: 'po-lib-section' },
            h('h2', { className: 'po-section-title' }, t('libraryEntitlements')),
            (open.entitlements ?? []).length === 0
              ? h('div', { className: 'po-empty' }, t('libraryNoEntitlements'))
              : h('div', { className: 'po-lib-chips' }, open.entitlements.map((item) => h('span', { key: item, className: 'po-tag' }, item))),
          ),
          h('section', { className: 'po-lib-section' },
            h('h2', { className: 'po-section-title' }, t('librarySource')),
            // Only an http(s) source is a link; anything else is a label, because a
            // `javascript:` or relative URL rendered as href is an attack surface.
            sourceHref === null
              ? h('span', { className: 'po-lib-hint', 'data-source-kind': String(open.source?.kind ?? 'unknown') }, String(open.source?.kind ?? 'unknown'))
              : h('a', {
                className: 'po-lib-link',
                href: sourceHref,
                target: '_blank',
                rel: 'noopener noreferrer',
              }, `${t('libraryOpenSource')} · ${open.source.kind ?? ''}`),
          ),
          h(ReviewSection, {
            base,
            slug: open.slug,
            user,
            configured,
            locale,
            t,
            onChanged: load,
            onRequestSignIn: openAuth,
            onSummary: (summary) => setLiveSummary({ slug: open.slug, summary }),
          }),
        )
      })()

      const header = h('header', { className: 'po-lib-header' },
        h('div', { className: 'po-lib-titles' },
          h('h1', { className: 'po-title' }, t('libraryPanel')),
          h('p', { className: 'po-subtitle' }, t('librarySubtitle')),
        ),
        user === null
          ? h('button', {
            type: 'button',
            className: 'po-button po-lib-signin',
            disabled: configured !== true,
            title: configured === true ? t('librarySignIn') : t('libraryServiceOff'),
            onClick: openAuth,
          }, t('librarySignIn'))
          : h('div', { className: 'po-lib-account' },
            h('span', {
              className: 'po-lib-account-name',
              title: user.email ?? user.displayName ?? '',
            }, user.displayName ?? user.email ?? ''),
            h('button', { type: 'button', className: 'po-button', onClick: signOut }, t('librarySignOut')),
          ),
        h('button', { type: 'button', className: 'po-button', onClick: () => { load() }, disabled: loading }, t('libraryRefresh')),
      )

      const bodyNodes = data === null
        ? [emptyBody]
        : open === null
          ? [heroNode, facetsNode, resultsNode]
          : [detailNode]

      return h('div', {
        className: `po-lib-root${authOpen ? ' po-lib-locked' : ''}`,
        ref: scrollRef,
        'data-locked': authOpen ? 'true' : 'false',
      },
        h('style', null, CSS),
        header,
        h('main', { className: 'po-lib-main' },
          h('div', { className: 'po-lib-inner' },
            data !== null && configured !== true
              ? h('div', { className: 'po-lib-service' },
                h('strong', null, t('libraryServiceOff')),
                h('span', null, t('libraryServiceOffHint')),
              )
              : null,
            notice === null ? null : h('div', { className: 'po-lib-notice', role: 'status', 'aria-live': 'polite' }, notice),
            data === null ? null : errorNode,
            ...bodyNodes,
          ),
        ),
        authOpen
          ? h(LibraryAuthDialog, {
            base,
            t,
            restoreTo: authTrigger.current,
            onClose: () => setAuthOpen(false),
            onSignedIn: async () => { setAuthOpen(false); await load() },
          })
          : null,
      )
    }

    /**
     * The canonical runbook document. The Host builds the same text from
     * `runbookMarkdown` and `GET /library/runbook` serves it; this port exists
     * only for a Host that predates that route, and it mirrors
     * `plugin/lib/library-runbook.js` so a copied runbook never depends on which
     * of the two answered. The heading is the document's, not the UI's: the
     * locale-specific heading made the pasted runbook differ from the one the
     * agent reads.
     */
    const runbookDescriptionLines = (description) => String(description ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((line) => `${line}  `)

    const buildRunbookMarkdown = ({ project, bindings, entries, at }) => {
      const projectName = typeof project?.name === 'string' && project.name !== '' ? project.name : 'This project'
      const projectKey = typeof project?.key === 'string' ? project.key : ''
      const attached = Array.isArray(bindings) ? bindings : []
      const bySlug = new Map((Array.isArray(entries) ? entries : []).map((entry) => [entry.slug, entry]))
      const generatedAt = typeof at === 'string' && at !== '' ? at : new Date().toISOString()
      const lines = [`# Runbook — ${projectName}${projectKey === '' ? '' : ` (${projectKey})`}`, '']

      if (attached.length === 0) {
        lines.push(
          'No plugins are attached to this project yet.',
          '',
          'Open the Plugin Marketplace, find the plugin this project needs and choose Add to project, then run `plugin_library action=scan` to refresh the catalog.',
        )
        return lines.join('\n')
      }

      lines.push(`${attached.length} plugin${attached.length === 1 ? '' : 's'} attached. Generated ${generatedAt}.`, '')
      for (const binding of attached) {
        const slug = typeof binding?.slug === 'string' ? binding.slug : ''
        const entry = slug === '' ? undefined : bySlug.get(slug)
        const heading = typeof binding?.name === 'string' && binding.name !== ''
          ? binding.name
          : entry?.name ?? (slug === '' ? 'Unknown plugin' : slug)
        lines.push(`## ${heading} — \`${slug}\``, '')
        if (entry === undefined) {
          lines.push(
            typeof binding?.module === 'string' && binding.module !== ''
              ? `\`${binding.module}\` is attached but not in the local catalog yet — run \`plugin_library action=scan\`.`
              : 'This plugin is attached but not in the local catalog yet — run `plugin_library action=scan`.',
            '',
          )
        } else {
          lines.push(...runbookDescriptionLines(entry.description), '')
          lines.push(
            `- Module: \`${entry.module}\``,
            `- Version: ${entry.version ?? 'unknown'} · Publisher: ${entry.publisher}`,
            `- Verification: ${entry.verification} · Permission: ${entry.permissionTier}`,
          )
          if ((entry.tools ?? []).length > 0) lines.push(`- Tools: ${entry.tools.map((tool) => `\`${tool}\``).join(', ')}`)
          if ((entry.gates ?? []).length > 0) lines.push(`- Gates: ${entry.gates.join(', ')}`)
          if ((entry.entitlements ?? []).length > 0) lines.push(`- Entitlements: ${entry.entitlements.join(', ')}`)
          if (entry.rating?.count > 0) {
            lines.push(`- Rating: ${entry.rating.average} from ${entry.rating.count} rating(s) · ${entry.reviewCount} review(s)`)
          }
        }
        if (typeof binding?.note === 'string' && binding.note !== '') lines.push(`- Note: ${binding.note}`)
        lines.push('')
      }
      lines.push('---', '', 'Add or remove plugins in the Plugin Marketplace; this block is the project\'s runbook.')
      return lines.join('\n')
    }

    /**
     * The project Runbook: only the plugins this project actually uses, joined to
     * the catalog for their tools and verification, plus the copyable block the
     * agent reads from `plugin_library action=runbook`.
     */
    function RunbookView({ data, base, t, onChanged }) {
      const project = data?.board?.project ?? null
      const bindings = Array.isArray(project?.plugins) ? project.plugins : []
      const [catalog, setCatalog] = useState(null)
      const [canonical, setCanonical] = useState(null)
      const [error, setError] = useState(null)
      const [busy, setBusy] = useState(null)
      const [copied, setCopied] = useState(false)
      const [fallback, setFallback] = useState(null)
      const fallbackRef = useRef(null)
      const projectKey = typeof project?.key === 'string' ? project.key : ''
      // A binding change invalidates the Host document: copying a stale runbook
      // after removing a plugin would describe work the project no longer uses.
      const bindingSignature = bindings.map((binding) => String(binding?.slug ?? '')).join(',')

      useEffect(() => {
        let alive = true
        request(base, '/library', { method: 'GET' })
          .then((payload) => {
            if (!alive) return
            setCatalog({
              entries: Array.isArray(payload.entries) ? payload.entries : [],
              facets: payload.facets ?? { tags: [] },
            })
          })
          .catch((problem) => { if (alive) setError(problem.message) })
        return () => { alive = false }
      }, [base])

      // The Host owns the document. When it has the route, its text is copied
      // verbatim, so the tab and `plugin_library action=runbook` cannot diverge.
      useEffect(() => {
        if (projectKey === '') return undefined
        let alive = true
        request(base, `/library/runbook?project=${encodeURIComponent(projectKey)}`, { method: 'GET' })
          .then((payload) => {
            if (!alive) return
            setCanonical(typeof payload.markdown === 'string' ? payload.markdown : null)
          })
          .catch(() => { if (alive) setCanonical(null) })
        return () => { alive = false }
      }, [base, projectKey, bindingSignature])

      useEffect(() => {
        if (fallback !== null && fallbackRef.current !== null) {
          fallbackRef.current.focus()
          fallbackRef.current.select()
        }
      }, [fallback])

      const bySlug = new Map((catalog?.entries ?? []).map((entry) => [entry.slug, entry]))

      const markdown = () => (canonical !== null
        ? canonical
        : buildRunbookMarkdown({ project, bindings, entries: catalog?.entries ?? [] }))

      const copyRunbook = async () => {
        if (bindings.length === 0) return
        const text = markdown()
        try {
          if (navigator?.clipboard?.writeText === undefined) throw new Error('no clipboard')
          await navigator.clipboard.writeText(text)
          setFallback(null)
          setCopied(true)
          setTimeout(() => setCopied(false), 1600)
        } catch {
          setCopied(false)
          setFallback(text)
        }
      }

      const remove = async (slug) => {
        if (busy !== null) return
        setBusy(slug); setError(null)
        try {
          await request(base, `/library/projects/${encodeURIComponent(project.key)}/plugins/${encodeURIComponent(slug)}`, { method: 'DELETE' })
          if (typeof onChanged === 'function') await onChanged()
        } catch (problem) {
          setError(problem.message)
        } finally {
          setBusy(null)
        }
      }

      const row = (binding) => {
        const entry = bySlug.get(binding.slug) ?? null
        const tools = entry?.tools ?? []
        const tags = entry?.tags ?? []
        return h('div', { key: binding.slug, className: 'po-runbook-row', 'data-slug': binding.slug },
          h('div', { className: 'po-runbook-ident' },
            // The badge belongs beside the name, not stretched across a column.
            h('div', { className: 'po-runbook-name-row' },
              h('h3', { className: 'po-runbook-name', style: { margin: 0 } }, binding.name || entry?.name || binding.slug),
              entry === null
                ? h('span', { className: 'po-runbook-note' }, t('runbookNotInCatalog'))
                : h('span', {
                  className: `po-lib-verify po-runbook-verify ${entry.verification ?? ''}`,
                  'data-verification': String(entry.verification ?? ''),
                  title: String(entry.verification ?? ''),
                }, verificationLabel(t, entry.verification)),
            ),
            h('div', { className: 'po-plugin-module' }, `${binding.slug} · ${entry?.module ?? binding.module ?? ''}`),
            tags.length === 0 ? null : h('div', { className: 'po-runbook-tags' },
              tags.slice(0, 4).map((id) => h('span', { key: id, className: 'po-tag' }, tagLabelOf(t, catalog?.facets, id)))),
          ),
          h('div', { className: 'po-runbook-tools' },
            h('span', null, `${tools.length} ${t('runbookTools')}`),
            tools.length === 0
              ? h('span', { className: 'po-runbook-toolnames' }, t('libraryNoTools'))
              : h('span', { className: 'po-runbook-toolnames', title: tools.join(', ') }, tools.slice(0, 8).join(', ')),
            binding.note ? h('span', { className: 'po-runbook-note' }, `${t('runbookNote')}: ${binding.note}`) : null,
          ),
          h('div', { className: 'po-runbook-actions' },
            h('button', {
              type: 'button', className: 'po-button danger', disabled: busy === binding.slug,
              onClick: () => remove(binding.slug),
            }, t('runbookRemove')),
          ),
        )
      }

      return h('div', { className: 'po-runbook' },
        h('div', { className: 'po-runbook-head' },
          h('h2', { className: 'po-section-title po-runbook-title', style: { margin: 0 } }, t('runbookTitle')),
          h('span', { className: 'po-runbook-count' }, `${bindings.length} ${t('runbookCount')}`),
          h('button', {
            type: 'button', className: 'po-button primary', disabled: bindings.length === 0,
            onClick: copyRunbook,
          }, copied ? t('runbookCopied') : t('runbookCopy')),
          h('span', { className: 'po-lib-notice', role: 'status', 'aria-live': 'polite' }, copied ? t('runbookCopied') : ''),
        ),
        error === null ? null : h('div', { className: 'po-error', role: 'status', 'aria-live': 'polite' }, `${t('errorPrefix')}: ${error}`),
        bindings.length === 0
          ? h('div', { className: 'po-empty' }, t('runbookEmpty'))
          : h('div', { className: 'po-runbook-list' }, bindings.map(row)),
        fallback === null
          ? null
          : h('div', { className: 'po-lib-section' },
            h('p', { className: 'po-lib-hint' }, t('runbookFallback')),
            h('textarea', {
              className: 'po-input po-runbook-fallback',
              readOnly: true,
              value: fallback,
              ref: fallbackRef,
              'aria-label': t('runbookCopy'),
            }),
          ),
      )
    }

    function ReposView({ data, t, onAdd, onRefreshStatus, onOpen, busy }) {
      return h('div', null,
        h('div', { className: 'po-row', style: { marginBottom: 10 } },
          h('div', { className: 'po-section-title', style: { margin: 0, marginRight: 'auto' } }, `${data.repos.length} workspaces`),
          h('button', { className: 'po-button', onClick: () => onScan() }, t('repoScan')),
          h('button', { className: 'po-button', onClick: onRefreshStatus, disabled: busy }, t('repoStatusRefresh')),
          h('button', { className: 'po-button primary', onClick: onAdd }, t('addRepo')),
        ),
        data.repos.length === 0
          ? h('div', { className: 'po-empty' }, t('emptyRepos'))
          : h('div', { className: 'po-list' }, data.repos.map((repo) => {
            const status = repo.lastStatus
            return h('article', { key: repo.id, className: 'po-goal po-repo' },
              h('div', { className: 'po-goal-head' },
                h('div', { className: 'po-repo-ident' },
                  h('div', { className: 'po-goal-title', title: repo.path }, repo.name),
                  h('div', { className: 'po-repo-path' },
                    h('span', { className: 'po-repo-local' }, repo.path),
                    repo.panel?.githubRemote ? h('span', { className: 'po-repo-remote' }, repo.panel.githubRemote) : null,
                  ),
                ),
                h('button', {
                  className: 'po-icon-btn po-repo-open',
                  type: 'button',
                  'aria-label': `${t('openRepo')} ${repo.name}`,
                  title: t('openRepo'),
                  onClick: () => onOpen(repo),
                }, '☰'),
              ),
            )
          })),
      )
    }

    function WatchdogView({ data, t, onClear, onAck, onSteer }) {
      const watchdog = data.watchdog
      const signals = watchdog.signals?.alerts ?? []
      const [ackId, setAckId] = useState(null)
      const [note, setNote] = useState('')
      const [busy, setBusy] = useState(false)
      const [expandedId, setExpandedId] = useState(null)
      const [steerDrafts, setSteerDrafts] = useState({})
      const submitSteer = async (id) => {
        const instruction = (steerDrafts[id] ?? '').trim()
        if (instruction === '') return
        setBusy(true)
        try {
          await onSteer(id, instruction)
          setSteerDrafts((current) => ({ ...current, [id]: '' }))
        } finally {
          setBusy(false)
        }
      }
      const submitAck = async (id, value = note) => {
        setBusy(true)
        try {
          await onAck(id, value)
          setAckId(null)
          setNote('')
        } finally {
          setBusy(false)
        }
      }
      const pendingEvents = (watchdog.events ?? []).filter((event) => event.ack === undefined)
      const ackAll = async () => {
        setBusy(true)
        try {
          for (const event of pendingEvents) await onAck(event.id, '')
        } finally {
          setBusy(false)
        }
      }
      const codeLabel = (code) => ({
        goal_blocked: t('signalGoalBlocked'),
        goal_round_cap: t('signalGoalCap'),
        job_stuck: t('signalJobStuck'),
        gate_failed: t('signalGateFailed'),
        gate_stale: t('signalGateStale'),
      }[code] ?? code)
      return h('div', { className: 'po-split' },
        h('div', null,
          h('div', { className: 'po-row', style: { marginBottom: 10 } },
            h('span', { className: 'po-badge ' + (watchdog.mode === 'pause' ? 'pause' : watchdog.mode === 'deny' ? 'deny' : 'observe') }, `${t('watchdogMode')}: ${watchdog.mode}`),
            h('span', { className: 'po-section-title', style: { margin: 0 } }, t('watchdogAlerts')),
          ),
          signals.length === 0
            ? h('div', { className: 'po-empty' }, t('watchdogEmptyAlerts'))
            : h('div', { className: 'po-list' }, signals.map((alert, index) => h('div', { key: `${alert.code}-${index}`, className: `po-alert ${severityClass(alert.severity)}` },
              h('strong', null, codeLabel(alert.code)),
              h('span', null, alert.detail),
            ))),
          h('div', { className: 'po-row', style: { marginTop: 18, marginBottom: 6 } },
            h('span', { className: 'po-section-title', style: { margin: 0 } }, t('watchdogEvents')),
            h('span', { style: { flex: 1 } }),
            pendingEvents.length > 0
              ? h('button', { className: 'po-button', disabled: busy, onClick: ackAll }, `Acknowledge all (${pendingEvents.length})`)
              : null,
          ),
          watchdog.events.length === 0
            ? h('div', { className: 'po-empty' }, t('emptyWatchdog'))
            : watchdog.events.map((event) => {
              const expanded = expandedId === event.id
              const row = h('div', { key: event.id, className: 'po-event' },
                h('span', { className: `po-dot ${event.severity === 'high' ? 'urgent' : event.severity === 'medium' ? 'high' : 'low'}` }),
                h('div', null,
                  h('div', null, h('strong', null, event.rule), ` · ${event.tool}`),
                  h('div', { className: 'po-note-excerpt' }, (t(`decision.${event.decision}`) ?? event.decision) + (event.reason ? ` — ${event.reason}` : '')),
                  event.ack ? h('div', { className: 'po-row' },
                    h('span', { className: 'po-chip' }, t('acked')),
                    event.ack.note ? h('span', null, event.ack.note) : null,
                  ) : null,
                  event.ownerSteer ? h('div', { className: 'po-row' },
                    h('span', { className: 'po-chip' }, t('watchdogSteerSent')),
                    h('span', null, event.ownerSteer.instruction),
                    h('span', { className: 'po-id' }, event.ownerSteer.delivered ? t('watchdogSteerDelivered') : t('watchdogSteerQueued')),
                  ) : null,
                ),
                h('div', { className: 'po-row' },
                  h('button', {
                    className: 'po-button',
                    'aria-expanded': expanded,
                    onClick: () => setExpandedId(expanded ? null : event.id),
                  }, expanded ? t('watchdogCollapse') : t('watchdogExpand')),
                  event.ack
                    ? h('span', { className: 'po-id' }, new Date(event.at).toLocaleTimeString())
                    : h('button', { className: 'po-button primary', disabled: busy, onClick: () => submitAck(event.id, '') }, t('ack')),
                ),
              )
              if (!expanded) return row
              const toolCall = event.toolCall ?? { name: event.tool, arguments: {} }
              const contextPath = event.context?.file ?? null
              return h('div', { key: `${event.id}-detail` },
                row,
                h('div', { className: 'po-watchdog-detail' },
                  h('div', { className: 'po-section-title', style: { margin: '2px 0 4px' } }, t('watchdogReasoning')),
                  h('pre', { className: 'po-pre' }, event.reasoning && event.reasoning !== '' ? event.reasoning : t('watchdogNoReasoning')),
                  h('div', { className: 'po-section-title', style: { margin: '10px 0 4px' } }, t('watchdogToolCall')),
                  h('pre', { className: 'po-code' }, JSON.stringify(toolCall, null, 2)),
                  h('div', { className: 'po-section-title', style: { margin: '10px 0 4px' } }, t('watchdogContext')),
                  h('div', { className: 'po-id' }, `${event.context?.workspaceRoot ?? ''}${contextPath ? ` · ${contextPath}${event.context?.line ? `:${event.context.line}` : ''}` : ''}`),
                  contextPath ? h('a', {
                    className: 'po-link',
                    href: `file:///${String(contextPath).replace(/\\/g, '/').replace(/^\/+/, '')}`,
                    title: contextPath,
                  }, `${t('watchdogFile')}: ${contextPath}`) : null,
                  h('div', { className: 'po-row', style: { marginTop: 10 } },
                    h('input', {
                      className: 'po-input', style: { flex: 1 }, value: steerDrafts[event.id] ?? '',
                      placeholder: t('watchdogSteerPlaceholder'), 'aria-label': t('watchdogSteerPlaceholder'),
                      onChange: (change) => setSteerDrafts((current) => ({ ...current, [event.id]: change.target.value })),
                    }),
                    h('button', {
                      className: 'po-button primary',
                      disabled: busy || (steerDrafts[event.id] ?? '').trim() === '',
                      onClick: () => submitSteer(event.id),
                    }, t('watchdogSendSteer')),
                  ),
                ),
              )
            }),
        ),
        h('div', { className: 'po-row', style: { marginTop: 18, marginBottom: 6 } },
          h('span', { className: 'po-section-title', style: { margin: 0 } }, t('watchdogSessionHistory')),
        ),
        (watchdog.sessionSummaries ?? []).length === 0
          ? h('div', { className: 'po-empty' }, t('watchdogSessionHistoryEmpty'))
          : h('div', { className: 'po-list' }, (watchdog.sessionSummaries ?? []).map((summary) => h('div', { key: summary.id, className: 'po-event' },
            h('div', null,
              h('div', null,
                h('strong', null, summary.sessionId ?? '(all sessions)'),
                h('span', null, ` · ${summary.agentId ?? 'unknown agent'}`),
                h('span', { className: 'po-chip', style: { marginLeft: 6 } }, `rev ${summary.revision}`),
              ),
              h('div', { className: 'po-note-excerpt' },
                `${t('watchdogBlocked')} ${summary.blockedCount} · ${t('watchdogBypassed')} ${summary.bypassedCount} · ${t('watchdogAcknowledged')} ${summary.acknowledgedCount} · ${t('watchdogSteered')} ${summary.steeredCount}`),
              h('div', { className: 'po-id' },
                `${new Date(summary.startedAt).toLocaleString()} → ${new Date(summary.endedAt).toLocaleTimeString()} · ${summary.eventCount ?? 0} events`),
            ),
          ))),
        h('div', null,
          h('div', { className: 'po-section-title' }, 'Active rules & provenance'),
          h('div', { className: 'po-id', style: { marginBottom: 8 } },
            `mode ${watchdog.mode} — resolved from ${watchdog.modeSource ?? 'unknown'}`),
          h('div', { className: 'po-list' }, (watchdog.rules ?? watchdog.registry?.rules ?? []).map((rule) => h('div', { key: rule.id, className: 'po-event' },
            h('span', { className: `po-dot ${rule.severity === 'high' ? 'urgent' : rule.severity === 'medium' ? 'high' : 'low'}` }),
            h('div', null,
              h('div', null,
                h('strong', null, rule.id),
                h('span', null, ` · ${rule.effectiveAction}`),
                rule.effectiveAction !== rule.defaultAction
                  ? h('span', { className: 'po-chip', style: { marginLeft: 6 } }, `default ${rule.defaultAction}`)
                  : null,
              ),
              h('div', { className: 'po-note-excerpt' }, `${rule.surface} · ${rule.summary}`),
              h('div', { className: 'po-id' }, `hits ${rule.hits ?? 0} · ${rule.source}`),
            ),
          ))),
          h('div', { style: { marginTop: 12 } },
            h('button', { className: 'po-button', onClick: onClear }, t('watchdogClear')),
          ),
          h('div', { style: { marginTop: 16 } },
            h('div', { className: 'po-section-title' }, 'Audit'),
            h('div', { className: 'po-list' }, data.audit.slice(0, 12).map((entry) => h('div', { key: entry.id, className: 'po-row' },
              h('span', { className: 'po-id' }, new Date(entry.at).toLocaleTimeString()),
              h('span', null, `${entry.actor} · ${entry.action} · ${entry.target}`),
            ))),
          ),
        ),
      )
    }

    /**
     * The Dashboard tab: the full step timeline of one live session.
     *
     * This is the workspace twin of the Trajectory detail window. A `main` panel
     * receives no Session binding (slot-catalog: "other keys receive no Session
     * binding"), so the timeline is read from the Host `/steps` route, which folds
     * the same session events `pm_steps` folds. Summary / Preview / Raw mirror the
     * detail window the human already knows.
     */
    function DashboardView({ data, base, t }) {
      const agents = data.agents ?? []
      const [picked, setPicked] = useState('')
      const [openId, setOpenId] = useState(null)
      const [mode, setMode] = useState('summary')
      const [state, setState] = useState({ status: 'idle', steps: [], error: null })
      const sessionId = picked !== '' ? picked : (agents[0]?.sessionId ?? '')

      const load = useCallback(async (id) => {
        if (typeof id !== 'string' || id === '') return
        setState((current) => ({ ...current, status: 'loading' }))
        try {
          const payload = await request(base, `/steps?sessionId=${encodeURIComponent(id)}`, { method: 'GET' })
          setState({ status: 'ready', steps: payload.steps ?? [], error: null })
        } catch (problem) {
          setState({ status: 'error', steps: [], error: problem.message })
        }
      }, [base])

      useEffect(() => { load(sessionId) }, [load, sessionId])

      const formatMs = (value) => (typeof value === 'number' ? `${Math.round(value)} ms` : '—')
      const tokensOf = (step) => (typeof step.tokens?.total === 'number' ? String(step.tokens.total) : '—')
      // The detail panel mirrors the Trajectory request view: same labels, same
      // order, same three tabs (Summary / Preview / Raw).
      const seconds = (value) => (typeof value === 'number' ? `${(value / 1000).toFixed(2)} s` : '—')
      const stamp = (value) => {
        if (typeof value !== 'number') return '—'
        const at = new Date(value)
        const pad = (n, w = 2) => String(n).padStart(w, '0')
        return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} `
          + `${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}.${pad(at.getMilliseconds(), 3)}`
      }
      const row = (label, value) => h('div', { className: 'po-tr-row' },
        h('span', { className: 'po-tr-label' }, label),
        h('span', { className: 'po-tr-value' }, value))

      if (sessionId === '') return h('div', { className: 'po-empty' }, t('dashboardNoSession'))
      return h('div', { className: 'po-dashboard' },
        h('div', { className: 'po-dashboard-bar' },
          h('span', { className: 'po-section-title', style: { margin: 0 } }, t('dashboardSession')),
          h('select', {
            className: 'po-select', value: sessionId, 'aria-label': t('dashboardSession'),
            onChange: (event) => setPicked(event.target.value),
          },
            agents.map((agent) => h('option', {
              key: agent.sessionId, value: agent.sessionId,
            }, `${agent.sessionId} · ${agent.status ?? 'idle'}`)),
          ),
          h('span', { className: 'po-id' }, `${state.steps.length} ${t('dashboardSteps')}`),
          h('button', { className: 'po-button', type: 'button', onClick: () => load(sessionId) }, t('refresh')),
        ),
        state.error === null ? null : h('div', { className: 'po-error' }, state.error),
        state.status === 'ready' && state.steps.length === 0
          ? h('div', { className: 'po-empty' }, t('dashboardEmpty'))
          : h('div', { className: 'po-list' }, state.steps.map((step, stepIndex) => {
            const expanded = openId === step.id
            const hasText = typeof step.preview === 'string' && step.preview !== ''
            const toggle = () => { setOpenId(expanded ? null : step.id); setMode('summary') }
            return h('div', { key: step.id, className: 'po-event', 'data-step': step.step },
              h('div', { className: 'po-ledger-step' },
                stepIndex === 0 || state.steps[stepIndex - 1].turn !== step.turn
                  ? h('div', { className: 'po-tr-turn' }, `Turn ${step.turn ?? '—'}`)
                  : null,
                hasText
                  ? h('div', { className: 'po-ledger-row', role: 'button', onClick: toggle },
                    h('span', { className: 'po-tr-badge' }, 'ASSISTANT'),
                    h('span', { className: 'po-tr-step' }, `Step ${step.step ?? '—'}`),
                    h('span', { className: 'po-tr-preview' }, step.preview),
                  )
                  : null,
                (step.calls ?? []).map((call, callIndex) => h('div', {
                  key: `${step.id}-${callIndex}`, className: 'po-ledger-row tool', role: 'button', onClick: toggle,
                },
                  h('span', { className: 'po-tr-badge tool' }, 'TOOL'),
                  h('span', { className: 'po-tr-tool' }, call.name ?? '—'),
                  call.args === null || call.args === undefined
                    ? null
                    : h('span', { className: 'po-tr-args' }, call.args),
                )),
                hasText || (step.calls ?? []).length > 0
                  ? null
                  : h('div', { className: 'po-ledger-row', role: 'button', onClick: toggle },
                    h('span', { className: 'po-tr-badge' }, 'ASSISTANT'),
                    h('span', { className: 'po-tr-step' }, `Step ${step.step ?? '—'}`),
                    h('span', { className: 'po-tr-preview' }, '(no text)'),
                  ),
              ),
              expanded ? h('div', { className: 'po-watchdog-detail' },
                h('div', { className: 'po-tr-head' },
                  h('span', { className: 'po-tr-badge' }, 'ASSISTANT'),
                  h('span', { className: 'po-id' }, `Turn ${step.turn ?? '—'} · Step ${step.step ?? '—'}`),
                ),
                h('div', { className: 'po-row po-tr-tabs' },
                  ['summary', 'preview', 'raw'].map((id) => h('button', {
                    key: id, className: 'po-tab', 'aria-selected': mode === id ? 'true' : 'false',
                    onClick: () => setMode(id),
                  }, t(id === 'summary' ? 'dashboardSummary' : id === 'preview' ? 'dashboardPreview' : 'dashboardRaw'))),
                ),
                mode === 'summary'
                  ? h('div', { className: 'po-tr-summary' },
                    row('Source', `Request #${step.request ?? '—'} ›`),
                    row('Status', step.status ?? 'Completed'),
                    row('Tokens', `${tokensOf(step)} tok`),
                    h('div', { className: 'po-tr-group' }, 'Preview ›'),
                    h('div', { className: 'po-tr-preview' }, step.preview === '' || step.preview === undefined ? '—' : step.preview),
                    h('div', { className: 'po-tr-group' }, 'Request Timing ›'),
                    row('Started', stamp(step.startedAt)),
                    row('Total duration', seconds(step.durationMs)),
                    row('TTFT', seconds(step.ttftMs)),
                    row('Generation', seconds(step.generationMs)),
                    step.tool === null ? null : row('Tool', step.tool),
                    step.judged > 0 ? row('Watchdog', String(step.judged)) : null,
                    step.error === null ? null : h('div', { className: 'po-error' }, step.error),
                  )
                  : mode === 'preview'
                    ? h('div', { className: 'po-list' }, (step.calls ?? []).length === 0
                      ? h('div', { className: 'po-empty' }, '—')
                      : step.calls.map((call, index) => h('div', { key: `${step.id}-${index}`, className: 'po-id' },
                        `${call.name ?? '—'} · ${call.callId ?? ''}`)))
                    : h('pre', { className: 'po-pre' }, JSON.stringify(step, null, 2)),
              ) : null,
            )
          })),
      )
    }

    function ProjectOfficePage(props) {
      const { base, t, initialProject } = props
      // The repository page is the landing surface: it is where a session starts.
      const [tab, setTab] = useState('repos')
      // A surface may pin its board to one project (the Dev entry point does); an
      // empty value keeps the historical landing page that lists every project.
      const [project, setProject] = useState(initialProject ?? '')
      const [state, setState] = useState({ status: 'loading', data: null, error: null })
      const [openTask, setOpenTask] = useState(null)
      const [compose, setCompose] = useState(null)
      // The preview browser keeps one tab per open view; every view stays alive.
      const [views, setViews] = useState([])
      const [activeView, setActiveView] = useState('')
      const [viewTab, setViewTab] = useState('repos')
      const viewSeq = useRef(0)
      const [repoPanel, setRepoPanel] = useState(null)
      const alive = useRef(true)

      const load = useCallback(async (which = project) => {
        setState((current) => ({ ...current, status: current.data === null ? 'loading' : 'refreshing' }))
        try {
          const query = which === '' ? '' : `?project=${encodeURIComponent(which)}`
          const payload = await request(base, `/state${query}`, { method: 'GET' })
          if (!alive.current) return
          setState({ status: 'ready', data: payload, error: null })
        } catch (problem) {
          if (!alive.current) return
          setState((current) => ({ ...current, status: 'error', error: problem.message }))
        }
      }, [base, project])

      useEffect(() => {
        alive.current = true
        load()
        const timer = setInterval(() => { if (document.visibilityState === 'visible') load() }, 20000)
        return () => { alive.current = false; clearInterval(timer) }
      }, [load])

      const data = state.data
      const panelRepo = repoPanel === null ? null : (data?.repos ?? []).find((entry) => entry.id === repoPanel) ?? null
      const tabs = [
        ['repos', t('tabRepos')],
        ['board', t('tabBoard')],
        ['goals', t('tabGoals')],
        ['runbook', t('tabRunbook')],
        ['library', t('tabLibrary')],
        ['agents', t('tabAgents')],
        ['watchdog', t('tabWatchdog')],
        ...(views.length > 0 ? [['browser', t('tabBrowser')]] : []),
      ]

      const refresh = useCallback(async () => { await load() }, [load])

      // Persist the human's last preview through the same action `pm_preview`
      // reads, so an agent can still tell what the human is looking at.
      const savePreview = async (repoId, path, mode) => {
        try {
          await request(base, '/action', {
            method: 'POST',
            body: JSON.stringify({ action: 'preview.set', repoId, path, mode }),
          })
          await refresh()
        } catch { /* the browser still shows the view locally */ }
      }

      /** Open (or focus) one preview tab and make the browser the active page. */
      const openPreview = (repo) => {
        const stored = data?.preview !== null && data?.preview !== undefined && data.preview.repoId === repo.id
          ? data.preview
          : null
        const devUrl = (repo.env?.devUrl ?? '').trim()
        const prodUrl = (repo.env?.prodUrl ?? '').trim()
        // A stored choice wins; otherwise prefer the public deployment when the
        // repository has one and no dev server, since that is the page the human
        // would open. With neither, the local static preview is the only option.
        const mode = stored?.mode === 'production'
          ? 'production'
          : stored?.mode === 'local'
            ? 'local'
            : (devUrl === '' && prodUrl !== '' ? 'production' : 'local')
        const path = typeof stored?.path === 'string' ? stored.path : ''
        const existing = views.find((view) => view.repoId === repo.id && view.mode === mode && view.path === path)
        if (existing !== undefined) {
          setActiveView(existing.id)
        } else {
          viewSeq.current += 1
          const id = `${repo.id}#${viewSeq.current}`
          setViews((current) => [...current, {
            id,
            repoId: repo.id,
            title: repo.name,
            devUrl,
            prodUrl,
            path,
            mode,
            nonce: 0,
          }])
          setActiveView(id)
        }
        setViewTab(tab === 'browser' ? viewTab : tab)
        setTab('browser')
        void savePreview(repo.id, path, mode)
      }

      const closeView = (id) => {
        const index = views.findIndex((view) => view.id === id)
        const next = views.filter((view) => view.id !== id)
        setViews(next)
        if (next.length === 0) {
          setActiveView('')
          setTab(viewTab === 'browser' ? 'repos' : viewTab)
          return
        }
        if (id === activeView) setActiveView(next[Math.max(0, index - 1)].id)
      }

      const updateView = (id, patch, persist) => {
        setViews((current) => current.map((view) => view.id === id
          ? { ...view, ...patch, nonce: view.nonce + 1 }
          : view))
        if (persist === true) {
          const view = views.find((entry) => entry.id === id)
          if (view !== undefined) void savePreview(view.repoId, patch.path ?? view.path, patch.mode ?? view.mode)
        }
      }

      if (data === null) {
        return h('div', { className: 'po-root' },
          h('style', null, CSS),
          state.error === null
            ? h('div', { className: 'po-banner' }, t('loading'))
            : h('div', { className: 'po-banner' }, `${t('errorPrefix')}: ${state.error}`),
        )
      }

      const home = project === ''
      return h('div', { className: 'po-root' },
        h('style', null, CSS),
        h('header', { className: 'po-header' },
          h('div', { className: 'po-titles' },
            h('div', { className: 'po-title' },
              home ? t('projects') : (data.board.project?.name ?? t('title')),
              h(Badge, { tone: data.watchdog.mode }, data.watchdog.mode)),
            h('div', { className: 'po-subtitle' }, home ? t('projectsHint') : t('subtitle')),
          ),
          home ? null : h('button', { className: 'po-button', type: 'button', onClick: () => { setProject(''); setTab('repos'); load('') } }, `← ${t('projects')}`),
          home ? null : h('select', {
            className: 'po-select', value: project, 'aria-label': t('project'),
            onChange: (event) => { setProject(event.target.value); load(event.target.value) },
          },
            data.board.projects.length === 0 ? h('option', { value: '' }, '—') : null,
            data.board.projects.map((entry) => h('option', { key: entry.id, value: entry.id }, `${entry.key} · ${entry.name}`)),
          ),
          h('button', { className: 'po-button', onClick: refresh, disabled: state.status === 'refreshing' }, t('refresh')),
          home
            ? null
            : h('button', { className: 'po-button primary', onClick: () => setCompose({ kind: 'task', status: 'backlog' }) }, t('newTask')),
        ),
        state.error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${state.error}`),
        home ? null : h('nav', { className: 'po-tabs', role: 'tablist' },
          tabs.map(([id, label]) => h('button', {
            key: id, role: 'tab', className: 'po-tab', 'aria-selected': tab === id ? 'true' : 'false',
            onClick: () => setTab(id),
          }, label)),
        ),
        h('main', { className: `po-body${home ? ' projects' : ''}${tab === 'agents' ? ' agents' : ''}${tab === 'repos' ? ' repos' : ''}${tab === 'browser' ? ' browser' : ''}` },
          home
            ? h(ProjectsHome, {
              data, base, t,
              onOpen: (id) => { setProject(id); setTab('repos'); load(id) },
              onCreate: () => setCompose({ kind: 'project' }),
            })
            : data.board.projects.length === 0
            ? h(WelcomeView, { t, onCreate: () => setCompose({ kind: 'project' }) })
            : [
              tab === 'board' ? h(BoardView, {
                key: 'board',
                data, t,
                onOpenTask: setOpenTask,
                onCreate: (status) => setCompose({ kind: 'task', status }),
                onMove: async (id, status, beforeId) => {
                  try {
                    await request(base, '/action', {
                      method: 'POST',
                      body: JSON.stringify({ action: 'task.move', id, status, ...(beforeId === null ? {} : { beforeId }) }),
                    })
                    await refresh()
                  } catch (problem) {
                    setState((current) => ({ ...current, error: problem.message }))
                  }
                },
              }) : null,
              tab === 'goals' ? h(GoalsView, {
                key: 'goals',
                data, t,
                onCreate: () => setCompose({ kind: 'goal' }),
                onStatus: async (id, status) => {
                  try {
                    await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'goal.update', id, status }) })
                    await refresh()
                  } catch (problem) {
                    setState((current) => ({ ...current, error: problem.message }))
                  }
                },
              }) : null,
              tab === 'library' ? h(LibraryView, { key: 'library', data, t, onNewNote: () => setCompose({ kind: 'note' }) }) : null,
              tab === 'repos' ? h(ReposView, {
                key: 'repos',
                data, t,
                onAdd: () => setCompose({ kind: 'repo' }),
                onScan: () => setCompose({ kind: 'scan' }),
                onOpen: (repo) => setRepoPanel(repo.id),
                busy: state.status === 'refreshing',
                onRefreshStatus: async () => {
                  try {
                    await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.status' }) })
                    await refresh()
                  } catch (problem) {
                    setState((current) => ({ ...current, error: problem.message }))
                  }
                },
              }) : null,
              tab === 'runbook' ? h(RunbookView, { key: 'runbook', data, base, t, onChanged: refresh }) : null,
              tab === 'agents' ? h(AgentsGrid, {
                key: 'agents',
                base, t,
                initial: { agents: data.agents ?? [] },
              }) : null,
              tab === 'watchdog' ? h(WatchdogView, {
                key: 'watchdog',
                data, t,
                onAck: async (id, note) => {
                  try {
                    await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'watchdog.ack', id, note }) })
                    await refresh()
                  } catch (problem) {
                    setState((current) => ({ ...current, error: problem.message }))
                  }
                },
                // The owner's instruction goes to the backend, which records it and delivers it to the
                // agent — live if a handle exists, otherwise before the agent's next tool call.
                onSteer: async (id, instruction) => {
                  try {
                    await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'watchdog.steer', id, instruction }) })
                    await refresh()
                  } catch (problem) {
                    setState((current) => ({ ...current, error: problem.message }))
                  }
                },
                onClear: async () => {
                  try {
                    await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'watchdog.clear' }) })
                    await refresh()
                  } catch (problem) {
                    setState((current) => ({ ...current, error: problem.message }))
                  }
                },
              }) : null,
              tab === 'browser' ? h(PreviewBrowser, {
                key: 'browser',
                base, t,
                views,
                activeId: activeView,
                onActivate: setActiveView,
                onClose: closeView,
                onMode: (id, mode) => updateView(id, { mode }, true),
                onPath: (id, path) => updateView(id, { path }, true),
                onReload: (id) => updateView(id, {}, false),
                onConnect: () => setCompose({ kind: 'cloudflare' }),
              }) : null,
            ],
        ),
        openTask === null ? null : h(TaskDrawer, {
          task: openTask, goals: data.board.goals, base, t,
          onClose: () => setOpenTask(null),
          onChanged: refresh,
        }),
        compose === null ? null : compose.kind === 'task'
          ? h(NewTaskDialog, { base, goals: data.board.goals, initialStatus: compose.status, t, onClose: () => setCompose(null), onChanged: refresh })
          : compose.kind === 'goal'
            ? h(NewGoalDialog, { base, t, onClose: () => setCompose(null), onChanged: refresh })
            : compose.kind === 'note'
              ? h(NewNoteDialog, { base, t, onClose: () => setCompose(null), onChanged: refresh })
              : compose.kind === 'project'
                ? h(NewProjectDialog, {
                  base, t,
                  onClose: () => setCompose(null),
                  onCreated: async (id) => { setProject(id); await load(id) },
                })
                : compose.kind === 'scan'
                  ? h(ScanReposDialog, { base, t, onClose: () => setCompose(null), onChanged: refresh })
                  : compose.kind === 'env'
                    ? h(EnvironmentsDialog, {
                      base,
                      repo: compose.repo,
                      t,
                      onClose: () => setCompose(null),
                      onChanged: refresh,
                      onCloudflare: () => setCompose({ kind: 'cloudflare' }),
                    })
                    : compose.kind === 'cloudflare'
                      ? h(CloudflareDialog, { base, t, onClose: () => setCompose(null), onChanged: refresh })
                      : compose.kind === 'supabase'
                        ? h(SupabaseDialog, { base, t, onClose: () => setCompose(null), onChanged: refresh })
                      : h(AddRepoDialog, { base, t, onClose: () => setCompose(null), onChanged: refresh, onCreated: (created) => { const record = created?.result ?? created; if (record?.id !== undefined) setRepoPanel(record.id) } }),
        panelRepo === null ? null : h(RepoPanel, {
          repo: panelRepo,
          base,
          t,
          onClose: () => setRepoPanel(null),
          onPreview: (repo) => { setRepoPanel(null); openPreview(repo) },
          onCloudflare: () => { setRepoPanel(null); setCompose({ kind: 'cloudflare' }) },
          onSupabase: () => { setRepoPanel(null); setCompose({ kind: 'supabase' }) },
          onWorkHere: async (repo) => {
            try {
              await request(base, '/control', { method: 'POST', body: JSON.stringify({ action: 'workon', repoId: repo.id }) })
              await refresh()
            } catch (problem) {
              setState((current) => ({ ...current, error: problem.message }))
            }
          },
          onSave: async (repoId, patch) => {
            try {
              await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.panel', repoId, ...patch }) })
              await refresh()
            } catch (problem) {
              setState((current) => ({ ...current, error: problem.message }))
            }
          },
          onEnvSave: async (repoId, patch) => {
            try {
              await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.env', repoId, ...patch }) })
              await refresh()
            } catch (problem) {
              setState((current) => ({ ...current, error: problem.message }))
            }
          },
          onSavePath: async (repoId, path) => {
            try {
              await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.path', repoId, path }) })
              await refresh()
            } catch (problem) {
              setState((current) => ({ ...current, error: problem.message }))
            }
          },
          onIgnore: async (repoId, rel, ignored) => {
            try {
              await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.ignore', repoId, rel, ignored }) })
            } catch (problem) {
              setState((current) => ({ ...current, error: problem.message }))
            }
          },
          onRemove: async (repoId) => {
            if (!window.confirm(`${t('repoRemove')} ${repoId}?`)) return
            setRepoPanel(null)
            try {
              await request(base, '/action', { method: 'POST', body: JSON.stringify({ action: 'repo.remove', id: repoId }) })
              await refresh()
            } catch (problem) {
              setState((current) => ({ ...current, error: problem.message }))
            }
          },
        }),
      )
    }

    // Twelve rounded rays, the Claude-style asterisk: generated so the geometry
    // stays exact at any size. This is artwork, so it keeps its own green rather
    // than a theme token.
    // The header mark travels inline so it cannot fail to load in the app shell.

    const BRAND_RAYS = Array.from({ length: 12 }, (_, index) => {
      const angle = (index * Math.PI) / 6
      const inner = 4.0
      const outer = 10.6
      const x1 = 12 + Math.cos(angle) * inner
      const y1 = 12 + Math.sin(angle) * inner
      const x2 = 12 + Math.cos(angle) * outer
      const y2 = 12 + Math.sin(angle) * outer
      return `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`
    }).join('')

    /** The GLAUDE GODE mark: a green Claude-style asterisk. */
    /** The projects home: create first, then one screenshot card per project. */
    /* ---- Project Lab: the right-split project menus ------------------------ */

    /**
     * The Project Lab menus ported from the Linux Harness client.
     *
     * The Linux client hard-coded its `projects` and `sections` tables. Here the
     * project level is the live board (`/state` -> `board.projects`), and the
     * menu tree is the same eight sections with the same leaves. A page shows
     * live board data where the board already has it; the rest keeps the Linux
     * placeholder contract instead of inventing numbers.
     */

    /** 24x24 stroked glyphs; inline SVG, so the pane needs no image asset. */
    const LAB_GLYPHS = {
      flag: [['path', { d: 'M6 21V4' }], ['path', { d: 'M6 5h12l-2 4 2 4H6' }], ['path', { d: 'M10 5v8M14 5v8' }]],
      manager: [['path', { d: 'M12 3l7 3v5.5c0 4.2-2.9 7.4-7 9.5-4.1-2.1-7-5.3-7-9.5V6z' }], ['path', { d: 'M9 12l2 2 4-4' }]],
      agent: [['rect', { x: '7', y: '9', width: '10', height: '8', rx: '2' }], ['path', { d: 'M12 5v4M9 20v-3M15 20v-3' }], ['path', { d: 'M10 12.5v.01M14 12.5v.01' }]],
      advisory: [['circle', { cx: '12', cy: '12', r: '9' }], ['path', { d: 'M15.5 8.5l-1.8 5.2-5.2 1.8 1.8-5.2z' }]],
      business: [['circle', { cx: '12', cy: '12', r: '8' }], ['circle', { cx: '12', cy: '12', r: '3' }], ['path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3' }]],
      marketing: [['path', { d: 'M4 10v4a1 1 0 0 0 1 1h2l8 4V5L7 9H5a1 1 0 0 0-1 1z' }], ['path', { d: 'M18 9a4 4 0 0 1 0 6' }]],
      sales: [['path', { d: 'M4 20V10M10 20V6M16 20v-7M22 20H2' }], ['path', { d: 'M4 6l6-2 6 3 6-3' }]],
      supervisor: [['path', { d: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z' }], ['circle', { cx: '12', cy: '12', r: '2.5' }]],
      managerRole: [['rect', { x: '5', y: '4', width: '14', height: '17', rx: '2' }], ['path', { d: 'M9 4V3h6v1M8.5 11l1.5 1.5L13 9.5M8.5 16h7' }]],
      fuel: [['path', { d: 'M4 18a8 8 0 0 1 16 0' }], ['path', { d: 'M12 18l4-5' }], ['path', { d: 'M6 18h12' }], ['path', { d: 'M12 10V8' }]],
      pitcrew: [['path', { d: 'M14.5 4.5a4.5 4.5 0 0 0-5.7 5.7L4 15l5 5 4.8-4.8a4.5 4.5 0 0 0 5.7-5.7l-2.8 2.8-3-1-1-3z' }]],
      coach: [['circle', { cx: '12', cy: '13', r: '8' }], ['path', { d: 'M12 9v4l3 2M9 2h6' }]],
      workers: [['circle', { cx: '9', cy: '8', r: '3' }], ['circle', { cx: '16.5', cy: '9.5', r: '2.5' }], ['path', { d: 'M3 20a6 6 0 0 1 12 0M14.5 20a4.5 4.5 0 0 1 6.5-4' }]],
      research: [['path', { d: 'M9 3h6M10 3v6l-5 8.5A1.8 1.8 0 0 0 6.6 20h10.8a1.8 1.8 0 0 0 1.6-2.5L14 9V3' }], ['path', { d: 'M7.5 15h9' }]],
      review: [['circle', { cx: '11', cy: '11', r: '6' }], ['path', { d: 'M20 20l-4.5-4.5' }]],
      coding: [['path', { d: 'M8 8l-4 4 4 4M16 8l4 4-4 4' }], ['path', { d: 'M13.5 5l-3 14' }]],
      staging: [['path', { d: 'M12 3l9 5-9 5-9-5z' }], ['path', { d: 'M3 8v8l9 5 9-5V8' }], ['path', { d: 'M12 13v8' }]],
      publishing: [['path', { d: 'M12 16V4M7 9l5-5 5 5' }], ['path', { d: 'M4 20h16' }]],
      monitoring: [['path', { d: 'M2 12h4l3-7 5 14 3-7h5' }]],
      loops: [['path', { d: 'M20 12a8 8 0 0 1-13.7 5.7M4 12a8 8 0 0 1 13.7-5.7' }], ['path', { d: 'M20 5v5h-5M4 19v-5h5' }]],
      browser: [['circle', { cx: '12', cy: '12', r: '9' }], ['path', { d: 'M3 12h18M12 3c2.5 2.5 3.8 5.6 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3z' }]],
      launch: [['path', { d: 'M14 4h6v6M20 4l-9 9' }], ['path', { d: 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5' }]],
      files: [['path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }]],
      workspace: [['rect', { x: '3', y: '4', width: '18', height: '16', rx: '2' }], ['path', { d: 'M3 9h18M9 9v11' }]],
      github: [['circle', { cx: '6', cy: '18', r: '2.5' }], ['circle', { cx: '18', cy: '6', r: '2.5' }], ['path', { d: 'M6 15.5V6a1 1 0 0 1 1-1h3M18 8.5V13a3 3 0 0 1-3 3H9' }]],
      plus: [['path', { d: 'M12 5v14M5 12h14' }]],
      back: [['path', { d: 'M15 18l-6-6 6-6' }]],
    }

    function Glyph({ name, size = 20, className }) {
      const shapes = LAB_GLYPHS[name] ?? []
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        className,
        'aria-hidden': 'true',
        focusable: 'false',
      }, shapes.map(([tag, props], index) => h(tag, { key: index, ...props })))
    }

    function CountChip({ children, title }) {
      return h('span', { className: 'rt-countChip', title }, children)
    }

    function StatusPill({ status, label }) {
      return h('span', { className: status === 'active' ? 'rt-pill rt-pillActive' : 'rt-pill' }, label)
    }

    function Banner({ children }) {
      return h('div', { className: 'rt-banner' },
        h('span', { className: 'rt-bannerIcon', 'aria-hidden': 'true' }, h(Glyph, { name: 'flag', size: 16 })),
        h('span', null, children),
      )
    }

    function MenuCard({ item, countLabel, onOpen }) {
      return h('button', {
        type: 'button',
        className: 'rt-menuCard',
        onClick: () => { onOpen(item.id) },
      },
        h('span', { className: 'rt-menuIcon', 'aria-hidden': 'true' }, h(Glyph, { name: item.icon, size: 22 })),
        h('span', { className: 'rt-menuText' },
          h('span', { className: 'rt-menuTitleRow' },
            h('span', { className: 'rt-menuTitle' }, item.title),
            item.count !== undefined && countLabel !== undefined
              ? h('span', { className: 'rt-countChip' }, countLabel)
              : null,
          ),
          h('span', { className: 'rt-menuDesc' }, item.description),
        ),
      )
    }

    function MenuGrid({ t, heading, hint, items, onOpen, emptyText }) {
      return h('section', { className: 'rt-menuBlock' },
        heading !== undefined || hint !== undefined
          ? h('div', { className: 'rt-menuHead' },
            heading !== undefined ? h('h2', { className: 'rt-menuHeading' }, heading) : null,
            hint !== undefined ? h('span', { className: 'rt-menuHint' }, hint) : null,
          )
          : null,
        items.length === 0 && emptyText !== undefined
          ? h('div', { className: 'rt-emptyText' }, emptyText)
          : h('div', { className: 'rt-grid' }, items.map((item) => h(MenuCard, {
            key: item.id,
            item,
            countLabel: item.count === undefined ? undefined : `${item.count} ${item.countSuffix ?? t('lab.meta.items')}`,
            onOpen,
          }))),
      )
    }

    function Breadcrumbs({ t, crumbs }) {
      return h('nav', { className: 'rt-crumbs', 'aria-label': t('lab.crumb.label') },
        crumbs.map((crumb, index) => h(React.Fragment, { key: `${index}:${crumb.label}` },
          index > 0 ? h('span', { className: 'rt-crumbSep', 'aria-hidden': 'true' }, '/') : null,
          crumb.onClick === undefined
            ? h('span', { className: 'rt-crumbCurrent', 'aria-current': 'page' }, crumb.label)
            : h('button', { type: 'button', className: 'rt-crumb', onClick: crumb.onClick }, crumb.label),
        )),
      )
    }

    function PlaceholderPage({ t, icon, bulletKeys, onBack }) {
      return h('div', { className: 'rt-placeholder' },
        h('div', { className: 'rt-placeholderCard' },
          h('div', { className: 'rt-placeholderHead' },
            h('span', { className: 'rt-placeholderGlyph' }, h(Glyph, { name: icon, size: 24 })),
            h('div', { className: 'rt-placeholderTitleRow' },
              h('h2', { className: 'rt-sectionLabel rt-placeholderHeading' }, t('lab.page.what')),
              h('span', { className: 'rt-countChip' }, t('lab.page.placeholder')),
            ),
          ),
          bulletKeys.length > 0
            ? h('ul', { className: 'rt-bullets' }, bulletKeys.map((key) => h('li', { key },
              h('span', { className: 'rt-bulletDot', 'aria-hidden': 'true' }),
              h('span', null, t(key)),
            )))
            : null,
          h('p', { className: 'rt-placeholderNote' }, t('lab.page.body')),
        ),
        h('div', { className: 'rt-backRow' }, h('button', { type: 'button', className: 'rt-button', onClick: onBack },
          h(Glyph, { name: 'back', size: 14 }),
          t('lab.page.back'),
        )),
      )
    }

    const LAB_WORKER_STAGES = ['research', 'review', 'coding', 'staging', 'publishing', 'marketing', 'sales', 'monitoring']
    const LAB_LOOP_STAGES = ['research', 'planning', 'review', 'staging', 'publishing', 'marketing', 'sales', 'monitoring']

    const LAB_SECTIONS = [
      {
        id: 'project-manager',
        icon: 'manager',
        titleKey: 'lab.section.projectManager.title',
        descriptionKey: 'lab.section.projectManager.description',
        leaves: null,
        bulletKeys: ['lab.section.projectManager.b1', 'lab.section.projectManager.b2', 'lab.section.projectManager.b3'],
      },
      {
        id: 'agent-lab',
        icon: 'agent',
        titleKey: 'lab.section.agentLab.title',
        descriptionKey: 'lab.section.agentLab.description',
        leaves: null,
        bulletKeys: ['lab.section.agentLab.b1', 'lab.section.agentLab.b2', 'lab.section.agentLab.b3', 'lab.section.agentLab.b4'],
      },
      {
        id: 'advisory',
        icon: 'advisory',
        titleKey: 'lab.section.advisory.title',
        descriptionKey: 'lab.section.advisory.description',
        leaves: [
          {
            id: 'business', icon: 'business',
            titleKey: 'lab.leaf.advisory.business.title', descriptionKey: 'lab.leaf.advisory.business.description',
            bulletKeys: ['lab.leaf.advisory.business.b1', 'lab.leaf.advisory.business.b2', 'lab.leaf.advisory.business.b3'],
          },
          {
            id: 'marketing', icon: 'marketing',
            titleKey: 'lab.leaf.advisory.marketing.title', descriptionKey: 'lab.leaf.advisory.marketing.description',
            bulletKeys: ['lab.leaf.advisory.marketing.b1', 'lab.leaf.advisory.marketing.b2', 'lab.leaf.advisory.marketing.b3', 'lab.leaf.advisory.marketing.b4', 'lab.leaf.advisory.marketing.b5'],
          },
          {
            id: 'sales', icon: 'sales',
            titleKey: 'lab.leaf.advisory.sales.title', descriptionKey: 'lab.leaf.advisory.sales.description',
            bulletKeys: ['lab.leaf.advisory.sales.b1', 'lab.leaf.advisory.sales.b2', 'lab.leaf.advisory.sales.b3', 'lab.leaf.advisory.sales.b4', 'lab.leaf.advisory.sales.b5'],
          },
        ],
      },
      {
        id: 'management',
        icon: 'supervisor',
        titleKey: 'lab.section.management.title',
        descriptionKey: 'lab.section.management.description',
        leaves: [
          {
            id: 'roles', icon: 'supervisor',
            titleKey: 'lab.leaf.management.roles.title', descriptionKey: 'lab.leaf.management.roles.description',
            bulletKeys: [],
          },
          {
            id: 'supervisor', icon: 'supervisor',
            titleKey: 'lab.leaf.management.supervisor.title', descriptionKey: 'lab.leaf.management.supervisor.description',
            bulletKeys: ['lab.leaf.management.supervisor.b1', 'lab.leaf.management.supervisor.b2'],
          },
          {
            id: 'manager', icon: 'managerRole',
            titleKey: 'lab.leaf.management.manager.title', descriptionKey: 'lab.leaf.management.manager.description',
            bulletKeys: ['lab.leaf.management.manager.b1', 'lab.leaf.management.manager.b2'],
          },
          {
            id: 'fuel', icon: 'fuel',
            titleKey: 'lab.leaf.management.fuel.title', descriptionKey: 'lab.leaf.management.fuel.description',
            bulletKeys: ['lab.leaf.management.fuel.b1', 'lab.leaf.management.fuel.b2', 'lab.leaf.management.fuel.b3'],
          },
          {
            id: 'pitcrew', icon: 'pitcrew',
            titleKey: 'lab.leaf.management.pitcrew.title', descriptionKey: 'lab.leaf.management.pitcrew.description',
            bulletKeys: ['lab.leaf.management.pitcrew.b1', 'lab.leaf.management.pitcrew.b2', 'lab.leaf.management.pitcrew.b3'],
          },
          {
            id: 'coach', icon: 'coach',
            titleKey: 'lab.leaf.management.coach.title', descriptionKey: 'lab.leaf.management.coach.description',
            bulletKeys: ['lab.leaf.management.coach.b1', 'lab.leaf.management.coach.b2', 'lab.leaf.management.coach.b3'],
          },
        ],
      },
      {
        id: 'workers',
        icon: 'workers',
        titleKey: 'lab.section.workers.title',
        descriptionKey: 'lab.section.workers.description',
        noteKey: 'lab.group.workers.note',
        leaves: LAB_WORKER_STAGES.map((slug) => ({
          id: slug,
          icon: slug,
          titleKey: `lab.leaf.workers.${slug}.title`,
          descriptionKey: `lab.leaf.workers.${slug}.description`,
          bulletKeys: slug === 'research'
            ? ['lab.bullets.workerResearch1', 'lab.bullets.worker2', 'lab.bullets.worker3']
            : ['lab.bullets.worker1', 'lab.bullets.worker2', 'lab.bullets.worker3'],
        })),
      },
      {
        id: 'loops',
        icon: 'loops',
        titleKey: 'lab.section.loops.title',
        descriptionKey: 'lab.section.loops.description',
        noteKey: 'lab.group.loops.note',
        leaves: LAB_LOOP_STAGES.map((slug) => ({
          id: slug,
          icon: 'loops',
          titleKey: `lab.leaf.loops.${slug}.title`,
          descriptionKey: `lab.leaf.loops.${slug}.description`,
          bulletKeys: ['lab.bullets.loop1', 'lab.bullets.loop2'],
        })),
      },
      {
        id: 'browser',
        icon: 'browser',
        titleKey: 'lab.section.browser.title',
        descriptionKey: 'lab.section.browser.description',
        leaves: [
          {
            id: 'launch', icon: 'launch',
            titleKey: 'lab.leaf.browser.launch.title', descriptionKey: 'lab.leaf.browser.launch.description',
            bulletKeys: ['lab.leaf.browser.launch.b1', 'lab.leaf.browser.launch.b2'],
          },
          {
            id: 'agents', icon: 'agent',
            titleKey: 'lab.leaf.browser.agents.title', descriptionKey: 'lab.leaf.browser.agents.description',
            bulletKeys: ['lab.leaf.browser.agents.b1', 'lab.leaf.browser.agents.b2', 'lab.leaf.browser.agents.b3'],
          },
        ],
      },
      {
        id: 'files',
        icon: 'files',
        titleKey: 'lab.section.files.title',
        descriptionKey: 'lab.section.files.description',
        leaves: [
          {
            id: 'workspace', icon: 'workspace',
            titleKey: 'lab.leaf.files.workspace.title', descriptionKey: 'lab.leaf.files.workspace.description',
            bulletKeys: ['lab.leaf.files.workspace.b1', 'lab.leaf.files.workspace.b2'],
          },
          {
            id: 'github', icon: 'github',
            titleKey: 'lab.leaf.files.github.title', descriptionKey: 'lab.leaf.files.github.description',
            bulletKeys: ['lab.leaf.files.github.b1', 'lab.leaf.files.github.b2', 'lab.leaf.files.github.b3'],
          },
        ],
      },
    ]

    function shortSessionId(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return '—'
      return sessionId.length > 10 ? `${sessionId.slice(0, 8)}…` : sessionId
    }

    /**
     * The part of a menu page the live board can already answer.
     *
     * Linux rendered a fuller page for `management/roles` (a D1 read) and
     * `management/supervisor` (a watchdog read). The Windows client already
     * carries goals, agents, repositories and the watchdog in `/state`, so those
     * pages read them instead of printing a scaffold. Every other leaf keeps the
     * placeholder, because the board holds no data for it yet.
     */
    function LabLive({ t, sectionId, leafId, data }) {
      const board = data?.board
      if (board === undefined || board === null) return null
      const key = `${sectionId}/${leafId ?? ''}`
      const agents = data.agents ?? []
      const repos = board.repos ?? []
      const goals = board.goals ?? []
      let summary = []
      let items = []

      if (key === 'project-manager/') {
        summary = [
          { id: 'goals', label: t('lab.meta.goals'), value: String(goals.length) },
          { id: 'tasks', label: t('lab.meta.tasks'), value: String(board.counts?.total ?? 0) },
          { id: 'repos', label: t('lab.meta.repos'), value: String(repos.length) },
          { id: 'agents', label: t('lab.meta.agents'), value: String(agents.length) },
        ]
      } else if (key === 'agent-lab/' || sectionId === 'workers' || (sectionId === 'browser' && leafId === 'agents')) {
        items = agents.map((agent, index) => ({
          id: agent.sessionId ?? `agent-${index}`,
          title: shortSessionId(agent.sessionId),
          meta: agent.status ?? 'idle',
        }))
      } else if (key === 'management/roles') {
        items = goals.map((goal) => ({
          id: goal.id,
          title: goal.title,
          meta: `${goal.progress ?? 0}% ${t('lab.live.progress')} · ${goal.taskCount ?? 0} ${t('lab.meta.tasks')}`,
        }))
      } else if (key === 'management/supervisor') {
        const watchdog = data.watchdog ?? {}
        const events = watchdog.events ?? []
        const alerts = (watchdog.signals ?? []).length
          + events.filter((event) => event.decision === 'blocked' || event.decision === 'denied').length
        summary = [
          { id: 'mode', label: t('lab.live.mode'), value: watchdog.mode ?? '—' },
          { id: 'enabled', label: t('lab.live.enabled'), value: watchdog.enabled === true ? t('lab.live.on') : t('lab.live.off') },
          { id: 'alerts', label: t('lab.live.alerts'), value: String(alerts) },
          { id: 'events', label: t('lab.live.events'), value: String(events.length) },
        ]
      } else if (key === 'files/workspace' || key === 'files/github') {
        items = repos.map((repo) => ({
          id: repo.id,
          title: repo.name,
          meta: key === 'files/github'
            ? (repo.panel?.githubRemote || repo.lastStatus?.remote || t('lab.live.noRemote'))
            : (repo.path ?? ''),
        }))
      } else {
        return null
      }

      return h('section', { className: 'rt-live' },
        h('div', { className: 'rt-liveHead' }, t('lab.live.title')),
        summary.length > 0
          ? h('div', { className: 'rt-liveGrid' }, summary.map((row) => h('div', { key: row.id, className: 'rt-liveStat' },
            h('span', { className: 'rt-liveValue' }, row.value),
            h('span', { className: 'rt-liveLabel' }, row.label),
          )))
          : null,
        items.length > 0
          ? h('div', { className: 'rt-liveList' }, items.map((item) => h('div', { key: item.id, className: 'rt-liveRow' },
            h('span', { className: 'rt-liveName' }, item.title),
            h('span', { className: 'rt-liveMeta' }, item.meta),
          )))
          : null,
        items.length === 0 && summary.length === 0
          ? h('div', { className: 'rt-liveEmpty' }, t('lab.live.empty'))
          : null,
      )
    }

    /**
     * The right-Sidebar Project Lab: the Linux client's right-split menu tree
     * (Projects -> project -> section -> leaf) driven by the live board.
     *
     * Route state is local, exactly as Linux kept its `lab` store local: the
     * board level lists `board.projects`; opening a project refetches `/state`
     * for that project so goals, repos, agents and the watchdog come down with
     * it. Breadcrumbs and Back walk the same hierarchy; nothing here replaces
     * the main Coding Lab page.
     */
    function ProjectLabDocked({ base, t }) {
      const [route, setRoute] = useState({ level: 'projects' })
      const [state, setState] = useState({ status: 'loading', data: null, error: null })
      const alive = useRef(true)
      const projectId = route.level === 'projects' ? '' : route.projectId

      const load = useCallback(async () => {
        setState((current) => ({ ...current, status: current.data === null ? 'loading' : 'refreshing' }))
        try {
          const query = projectId === '' ? '' : `?project=${encodeURIComponent(projectId)}`
          const payload = await request(base, `/state${query}`, { method: 'GET' })
          if (!alive.current) return
          setState({ status: 'ready', data: payload, error: null })
        } catch (problem) {
          if (!alive.current) return
          setState((current) => ({ ...current, status: 'error', error: problem.message }))
        }
      }, [base, projectId])

      useEffect(() => {
        alive.current = true
        load()
        const timer = setInterval(() => { if (document.visibilityState === 'visible') load() }, 20000)
        return () => { alive.current = false; clearInterval(timer) }
      }, [load])

      const projectList = state.data?.board?.projects ?? []
      const project = route.level === 'projects'
        ? null
        : (state.data?.board?.project ?? projectList.find((entry) => entry.id === route.projectId) ?? null)
      const section = route.level === 'group' || route.level === 'page'
        ? LAB_SECTIONS.find((entry) => entry.id === route.sectionId) ?? null
        : null
      const leaf = route.level === 'page' && section !== null && Array.isArray(section.leaves) && route.leafId !== undefined
        ? section.leaves.find((entry) => entry.id === route.leafId) ?? null
        : null

      const goProjects = () => setRoute({ level: 'projects' })
      const goBack = () => {
        if (route.level === 'page' && leaf !== null) {
          setRoute({ level: 'group', projectId: route.projectId, sectionId: route.sectionId })
          return
        }
        if (route.level === 'page' || route.level === 'group') {
          setRoute({ level: 'project', projectId: route.projectId })
          return
        }
        if (route.level === 'project') goProjects()
      }
      const openSection = (id) => {
        const menu = LAB_SECTIONS.find((entry) => entry.id === id)
        if (menu === undefined || project === null) return
        if (Array.isArray(menu.leaves)) setRoute({ level: 'group', projectId: project.id, sectionId: menu.id })
        else setRoute({ level: 'page', projectId: project.id, sectionId: menu.id })
      }

      let title = t('lab.board.title')
      let subtitle = t('lab.board.subtitle')
      if (project !== null && leaf !== null) {
        title = t(leaf.titleKey)
        subtitle = t(leaf.descriptionKey)
      } else if (project !== null && section !== null) {
        title = t(section.titleKey)
        subtitle = t(section.descriptionKey)
      } else if (project !== null) {
        title = project.name
        subtitle = project.description ?? t('lab.project.subtitle')
      }

      const crumbs = [{
        label: t('lab.crumb.home'),
        onClick: route.level === 'projects' ? undefined : goProjects,
      }]
      if (project !== null) {
        crumbs.push({
          label: project.name,
          onClick: route.level === 'project' ? undefined : () => setRoute({ level: 'project', projectId: project.id }),
        })
      }
      if (project !== null && section !== null) {
        const sectionIsCurrent = route.level === 'group' || leaf === null
        crumbs.push({
          label: t(section.titleKey),
          onClick: sectionIsCurrent ? undefined : () => setRoute({ level: 'group', projectId: project.id, sectionId: section.id }),
        })
        if (leaf !== null) crumbs.push({ label: t(leaf.titleKey) })
      }

      const projectItems = projectList.map((entry) => ({
        id: entry.id,
        icon: 'flag',
        title: entry.name,
        description: entry.description ?? '',
        count: entry.openTasks ?? 0,
        countSuffix: t('lab.meta.open'),
      }))
      const sectionItems = LAB_SECTIONS.map((menu) => ({
        id: menu.id,
        icon: menu.icon,
        title: t(menu.titleKey),
        description: t(menu.descriptionKey),
        count: Array.isArray(menu.leaves) ? menu.leaves.length : undefined,
      }))
      const leafItems = (section !== null && Array.isArray(section.leaves) ? section.leaves : []).map((item) => ({
        id: item.id,
        icon: item.icon,
        title: t(item.titleKey),
        description: t(item.descriptionKey),
      }))

      let body = null
      if (state.status === 'loading' && state.data === null) {
        body = h('div', { className: 'rt-emptyText' }, t('loading'))
      } else if (route.level === 'projects') {
        body = [
          h(Banner, { key: 'banner' }, t('lab.board.live')),
          h(MenuGrid, {
            key: 'grid',
            t,
            heading: t('lab.board.title'),
            hint: `${projectItems.length} ${t('lab.board.count')}`,
            items: projectItems,
            emptyText: t('lab.board.empty'),
            onOpen: (id) => setRoute({ level: 'project', projectId: id }),
          }),
        ]
      } else if (project === null) {
        body = h('div', { className: 'rt-emptyText' }, t('lab.board.empty'))
      } else if (route.level === 'project') {
        body = [
          h(Banner, { key: 'banner' }, t('lab.project.banner')),
          h(MenuGrid, {
            key: 'grid',
            t,
            heading: t('lab.project.menus'),
            hint: t('lab.project.menusHint'),
            items: sectionItems,
            onOpen: openSection,
          }),
        ]
      } else if (route.level === 'group' && section !== null) {
        body = [
          section.noteKey === undefined ? null : h(Banner, { key: 'note' }, t(section.noteKey)),
          h(MenuGrid, {
            key: 'grid',
            t,
            heading: t('lab.project.menus'),
            hint: t('lab.project.menusHint'),
            items: leafItems,
            onOpen: (id) => setRoute({ level: 'page', projectId: project.id, sectionId: section.id, leafId: id }),
          }),
        ]
      } else if (section !== null) {
        body = [
          h(LabLive, { key: 'live', t, sectionId: section.id, leafId: leaf?.id, data: state.data }),
          h(PlaceholderPage, {
            key: 'placeholder',
            t,
            icon: leaf?.icon ?? section.icon,
            bulletKeys: leaf?.bulletKeys ?? section.bulletKeys ?? [],
            onBack: goBack,
          }),
        ]
      }

      return h('div', { className: 'po-cp-docked-host' },
        h('style', null, CSS),
        h('div', { className: 'rt-page' },
          h('header', { className: 'rt-header' },
            h('div', { className: 'rt-headerTop' },
              h(Breadcrumbs, { t, crumbs }),
              h('div', { className: 'rt-headerActions' },
                route.level === 'projects' ? null : h('button', {
                  type: 'button', className: 'rt-button', onClick: goBack, title: t('lab.page.back'),
                }, h(Glyph, { name: 'back', size: 12 }), t('lab.page.back')),
                h('button', {
                  type: 'button', className: 'rt-button',
                  onClick: () => load(), disabled: state.status === 'refreshing',
                }, t('refresh')),
                h('span', { className: 'rt-phase' }, t('lab.phase')),
              ),
            ),
            h('div', { className: 'rt-heading' },
              h('h1', { title }, title),
              project === null ? null : h(StatusPill, {
                status: project.status === 'archived' ? 'archived' : 'active',
                label: t(project.status === 'archived' ? 'lab.status.archived' : 'lab.status.active'),
              }),
            ),
            h('p', { className: 'rt-subtitle' }, subtitle),
            project === null ? null : h('div', { className: 'rt-metaRow' },
              h(CountChip, null, project.key),
              h(CountChip, null, `${state.data?.board?.repos?.length ?? 0} ${t('lab.meta.repos')}`),
              h(CountChip, null, `${state.data?.board?.counts?.total ?? 0} ${t('lab.meta.tasks')}`),
              h(CountChip, null, `${state.data?.board?.goals?.length ?? 0} ${t('lab.meta.goals')}`),
            ),
          ),
          state.error === null ? null : h('div', { className: 'rt-error' }, `${t('errorPrefix')}: ${state.error}`),
          h('div', { className: 'rt-scroll' },
            h('div', { className: 'rt-content' }, body),
          ),
        ),
      )
    }

    function ProjectsHome({ data, base, t, onOpen, onCreate }) {
      const projects = data?.board?.projects ?? []
      return h('div', { className: 'po-projects' },
        h('button', { type: 'button', className: 'po-project-tile po-project-new', onClick: onCreate },
          h('span', { className: 'po-tile-cover' },
            h('span', { className: 'po-tile-plus', 'aria-hidden': 'true' }, '+'),
          ),
          h('span', { className: 'po-tile-body' },
            h('span', { className: 'po-tile-name' }, t('projectNewTile')),
          ),
        ),
        projects.map((project) => h(ProjectTile, { key: project.id, project, base, t, onOpen })),
      )
    }

    /**
     * One project card. The image is a real screenshot the Host captured from
     * the project's own preview target; when there is no target (or the
     * capture failed) the same box shows the project monogram and says so.
     */
    /**
     * The Watchdog conversation view: a tab beside Chat / Trajectory / Statistics.
     *
     * The gate is a global document, so this reads the same `/state` payload the
     * page does instead of a per-Session projection. Switching Sessions must not
     * hide the harness gate or pretend each workspace has its own.
     */
    function WatchdogDocked({ base, t }) {
      const [state, setState] = useState({ status: 'loading', data: null, error: null })
      const alive = useRef(true)

      const load = useCallback(async () => {
        setState((current) => ({ ...current, status: current.data === null ? 'loading' : 'refreshing' }))
        try {
          const payload = await request(base, '/state', { method: 'GET' })
          if (!alive.current) return
          setState({ status: 'ready', data: payload, error: null })
        } catch (problem) {
          if (!alive.current) return
          setState((current) => ({ ...current, status: 'error', error: problem.message }))
        }
      }, [base])

      useEffect(() => {
        alive.current = true
        load()
        const timer = setInterval(() => { if (document.visibilityState === 'visible') load() }, 20000)
        return () => { alive.current = false; clearInterval(timer) }
      }, [load])

      const act = async (body) => {
        try {
          await request(base, '/action', { method: 'POST', body: JSON.stringify(body) })
          await load()
        } catch (problem) {
          setState((current) => ({ ...current, error: problem.message }))
        }
      }

      const data = state.data
      if (data === null) {
        return h('div', { className: 'po-watchdog-tab' },
          h('div', { className: 'po-empty' }, state.status === 'error' ? state.error : t('loading')))
      }

      const workspaces = data.watchdog?.workspaces ?? []
      // `repeated-call` is an inline rule, not a BUILTIN_RULES entry, so it is
      // absent from the registry. Surface its recorded hits rather than pretending
      // it is registered.
      const repeatedHits = (data.watchdog?.events ?? []).filter((event) => event.rule === 'repeated-call').length
      return h('div', { className: 'po-watchdog-tab' },
        state.error === null ? null : h('div', { className: 'po-error' }, state.error),
        h(WatchdogView, {
          data, t,
          onAck: (id, note) => act({ action: 'watchdog.ack', id, note }),
          onSteer: (id, instruction) => act({ action: 'watchdog.steer', id, instruction }),
          onClear: () => act({ action: 'watchdog.clear' }),
        }),
        h('div', { className: 'po-watchdog-workspaces' },
          h('div', { className: 'po-section-title' }, t('watchdogWorkspaces')),
          workspaces.length === 0
            ? h('div', { className: 'po-empty' }, t('watchdogNoWorkspacePolicy'))
            : h('div', { className: 'po-list' }, workspaces.map((entry) => h('div', { key: entry.root, className: 'po-event' },
              h('strong', null, entry.root),
              h('div', { className: 'po-id' }, entry.policyActive
                ? `${entry.policyPath} · mode ${entry.mode ?? 'inherit'}`
                : `${entry.policyPath} — ${t('watchdogNoWorkspacePolicy')}`),
              h('div', { className: 'po-id' }, `hits ${entry.hits}`),
            ))),
        ),
        repeatedHits > 0
          ? h('div', { className: 'po-id' }, `${t('watchdogRepeatedCall')} · hits ${repeatedHits}`)
          : null,
      )
    }

    function ProjectTile({ project, base, t, onOpen }) {
      const [cover, setCover] = useState('loading')
      const version = typeof project.coverKey === 'string' && project.coverKey !== '' ? `?v=${encodeURIComponent(project.coverKey)}` : ''
      const shot = `${base}/cover/${encodeURIComponent(project.id)}${version}`
      return h('button', {
        type: 'button',
        className: 'po-project-tile',
        'data-project': project.id,
        onClick: () => onOpen(project.id),
      },
        h('span', { className: 'po-tile-cover', 'data-cover': cover },
          cover === 'missing'
            ? h('span', { className: 'po-tile-fallback', 'aria-hidden': 'true' },
              h('span', { className: 'po-tile-fallback-key' }, project.key ?? '—'),
            )
            : h('img', {
              className: 'po-tile-shot',
              src: shot,
              alt: '',
              loading: 'lazy',
              decoding: 'async',
              draggable: false,
              onLoad: () => setCover('ready'),
              onError: () => setCover('missing'),
            }),
          cover === 'missing' ? h('span', { className: 'po-tile-note' }, t('tileNoPreview')) : null,
        ),
        h('span', { className: 'po-tile-body' },
          h('span', { className: 'po-tile-top' },
            h('span', { className: 'po-tile-key' }, project.key),
            h('span', { className: 'po-chip' }, project.status ?? 'active'),
          ),
          h('span', { className: 'po-tile-name' }, project.name),
          h('span', { className: 'po-tile-meta' }, `${project.repoCount ?? 0} ${t('cpRepos')} · ${project.openTasks ?? 0} ${t('cpOpen')}`),
        ),
      )
    }

    /** Keeps one bad render from blanking the whole canvas. */
    class PageBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error, info) {
        console.error('Coding Lab panel failed', error, info)
      }
      render() {
        if (this.state.error !== null) {
          return h('div', { className: 'po-banner' },
            `This panel failed to render: ${this.state.error.message}. Reload to try again.`)
        }
        return this.props.children
      }
    }
    /** GitHub: account, organization picker, repository linking, sign out and re-authorize. */
    function GithubLink({ base, repo, t, onLinked }) {
      const [status, setStatus] = useState(null)
      const [owners, setOwners] = useState([])
      const [owner, setOwner] = useState('')
      const [repos, setRepos] = useState(null)
      const [token, setToken] = useState('')
      const [device, setDevice] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [query, setQuery] = useState('')

      const loadStatus = useCallback(async () => {
        try {
          const next = await request(base, '/github/status', { method: 'GET' })
          setStatus(next)
          if (next.authenticated === true) {
            const orgs = await request(base, '/github/orgs', { method: 'GET' })
            const list = orgs.owners ?? []
            setOwners(list)
            if (owner === '' && list.length > 0) setOwner(list[0].login)
          }
        } catch (problem) { setError(problem.message) }
      }, [base, owner])

      useEffect(() => { loadStatus() }, [loadStatus])
      // While a code is showing, watch for the approval so the panel finishes itself.
      useEffect(() => {
        if (device === null) return undefined
        let alive = true
        const timer = setInterval(async () => {
          try {
            const next = await request(base, '/github/login/state', { method: 'GET' })
            if (alive && next.authenticated === true) {
              clearInterval(timer)
              setDevice(null)
              await loadStatus()
            }
          } catch { /* keep waiting */ }
        }, 3000)
        return () => { alive = false; clearInterval(timer) }
      }, [device, base, loadStatus])

      const list = async (who = owner) => {
        setBusy(true); setError(null)
        try {
          const suffix = who === '' ? '' : `?owner=${encodeURIComponent(who)}`
          setRepos((await request(base, `/github/repos${suffix}`, { method: 'GET' })).repos ?? [])
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const useToken = async (event) => {
        event.preventDefault()
        setBusy(true); setError(null)
        try {
          const payload = await request(base, '/github/login/token', { method: 'POST', body: JSON.stringify({ token }) })
          setStatus(payload); setToken(''); setDevice(null); setRepos(null); setOwner(''); await loadStatus()
          await list(payload.account ?? '')
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const useDevice = async (path) => {
        setBusy(true); setError(null); setDevice(null)
        try {
          const payload = await request(base, path, { method: 'POST' })
          if (payload.ok !== true) throw new Error(payload.error ?? 'the browser sign-in did not start')
          setDevice(payload)
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const signOut = async () => {
        setBusy(true); setError(null)
        try {
          setStatus(await request(base, '/github/logout', { method: 'POST' }))
          setOwners([]); setRepos(null); setOwner('')
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }
      const openDevice = async (target) => {
        try { await request(base, '/github/open', { method: 'POST', body: JSON.stringify({ url: target }) }) }
        catch (problem) { setError(problem.message) }
      }
      const copyCode = async (code) => {
        try {
          await navigator.clipboard.writeText(code)
          setCopied(true)
          setTimeout(() => setCopied(false), 2500)
        } catch { setError('the clipboard is unavailable') }
      }
      const link = async (fullName) => {
        setBusy(true); setError(null)
        try {
          await request(base, '/github/link', { method: 'POST', body: JSON.stringify({ repoId: repo.id, fullName }) })
          await onLinked(`https://github.com/${fullName}.git`)
        } catch (problem) { setError(problem.message) } finally { setBusy(false) }
      }

      const connected = status?.authenticated === true
      const filtered = (repos ?? []).filter((entry) => entry.nameWithOwner.toLowerCase().includes(query.toLowerCase()))

      return h('div', { className: 'po-cp-detail-body' },
        status === null
          ? h('div', { className: 'po-cp-hint' }, t('loading'))
          : h('div', { className: 'po-cp-facts' },
            h('div', { className: 'po-cp-fact' }, h('span', null, t('ghAccount')),
              h('span', { className: 'po-mono' }, connected ? status.account : t('ghSignedOut'))),
            connected ? h('div', { className: 'po-cp-fact' }, h('span', null, t('ghSource')),
              h('span', { className: 'po-mono' }, `${status.source ?? 'none'}${status.tokenKind ? ` · ${status.tokenKind}` : ''}`)) : null,
            connected && status.scopes !== null
              ? h('div', { className: 'po-cp-fact' }, h('span', null, t('ghScopes')), h('span', { className: 'po-mono' }, status.scopes))
              : null,
            h('div', { className: 'po-cp-fact' }, h('span', null, t('ghLocal')), h('span', { className: 'po-mono' }, repo.path)),
            repo.panel?.githubRemote
              ? h('div', { className: 'po-cp-fact' }, h('span', null, t('cpRemote')), h('span', { className: 'po-mono' }, repo.panel.githubRemote))
              : null,
          ),
        connected
          ? h('div', { className: 'po-cp-buttons' },
            h('button', { className: 'po-button primary', type: 'button', onClick: () => list(), disabled: busy }, t('ghChoose')),
            h('button', { className: 'po-button', type: 'button', onClick: () => useDevice('/github/login/device'), disabled: busy }, t('ghReauth')),
            h('button', { className: 'po-button danger', type: 'button', onClick: signOut, disabled: busy }, t('ghSignOut')),
          )
          : h('div', { className: 'po-cp-detail-body' },
            h('button', { className: 'po-button primary', type: 'button', onClick: () => useDevice('/github/login/device'), disabled: busy }, t('ghSignIn')),
            h('form', { className: 'po-cp-split', onSubmit: useToken },
              h('input', { className: 'po-input po-mono', type: 'password', value: token, placeholder: 'ghp_…', onChange: (event) => setToken(event.target.value) }),
              h('button', { className: 'po-button', type: 'submit', disabled: busy || token.trim() === '' }, t('ghUseToken')),
            ),
          ),
        device === null
          ? null
          : h('div', { className: 'po-cp-facts' },
            h('div', { className: 'po-cp-fact' }, h('span', null, t('ghCode')), h('span', { className: 'po-code' }, device.code)),
            h('div', { className: 'po-cp-buttons' },
              h('button', { className: 'po-button primary', type: 'button', onClick: () => openDevice(device.url) }, t('ghOpen')),
              h('button', { className: 'po-button', type: 'button', onClick: () => copyCode(device.code) }, t('ghCopy')),
            ),
            h('p', { className: 'po-cp-hint' }, t('ghDeviceHint')),
            copied ? h('p', { className: 'po-cp-hint' }, t('ghCopied')) : null,
          ),
        connected && owners.length > 0
          ? h('div', { className: 'po-cp-split' },
            h('select', { className: 'po-select', value: owner, onChange: (event) => { setOwner(event.target.value); list(event.target.value) } },
              owners.map((entry) => h('option', { key: entry.login, value: entry.login }, `${entry.login}${entry.kind === 'org' ? ' (org)' : ''}`)),
            ),
            h('input', { className: 'po-input', value: query, placeholder: t('ghFilter'), onChange: (event) => setQuery(event.target.value) }),
          )
          : null,
        repos === null
          ? null
          : h('div', { className: 'po-fs-list' },
            filtered.slice(0, 60).map((entry) => h('div', { key: entry.nameWithOwner, className: 'po-fs-row' },
              h('span', { className: 'po-fs-ico' }, entry.isPrivate ? '◦' : '▸'),
              h('span', { className: 'po-fs-name' }, entry.nameWithOwner),
              h('span', { className: 'po-fs-size' }, ''),
              h('span', null, ''),
              h('span', { className: 'po-fs-actions', style: { opacity: 1 } },
                h('button', { className: 'po-button', type: 'button', onClick: () => link(entry.nameWithOwner), disabled: busy }, t('ghLink')),
              ),
            )),
          ),
        error === null ? null : h('div', { className: 'po-error' }, `${t('errorPrefix')}: ${error}`),
      )
    }

    /** An open book: the runbook library, a sibling of the lab and the marketplace. */
    function RunbooksIcon({ size }) {
      const edge = typeof size === 'number' ? size : 16
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('path', { d: 'M2.6 3.4c1.8-.8 3.7-.4 5.4.7 1.7-1.1 3.6-1.5 5.4-.7v8.5c-1.8-.8-3.7-.4-5.4.7-1.7-1.1-3.6-1.5-5.4-.7V3.4Z' }),
        h('path', { d: 'M8 4.1v8.5' }),
      )
    }

    /** The Runbooks page registered at `main` key `runbooks`. */
    function RunbooksPage({ base, t, run }) {
      const [data, setData] = useState(null)
      const [error, setError] = useState(null)
      const [loading, setLoading] = useState(true)
      const [query, setQuery] = useState('')
      const [needle, setNeedle] = useState('')
      const [category, setCategory] = useState('all')
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState(null)
      const alive = useRef(true)

      const load = useCallback(async () => {
        setLoading(true)
        try {
          const payload = await request(base, '/runbooks', { method: 'GET' })
          if (!alive.current) return
          setData(payload.index)
          setError(null)
        } catch (problem) {
          if (!alive.current) return
          setError(problem instanceof Error ? problem.message : String(problem))
        } finally {
          if (alive.current) setLoading(false)
        }
      }, [base])

      useEffect(() => {
        alive.current = true
        load()
        return () => { alive.current = false }
      }, [load])

      // The whole library is in memory; the 150 ms debounce keeps typing cheap.
      useEffect(() => {
        const timer = setTimeout(() => setNeedle(query.trim().toLowerCase()), 150)
        return () => clearTimeout(timer)
      }, [query])

      const index = data
      const categories = Array.isArray(index?.categories) ? index.categories : []
      const all = Array.isArray(index?.runbooks) ? index.runbooks : []
      const references = Array.isArray(index?.references) ? index.references : []
      const categoryLabel = (id) => categories.find((entry) => entry.id === id)?.label ?? id
      const matches = (entry) => needle === '' || [
        entry.title, entry.description, entry.category,
        ...(Array.isArray(entry.tags) ? entry.tags : []), entry.path,
      ].join(' ').toLowerCase().includes(needle)
      const visible = all.filter((entry) => (category === 'all' || entry.category === category) && matches(entry))
      const groups = categories
        .map((entry) => ({ category: entry, entries: visible.filter((item) => item.category === entry.id) }))
        .filter((group) => group.entries.length > 0)

      const start = async (entry) => {
        setBusy(entry.id)
        setNotice(null)
        try {
          const result = await run(entry)
          setNotice(result)
        } catch (problem) {
          setNotice({ ok: false, message: problem instanceof Error ? problem.message : String(problem) })
        } finally {
          setBusy(null)
        }
      }

      const chip = (id, label, count) => h('button', {
        key: id,
        type: 'button',
        className: 'po-rb-chip',
        'aria-pressed': category === id ? 'true' : 'false',
        onClick: () => setCategory(id),
      }, label, h('span', { className: 'po-rb-chipcount' }, String(count)))

      const card = (entry) => h('article', { key: entry.id, className: 'po-rb-card', 'data-runbook': entry.id },
        h('div', { className: 'po-rb-cardtop' },
          h('h3', { className: 'po-rb-cardtitle' }, entry.title),
          h('span', { className: `po-rb-cat cat-${entry.category}` }, categoryLabel(entry.category)),
        ),
        h('p', { className: 'po-rb-desc' }, entry.description || t('libraryNoDescription')),
        Array.isArray(entry.tags) && entry.tags.length > 0
          ? h('div', { className: 'po-rb-tags' }, entry.tags.slice(0, 4).map((tag) => h('span', { key: tag, className: 'po-tag' }, tag)))
          : null,
        h('div', { className: 'po-rb-meta' },
          h('span', null, `${entry.words} ${t('runbooksWords')}`),
          h('span', null, `${entry.readingMinutes} ${t('runbooksMinutes')}`),
          entry.status === null || entry.status === undefined ? null : h('span', null, `${t('runbooksStatus')}: ${entry.status}`),
        ),
        h('div', { className: 'po-rb-foot' },
          h('span', { className: 'po-rb-path', title: entry.path }, entry.path),
          h('button', {
            type: 'button',
            className: 'po-button primary po-rb-run',
            disabled: busy === entry.id,
            'aria-label': `${t('runbooksRun')} ${entry.title}`,
            onClick: () => void start(entry),
          }, busy === entry.id ? t('runbooksRunning') : t('runbooksRun')),
        ),
      )

      return h('div', { className: 'po-rb-root' },
        h('style', null, CSS),
        h('div', { className: 'po-rb-head' },
          h('div', { className: 'po-rb-headtext' },
            h('h1', { className: 'po-rb-title' }, t('runbooksTitle')),
            h('p', { className: 'po-rb-sub' }, t('runbooksSubtitle')),
          ),
          h('div', { className: 'po-rb-controls' },
            h('button', { className: 'po-button', type: 'button', onClick: () => void load(), disabled: loading }, t('runbooksRefresh')),
          ),
        ),
        h('div', { className: 'po-rb-main' },
          h('div', { className: 'po-rb-inner' },
            h('div', { className: 'po-rb-toolbar' },
              h('input', {
                className: 'po-input po-rb-search',
                type: 'search',
                value: query,
                placeholder: t('runbooksSearch'),
                'aria-label': t('runbooksSearch'),
                onChange: (event) => setQuery(event.target.value),
              }),
              h('div', { className: 'po-rb-chips', role: 'group', 'aria-label': t('runbooksTitle') },
                chip('all', t('runbooksAll'), all.length),
                categories.map((entry) => chip(entry.id, entry.label, entry.count)),
              ),
              index === null ? null : h('span', { className: 'po-rb-summary' },
                `${t('runbooksShowing')} ${visible.length} ${t('runbooksOf')} ${all.length}`),
            ),
            notice === null ? null : h('div', {
              className: notice.ok === false ? 'po-rb-notice bad' : 'po-rb-notice',
              role: 'status',
              'aria-live': 'polite',
            }, notice.message),
            error !== null && h('div', { className: 'po-error', role: 'alert' },
              `${t('runbooksError')}: ${error}`,
              h('button', { className: 'po-button', type: 'button', style: { marginLeft: 10 }, onClick: () => void load() }, t('runbooksRetry')),
            ),
            loading && index === null ? h('div', { className: 'po-rb-skel', 'aria-hidden': 'true' },
              Array.from({ length: 6 }, (_, position) => h('div', { key: String(position), className: 'po-rb-skelcard' })),
            ) : null,
            !loading && index === null && error === null ? h('p', { className: 'po-rb-empty' }, t('runbooksEmpty')) : null,
            index !== null && visible.length === 0
              ? h('p', { className: 'po-rb-empty' }, t('runbooksNoMatch'))
              : groups.map((group) => h('section', { key: group.category.id, className: 'po-rb-section', 'aria-label': group.category.label },
                h('div', { className: 'po-rb-sectionhead' },
                  h('h2', { className: 'po-rb-sectiontitle' }, group.category.label),
                  h('span', { className: 'po-rb-chipcount' }, String(group.entries.length)),
                ),
                h('p', { className: 'po-hint' }, group.category.description),
                h('div', { className: 'po-rb-grid' }, group.entries.map(card)),
              )),
            references.length > 0 && category === 'all' && needle === ''
              ? h('section', { className: 'po-rb-section', 'aria-label': t('runbooksReferences') },
                h('div', { className: 'po-rb-sectionhead' }, h('h2', { className: 'po-rb-sectiontitle' }, t('runbooksReferences'))),
                h('p', { className: 'po-hint' }, t('runbooksReferencesHint')),
                h('div', { className: 'po-rb-refs' }, references.map((entry) => h('div', { key: entry.id, className: 'po-rb-ref' },
                  h('span', { className: 'po-rb-reftitle' }, entry.title),
                  h('span', { className: 'po-rb-refpath' }, entry.path),
                ))),
              )
              : null,
          ),
        ),
      )
    }

    /** The default page: what a workspace shows before anything exists. */
    function WelcomeView({ t, onCreate }) {
      return h('div', { className: 'po-welcome' },
        h('div', { className: 'po-welcome-mark' }, h(BrandAsterisk, { size: 34 })),
        h('div', { className: 'po-welcome-eyebrow' }, 'Welcome to'),
        h('h1', { className: 'po-welcome-title' }, 'GLAUDE GODE'),
        h('p', { className: 'po-welcome-line' }, 'Every great creation begins with an empty canvas.'),
        h('p', { className: 'po-welcome-line' }, 'Connect your resources. Assemble your team. Define your vision.'),
        h('p', { className: 'po-welcome-tag' }, 'Your environment. Your intelligence. Your rules.'),
        h('button', { className: 'po-button primary', style: { marginTop: 14 }, onClick: onCreate }, t('projectCreate')),
      )
    }

    /** The asterisk used on the welcome page, independent of the header lockup. */
    function BrandAsterisk({ size }) {
      const edge = typeof size === 'number' ? size : 24
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 24 24', 'aria-hidden': true,
        style: { display: 'block', flex: 'none' },
      },
        h('path', {
          d: BRAND_RAYS,
          stroke: '#3FB950',
          strokeWidth: 2.5,
          strokeLinecap: 'round',
          fill: 'none',
        }),
      )
    }

    /** The header mark: the same green asterisk the welcome page uses. */
    function BrandMark({ size }) {
      // Pure function component: calling it returns the svg element directly, so
      // the header mark and the welcome mark cannot drift apart.
      return BrandAsterisk({ size: typeof size === 'number' ? size : 26 })
    }

    /** The wordmark beside the mark. */
    function BrandName() {
      return h('span', {
        style: { fontWeight: 700, fontSize: 13, letterSpacing: '0.06em', whiteSpace: 'nowrap' },
      }, 'GLAUDE GODE')
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const base = '/project-office'
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'project-office.dictionaries')
        const t = ctx.locale.bind(NS)
        // Run opens a real agent session with the prompt already loaded. When
        // the workspace service is absent the prompt is copied instead, and the
        // page says exactly which of the two happened.
        const openRunbook = async (entry) => {
          const prompt = typeof entry.prompt === 'string' && entry.prompt.trim() !== ''
            ? entry.prompt
            : `Read the runbook "${entry.title}" (runbooks/${entry.path}) and follow its stages and gates.`
          const workspace = ctx.get('uiWorkspace')
          if (workspace !== undefined && typeof workspace.startSession === 'function') {
            try {
              workspace.startSession(undefined, { prompt, whenDraftExists: 'replace' })
              return { ok: true, message: t('runbooksOpened') }
            } catch (problem) {
              console.warn('runbooks: new session failed, falling back to the clipboard:', problem)
            }
          }
          try {
            await navigator.clipboard.writeText(prompt)
            return { ok: true, message: t('runbooksCopied') }
          } catch {
            return { ok: false, message: t('runbooksRunFailed') }
          }
        }
        // The brand row and its wordmark are single root slots: installing both
        // together keeps the mark and the name from coming from different owners.
        ctx.slots.inject('sidebar.brand.mark', () => ctx.slots.inject('sidebar.brand.name', function* () {
          yield ctx.slots.register({ name: 'sidebar.brand.mark' }, BrandMark)
          yield ctx.slots.register({ name: 'sidebar.brand.name' }, BrandName)
        }))
        // The top-level surfaces are installed together: the sidebar lists Coding
        // Lab, Coding Lab (Dev), Plugin Marketplace and Runbooks, and each owns a
        // keyed `main`.
        ctx.slots.inject('sidebar.panellist', function* () {
          yield ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 30,
            locale: NS,
            label: () => t('panel'),
          }, OfficeIcon)
          yield ctx.slots.register({
            name: 'sidebar.panellist',
            id: DEV_PANEL_ID,
            order: 31,
            locale: NS,
            label: () => t('panelDev'),
          }, OfficeIcon)
          yield ctx.slots.register({
            name: 'sidebar.panellist',
            id: LIBRARY_ID,
            order: 32,
            locale: NS,
            label: () => t('libraryPanel'),
          }, LibraryIcon)
          yield ctx.slots.register({
            name: 'sidebar.panellist',
            id: RUNBOOKS_ID,
            order: 33,
            locale: NS,
            label: () => t('runbooksPanel'),
          }, RunbooksIcon)
        })
        ctx.slots.inject('main', function* () {
          yield ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ base, t }),
          }, (props) => h(PageBoundary, null, h(ProjectOfficePage, props)))
          // The same board component, pinned to the V2 dev harness project.
          yield ctx.slots.register({
            name: 'main',
            key: DEV_PANEL_ID,
            locale: NS,
            inject: () => ({ base, t, initialProject: DEV_PROJECT }),
          }, (props) => h(PageBoundary, null, h(ProjectOfficePage, props)))
          yield ctx.slots.register({
            name: 'main',
            key: LIBRARY_ID,
            locale: NS,
            inject: () => ({ base, t }),
          }, (props) => h(PageBoundary, null, h(PluginLibraryPage, props)))
          yield ctx.slots.register({
            name: 'main',
            key: RUNBOOKS_ID,
            locale: NS,
            inject: () => ({ base, t, run: openRunbook }),
          }, (props) => h(PageBoundary, null, h(RunbooksPage, props)))
        })
        // The right-split Project Lab: a right-Sidebar tab type, so the project
        // menus sit beside the conversation instead of replacing the main column.
        // The tab id stays `@local/dsh-project-office/projects` so a layout that
        // persisted the old titling still resolves to this pane.
        //
        // The body is the Linux client's Projects -> project -> section -> leaf
        // tree, driven by `/state` rather than the Linux static tables. It must
        // NOT hand itself over to the preview iframe: a Platform Economics page
        // once ended up where the project menu belongs. `ProjectLabDocked` only
        // reads board data and never opens a preview on the human's behalf.
        //
        // `ctx.inject` WAITS for the service; `ctx.get` merely samples it once.
        // Sampling was the defect: on a cold boot the sidebar plugin had not
        // registered yet, so the guard read undefined and the tab was skipped
        // with no error at all. It only appeared to work under hot reload,
        // because a reload applies this plugin later than the sidebar. Never
        // feature-detect a peer service with get() at apply time.
        ctx.inject(['sidebarRightTabs'], (scope) => {
          scope.effect(() => scope.sidebarRightTabs.register({
            id: PROJECTS_TAB_ID,
            kind: 'project-office-projects',
            priority: 'builtin',
            title: () => t('lab.panel'),
            guide: [{
              id: 'projects',
              order: 40,
              title: () => t('lab.panel'),
              description: () => t('lab.guide'),
            }],
          }), 'project-office.projects-type')
          scope.effect(() => scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
            name: 'sidebar.right.pane.tab',
            key: PROJECTS_TAB_ID,
            locale: NS,
            inject: () => ({ base, t }),
          }, (props) => h(PageBoundary, null, h(ProjectLabDocked, props)))), 'project-office.projects-body')
        })
      },
    }
  },
})
