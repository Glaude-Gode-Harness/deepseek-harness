import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import {
  assessDeviceSecurity,
  containerKeyOf,
  createProfilesRuntime,
  createVideoReviewStore,
  displayRemoteUrl,
  handleBrowserCaptureRequest,
  normalizeDocsRepo,
  parseCaptureRegion,
  providerForRepository,
  validateContainerDocument,
  validateVideoReviewsDocument,
} from '../index.js'
import { WATCHDOG_MCP_TOOL_NAMES, startWatchdogMcpServer } from '../lib/watchdog-mcp.js'
import { createReviewArtifactStore, handleReviewArtifactAction } from '../lib/review-artifacts.js'
import {
  applyPolicyRuleChange,
  evaluateToolAccess,
  initialPolicyDocument,
  mcpServerOfTool,
  policyAgentKeyIsValid,
  policyPatternMatches,
  validatePolicyDocument,
} from '../lib/watchdog-policy.js'
import {
  PROFILE_API_KEY_PREFIX,
  PROFILE_FREE_REQUEST_LIMIT,
  PROFILE_OTP_TTL_SECONDS,
  generateProfileApiKey,
  generateSetupToken,
  initialProfilesDocument,
  normalizeUsPhone,
  publicProfileAccount,
  validateProfileAccountEntry,
  validateProfileContact,
  validateProfilesDocument,
} from '../lib/profiles.js'
import { DEFAULT_VERIFY_BASE_URL, createTwilioVerificationClient, normalizeVerifyBaseUrl } from '../lib/verification.js'
import {
  IDENTITY_MCP_SERVER_NAME,
  IDENTITY_MCP_TOOL_NAMES,
  IDENTITY_START_LIMIT,
  createIdentityMcpVerifier,
  createIdentityTools,
  startIdentityMcpServer,
} from '../lib/identity-mcp.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')
const json = (relative) => JSON.parse(read(relative))
const exists = (relative) => fs.existsSync(path.join(root, relative))

const pkg = json('package.json')
assert.equal(pkg.name, '@local/dsh-aios-desktop-native')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(pkg.dsh.client.platform, 'web')
assert.ok(Array.isArray(pkg.dsh.client.inject))
assert.ok(exists('cordis.patch.yml'))
assert.ok(exists('lib/watchdog-mcp.js'))
assert.ok(exists('lib/watchdog-policy.js'))
assert.ok(exists('lib/profiles.js'), 'front-door profile rules module must exist')
assert.ok(exists('docs/ONBOARDING.md'), 'onboarding and gateway docs must exist')
assert.ok(pkg.files.includes('lib'))
assert.match(read('cordis.patch.yml'), /id: aios-desktop-native/)
// Owner decision 2026-12-30: the three host MCP token files belong to the
// Cordis installation/runtime (package manifest + boot sequence), not the Vault.
// They stay in place and must remain on the vault-sweep ignore list.
const sweepMap = json('secrets.sweep')
for (const sourceId of ['token-cloudflare-mcp', 'token-findings-mcp', 'token-board-mcp']) {
  assert.ok(Array.isArray(sweepMap.ignore?.sources) && sweepMap.ignore.sources.includes(sourceId), 'Cordis runtime token must stay on the vault-sweep ignore list: ' + sourceId)
}
assert.ok(exists(pkg.exports['.']))
assert.ok(exists(pkg.exports['./client']))
assert.ok(exists(pkg.exports['./icon']))
assert.ok(exists('locale/en.json'))
assert.ok(exists('locale/zh.json'))
const enMeta = json('locale/en.json').meta
const zhMeta = json('locale/zh.json').meta
assert.ok(enMeta.title && enMeta.description)
assert.equal(enMeta.detail, 'docs/DETAIL.md')
assert.equal(pkg.engines?.dsh, '>=0.4.0-rc.1 <0.5.0-0')
assert.ok(pkg.files.includes('docs') && pkg.files.includes('locale/*.json') && pkg.files.includes('icon.svg'))
assert.ok(exists('docs/DETAIL.md'), 'packaged detail document must exist')
assert.ok(zhMeta.title && zhMeta.description)
assert.ok(fs.statSync(path.join(root, 'icon.svg')).size < 256 * 1024)
assert.match(read('icon.svg'), /<svg[^>]+viewBox="0 0 36 36"/)
assert.ok(!pkg.files.includes('template'))
assert.ok(pkg.files.includes('docs'))
assert.ok(pkg.files.includes('spec'))

// Display resources exist.
for (const file of [
  'docs/APP_DEVELOPER_GUIDE.md',
  'docs/DEVELOPER_API.md',
  'docs/WATCHDOG.md',
  'docs/UI_DELIVERABLES_INTEGRATION.md',
  'docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md',
  'docs/reference/ai-os-ui-shell/AI_OS_SHELL_SPEC.md',
  'docs/reference/ai-os-ui-shell/uiShellSpec.ts',
  'docs/reference/ai-os-ui-shell/uiShellTokens.ts',
  'docs/reference/ai-os-ui-shell/governanceTypes.ts',
  'docs/reference/ai-os-ui-shell/DeveloperLabSpecView.tsx',
  'docs/reference/ai-os-ui-shell/DesignSettingsOverlay.tsx',
  'docs/reference/ai-os-ui-shell/themeEngine.ts',
  'docs/reference/ai-os-ui-shell/README.md',
  'spec/desktop-shell-api.json',
  'spec/desktop-app-manifest.schema.json',
  'spec/developer-ui-action-manifest.schema.json',
  'spec/developer-ui-action-manifests.sample.json',
  'examples/hello-desktop-app/client.js',
  'examples/hello-desktop-app/package.json',
]) assert.ok(exists(file), file)

const spec = json('spec/desktop-shell-api.json')
assert.ok(spec.desktopAppRegistry.builtInIdsReserved.includes('open-chat'), 'spec must reserve the open-chat app id')
assert.deepEqual(spec.shellExperience.homeApps, ['open-chat', 'chat-browser', 'chat-canvas', 'project-manager', 'container', 'video-reviewer'], 'spec home apps must include Open Chat, the first-class Containers app and Video Reviewer')
assert.ok(spec.shellExperience.chatPane.formattedText, 'spec must document formatted chat text')
// Open Chat full-height side overlay + pill options menu (shellExperience spec).
const openChatSpec = spec.shellExperience.chatPane.openChat
assert.ok(typeof openChatSpec.windowHeader === 'string' && openChatSpec.windowHeader.includes('full-height side overlay') && openChatSpec.windowHeader.includes('no .is-open-chat window header') && openChatSpec.windowHeader.includes('aiosn-chat-overlay-head') && openChatSpec.windowHeader.includes('OpenChatIcon'), 'spec must document Open Chat as the full-height side overlay with its own brand header (no window header)')
assert.ok(openChatSpec.windowHeader.includes('data-testid aios-chat-overlay-side-toggle') && openChatSpec.windowHeader.includes('data-testid aios-chat-overlay-close') && openChatSpec.windowHeader.includes('dock-side toggle') && openChatSpec.windowHeader.includes('five-view pill options menu'), 'spec must document the overlay header: title, side toggle, close and five pills')
assert.ok(openChatSpec.windowHeader.includes('accent-tinted gradient') && openChatSpec.windowHeader.includes('no second band or in-pane tabbar'), 'spec must document the overlay gradient header and no in-pane tabbar')
assert.ok(typeof openChatSpec.optionsMenu === 'string' && openChatSpec.optionsMenu.includes('rounded-pill options menu inside the overlay brand header') && openChatSpec.optionsMenu.includes('aria-selected') && openChatSpec.optionsMenu.includes("data-aiosn-openchat-options='pill'"), 'spec must document the pill-style options menu inside the overlay brand header')
assert.ok(openChatSpec.optionsMenu.includes("OpenChatOverlay into ChatSurface's view and onViewChange props") && openChatSpec.optionsMenu.includes('openChatView'), 'spec must say the view is lifted to the shell and passed through OpenChatOverlay into ChatSurface')
assert.ok(openChatSpec.optionsMenu.includes('Chat, Trajectory, Statistics, Reasoning, Container') && openChatSpec.optionsMenu.includes('Only Open Chat'), 'spec must name the five views and scope the options menu to Open Chat')
// Footer, reusable chat architecture, drawer reachability and Admin/Options drawer (shellExperience spec).
assert.deepStrictEqual(spec.shellExperience.optionsMenu.items, ['Design Settings', 'API Specs & Developer Guide', 'Deliverables', 'Starter App', 'Memory', 'Containers', 'Watchdog', 'User Manager'], 'spec Admin/Options drawer must list the Containers app and its seven original entries')
assert.ok(spec.shellExperience.optionsMenu.trigger.includes('user menu') && spec.shellExperience.optionsMenu.trigger.includes('Admin controls') && spec.shellExperience.optionsMenu.trigger.includes('administrators only'), 'spec must say Admin controls is reached from the user menu for administrators')
assert.ok(spec.shellExperience.optionsMenu.icons.includes('Profile') && spec.shellExperience.optionsMenu.icons.includes('Admin controls entry (sliders glyph)') && spec.shellExperience.optionsMenu.icons.includes('Open Chat, Browser, Canvas, Project Manager, Video Reviewer'), 'spec must describe the Menu drawer contents and admin-only Admin controls entry')
assert.ok(spec.shellExperience.optionsMenu.behavior.includes('no bottom-left app icons') && !spec.shellExperience.optionsMenu.behavior.includes('footer shortcuts'), 'spec must say the footer has no bottom-left icons and Admin controls is reached through the Menu drawer')
assert.deepStrictEqual(spec.shellExperience.homeShell.footerControls, ['Chat launcher pill (OpenChatIcon + Chat; toggles the full-height Open Chat side overlay, active while open)', 'Light/Dark', 'Menu', 'Jason/Admin'], 'spec footer rows must be the Chat launcher pill, Light/Dark, Menu and the user chip only')
assert.ok(spec.shellExperience.homeShell.themeToggle.includes('Profile, the work apps') && spec.shellExperience.homeShell.themeToggle.includes('Admin controls') && !spec.shellExperience.homeShell.themeToggle.includes('three work apps only'), 'spec must describe the Menu drawer contents without duplicating Light/Dark')
const homeSpec = spec.shellExperience.homeShell
assert.ok(homeSpec.ptt.includes('The footer has no Hold-to-Speak button or mic') && homeSpec.ptt.includes("Open Chat overlay's ChatComposer") && homeSpec.ptt.includes('deliverVoiceChat') && homeSpec.ptt.includes('ctx.remote.speech') && !homeSpec.ptt.includes('footer ChatComposer card'), 'spec must say the footer has no PTT button/mic and the hold-to-speak mic lives in the overlay ChatComposer')
assert.ok(homeSpec.behavior.includes('slim three-column shell bar again') && homeSpec.behavior.includes('min-height 76px') && homeSpec.behavior.includes('minmax(0, 1fr) auto minmax(0, 1fr)') && homeSpec.behavior.includes('empty left spacer') && homeSpec.behavior.includes('no bottom-left Admin/Chat/Memory/Watchdog icons'), 'spec must describe the slim footer bar, its launcher column and empty left spacer')
assert.ok(homeSpec.behavior.includes('Chat launcher pill') && homeSpec.behavior.includes('toggles the full-height Open Chat side overlay') && homeSpec.behavior.includes('The footer has no chat input') && homeSpec.behavior.includes('every chat container keeps its own ChatComposer'), 'spec must describe the footer Chat launcher toggle, no footer input and per-container ChatComposer')
assert.ok(homeSpec.behavior.includes('Open Chat is the full-height side overlay docked left or right inside the desktop stage') && homeSpec.behavior.includes('Chat+Browser') && homeSpec.behavior.includes('content-split companion pane') && homeSpec.behavior.includes('sidecar'), 'spec must describe the overlay and every chat container keeping its ChatComposer')
assert.ok(homeSpec.behavior.includes('Admin controls') && homeSpec.behavior.includes('Memory and Watchdog remain reachable from that Admin drawer') && homeSpec.behavior.includes('Admin drawer keeps Design Settings, API Specs, Deliverables, Starter App, Memory, Watchdog and User Manager'), 'spec must describe Admin controls reachability and the unchanged Admin drawer')
assert.ok(homeSpec.voicePromptRouting.includes("Voice prompts from the hold-to-speak mic (in the Open Chat overlay's ChatComposer) route to the docked Voice chat panel") && homeSpec.voicePromptRouting.includes('Plain text in any ChatComposer goes to that surface') && homeSpec.voicePromptRouting.includes('no VOICE_MODE wrapper') && homeSpec.voicePromptRouting.includes('There is no footer text input any more'), 'spec voice prompt routing must separate voice (Voice panel) from plain composer text (each surface session)')
assert.ok(homeSpec.contentWindowChatSplit.includes('reusable ChatSurface split variant') && homeSpec.contentWindowChatSplit.includes('its own ChatComposer') && homeSpec.contentWindowChatSplit.includes('will-run with a pinned game chat') && homeSpec.contentWindowChatSplit.includes('sidecar') && homeSpec.contentWindowChatSplit.includes('Open Chat is the side overlay') && homeSpec.contentWindowChatSplit.includes('Player chat panel carries its own ChatComposer') && homeSpec.contentWindowChatSplit.includes('Watchdog is content-first') && homeSpec.contentWindowChatSplit.includes("shell footer's Chat launcher") && !homeSpec.contentWindowChatSplit.includes('transcript only'), 'spec content-split must describe ChatSurface split + its own composer with pinned/plugin/sidecar coverage and Watchdog content-first without a default embedded chat')
// Reusable ChatSurface/ChatThread/ChatComposer architecture (chatArchitecture spec).
const archSpec = spec.shellExperience.chatArchitecture
assert.ok(archSpec && typeof archSpec === 'object', 'spec must document the reusable chat architecture (shellExperience.chatArchitecture)')
assert.ok(archSpec.components.includes('ChatComposer') && archSpec.components.includes('ChatThread') && archSpec.components.includes('ChatSurface') && archSpec.components.includes('ONLY transcript renderer') && archSpec.components.includes('ONE chat container') && archSpec.components.includes("variants 'overlay'") && archSpec.components.includes("'split'") && archSpec.components.includes("'player'"), 'spec must name the three reusable components, their single ownership and the composer variants')
assert.ok(archSpec.variants.includes("'open-chat'") && archSpec.variants.includes("'split'") && archSpec.variants.includes("'compact'") && archSpec.variants.includes("'player'") && archSpec.variants.includes("ChatComposer 'overlay' variant pinned at the bottom of the overlay") && archSpec.variants.includes('NO composer') && archSpec.variants.includes('pinned to playerChatId'), 'spec must describe the four ChatSurface variants: overlay composer at the bottom, split composers, compact without composer, player pinned')
assert.ok(archSpec.callSites.includes('OpenChatOverlay') && archSpec.callSites.includes('ChatBrowserApp') && archSpec.callSites.includes('ChatCanvasApp') && archSpec.callSites.includes('renderWindowBody') && archSpec.callSites.includes('project-manager') && archSpec.callSites.includes('video-reviewer') && archSpec.callSites.includes('watchdog') && archSpec.callSites.includes('deliverables') && archSpec.callSites.includes('will-run') && archSpec.callSites.includes('pulsegrid') && archSpec.callSites.includes('sidecar') && archSpec.callSites.includes('Player chat panel') && archSpec.callSites.includes('Voice chat side panel') && archSpec.callSites.includes('attachedImage'), 'spec must list every chat container spot (overlay, apps, content-split built-ins, plugin/pinned windows, player, voice, sidecar)')
assert.ok(archSpec.developerSurfaces.includes('own ONE ChatComposer') && archSpec.developerSurfaces.includes('no composer lives in the footer') && archSpec.developerSurfaces.includes('no footerPrompt/footerStop handoff') && archSpec.developerSurfaces.includes('compact Voice panel is the only ChatSurface without a composer') && archSpec.developerSurfaces.includes('No chat container is transcript-only any more'), 'spec must say every developer chat container has its own ChatComposer and none is transcript-only')
assert.ok(archSpec.activeSurface.includes('no active-surface routing any more') && archSpec.activeSurface.includes('Open Chat is the full-height side overlay (never a desktop window)') && archSpec.activeSurface.includes('openChatSessionId') && archSpec.activeSurface.includes('Agents handoff') && archSpec.activeSurface.includes('every other surface keeps its own local session'), 'spec must document per-surface sessions, Open Chat overlay control and local sessions')
assert.ok(archSpec.overlay.includes('full-height side overlay docked inside the desktop stage above the footer') && archSpec.overlay.includes('clamp(360px, 36vw, 480px)') && archSpec.overlay.includes("aios.chat-overlay.side.v1") && archSpec.overlay.includes("data-aiosn-chat-overlay='left'|'right'|'closed'") && archSpec.overlay.includes('stacks beside it'), 'spec must document the full-height overlay, its width, persisted left/right preference and stacking')
assert.ok(archSpec.overlay.includes('home tile') && archSpec.overlay.includes('footer Chat launcher pill') && archSpec.overlay.includes('Menu → Open Chat') && archSpec.overlay.includes("voice command 'open chat'") && archSpec.overlay.includes('Agents handoff') && archSpec.overlay.includes("openApp('open-chat')") && archSpec.overlay.includes("openWindow('open-chat')") && archSpec.overlay.includes('closing resets the view to Chat'), 'spec must list every overlay opener/toggle and the close view reset')
assert.ok(archSpec.footerLauncher.includes('slim three-column bar') && archSpec.footerLauncher.includes('min-height 76px') && archSpec.footerLauncher.includes('minmax(0, 1fr) auto minmax(0, 1fr)') && archSpec.footerLauncher.includes('Chat launcher pill') && archSpec.footerLauncher.includes('aios-chat-launcher') && archSpec.footerLauncher.includes('The footer has no chat input') && archSpec.footerLauncher.includes('no footerDraft/footerImage/footerPrompt/footerStop state'), 'spec must document the slim footer + Chat launcher and the removed footer composer/state')
assert.ok(archSpec.browserCapture.includes('ChatBrowserApp') && archSpec.browserCapture.includes('attachedImage') && archSpec.browserCapture.includes("source 'browser'") && archSpec.browserCapture.includes('own ChatComposer') && archSpec.browserCapture.includes('browser.screenshotAttached') && archSpec.browserCapture.includes('browser.screenshotPrompt') && archSpec.browserCapture.includes('no shell/footer attachment state'), 'spec must document browser capture → pane attachment → Browser ChatComposer send')
assert.ok(archSpec.playerChat.includes("variant 'player'") && archSpec.playerChat.includes('no footer') && archSpec.playerChat.includes('never opens Open Chat') && archSpec.playerChat.includes('ensurePlayerChat') && archSpec.playerChat.includes("data-aiosn-player-composer='player'"), 'spec must document the player ChatSurface + in-panel ChatComposer and unchanged open/error/retry')
assert.ok(archSpec.voicePanel.includes("variant 'compact'") && archSpec.voicePanel.includes('NO composer') && archSpec.voicePanel.includes('voicePrompt') && archSpec.voicePanel.includes('stacks beside the voice panel'), 'spec must document the compact voice panel without composer and both-open stacking')
assert.ok(archSpec.sidecar.includes('same Desktop component') && archSpec.sidecar.includes('Open Chat overlay') && archSpec.sidecar.includes('container queries'), 'spec must document sidecar reuse of the overlay/launcher/containers')
assert.ok(archSpec.domIds.includes('aiosn-session-open-chat') && archSpec.domIds.includes('aiosn-session-chat-browser') && archSpec.domIds.includes('aiosn-session-chat-canvas') && archSpec.domIds.includes('aiosn-session-window-<winId>') && archSpec.domIds.includes('aiosn-voice-session') && archSpec.domIds.includes('unique SVG defs ids') && archSpec.domIds.includes('aios-chat-mic'), 'spec must document unique session select ids, unique OpenChatIcon defs ids and kept test hooks')
assert.ok(archSpec.closeReset.includes("resets openChatView to 'chat'") && archSpec.closeReset.includes('clear openChatSessionId') && archSpec.closeReset.includes('unmounted ChatSurface') && archSpec.closeReset.includes('no pending prompt/stop/attachment/session leaks') && archSpec.closeReset.includes('requireFrontDoor'), 'spec must document close/reset cleanup incl. overlay state and dropped composer state')
assert.ok(archSpec.docsPin.includes('ChatSurface.submitText') && archSpec.docsPin.includes('docs-pin system-reminder') && archSpec.docsPin.includes('open-chat overlay'), 'spec must keep the per-surface docs-pin fetch + submitText reminder')
// Open Chat chat input / overlay session controls and chatPane capture fields.
assert.ok(openChatSpec.chatInput.includes("reusable ChatComposer at the bottom of the overlay's Chat view") && openChatSpec.chatInput.includes("variant 'overlay'") && openChatSpec.chatInput.includes('aiosn-session-open-chat') && openChatSpec.chatInput.includes('hold-to-speak mic') && openChatSpec.chatInput.includes('There is no footer composer') && openChatSpec.chatInput.includes('other four views'), 'spec Open Chat must say the overlay ChatComposer is its chat input and the footer has none')
assert.ok(openChatSpec.sessionControls.includes('openChatSessionId') && openChatSpec.sessionControls.includes('controlled sessionId/onSessionChange') && openChatSpec.sessionControls.includes('Agents handoff selects') && openChatSpec.sessionControls.includes('New conversation calls startProfileSession()') && openChatSpec.sessionControls.includes('pinned game chats are fixed to the pinned session') && openChatSpec.sessionControls.includes('select disabled, New conversation hidden'), 'spec Open Chat must describe the controlled overlay session, Agents handoff, New conversation and pinned surfaces')
assert.ok(openChatSpec.container.docsPin.includes('ChatSurface.submitText prepends') && !openChatSpec.container.docsPin.includes('DesktopChatPane'), 'spec docsPin must reference ChatSurface.submitText')
assert.ok(spec.shellExperience.chatPane.browserScreenshot.attachment.includes('ChatBrowserApp') && spec.shellExperience.chatPane.browserScreenshot.attachment.includes("source 'browser'") && spec.shellExperience.chatPane.browserScreenshot.attachment.includes("Browser pane's own ChatComposer") && spec.shellExperience.chatPane.browserScreenshot.attachment.includes('browser.screenshotPrompt') && spec.shellExperience.chatPane.browserScreenshot.attachment.includes('No shell/footer attachment state'), 'spec browser capture must route to the Browser pane ChatComposer attachment')
assert.ok(spec.shellExperience.chatPane.imageAttachment.includes('reusable ChatComposer'), 'spec image attachment must reference the reusable ChatComposer')
assert.ok(spec.shellExperience.voiceControl.compactPanel.includes('hold-to-speak mic in the Open Chat overlay composer or a normal voice transcript restores it') && !spec.shellExperience.voiceControl.compactPanel.includes('typed footer message') && !spec.shellExperience.voiceControl.compactPanel.includes('footer hold-to-speak mic'), 'spec must describe restoring the voice panel from the overlay composer mic or a voice transcript only')
assert.ok(spec.shellExperience.voiceControl.sidePanel.includes("hold-to-speak mic in the Open Chat overlay's ChatComposer or a normal voice transcript opens a docked Voice chat panel") && spec.shellExperience.voiceControl.sidePanel.includes('Plain text in any ChatComposer never opens it') && spec.shellExperience.voiceControl.sidePanel.includes('ChatSurface compact variant') && spec.shellExperience.voiceControl.sidePanel.includes('no composer'), 'spec must say only the overlay composer mic or a voice transcript opens the Voice chat panel')
assert.ok(spec.shellExperience.voiceControl.commandRouter.includes('hold-to-speak mic') && spec.shellExperience.voiceControl.commandRouter.includes("'open chat', which opens the Open Chat side overlay") && spec.shellExperience.voiceControl.commandRouter.includes('There is no typed footer chat input any more') && spec.shellExperience.voiceControl.commandRouter.includes('submitText') && spec.shellExperience.voiceControl.commands.some((line) => line.includes('plain text in a ChatComposer goes to that surface')), 'spec voice command router must send plain composer text to the surface and voice text to the Voice panel')
// Reasoning tab: supervision is retained and the native-trajectory step reader is added.
const reasoningSpec = spec.shellExperience.chatPane.openChat.reasoning
assert.ok(reasoningSpec.includes('/project-office/agents') && reasoningSpec.includes('/project-office/control'), 'spec must keep the supervision snapshot and Pause/Steer control routes')
assert.ok(reasoningSpec.includes('Pause POSTs') && reasoningSpec.includes('Steer POSTs'), 'spec must keep the supervision Pause and Steer actions')
assert.ok(reasoningSpec.includes('Supervision') && reasoningSpec.includes('Thinking steps') && reasoningSpec.includes('Current thinking'), 'spec must name the two Reasoning-tab surfaces separately')
assert.ok(reasoningSpec.includes('trajectory') && reasoningSpec.includes('eventNodes') && reasoningSpec.includes('partial'), 'spec must describe the native trajectory step source (finalized nodes + live partial)')
assert.ok(reasoningSpec.includes('Summary') && reasoningSpec.includes('Preview') && reasoningSpec.includes('Raw'), 'spec must describe the per-step Summary | Preview | Raw block modes')
assert.ok(reasoningSpec.includes('Previous step') && reasoningSpec.includes('Next step'), 'spec must describe Back/Forward step navigation')
assert.ok(reasoningSpec.includes('ui-chat') && reasoningSpec.includes('transcriptView') && reasoningSpec.includes('configForms'), 'spec must document the native ui-chat work-details preference mapping')
for (const retired of ['/project-office/state', 'pm_session_historian', 'Stored reasoning', 'Analyze reasoning', 'Show all sessions', 'Summarize in chat']) {
  assert.ok(!reasoningSpec.includes(retired), 'spec must not keep retired reasoning tooling: ' + retired)
}
assert.ok(spec.shellExperience.chatPane.openChat.views.includes('container'), 'spec must list the Container view')
assert.equal(spec.shellExperience.chatPane.openChat.container.tab, 'Container')
assert.ok(spec.shellExperience.chatPane.openChat.container.hostRoute.includes('/api/aios-chat/container'))
assert.ok(spec.shellExperience.chatPane.openChat.container.storage.includes('aios_chat_container'))
assert.equal(spec.shellExperience.videoReviewer.appId, 'video-reviewer')
assert.ok(spec.shellExperience.videoReviewer.hostRoute.includes('/api/aios-video-reviewer'))
assert.ok(spec.shellExperience.videoReviewer.storage.includes('aios_video_reviews'))
assert.ok(spec.shellExperience.videoReviewer.agentTool.includes('save_review'))
assert.ok(spec.shellExperience.videoReviewer.hostRoute.includes('update_review'))
assert.ok(spec.shellExperience.videoReviewer.hostRoute.includes('delete_review'))
assert.ok(spec.shellExperience.videoReviewer.agentTool.includes('update_review'))
assert.ok(spec.shellExperience.videoReviewer.agentTool.includes('delete_review'))
assert.ok(spec.shellExperience.videoReviewer.storage.includes('desktop-agent'))
assert.ok(spec.shellExperience.videoReviewer.storage.includes('the MP4 file on disk is kept'))
assert.deepEqual(Array.from(spec.shellExperience.videoReviewer.reviewer.values), ['owner', 'desktop-agent'])
assert.equal(spec.shellExperience.videoReviewer.reviewer.agentTool, 'desktop-agent')
assert.equal(spec.shellExperience.videoReviewer.reviewer.ownerApp, 'owner')
assert.ok(spec.shellExperience.videoReviewer.watchdogLedger.includes('reviewer'))
assert.ok(spec.shellExperience.profileStart.workspace.includes('ensure_workspace'), 'spec must document the profile workspace action')
assert.ok(spec.shellExperience.profileStart.conversationScope.includes('sessionIds'), 'spec must scope desktop conversations by workspace session membership')
assert.ok(spec.shellExperience.profileStart.conversationScope.includes('has no workspaceId field'), 'spec must explain that SessionSummary has no workspaceId field')
assert.ok(spec.shellExperience.profileStart.nativeSidebar.includes('Ctrl+B'), 'spec must state that the native sidebar can still be reopened')
assert.ok(spec.shellExperience.profileStart.nativeSidebar.includes('not a security boundary'), 'spec must not present the collapsed sidebar as isolation')
assert.ok(spec.shellExperience.profileStart.isolationBoundary.includes('True separation'), 'spec must state the isolation boundary')
assert.ok(spec.shellExperience.onboarding.storage.includes('workspaceId'), 'profile storage must document the workspace id')
assert.ok(spec.shellExperience.profileStart.webProfiles.status.includes('local preview web surface implemented'), 'spec must document the implemented shared-account local web surface')
assert.ok(spec.shellExperience.profileStart.webProfiles.status.includes('separately hosted DSH web profile remains documented product direction, not implemented'), 'spec must keep the separate hosted web profile status distinct')
assert.equal(spec.shellExperience.profileStart.webProfiles.localPreview.implemented, true)
assert.deepEqual(Array.from(spec.shellExperience.profileStart.webProfiles.localPreview.excludedApps), ['chat-browser', 'video-reviewer', 'deliverables', 'watchdog'])
assert.ok(spec.shellExperience.profileStart.webProfiles.requirement.includes('Paid'), 'web profiles must document the Paid requirement')
assert.ok(spec.shellExperience.profileStart.webProfiles.limitations.some((line) => line.includes('Browser-hosted')), 'web profiles must document their browser-hosted limits')
assert.ok(spec.desktopAppRegistry.builtInIdsReserved.includes('profile'), 'profile must be a reserved built-in app id')
assert.ok(spec.shellExperience.builtInWindows.includes('profile'), 'profile must be a built-in window')
assert.ok(!spec.shellExperience.homeApps.includes('profile'), 'Profile is opened from the Menu, not the home tiles')
assert.deepEqual(Array.from(spec.shellExperience.onboarding.steps, (step) => step.id), ['intro', 'phone', 'otp', 'created', 'profile', 'welcome', 'requests'])
assert.ok(spec.shellExperience.onboarding.route.includes('/api/aios-profile'))
assert.ok(spec.shellExperience.onboarding.storage.includes('aios_profiles'))
assert.equal(spec.shellExperience.onboarding.preview.sms, true)
assert.equal(spec.shellExperience.onboarding.sms.provider, 'twilio-verify')
assert.ok(spec.shellExperience.onboarding.sms.route.includes('glaude-harness-signup'))
assert.ok(spec.shellExperience.onboarding.sms.start.includes('/api/verify/start'))
assert.ok(spec.shellExperience.onboarding.sms.check.includes('/api/verify/check'))
assert.ok(spec.shellExperience.onboarding.sms.note.includes('does not need a Cloudflare account'))
assert.equal(spec.shellExperience.onboarding.sms.mcpServer, 'identity')
assert.equal(spec.shellExperience.onboarding.sms.transport, 'identity-mcp')
assert.deepEqual(Array.from(spec.shellExperience.onboarding.sms.tools), ['identity_verify_start', 'identity_verify_check'])
assert.ok(spec.shellExperience.onboarding.sms.mcp.includes('mcp__identity__'))
assert.ok(spec.shellExperience.onboarding.preview.otp.includes('Identity MCP'))
assert.equal(spec.shellExperience.onboarding.preview.gateway, false)
assert.ok(spec.shellExperience.onboarding.preview.note.includes('not metered or enforced'))
assert.ok(spec.shellExperience.onboarding.preview.note.includes('Twilio Verify'))
assert.deepEqual(Array.from(spec.shellExperience.onboarding.steps[0].actions), ['Create Your Free Account', 'Login'])
assert.equal(spec.shellExperience.onboarding.steps[1].title, 'Enter a U.S. phone number')
assert.ok(spec.shellExperience.onboarding.steps[1].body.includes('by SMS'))
assert.equal(spec.shellExperience.onboarding.steps[2].title, 'Enter your verification code')
assert.ok(spec.shellExperience.onboarding.steps[2].body.includes('by SMS'))
assert.equal(spec.shellExperience.onboarding.steps[3].title, 'Congratulations, your account has been created.')
assert.deepEqual(Array.from(spec.shellExperience.onboarding.steps[4].fields), ['First name', 'Last name', 'Email'])
assert.equal(spec.shellExperience.onboarding.steps[4].action, 'Activate Profile And Login')
assert.ok(spec.shellExperience.onboarding.steps[5].body.includes('known as User 1'))
assert.deepEqual(Array.from(spec.shellExperience.onboarding.steps[6].actions), ['TRY OPEN CHAT', 'AI GUIDED TOUR', 'CREATE YOUR FIRST PROJECT'])
assert.ok(spec.shellExperience.onboarding.steps[6].pending.includes('intentionally not implemented yet'))
assert.ok(spec.shellExperience.onboarding.gateway.upstream.includes('Cloudflare AI Gateway'))
assert.ok(spec.shellExperience.onboarding.gateway.boundary.includes('cf-aig-metadata'))
assert.equal(spec.shellExperience.profileManager.appId, 'profile')
assert.ok(spec.shellExperience.profileManager.shows.some((line) => line.includes('free API key')))
assert.equal(spec.shellExperience.virtualDesktops.initialCount, 1)
assert.ok(spec.shellExperience.virtualDesktops.behavior.includes('labelled User 1'))
const appSchema = json('spec/desktop-app-manifest.schema.json')
const developerSchema = json('spec/developer-ui-action-manifest.schema.json')
const developerSamples = json('spec/developer-ui-action-manifests.sample.json')
const originalSpec = read('docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md')
const originalFullSpec = read('docs/reference/ai-os-ui-shell/AI_OS_SHELL_SPEC.md')
assert.equal(spec.specVersion, '1.0.0')
assert.equal(spec.bundle.name, pkg.name)
assert.equal(spec.desktopAppRegistry.service, 'aiosDesktopApps')
assert.equal(spec.grounding.host.version, '0.4.0-rc.1')
assert.equal(spec.uiDeliverables.version, '0.4.0-rc.1')
assert.equal(spec.nativeSurfaces.designSystem.tokenCount, 43)
assert.equal(spec.nativeSurfaces.designSystem.presets.length, 6)
assert.equal(appSchema.$schema, 'https://json-schema.org/draft/2020-12/schema')
const launchKinds = spec.desktopAppRegistry.descriptor.launch.kinds.map((entry) => entry.kind)
assert.deepEqual(launchKinds, ['panel', 'action', 'window', 'companion'])
assert.equal(appSchema.properties.launch.oneOf.length, 4)
assert.equal(developerSamples.length, 4)
assert.deepEqual(developerSamples.map((sample) => sample.id), [
  'aios.shell.admin-menu',
  'aios.shell.user-menu',
  'aios.notify.boost-consent',
  'aios.app.revenue-readiness',
])
for (const sample of developerSamples) {
  for (const required of developerSchema.required) assert.ok(required in sample, sample.id + ' missing ' + required)
  for (const key of Object.keys(sample)) assert.ok(key in developerSchema.properties, sample.id + ' unexpected ' + key)
}
assert.equal(spec.originalDeveloperSpec.status, 'preserved-verbatim')
assert.equal(spec.originalDeveloperSpec.specification, 'docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md')
assert.ok(!JSON.stringify(spec.grounding).includes('template/'), 'grounding sources must point at bundled reference files')
assert.ok(originalSpec.includes('# AI OS Desktop Menu, Window & Developer UI Actions Specification'))
assert.ok(originalSpec.includes('## 4. Reference Developer Manifest (JSON)'))
assert.ok(originalFullSpec.includes('# AI OS Desktop Menu, Window & Developer UI Actions Specification (v1.0)'))

// The supplied template files must have been copied into the packaged docs, not only referenced.
const copiedFromTemplate = [
  ['template/docs/AI_OS_UI_SHELL_DEVELOPER_SPEC.md', 'docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md'],
  ['template/shared/uiShellSpec.ts', 'docs/reference/ai-os-ui-shell/uiShellSpec.ts'],
  ['template/shared/uiShellTokens.ts', 'docs/reference/ai-os-ui-shell/uiShellTokens.ts'],
  ['template/shared/governanceTypes.ts', 'docs/reference/ai-os-ui-shell/governanceTypes.ts'],
  ['template/src/components/DeveloperLabSpecView.tsx', 'docs/reference/ai-os-ui-shell/DeveloperLabSpecView.tsx'],
  ['template/src/components/DesignSettingsOverlay.tsx', 'docs/reference/ai-os-ui-shell/DesignSettingsOverlay.tsx'],
  ['template/src/lib/themeEngine.ts', 'docs/reference/ai-os-ui-shell/themeEngine.ts'],
]
for (const [source, copied] of copiedFromTemplate) {
  if (exists(source)) assert.equal(read(copied), read(source), 'reference copy differs from original: ' + copied)
}
if (exists('template/shared/uiShellSpec.ts')) {
  const templateSpec = await import('../template/shared/uiShellSpec.ts')
  assert.equal(originalFullSpec, templateSpec.AI_OS_SHELL_SPEC_MARKDOWN.replace(/\r\n/g, '\n'))
  assert.deepEqual(developerSamples, JSON.parse(JSON.stringify(templateSpec.SAMPLE_DEVELOPER_MANIFESTS)))
}

const client = read('client.js')
new vm.Script(client, { filename: 'client.js' })
assert.ok(client.includes('const AI_OS_UI_SHELL_DEVELOPER_SPEC_MD = ' + JSON.stringify(originalSpec)))
assert.ok(client.includes('const AI_OS_SHELL_FULL_SPEC_MD = ' + JSON.stringify(originalFullSpec)))
assert.ok(client.includes('const DEVELOPER_UI_ACTION_SAMPLES = ' + JSON.stringify(developerSamples)))
assert.ok(client.includes("'api.tabDeveloperSpec': 'Developer Spec'"))
assert.ok(client.includes('function DeveloperSpecTab({ t })'))
assert.ok(client.includes("const [tab, setTab] = useState('spec')"))
assert.ok(client.includes("path: 'docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md'"))
assert.ok(client.includes("path: 'spec/developer-ui-action-manifests.sample.json'"))
const indexCode = read('index.js')
assert.match(indexCode, /export function apply\(ctx\) \{/)
assert.match(indexCode, /ctx\.inject\(\['webServer'\]/)

// Forbidden parallel systems: no shadow root, global theme rewrite, or arbitrary network clients.
for (const forbidden of [
  'attachShadow',
  'document.documentElement.classList',
  'XMLHttpRequest',
  'new WebSocket',
]) assert.ok(!client.includes(forbidden), 'forbidden implementation detail: ' + forbidden)

// In-desktop data and browsing stay scoped to their own windows.
assert.match(client, /h\('iframe', \{[\s\S]*?className: 'aiosn-browser-frame'/)
assert.match(client, /sandbox: 'allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox'/)
assert.ok(client.includes("fetch('/project-office/state'"))
assert.ok(client.includes("fetch('/token-monitor/usage?period='"))
assert.ok(client.includes("'app.chat-browser.title': 'Browser'"))
assert.ok(client.includes("'app.chat-canvas.title': 'Canvas'"))
assert.ok(client.includes("'userMenu.chatBrowser': 'Browser'"))
assert.ok(client.includes("'userMenu.chatCanvas': 'Canvas'"))
assert.ok(client.includes("'app.open-chat.title': 'Open Chat'"), 'Open Chat app title must be registered')
assert.ok(client.includes("'app.open-chat.desc':"), 'Open Chat app needs a description')
assert.ok(client.includes("'userMenu.openChat': 'Open Chat'"), 'Open Chat must be listed in the apps menu')
assert.ok(client.includes("id: 'open-chat'"), 'Open Chat must be a built-in desktop app')
assert.ok(client.includes('icon: OpenChatIcon'), 'the open-chat app entry must set its custom App icon')
assert.ok(client.includes('function OpenChatIcon({ size })'), 'Open Chat must define its custom icon component')
assert.ok(client.includes('let openChatIconSeq = 0') && client.includes("const uidRef = useRef(0)") && client.includes("const iconId = 'aios-openchat-icon-' + uidRef.current"), 'Open Chat icon must generate unique SVG defs ids per instance')
assert.ok(client.includes("id: iconId + '-gradient'") && client.includes("id: iconId + '-sheen'") && client.includes("id: iconId + '-shade'") && client.includes("id: iconId + '-clip'"), 'Open Chat icon must define its gradient/sheen/shade/clip defs with unique ids')
assert.ok(!client.includes("id: 'aios-openchat-icon-gradient'") && !client.includes("id: 'aios-openchat-icon-clip'"), 'fixed Open Chat icon ids must be gone (multiple instances would collide)')
assert.ok(client.includes("viewBox: '0 0 54 54', width: edge, height: edge"), 'Open Chat icon must scale from a 54px badge')
assert.ok(client.includes("aria-label': 'Open Chat'"), 'Open Chat icon must name the app')
assert.ok(client.includes('.aiosn-window-title-icon svg { display: block; border-radius: 6px; }'), 'the custom icon must align in the window title bar')
// Open Chat is the full-height side overlay (not a window): brand header + pills live in the overlay.
assert.ok(!client.includes('is-open-chat'), 'the old Open Chat window (.is-open-chat) classes and CSS must be gone: Open Chat is the overlay')
assert.ok(!client.includes('aiosn-open-chat-app'), 'the old in-window Open Chat app wrapper must be gone')
assert.ok(!client.includes('OpenChatApp'), 'the old OpenChatApp window component must be gone (OpenChatOverlay replaces it)')
const fnSlice = (name) => {
  const marker = '    function ' + name + '('
  const start = client.indexOf(marker)
  if (start < 0) return ''
  const ends = [client.indexOf('\n    function ', start + marker.length), client.indexOf('\n    // ──', start + marker.length)].filter((pos) => pos > 0)
  const next = ends.length > 0 ? Math.min(...ends) : -1
  return client.slice(start, next > 0 ? next : client.length)
}
const overlaySrc = fnSlice('OpenChatOverlay')
assert.ok(overlaySrc.length > 0, 'OpenChatOverlay source must be locatable')
assert.ok(overlaySrc.includes("className: 'aiosn-chat-overlay ' + (dockedLeft ? 'is-left' : 'is-right')") && overlaySrc.includes("'data-testid': 'aios-chat-overlay'") && overlaySrc.includes("'data-aiosn-chat-overlay': dockedLeft ? 'left' : 'right'") && overlaySrc.includes("role: 'complementary'"), 'OpenChatOverlay must render the left/right full-height overlay aside')
assert.ok(overlaySrc.includes('h(OpenChatIcon, { size: 24 })') && overlaySrc.includes("t('app.open-chat.title')") && overlaySrc.includes("className: 'aiosn-chat-overlay-icon'"), 'overlay header must carry the OpenChatIcon badge + Open Chat title')
assert.ok(overlaySrc.includes("className: 'aiosn-chat-overlay-head'") && overlaySrc.includes("className: 'aiosn-chat-overlay-title'") && overlaySrc.includes("className: 'aiosn-chat-overlay-bar'"), 'overlay must have its brand header bar')
assert.ok(overlaySrc.includes("'data-testid': 'aios-chat-overlay-side-toggle'") && overlaySrc.includes('dockedLeft ? t(\'chat.dockRight\') : t(\'chat.dockLeft\')') && overlaySrc.includes('onToggleSide') && overlaySrc.includes('onClick: () => { if (typeof onToggleSide === \'function\') onToggleSide() }'), 'overlay header must have the dock-side toggle (left/right)')
assert.ok(overlaySrc.includes("'data-testid': 'aios-chat-overlay-close'") && overlaySrc.includes("t('chat.overlayClose')") && overlaySrc.includes("h(WinGlyph, { kind: 'close' })") && overlaySrc.includes('onClick: () => { if (typeof onClose === \'function\') onClose() }'), 'overlay header must have the close button')
const overlayTitlePos = overlaySrc.indexOf("className: 'aiosn-chat-overlay-title'")
const overlayPillsPos = overlaySrc.indexOf("className: 'aiosn-openchat-options'")
const overlayControlsPos = overlaySrc.indexOf("className: 'aiosn-chat-overlay-controls'")
assert.ok(overlayTitlePos > 0 && overlayPillsPos > overlayTitlePos && overlayControlsPos > overlayTitlePos, 'overlay header carries title + controls, then the pills row')
assert.ok(overlaySrc.includes("h('div', { className: 'aiosn-openchat-options', 'data-aiosn-openchat-options': 'pill' },"), 'overlay pills container must be marked as the pill menu')
assert.ok(overlaySrc.includes("h('div', { className: 'aiosn-chat-tabs', role: 'tablist', 'aria-label': t('openChat.tabs') },"), 'overlay pill menu must keep role=tablist and its aria-label')
assert.ok(overlaySrc.includes("role: 'tab',") && overlaySrc.includes("'aria-selected': view === tab.id ? 'true' : 'false'") && overlaySrc.includes("className: 'aiosn-chat-tab' + (view === tab.id ? ' is-active' : '')") && overlaySrc.includes("onClick: () => { if (typeof onViewChange === 'function') onViewChange(tab.id) }") && overlaySrc.includes("'data-aiosn-openchat-tab': tab.id"), 'overlay pills must keep role=tab/aria-selected and switch the lifted view through onViewChange')
assert.ok(overlaySrc.includes('OPEN_CHAT_TABS.map((tab) => h(\'button\', {'), 'overlay must render the five views from OPEN_CHAT_TABS')
assert.ok(overlaySrc.includes("className: 'aiosn-chat-overlay-body'") && overlaySrc.includes("h(ChatSurface, {") && overlaySrc.includes("t, sessions, variant: 'open-chat', surfaceKey: 'open-chat', insights: true,") && overlaySrc.includes('getConversation, onOpenApp, sessionScope, onNewSession,') && overlaySrc.includes('view, onViewChange, sessionId, onSessionChange,') && overlaySrc.includes('micControls,'), 'overlay body must render the reusable ChatSurface (open-chat variant, insights, controlled view/session, micControls)')
assert.ok(!overlaySrc.includes("h('form'") && !overlaySrc.includes('h(ChatComposer, {') && !overlaySrc.includes('textarea'), 'OpenChatOverlay must not hand-build a composer/textarea; ChatSurface renders it')
// Overlay CSS: full-height docked left/right, brand header, pill row, content insets for both sides, both-open stacking, narrow/sidecar widths.
const overlayCssStart = client.indexOf('.aiosn-root {\n  --aiosn-voice-w: 390px;')
const overlayCssEnd = client.indexOf('.aiosn-player-stage {', overlayCssStart)
assert.ok(overlayCssStart > 0 && overlayCssEnd > overlayCssStart, 'overlay CSS must be locatable')
const overlayCss = client.slice(overlayCssStart, overlayCssEnd)
assert.ok(overlayCss.includes('position: absolute; top: 0; bottom: 0; z-index: 8500;') && overlayCss.includes('width: var(--aiosn-chat-overlay-w, clamp(360px, 36vw, 480px)); max-width: 100%; min-width: 0;'), 'overlay must be absolutely docked full-height with clamp(360px, 36vw, 480px) width')
assert.ok(overlayCss.includes('.aiosn-chat-overlay.is-right {\n  right: 0; border-left: 1px solid var(--aios-border-strong);') && overlayCss.includes('.aiosn-chat-overlay.is-left {\n  left: 0; border-right: 1px solid var(--aios-border-strong);'), 'overlay must support both sides (left/right dock + borders/shadows)')
assert.ok(overlayCss.includes("--aiosn-voice-w: 390px;") && overlayCss.includes("--aiosn-chat-overlay-w: clamp(360px, 36vw, 480px);") && overlayCss.includes('--aiosn-inset-left: calc(var(--aiosn-voice-inset) + var(--aiosn-overlay-inset-left));') && overlayCss.includes('--aiosn-inset-right: var(--aiosn-overlay-inset-right);'), 'root variables must derive content insets from the voice panel + overlay side')
assert.ok(overlayCss.includes(".aiosn-root[data-aiosn-voice-panel='open'] { --aiosn-voice-inset: var(--aiosn-voice-w); }") && overlayCss.includes(".aiosn-root[data-aiosn-chat-overlay='left'] { --aiosn-overlay-inset-left: var(--aiosn-chat-overlay-w); }") && overlayCss.includes(".aiosn-root[data-aiosn-chat-overlay='right'] { --aiosn-overlay-inset-right: var(--aiosn-chat-overlay-w); }"), 'root data attributes must drive left/right content insets')
assert.ok(overlayCss.includes('.aiosn-root[data-aiosn-chat-overlay-stacked=\'true\'] .aiosn-chat-overlay.is-left {\n  left: var(--aiosn-voice-inset, 0px);'), 'a left-docked overlay must stack beside the left Voice panel')
assert.ok(overlayCss.includes('.aiosn-chat-overlay-head {') && overlayCss.includes('flex-direction: column') && overlayCss.includes('radial-gradient(130% 190% at 0% 0%, color-mix(in srgb, var(--aios-accent, #10b981) 48%, transparent), transparent 62%)') && overlayCss.includes('linear-gradient(104deg, #0a3a3c 0%, #0c5754 36%, #15336d 74%, #2a2f88 100%)'), 'overlay brand header must keep the accent-tinted teal-to-indigo gradient')
assert.ok(overlayCss.includes('font-family: var(--aios-font-display); font-size: 15.5px; font-weight: 690; letter-spacing: -0.01em;') && overlayCss.includes('.aiosn-chat-overlay-head .aiosn-winbtn {') && overlayCss.includes('width: 32px; height: 32px; border-radius: 999px; padding: 0;') && overlayCss.includes('background: transparent; border: 0; color: #f2fffd;'), 'overlay header title/controls must keep the display-font + ghost circular button treatment')
assert.ok(overlayCss.includes('.aiosn-chat-overlay-head .aiosn-chat-tabs {') && overlayCss.includes('padding: 3px; border-radius: 999px;') && overlayCss.includes('background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.22);') && overlayCss.includes('overflow-x: auto; overflow-y: hidden; scrollbar-width: none;'), 'overlay pills must sit in one rounded pill container with hidden horizontal scroll')
assert.ok(overlayCss.includes('.aiosn-chat-overlay-head .aiosn-chat-tab {') && overlayCss.includes('color: rgba(246, 255, 253, 0.82)') && overlayCss.includes('.aiosn-chat-overlay-head .aiosn-chat-tab.is-active {') && overlayCss.includes('linear-gradient(135deg, color-mix(in srgb, var(--aios-accent) 80%, #ffffff) 0%, var(--aios-accent) 48%, color-mix(in srgb, var(--aios-accent) 72%, #0f766e) 100%)'), 'overlay pills must be light-on-gradient with an accent-gradient active pill')
assert.ok(overlayCss.includes('.aiosn-chat-overlay-head .aiosn-chat-tab:focus-visible {') && overlayCss.includes('box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px color-mix(in srgb, var(--aios-accent, #10b981) 70%, transparent);'), 'overlay pills need a white + accent focus-visible ring')
assert.ok(overlayCss.includes('@media (max-width: 900px) {\n  .aiosn-root { --aiosn-voice-w: min(340px, 100%); }') && overlayCss.includes('@media (max-width: 640px) {\n  .aiosn-root { --aiosn-chat-overlay-w: min(100%, 380px); }') && overlayCss.includes('@container (max-width: 900px) {\n  .aiosn-sidecar-desktop .aiosn-root { --aiosn-chat-overlay-w: min(56%, 380px);') && overlayCss.includes('@container (max-width: 560px) {\n  .aiosn-sidecar-desktop .aiosn-root { --aiosn-chat-overlay-w: min(88%, 360px); }'), 'overlay widths must narrow at <=900/<=640 and inside the sidecar container')
assert.ok(client.includes('.aiosn-window.is-maximized {\n  left: var(--aiosn-inset-left, 0px) !important;\n  right: var(--aiosn-inset-right, 0px) !important;\n}'), 'maximized windows must follow both content insets')
assert.ok(client.includes('.aiosn-icons { left: calc(18px + var(--aiosn-inset-left, 0px)); }'), 'home icons must shift right for the left inset')
assert.ok(client.includes('.aiosn-orb-home {\n  left: calc(50% + (var(--aiosn-inset-left, 0px) - var(--aiosn-inset-right, 0px)) / 2);\n  width: min(520px, calc(100% - 280px - var(--aiosn-inset-left, 0px) - var(--aiosn-inset-right, 0px)));\n}'), 'the orb must re-center in the remaining content area')
assert.ok(client.includes('.aiosn-root .aiosn-overview { left: var(--aiosn-inset-left, 0px); right: var(--aiosn-inset-right, 0px); }'), 'the desktop/agents overview must follow the insets')
assert.ok(client.includes(".aiosn-root[data-aiosn-chat-overlay='left'] .aiosn-voice-restore { left: calc(10px + var(--aiosn-chat-overlay-w)); }"), 'the minimized-voice restore bubble must clear a left-docked overlay')
assert.ok(client.includes('.aiosn-chat-overlay-body > .aiosn-chat-pane {\n  flex: 1 1 auto; min-height: 0; width: 100%; border: 0; border-radius: 0;\n  background: var(--aios-surface-shell);\n}'), 'the overlay ChatSurface pane must fill the overlay body')
assert.ok(client.includes('.aiosn-chat-overlay-body .aiosn-chat-pane.is-overlay .aiosn-composer-card {\n  flex: 0 0 auto; width: auto; margin: 0 10px 10px;'), 'the overlay ChatComposer must be pinned at the bottom of the overlay')
assert.ok(client.includes("'data-aiosn-chat-overlay': chatOverlayVisible ? chatOverlaySide : 'closed'") && client.includes("'data-aiosn-chat-overlay-stacked': chatOverlayStacked ? 'true' : 'false'"), 'root must expose the overlay side + stacked data attributes')
assert.ok(client.includes('const chatOverlayVisible = chatOverlayOpen && workMode === \'developer\'') && client.includes("const chatOverlayStacked = chatOverlayVisible && chatOverlaySide === 'left' && voicePanelVisible"), 'overlay visibility/stacking must be derived in Desktop')
assert.equal(client.split("'data-aiosn-openchat-options'").length - 1, 1, 'exactly one options menu (in the overlay brand header) may exist')
assert.ok(!client.includes('aiosn-chat-tabbar') && !client.includes('aiosn-chat-tab-info') && !client.includes('aiosn-chat-tab-counts'), 'the old in-pane tabbar/count pill must be gone')
// Lifted view + reusable chat architecture: ONE ChatSurface / ChatThread / ChatComposer at every spot.
assert.ok(client.includes("const [openChatView, setOpenChatView] = useState('chat')"), 'Desktop must own the Open Chat view state')
assert.ok(client.includes("const [chatOverlayOpen, setChatOverlayOpen] = useState(false)") && client.includes("const [chatOverlaySide, setChatOverlaySide] = useState(() => readChatOverlaySide())") && client.includes("const [openChatSessionId, setOpenChatSessionId] = useState('')"), 'Desktop must own the overlay open state, persisted dock side and overlay session')
assert.ok(client.includes('    function ChatComposer(') && client.includes('    function ChatThread(') && client.includes('    function ChatSurface(') && client.includes('    function OpenChatOverlay('), 'the reusable ChatComposer, ChatThread, ChatSurface and OpenChatOverlay components must exist')
assert.ok(!client.includes('DesktopChatPane'), 'the old hand-built DesktopChatPane must be gone')
const chatComposerSrc = fnSlice('ChatComposer')
const chatThreadSrc = fnSlice('ChatThread')
const chatSurfaceSrc = fnSlice('ChatSurface')
const chatBrowserAppSrc = fnSlice('ChatBrowserApp')
const chatCanvasAppSrc = fnSlice('ChatCanvasApp')
assert.ok(chatComposerSrc.length > 0 && chatThreadSrc.length > 0 && chatSurfaceSrc.length > 0 && overlaySrc.length > 0 && chatBrowserAppSrc.length > 0 && chatCanvasAppSrc.length > 0, 'component and call-site sources must be locatable')
// ChatThread: the ONLY transcript renderer.
assert.equal(client.split("className: 'aiosn-chat-messages'").length - 1, 1, 'exactly one .aiosn-chat-messages renderer may exist')
assert.ok(chatThreadSrc.includes("h('div', { className: 'aiosn-chat-messages', ref: listRef, role: 'log', 'aria-live': 'polite' },"), 'ChatThread must render the one transcript container')
const chatThreadStart = client.indexOf('    function ChatThread(')
const chatRowPositions = [...client.matchAll(/className: 'aiosn-chat-row is-/g)].map((match) => match.index)
assert.equal(chatRowPositions.length, 3, 'exactly three chat-row renders may exist (normal, compact and running rows)')
assert.ok(chatRowPositions.every((pos) => pos > chatThreadStart && pos < chatThreadStart + chatThreadSrc.length), 'all .aiosn-chat-row markup must live inside ChatThread')
assert.ok(chatThreadSrc.includes('h(FormattedChatText, { text: message.text })') && chatThreadSrc.includes("className: 'aiosn-chat-empty'") && chatThreadSrc.includes("className: 'aiosn-chat-bubble is-pending'") && chatThreadSrc.includes("className: 'aiosn-status is-error', role: 'alert'") && chatThreadSrc.includes('decisionCards') && chatThreadSrc.includes('decisionStrip') && chatThreadSrc.includes("className: 'aiosn-voice-stage'") && chatThreadSrc.includes("t(hostScoped ? hostEmptyKey : 'chat.noProfileSession')") && chatThreadSrc.includes("'chat.profileWorkspacePending'") && chatThreadSrc.includes("t('chat.newConversation')"), 'ChatThread must own rows/empty/connecting/running/error/decision/voice-empty states')
assert.ok(!chatThreadSrc.includes('ChatComposer') && !chatThreadSrc.includes('footerPrompt') && !chatThreadSrc.includes('voicePrompt'), 'ChatThread must be a pure transcript renderer (no composer or handoffs)')
assert.ok(chatThreadSrc.includes('!compact && decisionCards'), 'full ChatThread must render decision cards, not only the compact branch or waiting strip')
// ChatComposer: the ONE composer card (overlay + split + player variants).
assert.equal(client.split("className: 'aiosn-composer-card").length - 1, 1, 'the composer card class may only be rendered by ChatComposer')
assert.ok(chatComposerSrc.includes("const variantClass = isPlayer ? ' aiosn-player-composer-card' : isOverlay ? ' aiosn-overlay-composer-card' : ' aiosn-split-composer-card'") && chatComposerSrc.includes("className: 'aiosn-composer-card' + variantClass"), 'ChatComposer must render the one composer card with overlay/split/player variants')
assert.ok(chatComposerSrc.includes("h('form', Object.assign({") && chatComposerSrc.includes("onSubmit: (event) => { event.preventDefault(); void onSend(event) },") && chatComposerSrc.includes("if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void onSend() }"), 'ChatComposer must own the form submit and Enter/Shift+Enter handling')
for (const piece of ["'data-aiosn-composer': 'card'", "'data-aiosn-composer-variant': variant", "variantAttrs", "? { 'data-aiosn-player-composer': 'player' }", "? { 'data-aiosn-overlay-composer': 'overlay' }", ": { 'data-aiosn-split-composer': 'split' }", "'data-aiosn-composer-input': variant", "'data-aiosn-player-input': isPlayer ? 'true' : undefined", "onPickImage && h('input', { ref: fileRef, type: 'file', accept: 'image/*', hidden: true, onChange: onPickImage }),", "className: 'aiosn-composer-circle aiosn-chat-attach'", "'data-aiosn-chat-attach': variant", "h('span', { className: 'aiosn-composer-session' },", "id: sessionId, className: 'aiosn-select', 'aria-label': t('chat.session'),", "'data-aiosn-session-select': variant", "showMic && h('button', {", "running && h('button', {", "'aiosn-composer-send aiosn-chat-send'", "'data-testid': 'aios-chat-mic'", "'data-aiosn-chat-mic': variant", "'data-aiosn-chat-stop': variant", "isBrowserCapture = Boolean(attachment && attachment.source === 'browser')", "t('browser.screenshotAttached')", "t('browser.removeScreenshot')", "t('chat.attachedImage')", "t('chat.removeImage')", "t('chat.placeholder')", "t('chat.sending')", "t('chat.send')"]) {
  assert.ok(chatComposerSrc.includes(piece), 'ChatComposer must own: ' + piece)
}
assert.ok(chatComposerSrc.includes('const isOverlay = variant === \'overlay\'') && chatComposerSrc.includes('const isPlayer = variant === \'player\'') && chatComposerSrc.includes("const inputMax = isOverlay ? 132 : 120") && chatComposerSrc.includes("input.style.height = 'auto'") && chatComposerSrc.includes('inputMax'), 'ChatComposer must own the textarea auto-grow (overlay 132px / split+player 120px)')
assert.ok(chatComposerSrc.includes("const sendLabel = sending ? t('chat.sending') : t('chat.send')") && chatComposerSrc.includes("'aria-busy': sending ? 'true' : 'false',") && chatComposerSrc.includes('disabled: sendDisabled || sending,') && chatComposerSrc.includes("h('circle', { cx: 8, cy: 8, r: 5.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeDasharray: '20 15' })"), 'ChatComposer must own the busy spinner/aria-busy and disabled Send state')
assert.ok(chatComposerSrc.includes("className: 'aiosn-composer-circle is-stop aiosn-chat-stop'") && chatComposerSrc.includes("'data-aiosn-chat-stop': variant") && chatComposerSrc.includes("onClick: () => { if (typeof onStop === 'function') void onStop() },"), 'ChatComposer must own the running Stop control')
assert.ok(!client.includes("h('form', { className: 'aiosn-composer-card") && !client.includes("h('form', { className: 'aiosn-composer-card'"), 'no hand-built composer form may exist outside ChatComposer')
assert.equal(client.split('h(ChatComposer, {').length - 1, 1, 'exactly one ChatComposer render site: ChatSurface owns the composer for every container')
assert.equal(chatSurfaceSrc.split('h(ChatComposer, {').length - 1, 1, 'ChatSurface renders the one ChatComposer instance')
assert.ok(!chatSurfaceSrc.includes('player && h(ChatComposer') && chatSurfaceSrc.includes('h(ChatComposer, {\n            t, variant: composerVariant,'), 'ChatSurface must render ChatComposer for non-compact surfaces (overlay/split/player), not only Player')
assert.equal(client.split('h(ChatSurface').length - 1, 6, 'six ChatSurface render sites: OpenChatOverlay, ChatBrowserApp, ChatCanvasApp, content-split, player and voice compact')
assert.equal(client.split('h(ChatThread').length - 1, 2, 'ChatThread is rendered only by ChatSurface (compact + normal)')
assert.ok(!client.includes('h(DesktopChatPane'), 'no DesktopChatPane call sites remain')
assert.ok(!client.includes('aiosn-chat-composer') && !client.includes('aiosn-chat-sessionbar') && !client.includes("id: 'aiosn-chat-session'"), 'the old pane composer wrapper/CSS, session bar and duplicate aiosn-chat-session ids must be gone')
// ChatSurface: variants, controlled view/session, per-surface composer, attachment + send/stop.
assert.ok(chatSurfaceSrc.includes("const compact = variant === 'compact'") && chatSurfaceSrc.includes("const player = variant === 'player'") && chatSurfaceSrc.includes("const overlay = variant === 'open-chat'") && chatSurfaceSrc.includes("className: 'aiosn-chat-pane' + (compact ? ' is-compact' : '') + (player ? ' is-player' : '') + (overlay ? ' is-overlay' : '')"), 'ChatSurface must derive compact/player/overlay variants and render one chat pane section')
assert.ok(chatSurfaceSrc.includes("const controlledViewActive = typeof controlledView === 'string' && OPEN_CHAT_TABS.some((tab) => tab.id === controlledView) && typeof onViewChange === 'function'") && chatSurfaceSrc.includes('const view = controlledViewActive ? controlledView : localView') && chatSurfaceSrc.includes('const setView = controlledViewActive ? onViewChange : setLocalView'), 'ChatSurface must use the controlled view for the Open Chat overlay')
assert.ok(chatSurfaceSrc.includes("const [localSessionId, setLocalSessionId] = useState(() => {") && chatSurfaceSrc.includes("const sessionControlled = typeof onSessionChange === 'function'") && chatSurfaceSrc.includes("const sessionId = sessionControlled ? (typeof controlledSessionId === 'string' ? controlledSessionId : '') : localSessionId") && chatSurfaceSrc.includes('const setSessionId = sessionControlled ? onSessionChange : setLocalSessionId'), 'ChatSurface must use a controlled session when provided (overlay) and local state otherwise')
assert.ok(chatSurfaceSrc.includes("sessions.retain(sessionId, { source: 'gateway', connection: true, facets: { conversation: true } })"), 'ChatSurface owns session binding/retain')
assert.ok(chatSurfaceSrc.includes("const trajectoryState = useConversationTarget(getConversation, conversationBinding, 'trajectory'") && chatSurfaceSrc.includes("!compact && insights && view === 'trajectory' && h(TrajectoryPanel") && chatSurfaceSrc.includes("!compact && insights && view === 'statistics' && h(StatisticsPanel") && chatSurfaceSrc.includes("!compact && insights && view === 'reasoning' && h(ReasoningPanel") && chatSurfaceSrc.includes("!compact && insights && view === 'container' && h(ContainerPanel") && chatSurfaceSrc.includes("binding: conversationBinding, getConversation, running,"), 'ChatSurface must own the Open Chat insights panels and pass the retained binding to Reasoning')
assert.ok(chatSurfaceSrc.includes("compact && h('header', { className: 'aiosn-pane-head is-compact' },") && chatSurfaceSrc.includes('selectNode,') && chatSurfaceSrc.includes('onAssistantReply && h(\'button\'') && chatSurfaceSrc.includes('windowControls,'), 'ChatSurface compact variant must keep the slim voice header (session select + Mute/Speak/minimize/close) without a New conversation chip')
assert.ok(chatSurfaceSrc.includes("!compact && (!insights || view === 'chat') && h(React.Fragment, null,") && chatSurfaceSrc.includes('h(ChatThread, Object.assign({}, threadProps, { compact: false })),'), 'ChatSurface normal/chat view must render ChatThread followed by its ChatComposer')
assert.ok(chatSurfaceSrc.includes("const composerVariant = player ? 'player' : overlay ? 'overlay' : 'split'") && chatSurfaceSrc.includes("const composerSelectId = surfaceKey ? 'aiosn-session-' + String(surfaceKey).replace(/[^a-zA-Z0-9_-]+/g, '-') : ''") && chatSurfaceSrc.includes("const voiceMic = micControls && typeof micControls === 'object' ? micControls : null"), 'ChatSurface must derive the composer variant, unique per-surface select id and overlay mic handlers')
assert.ok(chatSurfaceSrc.includes("t, variant: composerVariant,") && chatSurfaceSrc.includes('draft, onDraftChange: setDraft, onSend: send,') && chatSurfaceSrc.includes('inputRef: composerInputRef, fileRef: composerFileRef, onPickImage: pickComposerImage,') && chatSurfaceSrc.includes('attachment: pendingImage, onRemoveImage: removeComposerImage,') && chatSurfaceSrc.includes("sessionId: player ? '' : composerSelectId,") && chatSurfaceSrc.includes('sessionOptions: options.map((row) => ({ id: row.id, label: labelForSession(row) })),') && chatSurfaceSrc.includes('sessionValue: sessionId, sessionDisabled: Boolean(pinnedSessionId),') && chatSurfaceSrc.includes('onSessionChange: (nextId) => setSessionId(nextId),'), 'ChatSurface must wire its ChatComposer to its own draft/image/session select (pinned disables the select)')
assert.ok(chatSurfaceSrc.includes('showMic: player ? (showMic && Boolean(sessionId)) : Boolean(voiceMic),') && chatSurfaceSrc.includes('onMicDown: !player && voiceMic ? voiceMic.onDown : undefined,') && chatSurfaceSrc.includes('onMicUp: !player && voiceMic ? voiceMic.onUp : undefined,') && chatSurfaceSrc.includes('running, onStop: stop,') && chatSurfaceSrc.includes('sending: false, sendDisabled: (!draft.trim() && !pendingImage) || !sessionId,'), 'ChatSurface must wire mic (overlay hold-to-speak / player dictation), running Stop and Send disabled state')
assert.ok(chatSurfaceSrc.includes("const pendingImage = attachedImage && typeof attachedImage.data === 'string' && attachedImage.data") && chatSurfaceSrc.includes('? attachedImage') && chatSurfaceSrc.includes(': (composerImage && typeof composerImage.data === \'string\' && composerImage.data ? composerImage : null)') && chatSurfaceSrc.includes('const image = pendingImage') && chatSurfaceSrc.includes('const outcome = await submitText(text || t(\'browser.screenshotPrompt\'), image)') && chatSurfaceSrc.includes('if (image && attachedImage && image === attachedImage) {') && chatSurfaceSrc.includes('if (typeof onAttachedImageConsumed === \'function\') onAttachedImageConsumed()'), 'ChatSurface send must submit the pending image (local attach or Browser attachedImage) + text/image-only default through submitText and consume it on success')
assert.ok(chatSurfaceSrc.includes('const removeComposerImage = () => {') && chatSurfaceSrc.includes('if (attachedImage) {') && chatSurfaceSrc.includes('if (typeof onAttachedImageConsumed === \'function\') onAttachedImageConsumed()') && chatSurfaceSrc.includes('if (composerImage) setComposerImage(null)'), 'Remove must clear the Browser attachedImage or the local composer image')
assert.ok(!chatSurfaceSrc.includes('footerPrompt') && !chatSurfaceSrc.includes('footerStop') && !chatSurfaceSrc.includes('lastFooterPromptRef') && !chatSurfaceSrc.includes('lastFooterStopRef') && !chatSurfaceSrc.includes('onFooterPromptConsumed') && !chatSurfaceSrc.includes('onFooterStopConsumed'), 'ChatSurface must have no footerPrompt/footerStop handoff or consumption effect')
assert.ok(chatSurfaceSrc.includes('void submitText(VOICE_MODE_PREFIX + voicePrompt.text)') && chatSurfaceSrc.includes('voiceTurnRef.current = { pending: true, baselineId }'), 'the voicePrompt (mic) path must keep VOICE_MODE_PREFIX and the spoken-reply turn')
assert.ok(chatSurfaceSrc.includes("const scopeKey = Array.isArray(sessionScope)") && chatSurfaceSrc.includes('}, [sessions, scopeKey, scoped])') && chatSurfaceSrc.includes('}, [scopeKey, sessions, initialSessionId, sessionId])'), 'ChatSurface must key scope effects on stable scope CONTENTS so fresh scope objects do not loop/re-subscribe')
assert.ok(chatSurfaceSrc.includes('const preferred = scopeInitialSessionId && options.some((row) => row.id === scopeInitialSessionId) ? options.find((row) => row.id === scopeInitialSessionId) : null'), 'ChatSurface must prefer the scoped main-view session when no session is selected')
// Per-spot call sites.
assert.ok(overlaySrc.includes("h(ChatSurface, {\n            t, sessions, variant: 'open-chat', surfaceKey: 'open-chat', insights: true,\n            getConversation, onOpenApp, sessionScope, onNewSession,\n            view, onViewChange, sessionId, onSessionChange,\n            micControls,\n          }),"), 'OpenChatOverlay must render ChatSurface open-chat (controlled view/session + overlay mic controls)')
assert.ok(chatBrowserAppSrc.includes("h(ChatSurface, {\n          t, sessions, variant: 'split', surfaceKey: 'chat-browser', sessionScope, onNewSession,\n          attachedImage, onAttachedImageConsumed: () => setAttachedImage(null),\n        }),"), 'ChatBrowserApp must render ChatSurface split with its own attachedImage')
assert.ok(chatBrowserAppSrc.includes('const [attachedImage, setAttachedImage] = useState(null)') && chatBrowserAppSrc.includes("setAttachedImage(Object.assign({}, attachment, { source: 'browser' }))") && !chatBrowserAppSrc.includes('onAttachImage'), 'Browser capture must become the Browser pane attachedImage (source browser), not a shell/footer handoff')
assert.ok(chatBrowserAppSrc.includes("h('form', { className: 'aiosn-browser-bar', noValidate: true, onSubmit: go },") && chatBrowserAppSrc.includes('captureScreenshot'), 'ChatBrowserApp must keep its browser bar + screenshot trigger')
assert.ok(chatCanvasAppSrc.includes("h(ChatSurface, { t, sessions, variant: 'split', surfaceKey: 'chat-canvas', sessionScope, onNewSession }),") && chatCanvasAppSrc.includes("className: 'aiosn-textarea aiosn-canvas-editor'") && !chatCanvasAppSrc.includes("h(ChatComposer"), 'ChatCanvasApp must render ChatSurface split (own composer via ChatSurface) and keep its canvas editor textarea')
const renderWindowContentStart = client.indexOf('      const renderWindowContent = (id) => {')
const renderWindowContentSrc = client.slice(renderWindowContentStart, client.indexOf('      const renderWindowBody = (win, title) => {', renderWindowContentStart))
const renderWindowBodyStart = client.indexOf('      const renderWindowBody = (win, title) => {')
const renderWindowBodySrc = client.slice(renderWindowBodyStart, client.indexOf('      const voiceBusy =', renderWindowBodyStart))
assert.ok(renderWindowContentStart > 0 && renderWindowContentSrc.length > 0 && renderWindowBodyStart > 0 && renderWindowBodySrc.length > 0, 'renderWindowContent/Body sources must be locatable')
assert.ok(!renderWindowContentSrc.includes("id === 'open-chat'") && !renderWindowContentSrc.includes('OpenChatOverlay') && !renderWindowContentSrc.includes('chatSurfaceHandoff'), 'Open Chat must not be part of the desktop window map/rendering (it is the stage overlay)')
assert.ok(renderWindowContentSrc.includes("if (id === 'chat-browser') return h(ChatBrowserApp, { t, sessions, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession })") && renderWindowContentSrc.includes("if (id === 'chat-canvas') return h(ChatCanvasApp, { t, sessions, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession })"), 'renderWindowContent must route Browser/Canvas through ChatBrowserApp/ChatCanvasApp with the shared chat scope')
assert.ok(renderWindowBodySrc.includes("const registered = registeredApps.find((app) => app.id === win.id)") && renderWindowBodySrc.includes('const gameChat = registered ? boundChatForApp(registered, sessions) : null') && renderWindowBodySrc.includes('h(ChatSurface, {') && renderWindowBodySrc.includes("key: 'window-chat-' + win.id + '-' + (gameChat ? gameChat.sessionId : 'scope'),") && renderWindowBodySrc.includes("t, sessions, variant: 'split', surfaceKey: 'window:' + win.id,") && renderWindowBodySrc.includes("pinnedSessionId: gameChat ? gameChat.sessionId : '',") && renderWindowBodySrc.includes("pinnedSessionLabel: gameChat ? gameChat.label : '',") && renderWindowBodySrc.includes('sessionScope: gameChat ? gameChat.scope : chatScope,') && renderWindowBodySrc.includes('onNewSession: gameChat ? undefined : (ownerDemo ? undefined : startProfileSession),'), 'renderWindowBody must frame every content-split window with ChatSurface split (pinned game chat scope, unique surfaceKey)')
assert.ok(renderWindowBodySrc.split('h(ChatComposer, {').length - 1 === 0 && renderWindowBodySrc.includes('windowUsesContentChatSplit(win.id)'), 'content-split panes must use ChatSurface split (ChatComposer comes from ChatSurface, never hand-built)')
assert.ok(client.includes("function windowUsesContentChatSplit(id) {\n      return id !== 'open-chat' && id !== 'chat-browser' && id !== 'chat-canvas' && id !== 'watchdog'\n    }"), 'every window app except Browser/Canvas must keep the content-split chat; Watchdog is content-first and opens no embedded chat pane by default (chat comes from the footer Chat launcher)')
assert.ok(renderWindowBodySrc.includes("if (win.id === 'watchdog') {") && renderWindowBodySrc.includes("'data-aiosn-content-only': win.id") && renderWindowBodySrc.includes("h('div', { className: 'aiosn-content-scroll' }, content)"), 'Watchdog must render content-only inside a scrolling pane with no embedded chat pane, so its maximized window can fill the stage')
assert.ok(!client.includes('chatSurfaceForWindow'), 'the old chatSurfaceForWindow active-surface mapping must be gone')
// Player chat panel (own pinned ChatSurface player + in-panel ChatComposer) and compact voice panel.
assert.ok(client.includes("? h(ChatSurface, {\n                          key: 'player-chat-' + playerChatId,\n                          t, sessions, variant: 'player', speech: getSpeech,\n                          pinnedSessionId: playerChatId,\n                          pinnedSessionLabel: playerChatLabel,\n                          sessionScope: { ids: [playerChatId], ready: true },\n                          onNewSession: undefined,\n                        })"), 'Player chat panel must render ChatSurface player pinned to playerChatId')
assert.ok(client.includes("h(ChatSurface, {\n                t, sessions, variant: 'compact', voicePrompt, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession,"), 'Voice chat side panel must render ChatSurface compact')
assert.ok(chatSurfaceSrc.includes("showMic: player ? (showMic && Boolean(sessionId)) : Boolean(voiceMic),") && chatSurfaceSrc.includes("micAriaLabel: player ? (playerMicRecording ? t('chat.micStop') : t('chat.micStart')) : (voiceMic && voiceMic.ariaLabel ? voiceMic.ariaLabel : t('home.pttAria')),") && chatSurfaceSrc.includes('onMicClick: player ? () => {') && chatSurfaceSrc.includes('void finishDictation()') && chatSurfaceSrc.includes('void startDictation()'), 'ChatSurface player variant must keep the in-panel ChatComposer dictation mic; overlay uses hold-to-speak micControls')
// Unique ids + kept test hooks.
assert.ok(chatSurfaceSrc.includes("const composerSelectId = surfaceKey ? 'aiosn-session-' + String(surfaceKey).replace(/[^a-zA-Z0-9_-]+/g, '-') : ''") && client.includes("id: 'aiosn-voice-session'") && chatComposerSrc.includes("id: sessionId, className: 'aiosn-select', 'aria-label': t('chat.session'),"), 'session select ids must be unique per surface (generated from surfaceKey + compact voice)')
assert.ok(!client.includes('aiosn-footer-session') && !client.includes("sessionId: 'aiosn-footer-session'"), 'the old footer session select id must be gone')
assert.ok(chatComposerSrc.includes("'data-testid': 'aios-chat-mic'"), 'the composer mic must keep the aios-chat-mic test id')
assert.ok(client.includes("'data-testid': 'aios-player-chat'") && client.includes("'data-testid': 'aios-player-chat-hide'") && client.includes("'data-testid': 'aios-player-chat-pending'") && client.includes("'data-testid': 'aios-sidecar-expand'") && client.includes("'data-testid': 'aios-workmode-player'"), 'existing player/sidecar/workmode test ids must stay')
assert.equal(client.split("let openChatIconSeq = 0").length - 1, 1, 'OpenChatIcon must keep a single module-level unique-id counter')
// Flattened, text-first Reasoning tab: no nested cards, chips or boxed controls.
const supervisionCss = client.slice(client.indexOf('.aiosn-supervision-card {'), client.indexOf('.aiosn-supervision-head {'))
assert.ok(supervisionCss.includes('padding: 18px 0 14px') && supervisionCss.includes('border: 0') && supervisionCss.includes('background: transparent') && !/border-(?:radius|color|left|right|bottom)|box-shadow|background: var/.test(supervisionCss), 'Supervision must be a flat section with no card border, background, shadow or radius')
const supervisionThinkingCss = client.slice(client.indexOf('.aiosn-supervision-thinking {'), client.indexOf('.aiosn-supervision-label {'))
assert.ok(!/border|background|box-shadow|border-radius/.test(supervisionThinkingCss), 'Current thinking must not be a nested bordered or filled box')
const stepsCardCss = client.slice(client.indexOf('.aiosn-steps-card {'), client.indexOf('.aiosn-steps-toggle {'))
assert.ok(stepsCardCss.includes('border-top: 1px solid var(--aios-border-subtle)') && stepsCardCss.includes('background: transparent') && stepsCardCss.includes('border-radius: 0') && !stepsCardCss.includes('box-shadow'), 'Thinking steps must be separated from Supervision by one hairline, not an outer card')
const thinkingStepCss = client.slice(client.indexOf('.aiosn-thinking-step {'), client.indexOf('.aiosn-thinking-step-head {'))
assert.ok(thinkingStepCss.includes('border: 0') && thinkingStepCss.includes('background: transparent') && thinkingStepCss.includes('border-radius: 0') && !thinkingStepCss.includes('box-shadow'), 'the reasoning step must be a flat block, not a bordered or filled card')
const modesCss = client.slice(client.indexOf('.aiosn-thinking-modes {'), client.indexOf('.aiosn-thinking-mode {'))
assert.ok(modesCss.includes('border: 0') && modesCss.includes('background: transparent') && modesCss.includes('border-radius: 0') && !modesCss.includes('box-shadow'), 'Summary/Preview/Raw must be plain text tabs, not a bordered segmented box')
assert.ok(client.includes('.aiosn-thinking-mode.is-selected { color: var(--aios-text-primary); border-bottom-color: var(--aios-accent); }'), 'the active Summary/Preview/Raw text tab must use an accent underline')
const arrowCss = client.slice(client.indexOf('.aiosn-thinking-arrow {'), client.indexOf('.aiosn-thinking-arrow:hover'))
assert.ok(arrowCss.includes('border: 0') && arrowCss.includes('background: transparent'), 'Back/Forward must be ghost icon buttons with no border or filled circle')
assert.ok(client.includes('.aiosn-thinking-progress { height: 2px;'), 'the progress line must be a thin 2px line')
const rawCss = client.slice(client.indexOf('.aiosn-thinking-raw {'), client.indexOf('.aiosn-thinking-body .aiosn-md-p'))
assert.ok(rawCss.includes('border: 0') && rawCss.includes('background: transparent') && rawCss.includes('font-family: var(--aios-font-mono)'), 'Raw must be plain monospace text, not a bordered code box')
assert.ok(!client.includes("className: 'aiosn-pill' }, item)") && client.includes("metaItems.join(' · ')"), 'Supervision metadata must be one muted inline line, not pill chips')
assert.ok(!client.includes('setChatSurfaceSession') && client.includes("if (id === 'chat-browser') return h(ChatBrowserApp, { t, sessions, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession })"), 'Browser opens with its own local ChatSurface session (no shell surface handoff)')
assert.ok(client.includes("h('div', { className: 'aiosn-chat-tabs', role: 'tablist', 'aria-label': t('openChat.tabs') },"), 'Open Chat must render the view pill row inside the header')
assert.ok(!client.includes("className: 'aiosn-chat-tabbar'"), 'no in-pane Open Chat tab bar may be rendered')
assert.ok(!client.includes('const trajectoryInfo = view'), 'trajectory counts must no longer be computed in the tab bar')
const trajectoryPanelSource = client.slice(client.indexOf('    function TrajectoryPanel({'), client.indexOf('    function StatisticsPanel({'))
assert.ok(trajectoryPanelSource.includes("className: 'aiosn-traj-info'") && trajectoryPanelSource.includes("t('openChat.trajectory.counts'") && trajectoryPanelSource.includes("t('openChat.trajectory.trimmed'") && trajectoryPanelSource.includes("t('openChat.running')"), 'Trajectory counts, trimmed note and running dot must live inside TrajectoryPanel as a compact muted line')
assert.ok(trajectoryPanelSource.includes('countsLine,') && trajectoryPanelSource.indexOf('countsLine,') < trajectoryPanelSource.indexOf('groups.map((group) =>'), 'Trajectory info must render at the top of the panel, before the event groups')
assert.ok(client.includes('.aiosn-traj-info {') && client.includes('.aiosn-traj-info-counts {') && client.includes('.aiosn-traj-info-trimmed {'), 'Trajectory info line styles must exist')
assert.ok(!client.includes("className: 'aiosn-traj-summary'"), 'Trajectory summary must not remain in the scroll area')
assert.ok(client.includes('function groupTrajectoryNodes'), 'Trajectory events must be grouped into steps')
assert.ok(client.includes("className: 'aiosn-traj-step'"), 'Trajectory step groups must be collapsible details')
assert.ok(client.includes("h('details', { key, className: 'aiosn-stat-step' }"), 'Statistics steps must be collapsible details rows')
assert.ok(client.includes("className: 'aiosn-stat-step-summary-line'"), 'Statistics steps must keep a compact summary row')
assert.ok(client.includes("OPEN_CHAT_TABS.map"), 'Open Chat must render Chat/Trajectory/Statistics/Reasoning tabs')
assert.ok(client.includes("'openChat.tab.trajectory': 'Trajectory'"))
assert.ok(client.includes("'openChat.tab.statistics': 'Statistics'"))
assert.ok(client.includes("'openChat.tab.reasoning': 'Reasoning'"))
assert.ok(client.includes("'openChat.tab.container': 'Container'"), 'Open Chat must have a Container tab')
assert.ok(client.includes("{ id: 'container', key: 'openChat.tab.container' }"), 'Container tab must be part of the tab list')
assert.ok(client.includes('function ContainerPanel'), 'Container panel must exist')
assert.ok(client.includes("fetch('/api/aios-chat/container?'"), 'Container must read the docs pin and repo from the Host')
assert.ok(client.includes("fetch('/api/aios-watchdog/connections'"), 'Container must reuse the existing connection status bridge')
assert.ok(client.includes("fetch('/api/aios-chat/container', {"), 'Container must save docs pins through the Host')
assert.ok(client.includes('Container pin for this session:'), 'Pinned docs repo must be attached to chat prompts')
assert.ok(client.includes('onOpenWatchdog'), 'Container must offer the Watchdog connection entry point')
// Container cleanup: no big title/session/explainer; data starts under one quiet Refresh toolbar.
const containerSource = client.slice(client.indexOf('    function ContainerPanel('), client.indexOf('    function useConversationTarget('))
assert.ok(containerSource.length > 0, 'ContainerPanel source must be locatable')
for (const removedKey of ['openChat.container.note', 'openChat.container.session', 'openChat.container.title', 'openChat.container.repo.docsNote', 'openChat.container.publishing.note', 'openChat.container.watchdogNote']) {
  assert.ok(!client.includes("'" + removedKey + "'"), 'removed Container copy key must be gone: ' + removedKey)
}
assert.ok(!client.includes('Connections pinned to this chat session. Each section names its provider'), 'the Container explainer paragraph must be gone')
assert.ok(!containerSource.includes('aiosn-insights-head') && !containerSource.includes('aiosn-insights-title'), 'Container must not render the big title/session header block')
assert.ok(!containerSource.includes('t(\'openChat.container.note\')') && !containerSource.includes('t(\'openChat.container.repo.docsNote\')') && !containerSource.includes('t(\'openChat.container.publishing.note\')') && !containerSource.includes('t(\'openChat.container.watchdogNote\')'), 'Container must not render the removed explanatory paragraphs')
assert.ok(containerSource.includes("className: 'aiosn-container-toolbar'") && containerSource.includes("t('openChat.container.refresh')") && containerSource.includes("t('openChat.container.noSession')"), 'Container must open on data under a quiet Refresh toolbar with a small inline no-session state')
assert.ok(containerSource.includes("h('div', { className: 'aiosn-container-toolbar' },") && containerSource.indexOf("h('div', { className: 'aiosn-container-toolbar' },") < containerSource.indexOf("t('openChat.container.section.workspace')"), 'the Refresh toolbar must come before the data sections')
assert.ok(client.includes('.aiosn-container-toolbar {') && client.includes('.aiosn-container-refresh {') && client.includes('.aiosn-container-nosession {'), 'Container toolbar/no-session styles must exist')
for (const kept of ["openChat.container.section.workspace", "openChat.container.section.repo", "openChat.container.section.datasource", "openChat.container.section.publishing", "openChat.container.location", "openChat.container.workspace.id", "openChat.container.branch", "openChat.container.repo.docs", "openChat.container.repo.pin", "openChat.container.repo.clear", "openChat.container.repo.pinned", "openChat.container.repo.notPinned", "openChat.container.datasource.none", "openChat.container.publishing.providers", "openChat.container.publishing.none", "openChat.container.publishing.noRepo", "openChat.container.publishing.noCloudflare", "openChat.container.credentials", "openChat.container.connect", "openChat.container.tools", "openChat.container.error", "openChat.container.loading"]) {
  assert.ok(containerSource.includes(kept), 'Container must keep its data/state copy and controls: ' + kept)
}
assert.ok(containerSource.includes("className: 'aiosn-container-docs-form'") && containerSource.includes('onSubmit: pinDocs') && containerSource.includes('aiosn-container-docs-input'), 'Container must keep the docs pin form')
assert.ok(containerSource.includes("fetch('/api/aios-chat/container?'") && containerSource.includes("fetch('/api/aios-watchdog/connections'") && containerSource.includes("fetch('/api/aios-chat/container', {"), 'Container must keep its Host reads and docs pin save')
assert.ok(containerSource.includes("onOpenWatchdog && h('div', { className: 'aiosn-container-actions' },"), 'Container must keep the Connect / manage in Watchdog action')
assert.ok(!containerSource.includes('sessionTitle'), 'Container must not take or render the session title line')
assert.ok(client.includes("workspaceId: typeof summary.workspaceId === 'string'"), 'Session rows must retain workspaceId for Container')
assert.ok(client.includes("cwd: typeof summary.cwd === 'string'"), 'Session rows must retain cwd for Container')
assert.ok(client.includes("useConversationTarget(getConversation, conversationBinding, 'trajectory'"), 'Trajectory must read the native DSH target')
assert.ok(client.includes("useConversationTarget(getConversation, conversationBinding, 'stats'"), 'Statistics must read the native DSH stats target')
assert.ok(client.includes('conversation.binding(binding)'), 'conversation targets must bind to the retained session binding')
assert.ok(client.includes("bound.target(target)"), 'targets must be read from the native ConversationBinding')
assert.ok(client.includes("ctx.inject(['uiConversation']"), 'Open Chat must optionally attach the uiConversation service')
// Reasoning tab = supervision (kept) + native-trajectory step detail (new).
const reasoningPanelStart = client.indexOf('    function ReasoningPanel({')
const reasoningPanelEnd = client.indexOf('    // Browser microphone capture', reasoningPanelStart)
assert.ok(reasoningPanelStart > 0 && reasoningPanelEnd > reasoningPanelStart, 'ReasoningPanel source must be locatable before the voice section')
const reasoningPanelSource = client.slice(reasoningPanelStart, reasoningPanelEnd)
// Supervision surface retained: live agent snapshot + Pause/Steer + fallback list.
assert.ok(reasoningPanelSource.includes("fetch('/project-office/agents'"), 'Reasoning supervision must read the live agent snapshot')
assert.ok(reasoningPanelSource.includes('setInterval(() => { void refresh() }, 3000)'), 'Reasoning supervision must keep the 3s refresh')
assert.ok(reasoningPanelSource.includes("fetch('/project-office/control'"), 'Reasoning supervision must use the existing pause/steer control')
assert.ok(reasoningPanelSource.includes("action === 'pause'"), 'Pause must use the project-office pause action')
assert.ok(reasoningPanelSource.includes("callControl('pause')"), 'Pause must use the project-office pause action')
assert.ok(reasoningPanelSource.includes("callControl('steer', { text })"), 'Steer must use the project-office steer action')
assert.ok(reasoningPanelSource.includes("t('openChat.reasoning.supervision')"), 'Supervision card must be headed Supervision')
assert.ok(reasoningPanelSource.includes("t('openChat.reasoning.currentThinking')"), 'Live agent text must be labelled Current thinking')
assert.ok(reasoningPanelSource.includes('onSelectSession(entry.sessionId)'), 'Supervision must keep the live-agents session fallback')
// Step detail added from the native trajectory target, with Back/Forward, counter and Summary | Preview | Raw.
assert.ok(reasoningPanelSource.includes("useConversationTarget(getConversation, binding, 'trajectory'"), 'Thinking steps must read the native trajectory target through the passed conversation binding')
assert.ok(reasoningPanelSource.includes('readReasoningSteps'), 'Thinking steps must be built from trajectory reasoning blocks')
assert.ok(client.includes('binding: conversationBinding, getConversation, running'), 'DesktopChatPane must pass the retained conversation binding to ReasoningPanel')
assert.ok(reasoningPanelSource.includes("className: 'aiosn-steps-toggle'"), 'Thinking steps must be a collapsible detail panel')
assert.ok(reasoningPanelSource.includes("'aria-expanded': stepsOpen ? 'true' : 'false'"), 'Thinking steps must expose its toggle state')
assert.ok(reasoningPanelSource.includes("'aria-label': t('openChat.thinking.previous')") && reasoningPanelSource.includes("'aria-label': t('openChat.thinking.next')"), 'Thinking steps must have explicit Previous/Next buttons')
assert.ok(reasoningPanelSource.includes("String(shownIndex + 1) + ' / ' + String(steps.length)"), 'Thinking steps must show a compact N / M counter')
assert.ok(reasoningPanelSource.includes('moveReasoningViewer') && reasoningPanelSource.includes('settleReasoningViewer'), 'Thinking steps must clamp Back/Forward and follow the latest step')
assert.ok(reasoningPanelSource.includes('index: steps.length - 1, follow: true'), 'Thinking steps must jump to the latest step')
assert.ok(reasoningPanelSource.includes("className: 'aiosn-thinking-progress'"), 'Thinking steps must show the thin progress bar')
assert.ok(reasoningPanelSource.includes("modeButton('summary', 'openChat.thinking.modeSummary')") && reasoningPanelSource.includes("modeButton('preview', 'openChat.thinking.modePreview')") && reasoningPanelSource.includes("modeButton('raw', 'openChat.thinking.modeRaw')"), 'Each step must offer Summary | Preview | Raw block modes')
assert.ok(reasoningPanelSource.includes("body = h('pre', { className: 'aiosn-thinking-raw' }, step.text)"), 'Raw mode must render the original reasoning text in a monospace pre block')
assert.ok(reasoningPanelSource.includes('summarizeReasoningText(step.text)'), 'Summary mode must use the deterministic compact summary')
assert.ok(reasoningPanelSource.includes('body = h(FormattedChatText, { text: step.text })'), 'Preview mode must render the full step reasoning as markdown')
assert.ok(!reasoningPanelSource.includes('aiosn-insights-scroll'), 'Thinking steps must replace the long scrolling insights list with a single-step reader')
// Native Chat work-details preference (ui-chat.transcriptView) via optional configForms.
assert.ok(client.includes("ctx.inject(['configForms']"), 'the plugin must optionally attach the configForms client service')
assert.ok(client.includes("forms.get('ui-chat')") && client.includes('value.transcriptView'), 'the step detail must read the native ui-chat transcriptView preference')
assert.ok(reasoningPanelSource.includes('readChatDisplayState(displaySource)') && reasoningPanelSource.includes('const displaySource = chatDisplay || chatDisplaySource'), 'the step detail must map the native work-details preference onto collapse/default mode')
assert.ok(client.includes('function normalizeTranscriptViewMode(value)') && client.includes("value === 'normal' || value === 'expanded'"), 'legacy transcriptView values must map to detailed like native Chat')
assert.ok(client.includes("collapsed: !expanded, blockMode: expanded ? 'preview' : 'summary'"), 'compact/standard must start collapsed with Summary and detailed/verbose expanded with Preview')
// Retired historian/analyze tooling is gone; the tab label is the only visible Reasoning copy.
for (const retired of ['/project-office/state', 'pm_session_historian', 'Stored reasoning', 'Analyze reasoning', 'Summarize in chat', 'Analyze in chat', 'Show all sessions']) {
  assert.ok(!reasoningPanelSource.includes(retired), 'retired Reasoning tooling must be gone from the panel: ' + retired)
}
for (const retiredKey of ['openChat.reasoning.stored', 'openChat.reasoning.analyze', 'openChat.reasoning.summarize', 'openChat.reasoning.showAll', 'openChat.reasoning.promptSummarize', 'openChat.reasoning.promptAnalyze', 'openChat.reasoning.live', 'openChat.reasoning.note', 'openChat.reasoning.captured', 'openChat.reasoning.summaryMeta', 'openChat.reasoning.summaryCounts']) {
  assert.ok(!client.includes("'" + retiredKey + "'"), 'retired i18n key must be gone: ' + retiredKey)
}
assert.ok(!client.includes('pm_session_historian'), 'the session historian prompt must be gone')
assert.ok(!client.includes("'openChat.reasoning.live': 'Live reasoning'"), 'Live reasoning heading must be gone')
assert.ok(!client.includes("'openChat.reasoning.stored': 'Stored reasoning summaries'"), 'Stored reasoning summaries heading must be gone')
assert.ok(!client.includes("'openChat.reasoning.analyze': 'Analyze reasoning'"), 'Analyze reasoning heading must be gone')
assert.ok(!client.includes('aiosn-reason-') && !client.includes('aiosn-steer-form'), 'retired reasoning/steer CSS must be gone')
assert.ok(client.includes("'openChat.reasoning.supervision': 'Supervision'"), 'Supervision heading key must exist')
assert.ok(client.includes("'openChat.reasoning.currentThinking': 'Current thinking'"), 'Current thinking label key must exist')
assert.ok(client.includes("'openChat.thinking.title': 'Thinking steps'"), 'Thinking steps heading key must exist')
const visibleReasoningCopy = Array.from(client.matchAll(/'openChat\.[a-zA-Z.]+': '([^']*)'/g), (match) => match[1]).filter((value) => /reasoning/i.test(value))
assert.deepEqual(visibleReasoningCopy, ['Reasoning'], 'the Reasoning tab label must be the only visible copy containing the word Reasoning')
assert.ok(!client.includes("'openChat.reasoning.pauseNote'"), 'Reasoning must not show the extra pause explanation line')
assert.ok(!client.includes('Pause stops'), 'Reasoning copy must not spell out that pause stops the turn')
assert.ok(client.includes("'aria-label': /^Open\\s/.test(title) ? title : t('iconOpen', { title })"), 'Open Chat home tile must not read Open Open Chat')
assert.ok(client.includes("h('div', { className: 'aiosn-chat-text' }, h(FormattedChatText, { text: message.text }))"), 'Chat bubbles must render formatted markdown instead of raw markup')
assert.ok(client.includes('function parseMarkdownBlocks'), 'Markdown block parser must exist')
assert.ok(client.includes('function parseInlineMarkdown'), 'Markdown inline parser must exist')
assert.ok(client.includes('function DecisionCard'), 'Chat must render policy decision cards')
assert.ok(client.includes("fetch('/api/aios-chat/decisions'"), 'Chat must load open policy decisions from the Host')
assert.ok(client.includes("className: 'aiosn-chat-decisions'"), 'Chat must render policy decisions inside the transcript')
assert.ok(client.includes("'chat.decisionNeeded': 'Policy decision needed'"), 'Policy decision cards need an owner-facing label')
assert.ok(client.includes("'chat.decisionConfirm': 'Record decision'"), 'Policy decisions must require an explicit record action')
assert.ok(client.includes("'chat.decisionWaiting': '{count} policy decisions waiting'"), 'Chat must expose a waiting-decisions handle')
assert.ok(client.includes('aiosn-chat-decision-strip'), 'Waiting decisions must have a persistent chat handle')
assert.ok(client.includes('aios-decisions-changed'), 'Chat panes must refresh when another pane records a decision')
assert.ok(client.includes("'chat.decisionRecorded': 'Decision {decisionId} recorded: {option}. Saved to the project update.'"), 'Recorded decisions must confirm durable storage')
assert.ok(client.includes("'app.video-reviewer.title': 'Video Reviewer'"), 'Video Reviewer app title must be registered')
assert.ok(client.includes("id: 'video-reviewer'"), 'Video Reviewer must be a built-in desktop app')
assert.ok(client.includes("if (id === 'video-reviewer') return h(VideoReviewerApp, { t })"), 'Video Reviewer window content must render')
assert.ok(client.includes('function VideoReviewerApp'), 'Video Reviewer app component must exist')
assert.ok(client.includes('function formatVideoBytes'), 'Video Reviewer must format recording sizes')
assert.ok(client.includes("if (kind === 'video')"), 'Video Reviewer needs a distinct glyph')
assert.ok(client.includes("fetch('/api/aios-video-reviewer'"), 'Video Reviewer must read/write its Host API')
assert.ok(client.includes("post('start'"), 'Video Reviewer must start recordings')
assert.ok(client.includes("post('stop')"), 'Video Reviewer must stop recordings')
assert.ok(client.includes("post('review'"), 'Video Reviewer must request frame review')
assert.ok(client.includes("post('save_review'"), 'Video Reviewer must save review findings')
assert.ok(client.includes("post('update_review'"), 'Video Reviewer must update saved reviews')
assert.ok(client.includes("post('delete_review'"), 'Video Reviewer must delete saved reviews')
assert.ok(client.includes("'videoReviewer.editReview': 'Edit review'"), 'Video Reviewer must offer Edit review')
assert.ok(client.includes("'videoReviewer.deleteReview': 'Delete review'"), 'Video Reviewer must offer Delete review')
assert.ok(client.includes("'videoReviewer.deleteConfirm': 'Confirm delete'"), 'Deleting a review must ask for confirmation')
assert.ok(client.includes("'videoReviewer.saveChanges': 'Save changes'"), 'Editing a review must switch the primary action to Save changes')
assert.ok(client.includes("review.reviewer || 'owner'"), 'Saved reviews must show who recorded them')
assert.ok(client.includes('const [editingId, setEditingId]'), 'Video Reviewer must track the review being edited')
assert.ok(client.includes('const [deletingId, setDeletingId]'), 'Video Reviewer must track the review awaiting delete confirmation')
assert.ok(client.includes('const beginEditReview'), 'Video Reviewer must load a saved review into the form for editing')
assert.ok(client.includes("'videoReviewer.surfaceCode': 'Code review — shell / composer'"), 'Video Reviewer must support code review surface')
assert.ok(client.includes("'videoReviewer.surfaceBrowser': 'Browser'"), 'Video Reviewer must support browser surface')
assert.ok(client.includes("'videoReviewer.reviewSaved': 'Review saved to the Watchdog review ledger.'"), 'Video Reviewer must save to the Watchdog review ledger')
assert.ok(client.includes("'videoReviewer.blackWarning':"), 'Video Reviewer must show the black-capture warning')
assert.ok(client.includes("data.status.current && data.status.current.state === 'analyzing'"), 'Video Reviewer must keep polling until capture analysis finishes')
// Front door onboarding and Profile manager.
assert.ok(client.includes("'app.profile.title': 'Profile'"), 'Profile app title must be registered')
assert.ok(client.includes("id: 'profile'"), 'Profile must be a reserved built-in app')
assert.ok(client.includes('function FrontDoor('), 'front-door onboarding component must exist')
assert.ok(client.includes('function ProfileApp('), 'Profile manager component must exist')
assert.ok(client.includes("fetch('/api/aios-profile'"), 'both profile screens must use the profile route')
assert.ok(client.includes('const [profileState, setProfileState] = useState'), 'Desktop must load the durable profile state')
assert.ok(client.includes('const profileAccount = profileState.data && profileState.data.account'), 'Desktop must derive the active profile account')
assert.ok(client.includes("h(FrontDoor, {"), 'Desktop must render the front door for a non-onboarded profile')
assert.ok(client.includes("if (id === 'profile') {") && client.includes("return h(ProfileApp, { t, account: activeProfile"), 'Desktop must render the Profile manager')
assert.ok(client.includes("openWindow('profile')"), 'Profile must open from the shell')
assert.ok(client.includes("'userMenu.profile': 'Profile'"), 'Menu drawer must link the Profile manager')
assert.ok(client.includes("if (kind === 'profile')"), 'Profile needs a distinct glyph')
assert.ok(client.includes("className: 'aiosn-onboarding-card'"), 'onboarding card must be the centered overlay card')
assert.ok(client.includes('role: \'dialog\', \'aria-modal\': \'true\''), 'onboarding overlay must be a modal dialog')
// Profile start state: scoped conversation list, fresh desktop per profile, start in AI OS Desktop.
assert.ok(client.includes('function readSessionRows(sessions, scope)'), 'session rows must accept a profile workspace scope')
assert.ok(client.includes('const allowed = Array.isArray(scope)'), 'session rows must resolve an allowed session-id scope')
assert.ok(client.includes('allowed.has(row.id)'), 'session rows must filter by workspace session membership')
assert.ok(client.includes('scope && typeof scope === \'object\' && Array.isArray(scope.ids)'), 'session rows must accept the profile scope object')
assert.ok(client.includes("'chat.newConversation': 'New conversation'"), 'Open Chat must offer a new profile conversation')
assert.ok(client.includes("'chat.noProfileSession': 'No conversations in this profile yet.'"), 'Open Chat must show a clean profile empty state')
assert.ok(client.includes("'chat.profileWorkspacePending':"), 'Open Chat must explain a pending profile workspace')
assert.ok(client.includes('const ensureProfileWorkspace = useCallback'), 'Desktop must ensure the profile workspace')
assert.ok(client.includes("action: 'ensure_workspace'"), 'Desktop must call the ensure_workspace Host action')
assert.ok(client.includes('}, [profileIdentity])'), 'Desktop must reset windows/state when the profile identity changes')
assert.ok(client.includes('sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession'), 'chat panes must be scoped to the profile workspace')
assert.ok(client.includes('const OWNER_DEMO_MODE = false'), 'host-owner demo mode must be off by default after the demo')
assert.ok(client.includes('const ownerDemo = OWNER_DEMO_MODE === true'), 'Desktop must derive ownerDemo from the demo flag')
// Developer Mode / Player Mode and the per-game chat binding.
assert.ok(client.includes("'workmode.developer': 'Developer Mode'"), 'Developer Mode label must exist')
assert.ok(client.includes("'workmode.player': 'Player Mode'"), 'Player Mode label must exist')
assert.ok(client.includes('function readWorkMode()'), 'Desktop must remember the work mode')
assert.ok(client.includes('function boundChatForApp(app, sessions)'), 'Game chat binding helper must exist')
assert.ok(client.includes('player: input.player === true'), 'App registry must accept the player opt-in')
assert.ok(client.includes("'data-aiosn-workmode': workMode"), 'Root must expose the work mode')
assert.ok(client.includes("'data-testid': 'aios-workmode-player'"), 'Player Mode switch must exist')
assert.ok(client.includes("className: 'aiosn-stage aiosn-player-stage'"), 'Player Mode stage must exist')
assert.ok(client.includes("pinnedSessionId: gameChat ? gameChat.sessionId : ''"), 'Window chat pane must use the game chat pin')
assert.ok(client.includes("fill: fill === true"), 'Player Mode must offer plugins a filled pane')
assert.ok(client.includes("'aiosn-icon-tile' + (app.icon ? ' is-custom' : '') + ' aiosn-tone-' + app.tone"), 'custom app icons must mark their tile so the outer frame is dropped')
assert.ok(client.includes('.aiosn-icon-tile.is-custom'), 'custom app icons must fill the whole tile with no outer frame')
assert.ok(client.includes('app.icon ? h(app.icon, { size: 54 }) : h(AppGlyph, { kind: app.glyph, size: 26 })'), 'custom game icons must fill the 54px app tile edge-to-edge')
assert.ok(client.includes('app.icon ? h(app.icon, { size: 24 }) : h(AppGlyph, { kind: app.glyph, size: 16 })'), 'custom game icons must render larger in window titles')
// Player Mode uses its own clean game conversation, never the developer chat.
assert.ok(client.includes('function readPlayerChatId(appId)'), 'Player Mode must remember its own game chat')
assert.ok(client.includes('function rememberPlayerChatId(appId, sessionId)'), 'Player Mode must persist its own game chat id')
assert.ok(client.includes('const ensurePlayerChat = useCallback'), 'Player Mode must create its own game chat session')
assert.ok(client.includes('sessionScope: { ids: [playerChatId], ready: true }'), 'Player Mode chat must be scoped to its own session')
assert.ok(client.includes("'data-testid': 'aios-player-chat-pending'"), 'Player Mode needs a pending/error state for its game chat')
assert.ok(client.includes("'data-testid': 'aios-player-close'"), 'Player Mode needs a visible close control for the game window')
assert.ok(client.includes('const closePlayer = useCallback'), 'Closing the Player Mode window must return to the desktop')
assert.ok(client.includes('.aiosn-player-close {'), 'Player Mode close control must be styled')
// Right-Sidebar (sidecar) in-place desktop: the Start card opens the desktop
// beside the conversation instead of replacing the main panel.
assert.ok(client.includes('function DesktopPane(props)'), 'AI OS Desktop must be mountable in a right-Sidebar tab')
assert.ok(client.includes("'data-aiosn-sidecar': 'desktop'"), 'the sidecar desktop wrapper must be marked')
assert.ok(client.includes("'data-testid': 'aios-sidecar-expand'"), 'the sidecar desktop needs an explicit Expand control')
assert.ok(client.includes('ctx.sidebarRight.isExpanded() !== true'), 'auto-open must prefer the expanded sidecar')
assert.ok(client.includes('ctx.sidebarRight.openTab(DESKTOP_OPTION_KIND'), 'auto-open must open the desktop tab in the sidecar')
assert.ok(!client.includes('function DesktopOptionLauncher'), 'the Start card must no longer launch the main panel')
assert.ok(client.includes('.aiosn-sidecar-desktop {'), 'sidecar desktop styles must exist')
assert.ok(client.includes('if (sidecar) return undefined'), 'the sidecar desktop must not collapse the native left sidebar')
assert.ok(client.includes("className: 'aiosn-sidecar-fill'"), 'the sidecar desktop must fill its tab body through an absolute-fill layer')
assert.ok(client.includes('.aiosn-sidecar-fill { position: absolute; inset: 0;'), 'the sidecar fill layer must be absolutely positioned')
// Player Mode base + one-click chat overlay (closed by default), game-first top bar.
assert.ok(client.includes("className: 'aiosn-player-surface'"), 'Player Mode must render the game as the full base surface')
assert.ok(client.includes("'data-testid': 'aios-player-chat-hide'"), 'the game chat overlay needs a clear Hide chat button')
assert.ok(client.includes("'data-testid': 'aios-player-chat-toggle'"), 'a hidden game chat needs a one-click Chat toggle in the top bar')
assert.ok(client.includes('const [playerChatOpen, setPlayerChatOpen] = useState(false)'), 'Player Mode chat must be closed when the game opens')
assert.ok(client.includes("'workmode.hideChat': 'Hide chat'"), 'the Hide chat label must exist')
assert.ok(client.includes("'workmode.showChat': 'Chat'"), 'the Show chat control label must exist')
assert.ok(client.includes('.aiosn-player-chat-hide {'), 'the Hide chat control must be styled')
assert.ok(client.includes('.aiosn-player-chat-toggle') || client.includes('.aiosn-player-tool[aria-pressed='), 'the Chat toggle must be styled')
assert.ok(client.includes('.aiosn-player-surface {'), 'the Player Mode surface layer must be styled')
assert.ok((client.match(/\.aiosn-player-chat \{ inset: 0; width: 100%; height: 100%; border-radius: 0; \}/g) || []).length >= 2, 'mobile and narrow-sidecar chat overlays must be 100% width and height')
assert.ok(client.includes('@media (max-width: 640px) {\n  .aiosn-player-chat { inset: 0; width: 100%; height: 100%; border-radius: 0; }'), 'mobile viewport must use the full-size chat overlay')
assert.ok(client.includes(":not([data-aiosn-sidecar='true']) .aiosn-topbar"), 'the active-app topbar hide rule must not apply in Player Mode or the sidecar desktop')
assert.ok(client.includes("'data-aiosn-sidecar': sidecar ? 'true' : 'false'"), 'the desktop root must mark whether it is rendered in the sidecar')
assert.ok(client.includes('position: absolute; z-index: 4; left: auto; right: 0; top: 0; bottom: 0;'), 'the game chat overlay must be pinned flush to the right edge, full height')
assert.ok(client.includes('border-radius: 0 12px 12px 0'), 'the hidden-chat Chat tab must be pinned to the left edge')
assert.ok(!client.includes('right: 12px; top: 12px; bottom: 12px;') && !client.includes('left: 12px; top: 12px; bottom: 12px;'), 'the game chat overlay must not float with margins')
// Simplified game-first App screen: full-bleed game, User menu, Play/Learn/Build,
// top-right Share menu and a compact overflow (Developer Mode / Close).
for (const marker of [
  "'data-testid': 'aios-player-topbar'",
  "'data-testid': 'aios-player-user-menu'",
  "'data-testid': 'aios-player-share'",
  "'data-testid': 'aios-player-share-game'",
  "'data-testid': 'aios-player-share-score'",
  "'data-testid': 'aios-player-mode-' + mode[0]",
  "'data-testid': 'aios-player-chat-toggle'",
  "className: 'aiosn-stage aiosn-player-stage'",
  'const [playerView, setPlayerView] = useState(\'play\')',
  'playerView, onPlayerViewChange: changePlayerView',
  "playerView: fill === true ? (playerView === 'shop' || playerView === 'learn' || playerView === 'build' ? playerView : 'play') : undefined",
  'aios-player-share',
  '.aiosn-player-topbar',
  '.aiosn-player-popover',
  '.aiosn-root .aiosn-player-chat',
]) {
  assert.ok(client.includes(marker), 'game-first Player Mode marker missing: ' + marker)
}
assert.ok(client.includes("setPlayerChatOpen(false)"), 'entering or leaving Player Mode must not reopen the chat')
// Learning session: Learn and Build expose the right-side game chat overlay
// automatically and the course makes room for it; Play stays full-bleed with
// the chat closed. The lesson's Play action follows the same view switch.
assert.ok(client.includes('function playerChatOpenForView(view) {'), 'the view-to-chat policy must be a single named rule')
assert.ok(client.includes("const changePlayerView = useCallback((next) => {"), 'Play/Learn/Build must switch through one view helper')
assert.ok(client.includes('setPlayerChatOpen(playerChatOpenForView(view))'), 'changing the player view must open the chat for Learn/Build and close it for Play')
assert.ok(client.includes("onClick: () => { changePlayerView('play'); closePlayerMenus() }"), 'the game title must return to Play and close the chat')
assert.ok(client.includes("onClick: () => { changePlayerView(mode[0]); closePlayerMenus() }"), 'the Play/Learn/Build tabs must use the view helper')
assert.ok(client.includes("'aiosn-player-surface' + (playerView === 'learn' || playerView === 'build' ? ' is-learning' : '') + (playerChatOpen ? ' is-chat-open' : '')"), 'the player surface must expose the learning and chat-open state to CSS')
assert.ok(client.includes('.aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game {'), 'the learning surface must make room for the chat overlay')
assert.ok(client.includes('margin-right: calc(min(360px, 44%) + 24px);'), 'the learning surface must reserve the chat overlay width plus its margin and gap')
assert.ok(client.includes('.aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-chat {'), 'the learning chat overlay must be styled as a full-height right-side panel')
assert.ok(client.includes('@media (max-width: 700px) {\n  .aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game { margin-right: 0; }'), 'on phones the learning chat must overlay full-size instead of squeezing the lesson')
assert.ok(client.includes('@container (max-width: 700px) {\n  .aiosn-sidecar-desktop .aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game { margin-right: 0; }'), 'in a narrow sidecar pane the learning chat must overlay full-size instead of squeezing the lesson')
assert.ok(client.includes("padding: 0; }\n.aiosn-player-game { border: 0; border-radius: 0; box-shadow: none; background: #070b11; }"), 'the player stage must fill edge-to-edge with no card border')
assert.ok(client.includes("'player.shareGame': 'Share game'") && client.includes("'player.shareScore': 'Share high score'"), 'the Share menu must offer Share game and Share high score')
assert.ok(client.includes('onPlayerViewChange: fill === true && typeof onPlayerViewChange === \'function\' ? onPlayerViewChange : undefined'), 'window mode must not receive a dead Player Mode view callback; only filled Player Mode controls the view')
// Full screen stays inside AI OS: a game plugin in a Developer Mode window asks
// the shell for the in-app full-stage view. The shell switches to Player Mode
// (game fills the AI OS canvas; top bar and footer stay). The browser/OS
// Fullscreen API is never used, so the whole computer and AI OS launcher are
// never covered.
assert.ok(!client.includes('requestFullscreen'), 'the desktop shell must not use the OS Fullscreen API')
assert.ok(!client.includes('fullscreenElement'), 'the desktop shell must not track OS fullscreen state')
assert.ok(client.includes('function onPlayerModeRequest(event) {'), 'the in-app full-stage request needs a named handler')
assert.ok(client.includes("window.addEventListener('aios-player-mode-request', onPlayerModeRequest)"), 'the shell must listen for the plugin in-app full-stage request')
assert.ok(client.includes("if (!detail || !playerApp || detail.appId !== playerApp.id) return"), 'only the active player app may request the full-stage view')
assert.ok(client.includes("switchWorkMode('player')\n          changePlayerView(detail.view === 'shop' || detail.view === 'learn' || detail.view === 'build' ? detail.view : 'play')"), 'a full-stage request must switch the shell to Player Mode in the requested view')
assert.ok(client.includes("'player.users': 'Users'") && client.includes("'data-testid': 'aios-player-user-add'"), 'the User menu must list users and offer adding another user')
// Solid, readable pinned chat overlay + voice recording in the composer.
assert.ok(client.includes('background: #0c141f;'), 'the pinned chat overlay must use a solid, non-transparent background')
assert.ok(client.includes(".aiosn-player-chat .aiosn-composer-card {"), 'the composer inside the overlay must override the glass background')
assert.ok(client.includes('background: #121d2c; -webkit-backdrop-filter: none; backdrop-filter: none;'), 'the overlay composer must be opaque')
assert.ok(client.includes("'data-testid': 'aios-chat-mic'"), 'the chat composer must expose a voice recording button')
assert.ok(client.includes('const startDictation = async () => {'), 'the composer must start microphone capture')
assert.ok(client.includes('const finishDictation = async () => {'), 'the composer must stop capture and transcribe')
assert.ok(client.includes("t('chat.micListening')"), 'the composer must show listening feedback')
assert.ok(client.includes("'chat.micStart': 'Record voice message'"), 'the mic control needs an accessible label')
assert.ok(client.includes('.aiosn-composer-circle.is-recording'), 'the recording state must be visible')
assert.ok(client.includes("const showMic = typeof speech !== 'undefined' && speech !== null"), 'the mic is shown only when the speech Remote is available')
assert.ok(client.includes('const activeProfile = ownerDemo ? null : profileAccount'), 'owner demo must not display the local profile account')
assert.ok(client.includes('ids: profileSessionIds, ready: Boolean(profileWorkspaceId)'), 'profile chat scope must carry workspace session ids and readiness')
assert.ok(client.includes('const [profileSessionIds, setProfileSessionIds] = useState([])'), 'Desktop must hold the allowed profile session ids')
assert.ok(client.includes('workspaces: ctx.workspaces'), 'Desktop must receive the workspace list for membership scoping')
assert.ok(client.includes('snapshot.items.find((entry) => entry && entry.workspaceId === profileWorkspaceId)'), 'profile scope must read workspace membership')
assert.ok(client.includes('const scopeReady = !scoped || Array.isArray(sessionScope)'), 'chat panes must distinguish a pending workspace from a ready empty workspace')
assert.ok(client.includes('if (ownerDemo) return undefined'), 'owner demo must keep the native sidebar visible and skip workspace ensure')
assert.ok(client.includes("!ownerDemo && profileState.status === 'ready' && (!profileAccount || !profileAccount.onboardedAt) && h(FrontDoor"), 'owner demo must bypass the front door')
assert.ok(client.includes('if (OWNER_DEMO_MODE) { openDesktop(); return }'), 'owner demo must open the desktop on client load')
assert.ok(client.includes('sessionScope, onNewSession'), 'Open Chat/Browser/Canvas must forward the profile scope')
assert.ok(client.includes('connectWorkspace: async (workspaceId)'), 'New conversation must create or reuse a session in the profile workspace')
assert.ok(client.includes('native.toggleSidebar'), 'Desktop must be able to collapse the native sidebar')
assert.ok(client.includes('rect.left >= 120'), 'Desktop must detect an expanded native sidebar before collapsing it')
assert.ok(!client.includes('useState(() => readSessionRows(sessions))'), 'chat panes must not initialize from the unscoped session list')
assert.ok(client.includes("fetch('/api/aios-profile', { credentials: 'same-origin', headers: { accept: 'application/json' } })"), 'client load must check for an active local profile')
assert.ok(client.includes('ctx.layout.selectPanel(PANEL_ID)'), 'an active profile must open in the AI OS Desktop panel')
for (const key of ['onboarding.welcomeTitle', 'onboarding.poweredBy', 'onboarding.createAccount', 'onboarding.login', 'onboarding.phoneTitle', 'onboarding.otpTitle', 'onboarding.createdTitle', 'onboarding.setUpProfile', 'onboarding.profileTitle', 'onboarding.firstName', 'onboarding.lastName', 'onboarding.email', 'onboarding.activate', 'onboarding.welcomeDesktopTitle', 'onboarding.welcomeDesktopBody', 'onboarding.continue', 'onboarding.requestsTitle', 'onboarding.tryOpenChat', 'onboarding.aiGuidedTour', 'onboarding.createFirstProject', 'onboarding.continueDesktop', 'onboarding.tourPending', 'onboarding.projectPending', 'onboarding.previewNote', 'onboarding.loginNoAccounts', 'onboarding.keyPreviewNote']) {
  assert.ok(client.includes("'" + key + "':"), 'missing onboarding key: ' + key)
}
assert.ok(client.includes("'onboarding.welcomeTitle': 'Welcome to AI OS Desktop'"))
assert.ok(client.includes("'onboarding.poweredBy': 'powered by Glaude Gode'"))
assert.ok(client.includes("'onboarding.createAccount': 'Create Your Free Account'"))
assert.ok(client.includes("'onboarding.login': 'Login'"))
assert.ok(client.includes("'onboarding.otpTitle': 'Enter your verification code'"))
assert.ok(client.includes("'onboarding.createdTitle': 'Congratulations, your account has been created.'"))
assert.ok(client.includes("'onboarding.profileTitle': 'Set up your profile.'"))
assert.ok(client.includes("'onboarding.welcomeDesktopBody': 'You have one desktop right now and that is known as User 1. Paid accounts can set up multiple users with up to 4 desktops.'"))
assert.ok(client.includes("'onboarding.requestsTitle': 'You have 50 free requests that you can submit to the AI OS.'"))
assert.ok(client.includes("'onboarding.aiGuidedTour': 'AI GUIDED TOUR'"))
assert.ok(client.includes("'onboarding.createFirstProject': 'CREATE YOUR FIRST PROJECT'"))
assert.ok(client.includes("postProfile('send_otp'"), 'phone step must call send_otp')
assert.ok(client.includes("postProfile('verify_otp'"), 'OTP step must call verify_otp')
assert.ok(client.includes("postProfile('activate_profile'"), 'contact form must call activate_profile')
assert.ok(client.includes("postProfile('update_profile'"), 'Profile manager must support editing contact details')
assert.ok(client.includes("postProfile('complete'"), 'step 7 must complete onboarding')
assert.ok(client.includes("postProfile('logout'"), 'Profile manager must support sign out')
assert.ok(client.includes("postProfile('reset', { confirm: 'reset' })"), 'Profile manager must confirm the local reset')
assert.ok(client.includes("t('onboarding.tourPending')") && client.includes("t('onboarding.projectPending')"), 'Guided Tour and First Project must remain explicitly pending')
assert.ok(client.includes("'onboarding.tryOpenChat': 'TRY OPEN CHAT'"), 'step 7 must expose Open Chat')
assert.ok(client.includes("finishOnboarding('chat')"), 'Try Open Chat must complete onboarding and launch Open Chat')
assert.ok(client.includes("t('profile.apiKeyPreview')"), 'Profile must label the local preview key')
assert.ok(client.includes('function PlatformAccountsApp'), 'Admin User Manager must exist')
assert.ok(client.includes("openApp('platform-accounts')"), 'Admin menu must open Platform Accounts')
assert.ok(client.includes("'admin.accounts': 'User Manager'"), 'Admin menu must label User Manager')
assert.ok(client.includes('Administrators can manage users here; regular users cannot.'), 'User Manager must explain role separation')
assert.ok(client.includes("'platformAccounts.newUser': 'New user'"), 'User Manager must offer user creation')
assert.ok(client.includes("manage('create_user', draft)"), 'User Manager must call create_user')
assert.ok(client.includes("manage('set_user_role'"), 'User Manager must support role changes')
assert.ok(client.includes("manage('set_user_disabled'"), 'User Manager must support disable and enable')
assert.ok(client.includes("manage('create_web_profile'"), 'User Manager must support creating web profiles')
assert.ok(client.includes("manage('create_group'"), 'User Manager must support creating typed groups')
assert.ok(client.includes("manage('set_group_member'"), 'User Manager must support group membership roles')
assert.ok(client.includes("manage('remove_group_member'"), 'User Manager must support removing group members')
assert.ok(client.includes("'platformAccounts.groupTypeAgents': 'Agents'"), 'Groups must include the Agents type')
assert.ok(client.includes('WEB_PROFILE_EXCLUDED_APP_IDS'), 'Web profiles must declare the desktop-only exclusions')
assert.ok(client.includes("'platformAccounts.webSurfaceNote'"), 'Web profile surface must state which desktop-only items are hidden')
assert.ok(client.includes("'profile.openWebProfile': 'Open web profile'"), 'Profile must let the account open its web profile')
assert.ok(client.includes("'profile.returnDesktopProfile': 'Return to desktop profile'"), 'Web profile must let the account return to desktop')
assert.ok(client.includes("t('platformAccounts.apiKeyNote')"), 'Platform Accounts must explain the preview API key')
assert.ok(client.includes("t('platformAccounts.reveal')"), 'Platform Accounts must support explicit key reveal')
assert.ok(client.includes("const maskedKey = apiKey ? apiKey.slice(0, 13) + '•'.repeat(24) : '—'"), 'Platform Accounts must mask keys to the fixed prefix plus bullets')
assert.ok(client.includes("'aria-expanded': Boolean(revealed[account.id]), 'aria-controls': keyValueId"), 'Reveal key must expose expanded state and target')
assert.ok(client.includes("setState((current) => (current.error ? { ...current, error: '' } : current))"), 'A successful copy must clear a previous copy error')
assert.ok(client.includes("t('profile.planMetering')"), 'Profile must not claim gateway metering is connected')
assert.ok(client.includes("'profile.resetNote':"), 'Profile reset must explain local/Cloudflare boundary')
assert.ok(client.includes("setProfileState({ status: 'loading', error: '', data: null })"), 'Profile changes must reload the front-door state')
assert.ok(client.includes("stateRef.current = {") && client.includes('account: activeProfile, maxDesktops'), 'voice/desktop handlers must use the active profile limits')
assert.ok(client.includes("maxDesktops <= 1 ? t('desktops.freeNote') : t('desktops.note')"), 'Free plan must show one desktop note')
assert.ok(client.includes("desktopLabelFor(t, activeProfile, index, desktopId)"), 'Desktop labels must come from the active profile')
assert.ok(client.includes("t('desktops.freeMax')"), 'Free plan must explain the 4-desktop paid limit')
assert.ok(client.includes("menuButton('reviews', 'watchdog.menuReviews', 'video')"), 'Watchdog must expose saved Video Reviewer reviews')
assert.ok(client.includes("if (section === 'reviews') return renderReviewsBody()"), 'Watchdog Reviews section must render')
assert.ok(client.includes("'app.project-manager.title': 'Project Manager'"))
assert.ok(client.includes("'admin.projects': 'Project Manager'"))
assert.ok(!client.includes('Project Manager & Telemetry'), 'Project Manager button label must not mention Telemetry')
assert.ok(!client.includes('Project Manager + Telemetry'), 'Project Manager button label must not mention Telemetry')
assert.ok(client.includes("'projects.menuTelemetry': 'Telemetry'"), 'Telemetry must remain an inner Project Manager option')
assert.ok(client.includes("'app.memory.title': 'Memory'"))
assert.ok(client.includes("'app.watchdog.title': 'Watchdog'"))

// Hold to Speak uses the same native speech Remote and browser capture path as
// the installed voice input plugin, not a visual-only control.
assert.ok(client.includes('remote.speech'))
assert.ok(client.includes("'remote:speech'"))
assert.ok(client.includes('speech.transcribe'))
assert.ok(client.includes('speech.catalog'))
assert.ok(client.includes('getUserMedia'))
assert.ok(client.includes('MediaRecorder'))
assert.ok(client.includes('function parseDesktopVoiceCommand'))
assert.ok(client.includes('voicePrompt'))
assert.ok(client.includes("const [voicePanelOpen, setVoicePanelOpen] = useState(false)"))
assert.ok(client.includes("const [voicePanelMinimized, setVoicePanelMinimized] = useState(false)"))
assert.ok(client.includes("'data-aiosn-voice-panel'"))
assert.ok(client.includes("'data-aiosn-app'"))
assert.ok(client.includes("className: 'aiosn-voice-panel'"))
assert.match(client, /prev\.concat\(\[\{ id, desktopId: activeDesktopId,[^\n]*maximized: true, minimized: false \}\]\)/)
assert.ok(client.includes('/aios-shell/api/tts'))
assert.ok(client.includes('speakVoiceText'))
assert.ok(client.includes('onAssistantReply'))
assert.ok(client.includes('voiceSpeaking'))
assert.ok(client.includes('voiceMuted'))
assert.ok(client.includes('windowControls'))
assert.ok(client.includes('aiosn-voice-select'))
assert.ok(client.includes('aiosn-voice-restore'))
assert.ok(client.includes("className: 'aiosn-top-icon'"))
assert.ok(client.includes("'aiosn-display-btn is-icon'"))
assert.ok(!client.includes("h('span', null, t('chat.native'))"))
assert.ok(client.includes("kind === 'volume'"))
assert.ok(client.includes("kind === 'speak'"))
assert.ok(client.includes('const homeApps = useMemo'))
assert.ok(client.includes("openApp('starter-app')"))
assert.ok(client.includes("openApp('deliverables')"))
assert.ok(client.includes('.aiosn-split-app > .aiosn-companion-pane { flex: 1 1 0; width: 0; min-width: 0; border: 0; border-radius: 0; border-left: 1px solid var(--aios-border-subtle); background: transparent; }'), 'split companion pane must be flat with a hairline seam, not a nested card')
assert.ok(client.includes('.aiosn-split-app > .aiosn-chat-pane { flex: 0 1 45%; width: 45%; min-width: 0; border: 0; border-radius: 0; background: transparent; }'), 'split chat pane must be flat (no card border/radius/background) inside the window')
assert.ok(client.includes('display: flex; align-items: stretch; gap: 0;') && client.includes('padding: 0; overflow: hidden;'), 'split panes meet at the hairline with no gap/padding card frame')
// Modern transcript formatting (owner 2026-12-29 20:15 PT): assistant plain full-width narration, one soft borderless user bubble, no repeated role labels, 14px/1.62 rhythm, 20px/18px spacing.
assert.ok(client.includes('.aiosn-chat-bubble { max-width: 82%; padding: 10px 14px; border: 0; border-radius: 16px 16px 4px 16px; background: color-mix(in srgb, var(--aios-accent) 16%, var(--aios-surface-elevated)); }'), 'the only message bubble is one soft borderless user bubble')
assert.ok(client.includes('.aiosn-chat-bubble.is-pending { max-width: 100%; padding: 0; border-radius: 0; background: transparent; font-size: 13px; color: var(--aios-text-muted); }'), 'the thinking row is plain muted text, not a box')
assert.ok(!client.includes('aiosn-chat-role'), 'no per-message role label boxes in the transcript')
assert.ok(client.includes('.aiosn-chat-messages { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 20px 20px 24px; display: flex; flex-direction: column; gap: 18px; }'), 'modern transcript spacing: 20px/24px padding and 18px gap')
assert.ok(client.includes('.aiosn-chat-text { font-size: 14px; line-height: 1.62;'), 'transcript body text is 14px/1.62')
assert.ok(client.includes('.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-p { margin: 0 0 12px; }'), 'assistant markdown paragraphs get a modern 12px rhythm')
assert.ok(chatThreadSrc.includes("message.role === 'user'") && chatThreadSrc.includes("? h('div', { className: 'aiosn-chat-bubble' },") && chatThreadSrc.includes(": h('div', { className: 'aiosn-chat-text' }, h(FormattedChatText, { text: message.text })),"), 'ChatThread: only the user row is a bubble; assistant rows are plain full-width text')
assert.ok(client.includes("className: 'aiosn-split-app is-content-split', 'data-aiosn-content-split': win.id"))
assert.ok(client.includes('.aiosn-content-scroll {'))
assert.equal(client.split("className: 'aiosn-drawer-item-icon'").length - 1, 17, 'the Menu drawers add Container to the user and Admin entries')
assert.ok(client.includes("t('userMenu.switchTheme', { mode:"), 'footer Light/Dark control must stay')
assert.ok(!client.includes("t('userMenu.appearance')"), 'Menu drawer must not duplicate Light/Dark as an Appearance item')
// Footer collapse: bottom-left icons are gone; Admin controls is reached from the user/Menu drawer.
const adminDrawerStart = client.indexOf("adminDrawerOpen && canAdminister && h('div', { className: 'aiosn-drawer-scrim is-left'")
const userDrawerStart = client.indexOf("userDrawerOpen && h('div', { className: 'aiosn-drawer-scrim is-right'")
const footerStart = client.indexOf("workMode === 'developer' && h('footer', { className: 'aiosn-shell-footer' },")
const onboardingStart = client.indexOf("!ownerDemo && profileState.status === 'loading' && h('div', { className: 'aiosn-onboarding'", footerStart)
assert.ok(adminDrawerStart > 0 && userDrawerStart > adminDrawerStart && footerStart > userDrawerStart && onboardingStart > footerStart, 'Admin drawer, user drawer and footer render slices must be locatable in order')
const adminDrawerJsx = client.slice(adminDrawerStart, userDrawerStart)
const userDrawerJsx = client.slice(userDrawerStart, footerStart)
const footerJsx = client.slice(footerStart, onboardingStart)
assert.ok(adminDrawerJsx.includes("t('admin.title')") && adminDrawerJsx.includes("t('admin.memory')") && adminDrawerJsx.includes("t('admin.watchdog')"), 'Admin drawer must keep its Memory and Watchdog entries')
assert.ok(adminDrawerJsx.includes("t('admin.design')") && adminDrawerJsx.includes("t('admin.spec')") && adminDrawerJsx.includes("t('admin.deliverables')") && adminDrawerJsx.includes("t('admin.starter')") && adminDrawerJsx.includes("t('admin.accounts')") && adminDrawerJsx.includes("openApp('platform-accounts')"), 'Admin drawer must keep Design Settings, Developer API, Deliverables, Starter App and User Manager')
assert.ok(adminDrawerJsx.includes("openApp('memory')") && adminDrawerJsx.includes("openApp('watchdog')"), 'Memory and Watchdog must still open from the Admin drawer')
assert.ok(adminDrawerJsx.includes("openApp('container')") && adminDrawerJsx.includes("t('admin.container')"), 'the Admin drawer must open the first-class Container surface')
assert.ok(!adminDrawerJsx.includes("t('userMenu.admin')"), 'the Admin controls entry belongs in the user/Menu drawer, not the Admin drawer')
assert.ok(userDrawerJsx.includes("'userMenu.admin': 'Admin controls'") || client.includes("'userMenu.admin': 'Admin controls'"), 'Admin controls must have its own i18n title')
assert.ok(client.includes("'userMenu.admin': 'Admin controls'") && client.includes("'userMenu.adminDesc': 'Settings, developer tools, Memory, Watchdog and User Manager.'"), 'Admin controls needs its title and description keys')
assert.ok(userDrawerJsx.includes("canAdminister && h('button', { type: 'button', className: 'aiosn-drawer-item', 'data-aiosn-user-admin': 'true', onClick: () => { setUserDrawerOpen(false); setAdminDrawerOpen(true) } },"), 'the user drawer Admin controls entry must be gated by canAdminister, close the user drawer and open the Admin drawer')
assert.equal(userDrawerJsx.split("'data-aiosn-user-admin': 'true'").length - 1, 1, 'the Admin controls entry must render exactly once in the user drawer')
const userAdminEntryPos = userDrawerJsx.indexOf("'data-aiosn-user-admin': 'true'")
assert.ok(userDrawerJsx.slice(userAdminEntryPos - 90, userAdminEntryPos).includes("canAdminister && h('button', { type: 'button', className: 'aiosn-drawer-item',"), 'the Admin controls entry must be rendered only under canAdminister')
assert.ok(userDrawerJsx.includes("h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'sliders', size: 18 })),") && userDrawerJsx.includes("t('userMenu.admin')") && userDrawerJsx.includes("t('userMenu.adminDesc')"), 'the Admin controls entry needs the sliders glyph tile, title and description')
const userAdminPos = userDrawerJsx.indexOf("t('userMenu.admin')")
const userVideoPos = userDrawerJsx.indexOf("t('userMenu.videoReviewer')")
const userOpenChatPos = userDrawerJsx.indexOf("t('userMenu.openChat')")
const userListOpenPos = userDrawerJsx.indexOf("h('div', { className: 'aiosn-drawer-list' }")
assert.ok(userListOpenPos > 0 && userOpenChatPos > userListOpenPos && userAdminPos > userVideoPos && userVideoPos > userOpenChatPos, 'the Admin controls entry must sit below the Open Chat and work-app items in the user drawer list')
assert.ok(userDrawerJsx.includes("openApp('open-chat')") && userDrawerJsx.includes("onClick: () => { setUserDrawerOpen(false); openApp('open-chat') }"), 'Open Chat must stay reachable from the user/Menu drawer')
assert.ok(userDrawerJsx.includes("t('userMenu.profile')") && userDrawerJsx.includes("openWindow('profile')") && userDrawerJsx.includes("openWindow('chat-canvas')") && userDrawerJsx.includes("openWindow('project-manager')") && userDrawerJsx.includes("openWindow('video-reviewer')"), 'the user drawer must keep Profile and the work apps')
// Slim footer: empty left spacer, centered Chat launcher pill, no Admin/Chat/Memory/Watchdog icons; right group unchanged.
assert.ok(footerJsx.includes("h('div', { className: 'aiosn-footer-group aiosn-footer-spacer', 'aria-hidden': 'true' }),"), 'the footer left group must be an empty aria-hidden spacer')
assert.ok(footerJsx.includes("h('div', { className: 'aiosn-footer-center' },"), 'the footer center must be the launcher group')
assert.ok(footerJsx.indexOf('aiosn-footer-spacer') < footerJsx.indexOf('aiosn-chat-launcher') && footerJsx.indexOf('aiosn-chat-launcher') < footerJsx.indexOf("className: 'aiosn-footer-group is-end'"), 'the spacer, then the Chat launcher, then the right group must be the footer order')
for (const oldKey of ['footer.admin', 'footer.chat', 'footer.memory', 'footer.watchdog']) {
  assert.ok(!client.includes("'" + oldKey + "'"), 'removed footer i18n key must be gone: ' + oldKey)
}
assert.ok(!footerJsx.includes('AppGlyph') && !footerJsx.includes("'⚙'") && !footerJsx.includes("kind: 'shield'") && !footerJsx.includes("kind: 'files'"), 'the footer must render no bottom-left app icons')
assert.ok(!footerJsx.includes("t('admin.title')") && !footerJsx.includes("t('footer.admin')") && !footerJsx.includes("t('footer.chat')") && !footerJsx.includes("t('footer.memory')") && !footerJsx.includes("t('footer.watchdog')"), 'the footer must render no Admin/Chat/Memory/Watchdog buttons')
assert.ok(!footerJsx.includes("openWindow('memory')") && !footerJsx.includes("openWindow('watchdog')") && !footerJsx.includes("openApp('open-chat')"), 'the footer must not open Memory, Watchdog or Open Chat directly')
assert.ok(footerJsx.includes("t('userMenu.switchTheme', { mode:"), 'the footer Light/Dark toggle must stay')
assert.ok(footerJsx.includes("'aria-label': t('userMenu.title'), onClick: () => { setAdminDrawerOpen(false); setUserDrawerOpen((open) => !open) }"), 'the footer Menu button must stay')
assert.ok(footerJsx.includes("className: 'aiosn-user-chip', title: t('userMenu.profile'),") && footerJsx.includes("openWindow('profile')"), 'the footer user chip must stay and open Profile')
assert.ok(footerJsx.includes("h('div', { className: 'aiosn-footer-group is-end' },"), 'the right footer group must stay')
// Footer center = ONE compact Chat launcher pill toggling the full-height Open Chat overlay; no chat input remains.
assert.ok(footerJsx.includes("h(OpenChatIcon, { size: 22 }),") && footerJsx.includes("h('span', null, t('chat.launcherLabel')),"), 'the launcher pill must show the OpenChatIcon + Chat label')
assert.ok(footerJsx.includes("className: 'aiosn-chat-launcher' + (chatOverlayVisible ? ' is-active' : ''),") && footerJsx.includes("'aria-label': t('chat.launcherAria'), title: t('chat.launcherAria'),") && footerJsx.includes("'aria-pressed': chatOverlayVisible ? 'true' : 'false',") && footerJsx.includes("'data-testid': 'aios-chat-launcher', 'data-aiosn-chat-launcher': 'global',") && footerJsx.includes('onClick: toggleChatOverlay,'), 'the launcher must toggle the overlay and expose active/pressed state + stable test hooks')
assert.equal(footerJsx.split('h(ChatComposer, {').length - 1, 0, 'the footer must not render ChatComposer')
assert.ok(!footerJsx.includes("h('form'") && !footerJsx.includes("h('textarea'") && !footerJsx.includes("type: 'textarea'") && !footerJsx.includes("type: 'select'") && !footerJsx.includes("type: 'file'") && !footerJsx.includes('aiosn-composer-card'), 'the footer must render no composer, form, textarea, select or file input')
assert.ok(!footerJsx.includes('footerDraft') && !footerJsx.includes('footerImage') && !footerJsx.includes('footerPrompt') && !footerJsx.includes('footerStop') && !footerJsx.includes('sendFooterMessage') && !footerJsx.includes('footerSending') && !footerJsx.includes('footerCreating'), 'the footer must render no draft/image/sending/creating composer state')
// The big Hold-to-Speak PTT circle + label are gone; the overlay composer mic keeps the voice path.
assert.ok(!client.includes('aiosn-ptt-btn') && !client.includes('aiosn-footer-ptt') && !client.includes('aiosn-ptt-label') && !client.includes('voicePttLabel'), 'the big footer PTT button, label and their CSS must be gone')
assert.ok(!footerJsx.includes('aiosn-ptt') && !footerJsx.includes("h('span', null, t('home.pttLabel'))"), 'the footer must render no Hold to Speak label or PTT circle')
// Overlay + per-pane composer state in Desktop (no footer composer/footerPrompt/footerStop/active-surface routing).
const desktopSource = client.slice(client.indexOf('    function Desktop({'), client.indexOf('    class DesktopBoundary'))
assert.ok(desktopSource.length > 0, 'Desktop source must be locatable')
assert.ok(desktopSource.includes('const [chatOverlayOpen, setChatOverlayOpen] = useState(false)') && desktopSource.includes('const [chatOverlaySide, setChatOverlaySide] = useState(() => readChatOverlaySide())') && desktopSource.includes("const [openChatSessionId, setOpenChatSessionId] = useState('')"), 'Desktop must own the overlay open state, persisted dock side and overlay session')
assert.ok(desktopSource.includes('const openChatOverlay = useCallback((targetSessionId) => {') && desktopSource.includes('setOpenChatSessionId(String(targetSessionId))') && desktopSource.includes('setChatOverlayOpen(true)'), 'Desktop must expose openChatOverlay(targetSessionId) for the tile/menu/handoff openers')
assert.ok(desktopSource.includes('const toggleChatOverlay = useCallback(() => setChatOverlayOpen((open) => !open), [])'), 'Desktop must expose toggleChatOverlay for the footer launcher')
assert.ok(desktopSource.includes('const closeChatOverlay = useCallback(() => {') && desktopSource.includes('setChatOverlayOpen(false)') && desktopSource.includes("setOpenChatView('chat')"), 'Desktop must expose closeChatOverlay (closes + resets the view to Chat)')
assert.ok(desktopSource.includes('const toggleChatOverlaySide = useCallback(() => {') && desktopSource.includes("const next = current === 'right' ? 'left' : 'right'") && desktopSource.includes('rememberChatOverlaySide(next)'), 'Desktop must expose the persisting dock-side toggle')
assert.ok(client.includes("const CHAT_OVERLAY_SIDE_STORAGE_KEY = 'aios.chat-overlay.side.v1'") && client.includes("function readChatOverlaySide() {") && client.includes("function rememberChatOverlaySide(side) {"), 'the overlay side preference must persist under aios.chat-overlay.side.v1 (default right)')
for (const gone of ['footerDraft', 'footerImage', 'footerPrompt', 'footerStop', 'footerSending', 'footerCreating', 'chatSurfaceSessions', 'chatSurfaceHandoff', 'readChatSurface', 'activeChatSurface', 'activeChatInfo', 'sendFooterMessage', 'startFooterConversation', 'stopFooterRun', 'attachBrowserCapture', 'pickFooterImage', 'removeFooterImage', 'consumeFooterPrompt', 'consumeFooterStop', 'setChatSurfaceSession', 'chatTargetSessionId', 'footerMicPressRef', 'footerInputRef', 'footerFileRef', 'footerPromptSequenceRef', 'footerStopSequenceRef']) {
  assert.ok(!client.includes(gone), 'old footer/active-surface routing token must be gone: ' + gone)
}
assert.equal(desktopSource.split("if (id === 'open-chat') { setChatOverlayOpen(true); return }").length - 1, 2, 'openWindow and openApp must both route open-chat to the overlay (never a window)')
assert.ok(desktopSource.includes('openChatOverlay(row.id)') && !desktopSource.includes("setChatSurfaceSession('chat-browser', row.id)"), 'the Chat Agents list must open the overlay on the chosen session')
assert.ok(desktopSource.includes('const finishFrontDoorToChat = useCallback((updated) => {') && desktopSource.includes("openApp('open-chat')"), 'the front-door Open Chat handoff must go through openApp/open-chat (overlay)')
// Overlay JSX in the developer stage: keyed sibling, controlled view/session, side toggle/close, hold-to-speak mic controls.
assert.ok(desktopSource.includes('chatOverlayVisible && h(OpenChatOverlay, {') && desktopSource.includes("key: 'chat-overlay',") && desktopSource.includes('t, sessions, getConversation: conversation, onOpenApp: openApp,') && desktopSource.includes('sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession,') && desktopSource.includes('view: openChatView, onViewChange: setOpenChatView,') && desktopSource.includes('sessionId: openChatSessionId, onSessionChange: setOpenChatSessionId,') && desktopSource.includes('side: chatOverlaySide, onToggleSide: toggleChatOverlaySide, onClose: closeChatOverlay,'), 'the developer stage must render the OpenChatOverlay with controlled view/session and side toggle/close')
assert.ok(desktopSource.includes('micControls: {') && desktopSource.includes('active: voiceBusy,') && desktopSource.includes('void startVoice()') && desktopSource.includes('void finishVoice()') && desktopSource.includes('chatMicPressRef.current = false; cancelVoice()') && desktopSource.includes('onLost: () => {'), 'the overlay composer mic must use the hold-to-speak startVoice/finishVoice/cancelVoice handlers')
assert.ok(desktopSource.includes("voicePanelVisible && h('aside', {\n            key: 'voice-panel',") && desktopSource.includes("voicePanelMinimizedVisible && h('button', {\n            key: 'voice-restore',") && desktopSource.includes("displayMode === 'desktop' ? h(React.Fragment, { key: 'desktop-content' },") && desktopSource.includes("h('div', { key: 'overview-desktops', className: 'aiosn-overview' },") && desktopSource.includes("h('div', { key: 'overview-agents', className: 'aiosn-overview' },"), 'stage siblings must be keyed so coupling/uncoupling the overlay or voice panel never remounts open windows')
// closeWindow cleans the window only (no shell pending state); overlay reset happens on profile/surface reset + front door.
const closeWindowStart = desktopSource.indexOf('const closeWindow = useCallback((id) => {')
const closeWindowSrc = desktopSource.slice(closeWindowStart, desktopSource.indexOf('const minimizeWindow = useCallback', closeWindowStart))
assert.ok(closeWindowSrc.includes('setWindows((prev) => prev.filter((win) => win.id !== id))') && closeWindowSrc.includes("setFocusedWindowId((current) => current === id ? '' : current)") && !closeWindowSrc.includes('footer') && !closeWindowSrc.includes('chatOverlay') && !closeWindowSrc.includes('openChat'), 'closeWindow must only remove/focus the window; closing a window must not touch the overlay or footer state')
const resetSnippet = "setChatOverlayOpen(false)\n        setOpenChatView('chat')\n        setOpenChatSessionId('')\n        chatMicPressRef.current = false"
assert.ok(desktopSource.split(resetSnippet).length - 1 >= 3, 'profile identity reset, profile surface reset and requireFrontDoor must close the overlay, reset its view, clear its session and clear the hold-to-speak press flag')
// Voice path unchanged: hold-to-speak mic -> handleVoiceTranscript -> deliverVoiceChat -> voicePrompt + VOICE_MODE_PREFIX; commands local.
assert.ok(desktopSource.includes("const deliverVoiceChat = (text) => {") && desktopSource.includes('voicePromptSequenceRef.current += 1') && desktopSource.includes('setVoicePrompt({ id: voicePromptSequenceRef.current, text })') && desktopSource.includes('setVoicePanelOpen(true)') && desktopSource.includes('setVoicePanelMinimized(false)') && desktopSource.includes("setDisplayMode('desktop')") && desktopSource.includes("return t('voice.sentToChat', { text: preview })"), 'the hold-to-speak mic must keep the shared voicePrompt delivery into the docked Voice chat panel')
assert.ok(desktopSource.includes('const handleVoiceTranscript = (text, options) => {') && desktopSource.includes("if (command.type === 'chat') {") && desktopSource.includes('return deliverVoiceChat(command.text)') && desktopSource.includes('const finishVoice = async () => {') && desktopSource.includes('const feedback = handleVoiceTranscript(text)'), 'speech transcripts must keep routing chat through deliverVoiceChat and commands locally')
assert.ok(desktopSource.includes("if (command.type === 'open') {") && desktopSource.includes('openApp(command.appId)'), 'voice commands must keep opening apps through openApp (open chat routes to the overlay)')
// ChatComposer is presentational; ChatSurface owns the composer state (no shell state inside).
assert.ok(!chatComposerSrc.includes('footerDraft') && !chatComposerSrc.includes('footerPrompt') && !chatComposerSrc.includes('footerStop') && !chatComposerSrc.includes('openWindow(') && !chatComposerSrc.includes('chatOverlayOpen'), 'ChatComposer must be a presentational component (no shell state or window routing)')
assert.ok(!chatSurfaceSrc.includes('footerDraft') && !chatSurfaceSrc.includes('sendFooterMessage') && !chatSurfaceSrc.includes('footerImage') && !chatSurfaceSrc.includes('chatOverlayOpen'), 'the shell/footer composer state must not live inside ChatSurface')
// Slim footer CSS: three-column bar (76px, 10px 22px padding), launcher pill, right group never wraps/overlaps; ChatComposer variants styled.
const footerCssStart = client.indexOf('.aiosn-shell-footer {\n  flex: 0 0 auto; display: grid;')
const footerCssEnd = client.indexOf('.aiosn-drawer-scrim {', footerCssStart)
assert.ok(footerCssStart > 0 && footerCssEnd > footerCssStart, 'footer CSS must be locatable')
const footerCss = client.slice(footerCssStart, footerCssEnd)
assert.ok(footerCss.includes('grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)') && footerCss.includes('align-items: center; gap: 16px;') && footerCss.includes('min-height: 76px; padding: 10px 22px;'), 'the footer must be the slim three-column bar again (76px, 10px 22px padding, minmax(0,1fr) auto minmax(0,1fr))')
assert.ok(footerCss.includes('.aiosn-footer-group { display: flex; align-items: center; gap: 14px; min-width: 0; }') && footerCss.includes('.aiosn-footer-spacer { min-width: 0; }') && footerCss.includes('.aiosn-footer-center { display: flex; align-items: center; justify-content: center; min-width: 0; }'), 'the launcher group and spacer must be allowed to shrink without overflowing')
assert.ok(footerCss.includes('.aiosn-chat-launcher {') && footerCss.includes('height: 40px; padding: 0 16px 0 12px; border-radius: 999px;') && footerCss.includes('.aiosn-chat-launcher.is-active {') && footerCss.includes('.aiosn-chat-launcher:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }'), 'the Chat launcher pill must be styled with an active state and focus ring')
assert.ok(footerCss.includes('.aiosn-footer-group.is-end { justify-content: flex-end; flex-wrap: nowrap; }'), 'the right footer group must stay on one line')
assert.ok(footerCss.includes('appearance: none; flex: none; display: inline-flex; flex-direction: column; align-items: center; gap: 4px;'), 'footer buttons must not shrink')
assert.ok(footerCss.includes('.aiosn-user-chip { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%;') && footerCss.includes('.aiosn-user-avatar { flex: none;'), 'the user chip and avatar must not shrink or overflow')
assert.ok(footerCss.includes('.aiosn-user-copy { display: flex; flex-direction: column; line-height: 1.2; min-width: 0; }') && footerCss.includes('.aiosn-user-copy strong, .aiosn-user-copy span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 132px; }'), 'a long name/role in the user chip must ellipsize on one line instead of wrapping')
assert.ok(!footerCss.includes('.aiosn-footer-composer') && !client.includes('.aiosn-footer-composer') && !client.includes('.aiosn-footer-mic') && !client.includes('.aiosn-footer-attach') && !client.includes('.aiosn-footer-new') && !client.includes('.aiosn-footer-send') && !client.includes('.aiosn-footer-stop') && !client.includes('aiosn-footer-input'), 'the old footer composer/mic/attach/new/send/stop CSS must be gone')
assert.ok(client.includes('.aiosn-composer-card {') && client.includes('max-width: 760px; min-width: 0; margin: 0 auto;') && client.includes('.aiosn-composer-input {') && client.includes('min-height: 36px; max-height: 200px;'), 'the native composer card/input CSS must stay for ChatComposer (overlay + split + player variants)')
assert.ok(client.includes('.aiosn-overlay-composer-card { max-width: 100%; margin: 0; padding: 8px 0 0; }') && client.includes('.aiosn-overlay-composer-card .aiosn-composer-session { max-width: 186px; }') && client.includes('.aiosn-split-composer-card { max-width: 100%; margin: 0; padding: 8px 0 0; }') && client.includes('.aiosn-split-composer-card .aiosn-composer-session { max-width: 186px; }') && client.includes('.aiosn-player-composer-card { width: auto; max-width: 100%; margin: 0 8px 8px; padding: 8px 0 0; }'), 'ChatComposer variant CSS must cover the overlay/split/player cards')
assert.ok(client.includes('.aiosn-chat-mic.is-active { color: var(--aios-accent); background: var(--aios-accent-soft); box-shadow: 0 0 0 2px var(--aios-accent-border); }') && client.includes('.aiosn-composer-session .aiosn-select:disabled { opacity: 0.65; cursor: default; }') && client.includes('.aiosn-chat-stop { background: transparent; color: var(--aios-text-primary); }') && client.includes('.aiosn-chat-send.is-busy { opacity: 0.68; }') && client.includes('.aiosn-composer-send-spinner { animation: aiosn-composer-spin 0.8s linear infinite; }') && client.includes('@keyframes aiosn-composer-spin'), 'ChatComposer variant CSS must cover the active mic, disabled select, Stop, busy Send and spinner')
assert.ok(client.includes('.aiosn-player-chat .aiosn-composer-card {') && client.includes('background: #121d2c; -webkit-backdrop-filter: none; backdrop-filter: none;'), 'the player panel must keep its opaque composer card treatment')
assert.ok(client.includes('.aiosn-player-chat-body > .aiosn-chat-pane {') && client.includes('.aiosn-composer-circle.is-recording'), 'the player chat pane and recording mic styles must stay')
assert.ok(client.includes('@media (max-width: 720px) {\n  .aiosn-shell-footer { grid-template-columns: minmax(0, 1fr) auto; gap: 10px; padding: 10px 14px; min-height: 68px; }\n  .aiosn-footer-spacer { display: none; }\n  .aiosn-footer-center { justify-content: flex-start; }\n}'), 'on narrow viewports the footer drops to two columns (launcher left, right group right)')
assert.ok(!client.includes('@media (max-width: 1024px) {\n  .aiosn-shell-footer { grid-template-columns: minmax(0, 1fr);'), 'the old stacked footer composer layout must be gone')
// Footer controls use stroked SVG glyphs (currentColor), not text emoji.
assert.ok(!footerJsx.includes("'☀'") && !footerJsx.includes("'☾'") && !footerJsx.includes("'☰'"), 'the footer must not use text/emoji glyphs for theme or menu')
assert.ok(footerJsx.includes("h('circle', { cx: 12, cy: 12, r: 4 })") && footerJsx.includes("h('path', { d: 'M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z' })") && footerJsx.includes("h('path', { d: 'M4 7h16M4 12h16M4 17h16' })"), 'the footer theme and Menu controls must use inline stroked SVG sun/moon and menu glyphs')
assert.ok(footerJsx.includes("fill: 'none', stroke: 'currentColor'"), 'footer glyphs must inherit the footer button colour via currentColor')
assert.ok(footerJsx.includes("design.mode === 'dark' ? t('footer.themeLight') : t('footer.themeDark')") && footerJsx.includes("t('userMenu.switchTheme', { mode:"), 'the Light/Dark label and switch-theme title must stay')
assert.ok(client.includes("'chat.sending': 'Sending…'") && client.includes("'chat.launcherLabel': 'Chat'") && client.includes("'chat.launcherAria': 'Open Chat'") && client.includes("'chat.overlayAria': 'Open Chat'") && client.includes("'chat.overlayClose': 'Close Open Chat'") && client.includes("'chat.dockLeft': 'Dock Open Chat on the left'") && client.includes("'chat.dockRight': 'Dock Open Chat on the right'"), 'the overlay/launcher/composer copy keys must exist')
assert.ok(!client.includes("'chat.footerSent'") && !client.includes("'chat.footerSending'") && !client.includes("'chat.footerPlaceholder'"), 'the old footer chat copy keys must be gone')
// Footer controls use stroked SVG glyphs (currentColor), not text emoji.
assert.ok(!footerJsx.includes("'☀'") && !footerJsx.includes("'☾'") && !footerJsx.includes("'☰'"), 'the footer must not use text/emoji glyphs for theme or menu')
assert.ok(footerJsx.includes("h('circle', { cx: 12, cy: 12, r: 4 })") && footerJsx.includes("h('path', { d: 'M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z' })") && footerJsx.includes("h('path', { d: 'M4 7h16M4 12h16M4 17h16' })"), 'the footer theme and Menu controls must use inline stroked SVG sun/moon and menu glyphs')
assert.ok(footerJsx.includes("fill: 'none', stroke: 'currentColor'"), 'footer glyphs must inherit the footer button colour via currentColor')
assert.ok(footerJsx.includes("design.mode === 'dark' ? t('footer.themeLight') : t('footer.themeDark')") && footerJsx.includes("t('userMenu.switchTheme', { mode:"), 'the Light/Dark label and switch-theme title must stay')
assert.ok(client.includes('mask-image: linear-gradient(to bottom, transparent 0, #000 14px'))
assert.ok(!client.includes('Voice capture is owned by the native Harness composer'))
assert.ok(client.includes("fetchJson('/aios-watchdog/security')"))
assert.ok(client.includes('aiosn-watchdog-posture'))
assert.ok(client.includes('aiosn-watchdog-attention'), 'Watchdog must render an explanatory attention banner')
assert.ok(client.includes('attentionChecks'), 'Watchdog must list the concrete checks behind the posture')
assert.ok(client.includes('attentionGroups'), 'Watchdog must offer actions for the flagged groups')
assert.ok(client.includes('setSection(group.id)'), 'Watchdog attention action must navigate to a flagged section')
assert.ok(client.includes("'watchdog.attentionWhat'"), 'Watchdog attention banner needs an owner-facing heading')
assert.ok(client.includes("t('watchdog.autoWatchOn')"))
assert.ok(client.includes("const [section, setSection] = useState('menu')"))
for (const menuKey of ['watchdog.menuPrompt', 'watchdog.menuProtection', 'watchdog.menuActivity', 'watchdog.menuIdentity', 'watchdog.menuPasswords', 'watchdog.menuAgents', 'watchdog.menuConnections', 'watchdog.menuPermissions', 'watchdog.menuReviews', 'watchdog.back']) {
  assert.ok(client.includes("'" + menuKey + "':"), 'missing intent menu key: ' + menuKey)
}
assert.ok(client.includes("titleKey: 'watchdog.menuProtection'"))
assert.ok(client.includes("titleKey: 'watchdog.menuActivity'"))
assert.ok(client.includes("titleKey: 'watchdog.menuIdentity'"))
assert.ok(client.includes("menuButton('passwords', 'watchdog.menuPasswords'"))
assert.ok(client.includes("menuButton('agents', 'watchdog.menuAgents'"))
assert.ok(client.includes("menuButton('connections', 'watchdog.menuConnections'"))
assert.ok(client.includes("menuButton('permissions', 'watchdog.menuPermissions'"))
assert.ok(client.includes("menuButton('reviews', 'watchdog.menuReviews', 'video')"))
assert.ok(!client.includes("menuButton('governance'"))
for (const key of ['/api/watchdog-admin/credentials', '/api/watchdog-admin/approvals', '/project-office/agents', '/api/aios-watchdog/connections', '/api/aios-watchdog/permissions']) {
  assert.ok(client.includes("'" + key + "'"), 'missing Watchdog route: ' + key)
}
for (const key of ['watchdog.menuPasswords', 'watchdog.menuConnections', 'watchdog.menuReviews', 'watchdog.reviewsNote', 'watchdog.reviewsNone', 'watchdog.reviewsOpen', 'watchdog.reviewArtifactsTitle', 'watchdog.reviewArtifactsHint', 'watchdog.reviewArtifactsNone', 'watchdog.reviewArtifactsError', 'watchdog.reviewArtifactsUnavailable', 'watchdog.reviewArtifactsRefresh', 'watchdog.reviewVideosTitle', 'watchdog.reviewVideosNote', 'watchdog.reviewArtifactBlocker', 'watchdog.reviewArtifactReasoning', 'watchdog.reviewArtifactOptions', 'watchdog.reviewArtifactRecommended', 'watchdog.reviewArtifactOwnerDecision', 'watchdog.reviewArtifactAcceptOption', 'watchdog.reviewArtifactDecline', 'watchdog.reviewArtifactDefer', 'watchdog.reviewArtifactComment', 'watchdog.reviewArtifactBlockedNoOptions', 'watchdog.vaultNewSecret', 'watchdog.vaultSecretName', 'watchdog.passwordValue', 'watchdog.accessRequests', 'watchdog.accessLiveAgents', 'watchdog.approve', 'watchdog.deny', 'watchdog.activationRunner', 'watchdog.mcpTools', 'watchdog.connectionsProviders', 'watchdog.connectionsMcp', 'watchdog.openVault']) {
  assert.ok(client.includes("'" + key + "':"), 'missing Watchdog vault/access key: ' + key)
}
assert.ok(client.includes("const CUSTOM_VAULT_REFS_KEY = 'aios_native_watchdog_custom_credential_refs_v1'"), 'vault must remember custom secret names only')
assert.ok(client.includes('function readCustomVaultRefs()'), 'vault must read remembered custom refs')
assert.ok(client.includes('function rememberCustomVaultRef(ref)'), 'vault must remember custom refs after save')
assert.ok(client.includes("fetchJson(statusUrl)") && client.includes("'/aios-watchdog/credentials?refs=' + encodeURIComponent"), 'vault must request custom ref metadata')
assert.ok(client.includes("type: 'password', autoComplete: 'new-password'"), 'vault value input must stay masked')
for (const key of ['watchdog.connectionAdd', 'watchdog.connectionSaveStaged', 'watchdog.connectionSaveEnable', 'watchdog.connectionStageAction', 'watchdog.connectionEnableAction', 'watchdog.connectionRemoveAction', 'watchdog.connectionConnecting', 'watchdog.permissionsAgent', 'watchdog.permissionsAllow', 'watchdog.permissionsBlock', 'watchdog.permissionsSave', 'watchdog.permissionsReset', 'watchdog.permissionsEnforcedNote']) {
  assert.ok(client.includes("'" + key + "':"), 'missing staging/permissions key: ' + key)
}
for (const key of ['watchdog.connectionOAuthNote', 'watchdog.connectionSecretValue', 'watchdog.connectionSecretSave', 'watchdog.connectionSecretSaving', 'watchdog.connectionSecretSaved', 'watchdog.connectionSecretError']) {
  assert.ok(client.includes("'" + key + "':"), 'missing connection secret/OAuth key: ' + key)
}
assert.ok(client.includes('const saveConnectionSecret = async () =>'), 'connection form must create a Vault secret inline')
assert.ok(client.includes("reason: 'Owner saved a connection secret from AI OS Watchdog Connections'"), 'connection secret must use the existing owner credential route')
assert.ok(client.includes("type: 'password', autoComplete: 'new-password'"), 'connection secret value must stay masked')
assert.ok(client.includes('connectionForm.secretValue'), 'connection secret value must be cleared after save')
assert.ok(client.includes("'watchdog.connectionAuthOAuth'"), 'Watchdog Connections must offer the OAuth auth mode supported by the installed DSH 0.4.0-rc.1 runtime')
assert.ok(!client.includes('OAuth MCP connections are not available in this DSH runtime'), 'the stale no-OAuth copy must be removed')
assert.ok(client.includes("fetch('/api/aios-watchdog/connections'"))
assert.ok(client.includes("fetch('/api/aios-watchdog/permissions'"))
assert.ok(client.includes("postWatchdogJson('/api/aios-watchdog/connections'"))
assert.ok(client.includes("postWatchdogJson('/api/aios-watchdog/permissions'"))
assert.ok(client.includes('type: \'checkbox\''), 'permissions UI must expose selectable tools/connections')
assert.ok(client.includes("agent.role && typeof agent.role === 'object'"), 'Agents must render the role key, not the role object')
assert.ok(client.includes("const objectSummary = (value, preferred) =>"), 'Agents must summarise target/risk objects instead of rendering [object Object]')
assert.ok(client.includes("const isOpenApproval = (entry) =>"), 'Agents must list only actionable open approval requests')
assert.ok(!client.includes("t('watchdog.groupProtection')"), 'Watchdog sections must open one at a time, not render on one page')
for (const projectMenuKey of ['projects.menuPrompt', 'projects.menuProjects', 'projects.menuGoals', 'projects.menuTelemetry', 'projects.back']) {
  assert.ok(client.includes("'" + projectMenuKey + "':"), 'missing project menu key: ' + projectMenuKey)
}
assert.ok(client.includes("className: 'aiosn-intent-menu-btn'"))
assert.ok(client.includes("className: 'aiosn-intent-detail-head'"))
const host = read('index.js')
assert.ok(host.includes('entry.oauth = oauth') && host.includes('manager.startAuthorization(name)'), 'Host must pass OAuth config to mcpManager and expose startAuthorization')
assert.ok(host.includes("name: 'container_status'") && host.includes("CONTAINERS_ROUTE"), 'Host must register the container_status tool and the containers route')
assert.ok(host.includes("name: 'resource_status'") && host.includes('createResourceGateRuntime'), 'Host must run the load-time resource gate and register the resource_status tool')
assert.ok(host.includes('recordMachineResourceReport') && host.includes('machine: draft.machine !== undefined ? draft.machine : doc.machine'), 'Host must record the machine resource report in the local user profile and preserve it on profile writes')
const resourceGateSpec = spec.shellExperience.resourceGate
assert.ok(resourceGateSpec && resourceGateSpec.gateId === 'HOST-RESOURCE-GATE' && resourceGateSpec.schema === 'aios.resource-gate/2', 'Spec must document the load-time host resource gate (HOST-RESOURCE-GATE, aios.resource-gate/2)')
assert.ok(resourceGateSpec.tool && resourceGateSpec.tool.name === 'resource_status' && resourceGateSpec.tool.inputs && resourceGateSpec.tool.inputs.refresh && resourceGateSpec.tool.inputs.includeNetwork, 'Spec must document the resource_status tool inputs refresh/includeNetwork')
assert.ok(typeof resourceGateSpec.tool.defaultRedaction === 'string' && resourceGateSpec.tool.defaultRedaction.includes('[recorded in local user profile]'), 'Spec must document the resource_status default redaction placeholder')
assert.ok(typeof resourceGateSpec.profileMachine === 'string' && resourceGateSpec.profileMachine.includes('aios_profiles') && resourceGateSpec.profileMachine.includes('512 KiB'), 'Spec must document the aios_profiles machine record and its size bound')
assert.ok(typeof resourceGateSpec.cli === 'string' && resourceGateSpec.cli.includes('scripts/resource-gate.mjs'), 'Spec must document the resource-gate CLI')
assert.ok(spec.shellExperience.profileManager && typeof spec.shellExperience.profileManager.machine === 'string' && spec.shellExperience.profileManager.machine.includes('aios_profiles') && spec.shellExperience.profileManager.machine.includes('never raw MAC/IP/gateway/subnet'), 'Spec must document that the profile snapshot exposes only machine metadata/booleans, never raw network values')
assert.ok(spec.shellExperience.containers.lifecycle.includes('Session attach/detach is administrator-only') && spec.shellExperience.containers.lifecycle.includes('moves it out of the previous container'), 'Spec must document administrator-only session attach/detach and the move rule')
assert.ok(client.includes("'container.attachAdminOnly': 'Only an administrator can attach or detach sessions until Host session ownership verification is available.'") && client.includes('canAttachSession'), 'Containers UI and Open Chat Container tab must hide attach/detach for non-admins and explain the admin-only rule')
assert.ok(host.includes('aios-desktop-native.container-policy-guard'), 'Host must install the container policy guard')
assert.ok(host.includes('canManageAccounts'), 'Host profile snapshot must gate the account directory to an active admin')
assert.ok(host.includes('accounts: canManageAccounts ? current.accounts.map(publicProfileAccount) : []'), 'Host must return the full local account directory only to an active admin')
assert.ok(host.includes('runtime.adminActor = (doc) =>'), 'Host must have an admin-only actor guard for user management')
assert.ok(host.includes('runtime.createUser = async (input) =>'), 'Host must expose create_user')
assert.ok(host.includes('runtime.setUserRole = async (input) =>'), 'Host must expose set_user_role')
assert.ok(host.includes('runtime.setUserDisabled = async (input) =>'), 'Host must expose set_user_disabled')
assert.ok(host.includes('runtime.createWebProfile = async (input) =>'), 'Host must expose create_web_profile')
assert.ok(host.includes('runtime.createGroup = async (input) =>'), 'Host must expose create_group')
assert.ok(host.includes('runtime.deleteGroup = async (input) =>'), 'Host must expose delete_group')
assert.ok(host.includes('runtime.setGroupMember = async (input) =>'), 'Host must expose set_group_member')
assert.ok(host.includes('runtime.removeGroupMember = async (input) =>'), 'Host must expose remove_group_member')
assert.ok(host.includes("if (!['agency', 'agents'].includes(type))"), 'Host groups must support the Agency and Agents types')
assert.ok(host.includes("role: current.accounts.length === 0 ? 'admin' : 'user'"), 'Only the first signup bootstraps as admin; later signups are users')
assert.ok(host.includes("You cannot change your own role. Ask another administrator."), 'Self role changes must be refused')
assert.ok(host.includes("You cannot disable the account you are signed in with."), 'Self disable must be refused')
assert.ok(host.includes("const SECURITY_ROUTE = '/aios-watchdog/security'"))
assert.ok(host.includes("const CONTAINER_ROUTE = '/api/aios-chat/container'"), 'Host must register the Chat Container route')
assert.ok(host.includes("const CONTAINER_DOMAIN_NAME = 'aios_chat_container'"), 'Chat Container pins need a durable DSH storage domain')
assert.ok(host.includes('function createContainerRuntime'), 'Chat Container storage runtime must exist')
assert.ok(host.includes('function readRepositoryAt'), 'Host must inspect the workspace git repository')
assert.ok(host.includes('function checkGitRemoteReachable'), 'Host must check docs repo reachability')
assert.ok(host.includes("'credential.helper=', 'ls-remote'"), 'Docs repo check must mirror DSH github-connection ls-remote')
assert.ok(host.includes("aios-desktop-native.chat-container-route"), 'Chat Container route must be registered owner-only')
assert.equal(normalizeDocsRepo(''), '')
assert.equal(normalizeDocsRepo('org/docs'), 'https://github.com/org/docs')
assert.equal(normalizeDocsRepo('https://github.com/org/docs.git'), 'https://github.com/org/docs')
assert.throws(() => normalizeDocsRepo('javascript:alert(1)'), 'unsafe docs repo schemes must be refused')
assert.throws(() => normalizeDocsRepo('https://user:pass@github.com/org/docs'), 'docs repo URLs must not contain credentials')
const containerDoc = validateContainerDocument({
  version: 1,
  revision: 2,
  pins: { 'workspace:w1': { docsRepo: 'org/docs', updatedAt: '2026-01-01T00:00:00.000Z' } },
})
assert.equal(containerDoc.pins['workspace:w1'].docsRepo, 'https://github.com/org/docs')
// Windows drive-letter fixtures are assembled at runtime so this file carries no absolute host path.
const driveRoot = 'C' + ':'
assert.equal(containerKeyOf({ workspaceId: 'w1', cwd: driveRoot + '/x' }), 'workspace:w1')
assert.equal(containerKeyOf({ cwd: driveRoot + '/X/' }), 'directory:' + driveRoot.toLowerCase() + '/x')
assert.equal(containerKeyOf({ sessionId: 's1' }), 'session:s1')
assert.equal(displayRemoteUrl('https://user:pass@github.com/org/repo.git'), 'https://github.com/org/repo')
assert.equal(displayRemoteUrl('git@github.com:org/repo.git'), 'https://github.com/org/repo')
assert.equal(providerForRepository('https://github.com/org/repo'), 'GitHub')
assert.equal(providerForRepository('https://gitlab.com/org/repo'), 'GitLab')
// Video Reviewer: callable Host runtime, media route, agent tool and Watchdog review ledger.
assert.ok(host.includes("const VIDEO_REVIEWER_ROUTE = '/api/aios-video-reviewer'"), 'Host must register the Video Reviewer owner route')
assert.ok(host.includes("const VIDEO_REVIEWER_MEDIA_ROUTE = '/aios-video-reviewer/media'"), 'Host must register the Video Reviewer media route')
assert.ok(host.includes("const VIDEO_REVIEWS_DOMAIN_NAME = 'aios_video_reviews'"), 'Video reviews need a durable DSH storage domain')
assert.ok(host.includes("'/aios-video-reviewer', '/api/aios-review-artifacts']"), 'Video Reviewer and review artifacts prefixes must be cleared with the other owned routes')
assert.ok(host.includes('function createVideoReviewerRuntime'), 'Video Reviewer runtime must exist')
assert.ok(host.includes('function createVideoReviewStore'), 'Video review ledger runtime must exist')
assert.ok(host.includes('async function saveVideoReview'), 'Host must persist review findings')
assert.ok(host.includes('async function updateVideoReview'), 'Host must update saved reviews')
assert.ok(host.includes('async function deleteVideoReview'), 'Host must delete saved reviews')
assert.ok(host.includes('export function createVideoReviewStore'), 'Video review ledger store must be exported for direct tests')
assert.ok(host.includes('function normalizeVideoReviewer'), 'Host must normalize the reviewer identity')
assert.ok(host.includes("reviewer: normalizeVideoReviewer(body && body.reviewer)"), 'Host must record the supplied reviewer identity on save')
const deleteReviewSource = host.slice(host.indexOf('async function deleteVideoReview'), host.indexOf('function createVideoReviewerRuntime'))
assert.ok(deleteReviewSource.includes('store.remove('), 'delete_review must remove the ledger record')
assert.ok(!/unlink|rmSync|rmdir|rename/.test(deleteReviewSource), 'delete_review must keep the recording file on disk')
assert.ok(host.includes('function handleVideoReviewerMedia'), 'Host must serve recordings and frames with Range support')
assert.ok(host.includes('function handleVideoReviewerAction'), 'Owner API actions must route through the runtime')
assert.ok(host.includes("'-f', 'gdigrab'"), 'Recorder must use the real ffmpeg gdigrab device')
assert.ok(host.includes("'-c:v', 'libx264'"), 'Recorder must write an MP4 video stream')
assert.ok(host.includes("'title=' + windowTitle"), 'Window-title capture must use gdigrab title=')
assert.ok(host.includes("name: 'video_reviewer'"), 'Video Reviewer must be an agent-callable tool')
for (const action of ['start', 'stop', 'status', 'list', 'review', 'save_review', 'update_review', 'delete_review', 'list_reviews', 'get_review']) {
  assert.ok(host.includes("'" + action + "'"), 'video_reviewer action missing: ' + action)
}
assert.ok(host.includes("{ reviewer: 'desktop-agent' }"), 'video_reviewer tool must record desktop-agent as the reviewer')
assert.ok(host.includes('expectedRevision: { type: \'number\''), 'video_reviewer tool schema must expose expectedRevision')
assert.ok(host.includes('timings: { type: \'array\''), 'video_reviewer tool schema must expose timed findings')
assert.ok(host.includes("'aios-desktop-native.video-reviewer-tool'"), 'Video Reviewer tool must be registered with cleanup')
assert.ok(host.includes("'aios-desktop-native.video-reviewer-route'"), 'Video Reviewer owner route must be registered with cleanup')
assert.ok(host.includes('disposeVideoMedia = webServer.register({'), 'Video Reviewer media route must register on the web server and dispose with it')
assert.ok(host.includes("'aios-desktop-native.video-review-store'"), 'Video review store must close with the plugin')
assert.ok(host.includes("'aios-desktop-native.video-reviewer-process'"), 'A running recording must stop with the plugin')
assert.ok(host.includes('async function analyzeVideoRecording'), 'Recorder must check for a black capture')
assert.ok(host.includes("'blackdetect=d=0.2:pix_th=0.10'"), 'Black-capture check must use ffmpeg blackdetect')
assert.ok(host.includes('Recording is almost entirely black'), 'A black capture must be flagged rather than presented as usable')
assert.ok(host.includes("record.state = code === 0 ? 'analyzing' : 'failed'"), 'A finished recording must analyze before reporting completed')
assert.ok(host.includes('reviewer: normalizeVideoReviewer(body && body.reviewer)'), 'Reviewer identity must be normalized from the caller')
assert.ok(host.includes("'content-range'"), 'Media route must support byte-range playback')
assert.ok(host.includes('status: 206'), 'Media route must answer partial content with 206')
// Video Reviewer review document validation: timings are bounded and optional.
const validReviewEntry = {
  id: 'vr-1', recordingId: 'ui-review-1', recordingFile: 'ui-review-1.mp4', title: 'Checkout review',
  surface: 'browser', findings: 'The pay button is clipped.', verdict: 'changes',
  timings: [{ atSeconds: 12, note: 'button clipped' }, { atSeconds: 0, note: 'starts on checkout' }],
}
const validatedReviews = validateVideoReviewsDocument({ version: 1, revision: 3, reviews: [validReviewEntry] })
assert.equal(validatedReviews.revision, 3)
assert.equal(validatedReviews.reviews[0].reviewer, 'owner')
assert.equal(validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [Object.assign({}, validReviewEntry, { reviewer: 'desktop-agent' })] }).reviews[0].reviewer, 'desktop-agent')
assert.equal(validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [Object.assign({}, validReviewEntry, { reviewer: 'agent' })] }).reviews[0].reviewer, 'desktop-agent')
assert.equal(validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [Object.assign({}, validReviewEntry, { reviewer: 'someone-else' })] }).reviews[0].reviewer, 'owner')
assert.equal(validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [Object.assign({}, validReviewEntry, { reviewer: undefined })] }).reviews[0].reviewer, 'owner')
assert.equal(validatedReviews.reviews[0].surface, 'browser')
assert.deepEqual(Array.from(validatedReviews.reviews[0].timings, (t) => [t.atSeconds, t.note]), [[12, 'button clipped'], [0, 'starts on checkout']])
const legacyReview = validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [Object.assign({}, validReviewEntry, { timings: undefined, surface: 'other', verdict: 'other' })] })
assert.deepEqual(Array.from(legacyReview.reviews[0].timings), [])
assert.equal(legacyReview.reviews[0].surface, 'desktop')
assert.equal(legacyReview.reviews[0].verdict, 'changes')
const badReview = (patch) => () => validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [Object.assign({}, validReviewEntry, patch)] })
assert.throws(badReview({ timings: [{ atSeconds: -1, note: 'negative' }] }), /timing second/)
assert.throws(badReview({ timings: [{ atSeconds: 1, note: '' }] }), /timing note/)
assert.throws(badReview({ timings: [{ atSeconds: 1, note: 'x'.repeat(1001) }] }), /timing note/)
assert.throws(badReview({ timings: 'not-an-array' }), /timings must be an array/)
assert.throws(badReview({ timings: Array.from({ length: 101 }, (_, i) => ({ atSeconds: i, note: 'x' })) }), /too many video review timings/)
assert.throws(badReview({ recordingFile: '../escape.mp4' }), /recording file/)
assert.throws(badReview({ title: '' }), /review title/)
assert.throws(badReview({ findings: '' }), /findings/)
assert.throws(() => validateVideoReviewsDocument({ version: 2, revision: 0, reviews: [] }), /version/)
// Video review ledger store: mutate -> update -> remove with optimistic revisions and pinned recording fields.
const videoStoreState = { doc: { version: 1, revision: 0, reviews: [] }, closed: false }
const videoFakeStorageDomain = {
  async open(spec) {
    videoStoreState.doc = JSON.parse(JSON.stringify(spec.global.initial))
    return {
      global: {
        get: () => JSON.parse(JSON.stringify(videoStoreState.doc)),
        set: async (next) => { videoStoreState.doc = JSON.parse(JSON.stringify(next)) },
      },
      close: async () => { videoStoreState.closed = true },
    }
  },
}
const videoStore = createVideoReviewStore()
await videoStore.open({ get: (name) => (name === 'storageDomain' ? videoFakeStorageDomain : null) })
assert.equal(videoStore.document().revision, 0)
const firstSaved = await videoStore.mutate({
  id: 'vr-store-1', recordingId: 'ui-1', recordingFile: 'ui-1.mp4', title: 'First', surface: 'desktop',
  findings: 'Works', timings: [], verdict: 'pass', reviewer: 'desktop-agent',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
}, 0)
assert.equal(firstSaved.revision, 1)
assert.equal(firstSaved.reviews[0].reviewer, 'desktop-agent')
const firstUpdated = await videoStore.update('vr-store-1', {
  title: 'Edited', findings: 'Fixed', verdict: 'changes', reviewer: 'owner',
  recordingId: 'other', recordingFile: 'other.mp4', createdAt: '1999-01-01T00:00:00.000Z',
}, 1)
assert.equal(firstUpdated.revision, 2)
assert.equal(firstUpdated.reviews[0].title, 'Edited')
assert.equal(firstUpdated.reviews[0].findings, 'Fixed')
assert.equal(firstUpdated.reviews[0].verdict, 'changes')
assert.equal(firstUpdated.reviews[0].reviewer, 'owner')
assert.equal(firstUpdated.reviews[0].recordingId, 'ui-1', 'update must pin the recording identity')
assert.equal(firstUpdated.reviews[0].recordingFile, 'ui-1.mp4', 'update must pin the recording file')
assert.equal(firstUpdated.reviews[0].createdAt, '2026-01-01T00:00:00.000Z', 'update must pin createdAt')
await assert.rejects(() => videoStore.update('vr-store-1', { title: 'Stale' }, 1), (error) => error.status === 409)
await assert.rejects(() => videoStore.remove('vr-store-1', 1), (error) => error.status === 409)
const firstRemoved = await videoStore.remove('vr-store-1', 2)
assert.equal(firstRemoved.revision, 3)
assert.equal(firstRemoved.reviews.length, 0)
assert.equal(videoStoreState.doc.revision, 3)
await videoStore.close()
assert.equal(videoStoreState.closed, true)
// Watchdog → Reviews: review artifacts alongside video reviews.
assert.ok(host.includes("const REVIEW_ARTIFACTS_ROUTE = '/api/aios-review-artifacts'"), 'Host must register the review artifacts route')
assert.ok(host.includes("'/api/aios-review-artifacts']"), 'Review artifacts route must be cleared with the other owned routes')
assert.ok(host.includes('createReviewArtifactStore'), 'Host must create the review artifacts store')
assert.ok(host.includes('handleReviewArtifactAction(reviewArtifactStore'), 'Host must route review artifact actions through the ledger')
assert.ok(host.includes("'aios-desktop-native.review-artifacts-route'"), 'Review artifacts route must be registered with cleanup')
assert.ok(host.includes("'aios-desktop-native.review-artifacts-store'"), 'Review artifact store must close with the plugin')
assert.ok(host.includes("name: 'review_artifact'"), 'Review artifacts must be an agent-callable tool')
assert.ok(host.includes("'aios-desktop-native.review-artifact-tool'"), 'Review artifact tool must be registered with cleanup')
assert.ok(host.includes("blocker: { type: 'string'"), 'review_artifact tool schema must expose blocker')
assert.ok(host.includes("reasoning: { type: 'string'"), 'review_artifact tool schema must expose reasoning')
assert.ok(host.includes('options: {') && host.includes('recommended: { type: \'boolean\''), 'review_artifact tool schema must expose decision options with a recommended flag')
assert.ok(host.includes("{ recordedBy: 'desktop-agent' }"), 'review_artifact tool must record desktop-agent as the recorder')
assert.ok(host.includes("recordedBy === 'desktop-agent' || body.recordedBy === 'agent'"), 'Owner route must honour an explicit agent recorder so owner-only decision actions stay refused')
assert.ok(client.includes("'/api/aios-review-artifacts'"), 'Watchdog Reviews must load review artifacts from their route')
assert.ok(client.includes('const renderReviewArtifactCard = (artifact) =>'), 'Watchdog Reviews must render review artifacts')
assert.ok(client.includes('const submitReviewDecision = async (artifact, action, optionId) =>'), 'Watchdog Reviews must submit owner decisions')
assert.ok(client.includes("renderReviewsBody = () =>") && client.includes('artifacts.map(renderReviewArtifactCard)'), 'Watchdog Reviews must show review artifacts alongside video reviews')
assert.ok(client.includes("t('watchdog.reviewVideosTitle')"), 'Watchdog Reviews must keep the Video reviews section')
assert.ok(client.includes("t('watchdog.reviewArtifactRecommended')") && client.includes("t('watchdog.reviewArtifactAcceptOption')"), 'Review artifacts must show the recommended option and accept controls')
assert.ok(client.includes("submitReviewDecision(artifact, 'decline')") && client.includes("submitReviewDecision(artifact, 'defer')") && client.includes("submitReviewDecision(artifact, 'comment')"), 'Review artifacts must offer decline, defer and comment')
assert.ok(client.includes('artifact.decisionRequested === true && options.length > 0'), 'Owner decision controls must only render for an artifact that asks for a decision')
const reviewState = { doc: { version: 1, revision: 0, artifacts: [] }, closed: false }
const reviewFakeDomain = {
  async open(spec) {
    reviewState.doc = JSON.parse(JSON.stringify(spec.global.initial))
    return {
      global: {
        get: () => JSON.parse(JSON.stringify(reviewState.doc)),
        set: async (next) => { reviewState.doc = JSON.parse(JSON.stringify(next)) },
      },
      close: async () => { reviewState.closed = true },
    }
  },
}
const reviewStore = createReviewArtifactStore()
await reviewStore.open({ get: (name) => (name === 'storageDomain' ? reviewFakeDomain : null) })
assert.equal(reviewState.doc.revision, 0)
const reviewOptions = [
  { id: 'remediate', label: 'Remediate and re-review', description: 'Fix the ledger findings, then re-review.', tradeoffs: 'Takes longer; clean ledger.', recommended: true },
  { id: 'waive', label: 'Owner-approved waiver', description: 'Re-baseline with an explicit waiver.', tradeoffs: 'Fast; leaves history open.' },
  { id: 'defer', label: 'Defer', description: 'Keep the gate failing for now.', tradeoffs: 'Blocks clean reviews.' },
]
const blockedRecord = await handleReviewArtifactAction(reviewStore, {
  action: 'record', kind: 'completed_work', title: 'Review ledger blocker', verdict: 'blocked',
  findings: 'The review-ledger gate fails with four findings.', blocker: 'The ledger gate fails, so a clean completed-work review cannot be recorded.',
  reasoning: 'Remediating the findings is the smallest path to a passing ledger.', options: reviewOptions,
  evidenceRefs: ['.review/review-ledger.jsonl'], recordedBy: 'desktop-agent',
})
assert.equal(blockedRecord.artifact.decisionRequested, true)
assert.equal(blockedRecord.artifact.options.filter((option) => option.recommended).length, 1)
assert.equal(blockedRecord.artifact.decision.status, 'pending')
await assert.rejects(
  () => handleReviewArtifactAction(reviewStore, { action: 'accept', id: blockedRecord.artifact.id, recordedBy: 'desktop-agent' }),
  (error) => error.status === 403 && /owner-only/i.test(error.message),
)
const ownerAccepted = await handleReviewArtifactAction(reviewStore, { action: 'accept', id: blockedRecord.artifact.id, comment: 'Proceed with remediation.', recordedBy: 'owner' })
assert.equal(ownerAccepted.artifact.decision.status, 'accepted')
assert.equal(ownerAccepted.artifact.decision.choice, 'remediate')
assert.equal(ownerAccepted.artifact.decision.comments.length, 1)
assert.equal(ownerAccepted.artifact.decision.decidedBy, 'owner')
const ownerCommented = await handleReviewArtifactAction(reviewStore, { action: 'comment', id: blockedRecord.artifact.id, comment: 'Please attach the fix commit.', recordedBy: 'owner' })
assert.equal(ownerCommented.artifact.decision.comments.length, 2)
assert.equal(ownerCommented.artifact.decision.choice, 'remediate')
const cleanRecord = await handleReviewArtifactAction(reviewStore, { action: 'record', kind: 'verification', title: 'Clean verification', verdict: 'info', findings: 'Observed.', recordedBy: 'desktop-agent' })
assert.equal(cleanRecord.artifact.decisionRequested, false)
assert.equal(cleanRecord.artifact.blocker, null)
await assert.rejects(
  () => handleReviewArtifactAction(reviewStore, { action: 'comment', id: cleanRecord.artifact.id, comment: 'Not justified.', recordedBy: 'owner' }),
  (error) => error.status === 409 && /no owner decision request/i.test(error.message),
)
await assert.rejects(
  () => handleReviewArtifactAction(reviewStore, { action: 'record', kind: 'completed_work', title: 'Fabricated blocker', verdict: 'blocked', findings: 'x', options: reviewOptions, recordedBy: 'desktop-agent' }),
  (error) => error.status === 400 && /options require a blocker/i.test(error.message),
)
await assert.rejects(
  () => handleReviewArtifactAction(reviewStore, { action: 'record', kind: 'completed_work', title: 'Unsourced blocker', verdict: 'blocked', findings: 'x', blocker: 'Feels wrong.', recordedBy: 'desktop-agent' }),
  (error) => error.status === 400 && /blocker requires a source/i.test(error.message),
)
await reviewStore.close()
assert.equal(reviewState.closed, true)
// Front door profiles: phone normalization, contact validation, preview keys and ledger schema.
assert.deepEqual({ ...normalizeUsPhone('(415) 555-0123') }, { ok: true, e164: '+14155550123', formatted: '(415) 555-0123' })
assert.equal(normalizeUsPhone('4155550123').e164, '+14155550123')
assert.equal(normalizeUsPhone('+1 415 555 0123').e164, '+14155550123')
assert.equal(normalizeUsPhone('1-415-555-0123').e164, '+14155550123')
for (const badPhone of ['', '12345', '+44 20 7946 0958', '01555550123', '(415) 155-0123', '41555501234', 'abc', '415.555.O123']) {
  assert.equal(normalizeUsPhone(badPhone).ok, false, 'US phone must be rejected: ' + badPhone)
}
assert.deepEqual({ ...validateProfileContact({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' }) }, { ok: true, firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' })
assert.equal(validateProfileContact({ firstName: '', lastName: 'Lovelace', email: 'ada@example.com' }).ok, false)
assert.equal(validateProfileContact({ firstName: 'Ada', lastName: '', email: 'ada@example.com' }).ok, false)
assert.equal(validateProfileContact({ firstName: 'Ada', lastName: 'Lovelace', email: 'not-an-email' }).ok, false)
assert.equal(validateProfileContact({ firstName: 'Ada', lastName: 'Lovelace', email: 'a'.repeat(250) + '@example.com' }).ok, false)
assert.equal(validateProfileContact({ firstName: 'Ada\nInjected', lastName: 'Lovelace', email: 'ada@example.com' }).ok, false)
const previewKey = generateProfileApiKey()
assert.ok(previewKey.startsWith(PROFILE_API_KEY_PREFIX), 'preview API key must be unmistakably local, not a Cloudflare token')
assert.match(previewKey, /^aios_preview_[a-f0-9]{48}$/)
assert.notEqual(generateProfileApiKey(), previewKey)
assert.match(generateSetupToken(), /^setup_[a-f0-9]{32}$/)
// The verification client calls the existing signup Worker; tests inject fetch so no SMS is sent.
assert.equal(DEFAULT_VERIFY_BASE_URL, 'https://glaude-harness-signup.sparkling-sky-bb67.workers.dev')
assert.equal(normalizeVerifyBaseUrl('https://glaude-harness-signup.sparkling-sky-bb67.workers.dev/'), DEFAULT_VERIFY_BASE_URL)
assert.equal(normalizeVerifyBaseUrl('http://example.com'), '')
assert.equal(normalizeVerifyBaseUrl('https://user:pass@example.com'), '')
assert.equal(normalizeVerifyBaseUrl('not a url'), '')
const verifyCalls = []
const fakeVerifyFetch = async (url, init) => {
  verifyCalls.push({ url, init, body: JSON.parse(init.body) })
  if (url.endsWith('/api/verify/start')) {
    const body = JSON.parse(init.body)
    if (!/^\+1\d{10}$/.test(body.destination)) return { ok: false, status: 400, json: async () => ({ ok: false, error: 'Use an international number, e.g. +15550100100.' }) }
    return { ok: true, status: 200, json: async () => ({ ok: true, channel: 'sms', expiresIn: 600 }) }
  }
  const body = JSON.parse(init.body)
  if (body.code === '123456' && body.destination === '+14155550123') return { ok: true, status: 200, json: async () => ({ ok: true, channel: 'sms', verified: true }) }
  return { ok: false, status: 400, json: async () => ({ ok: false, error: 'That code is not correct.' }) }
}
const verificationClient = createTwilioVerificationClient({ fetchImpl: fakeVerifyFetch })
assert.equal(verificationClient.configured, true)
assert.equal(verificationClient.provider, 'twilio-verify')
const verificationStart = await verificationClient.start('+14155550123')
assert.equal(verificationStart.ok, true)
assert.equal(verificationStart.expiresInSeconds, 600)
assert.equal(verifyCalls[0].url, DEFAULT_VERIFY_BASE_URL + '/api/verify/start')
assert.equal(verifyCalls[0].init.method, 'POST')
assert.deepEqual(verifyCalls[0].body, { channel: 'sms', destination: '+14155550123' })
const verificationBad = await verificationClient.start('not-a-phone')
assert.equal(verificationBad.ok, false)
assert.equal(verificationBad.status, 400)
assert.match(verificationBad.error, /international number/)
const verificationCheck = await verificationClient.check('+14155550123', '123456')
assert.equal(verificationCheck.ok, true)
assert.equal(verifyCalls[2].url, DEFAULT_VERIFY_BASE_URL + '/api/verify/check')
assert.deepEqual(verifyCalls[2].body, { channel: 'sms', destination: '+14155550123', code: '123456' })
const verificationWrong = await verificationClient.check('+14155550123', '000000')
assert.equal(verificationWrong.ok, false)
assert.equal(verificationWrong.status, 400)
assert.match(verificationWrong.error, /not correct/)
const unconfiguredVerifier = createTwilioVerificationClient({ baseUrl: 'http://insecure.example', fetchImpl: fakeVerifyFetch })
assert.equal(unconfiguredVerifier.configured, false)
const unconfiguredResult = await unconfiguredVerifier.start('+14155550123')
assert.equal(unconfiguredResult.ok, false)
assert.equal(unconfiguredResult.status, 503)
const networkVerifier = createTwilioVerificationClient({ fetchImpl: async () => { throw new Error('offline') } })
const networkResult = await networkVerifier.check('+14155550123', '123456')
assert.equal(networkResult.ok, false)
assert.match(networkResult.error, /unreachable/i)
assert.equal(PROFILE_OTP_TTL_SECONDS, 600)
assert.deepEqual(initialProfilesDocument(), { version: 1, revision: 0, activeAccountId: null, accounts: [], groups: [], machine: null })
const profileAccountBase = {
  id: 'usr_abcdef12', role: 'admin', plan: 'free', phone: '+14155550123', phoneVerifiedAt: '2026-12-28T20:00:00.000Z',
  apiKey: generateProfileApiKey(), firstName: '', lastName: '', email: '', profileComplete: false,
  desktops: [{ id: 'desktop-1', name: 'User 1' }], createdAt: '2026-12-28T20:00:00.000Z', updatedAt: '2026-12-28T20:00:00.000Z',
  activatedAt: null, onboardedAt: null,
}
const pendingProfile = validateProfileAccountEntry(profileAccountBase)
assert.equal(pendingProfile.phone, '+14155550123')
assert.equal(pendingProfile.profileComplete, false)
const completedProfile = validateProfileAccountEntry(Object.assign({}, profileAccountBase, {
  firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', profileComplete: true,
  activatedAt: '2026-12-28T20:01:00.000Z',
}))
const profileView = publicProfileAccount(completedProfile)
assert.equal(profileView.requestLimit, PROFILE_FREE_REQUEST_LIMIT)
assert.equal(profileView.requestLimit, 50)
assert.equal(profileView.maxDesktops, 1)
assert.equal(profileView.phoneFormatted, '(415) 555-0123')
assert.equal(profileView.desktops[0].name, 'User 1')
assert.equal('requestLimit' in completedProfile, false, 'limits must be derived from the plan, not stored from client input')
const validProfilesDoc = validateProfilesDocument({ version: 1, revision: 3, activeAccountId: 'usr_abcdef12', accounts: [completedProfile] })
assert.equal(validProfilesDoc.revision, 3)
assert.equal(validProfilesDoc.activeAccountId, 'usr_abcdef12')
assert.throws(() => validateProfilesDocument({ version: 1, revision: 0, activeAccountId: 'usr_abcdef12', accounts: [pendingProfile] }), /not complete/)
assert.throws(() => validateProfilesDocument({ version: 1, revision: 0, activeAccountId: 'usr_missing1', accounts: [] }), /does not exist/)
assert.throws(() => validateProfilesDocument({ version: 1, revision: 0, accounts: [Object.assign({}, profileAccountBase, { apiKey: 'sk-live-real-cloudflare' })] }), /API key/)
assert.throws(() => validateProfilesDocument({ version: 1, revision: 0, accounts: [Object.assign({}, profileAccountBase, { desktops: [{ id: 'desktop-1', name: 'User 1' }, { id: 'desktop-2', name: 'User 2' }] })] }), /exceed plan limit|one desktop/)
assert.throws(() => validateProfilesDocument({ version: 1, revision: 0, accounts: [profileAccountBase, profileAccountBase] }), /duplicate/)
const paidProfile = validateProfileAccountEntry({
  ...Object.assign({}, profileAccountBase, { plan: 'paid', profileComplete: true, firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' }),
  desktops: [1, 2, 3, 4].map((n) => ({ id: 'desktop-' + n, name: 'User ' + n })),
})
const paidView = publicProfileAccount(paidProfile)
assert.equal(paidView.requestLimit, null)
assert.equal(paidView.maxDesktops, 4)
assert.equal(paidView.desktops.length, 4)
assert.equal(profileView.workspaceId, null, 'a new profile has no conversation workspace yet')
// The profile workspace root is host/config-dependent, so the fixture uses a relative
// path and asserts only on the preserved workspace id and account-named suffix.
const workspaceProfile = validateProfileAccountEntry(Object.assign({}, completedProfile, {
    workspaceId: 'ws-abcdef12', workspacePath: path.join('.agents', 'worktrees', 'usr_abcdef12'),
}))
assert.equal(workspaceProfile.workspaceId, 'ws-abcdef12')
assert.equal(publicProfileAccount(workspaceProfile).workspaceId, 'ws-abcdef12')
assert.ok(publicProfileAccount(workspaceProfile).workspacePath.endsWith('usr_abcdef12'))
assert.throws(() => validateProfileAccountEntry(Object.assign({}, completedProfile, { workspaceId: 'bad id with spaces' })), /workspace id/)
assert.throws(() => validateProfileAccountEntry(Object.assign({}, completedProfile, { workspacePath: 'bad\npath' })), /workspace path/)
const secondWorkspaceProfile = validateProfileAccountEntry(Object.assign({}, profileAccountBase, { id: 'usr_abcdef13', phone: '+14155550124', workspaceId: 'ws-abcdef12' }))
assert.throws(() => validateProfilesDocument({ version: 1, revision: 0, accounts: [workspaceProfile, secondWorkspaceProfile] }), /duplicate profile workspace/)
assert.throws(() => validateProfilesDocument({ version: 2, revision: 0, accounts: [] }), /version/)
// Host source: local preview profile route, in-memory OTP, Cloudflare boundary, durable ledger.
assert.ok(host.includes("const PROFILE_ROUTE = '/api/aios-profile'"), 'Host must register the profile route')
assert.ok(host.includes("const PROFILE_DOMAIN_NAME = 'aios_profiles'"), 'profiles need the aios_profiles storage domain')
assert.ok(host.includes('function createProfilesRuntime'), 'profile runtime must exist')
assert.ok(host.includes('async function handleProfileAction'), 'profile action dispatch must exist')
assert.ok(host.includes("'aios-desktop-native.profile-route'"), 'profile route must be registered owner-only with cleanup')
assert.ok(host.includes("'aios-desktop-native.profile-store'"), 'profile store must close with the plugin')
for (const action of ['send_otp', 'verify_otp', 'activate_profile', 'update_profile', 'complete', 'ensure_workspace', 'logout', 'reset', 'create_user', 'set_user_role', 'set_user_disabled', 'create_web_profile', 'create_group', 'delete_group', 'set_group_member', 'remove_group_member']) {
  assert.ok(host.includes("action === '" + action + "'"), 'profile action missing: ' + action)
}
assert.ok(host.includes('runtime.ensureWorkspace = () =>'), 'Host must expose the profile workspace action')
assert.ok(host.includes("ctx.inject(['workspaceRegistry']"), 'Host must attach the DSH workspace registry')
  assert.ok(host.includes("PROFILE_WORKSPACE_DIRNAME = '.agents/worktrees'"), 'profile workspaces must live in the DSH worktree pool')
  assert.ok(host.includes("join(REPO_ROOT, '.agents', 'worktrees')"), 'profile workspaces must live under the repository worktree pool, not ~/.dsh')
assert.ok(host.includes("join(runtime.workspaceRoot, active.id)"), 'profile workspace path must be derived from the account id')
assert.ok(host.includes("registry.resolveByPath(workspacePath)"), 'ensure_workspace must resolve an existing workspace by path')
const profilesSource = read('lib/profiles.js')
assert.ok(profilesSource.includes('duplicate profile workspace'), 'two profiles must not share one workspace')
assert.ok(profilesSource.includes("['agency', 'agents'].includes(type)"), 'profile validator must allow agency and agents group types')
assert.ok(profilesSource.includes('profile group owner must be an active owner'), 'profile validator must protect the agency owner')
assert.ok(profilesSource.includes("workspaceId: account.workspaceId || null"), 'public profile account must expose the workspace id')
assert.ok(host.includes("delivery: 'sms'"), 'OTP must report SMS delivery')
assert.ok(host.includes('smsSent: true'), 'Host must report that SMS was sent only after the verification route succeeds')
assert.ok(host.includes('createIdentityTools'), 'Host must build the Identity MCP tools')
assert.ok(host.includes('createIdentityMcpVerifier'), 'Host must call the Identity MCP server through its MCP verifier')
assert.ok(host.includes('startIdentityMcpServer'), 'Host must start the Identity MCP server')
assert.ok(host.includes('manager.register(IDENTITY_MCP_SERVER_NAME'), 'Host must register the Identity MCP server with DSH')
assert.ok(host.includes("'aios-desktop-native.identity-mcp'"), 'Identity MCP server must be cleaned up with the plugin')
assert.ok(host.includes('runtime.verifier.start(phone.e164)'), 'send_otp must start verification through the verifier')
assert.ok(host.includes('runtime.verifier.check(challenge.phone, code)'), 'verify_otp must check the code through the verifier')
assert.ok(!host.includes('previewCode'), 'Host must not issue local preview OTP codes')
assert.ok(!client.includes('previewCode') && !client.includes('onboarding.otpPreview'), 'UI must not show or expect a local preview OTP code')
const verificationSource = read('lib/verification.js')
assert.ok(verificationSource.includes('/api/verify/start'), 'verification client must call the existing start route')
assert.ok(verificationSource.includes('/api/verify/check'), 'verification client must call the existing check route')
assert.ok(verificationSource.includes("channel: 'sms'"), 'verification client must use the SMS channel')
assert.ok(verificationSource.includes("https://glaude-harness-signup.sparkling-sky-bb67.workers.dev"), 'verification client must target the existing signup Worker')
assert.ok(verificationSource.includes('AIOS_VERIFY_BASE_URL'), 'verification base URL must be overridable')
const identitySource = read('lib/identity-mcp.js')
assert.ok(identitySource.includes("IDENTITY_MCP_SERVER_NAME = 'identity'"), 'Identity MCP server name must be identity')
assert.ok(identitySource.includes("'identity_verify_start'") && identitySource.includes("'identity_verify_check'"), 'Identity MCP tools must be start and check')
assert.ok(identitySource.includes('createTwilioVerificationClient'), 'Identity MCP tools must delegate to the Twilio verification client')
assert.ok(identitySource.includes("'Too many codes requested. Please wait a few minutes.'"), 'Identity MCP server must throttle SMS starts')
assert.ok(identitySource.includes('IDENTITY_START_LIMIT = 3'), 'Identity MCP start limit must be three')
assert.ok(identitySource.includes("transport: 'identity-mcp'"), 'Identity verifier must record its MCP transport')
assert.ok(!identitySource.includes('previewCode'), 'Identity MCP must not issue codes')
assert.ok(exists('lib/verification.js'))
assert.ok(exists('lib/identity-mcp.js'))
assert.ok(host.includes("provider: 'cloudflare-ai-gateway', connected: false"), 'Host must state the gateway is not connected')
assert.ok(host.includes('function activeProfileAccount'), 'profile runtime must derive the active account')
assert.ok(host.includes("global: { initial: initialProfilesDocument(), schema }"), 'profile store must validate through the shared schema')
assert.ok(host.includes("runtime.mutate((current) => ({ ...current, activeAccountId: null }))"), 'logout must clear activeAccountId')
assert.ok(host.includes("input.confirm !== 'reset'"), 'local reset must require explicit confirmation')
// Host state machine against an in-memory storage double and a fake Twilio Verify client.
const profileStore = { doc: initialProfilesDocument(), closed: false }
const fakeStorageDomain = {
  async open(spec) {
    profileStore.doc = JSON.parse(JSON.stringify(spec.global.initial))
    return {
      global: {
        get: () => JSON.parse(JSON.stringify(profileStore.doc)),
        set: async (next) => { profileStore.doc = JSON.parse(JSON.stringify(next)) },
      },
      close: async () => { profileStore.closed = true },
    }
  },
}
const fakeVerifierState = { code: '', phone: '', starts: 0, failStart: false }
const fakeVerifier = {
  configured: true, provider: 'twilio-verify', baseUrl: 'https://verify.test',
  async start(phone) {
    if (fakeVerifierState.failStart) return { ok: false, status: 503, error: 'Text verification is not available yet.' }
    fakeVerifierState.starts += 1
    fakeVerifierState.phone = phone
    fakeVerifierState.code = String(123456 + fakeVerifierState.starts).slice(0, 6)
    return { ok: true, status: 200, provider: 'twilio-verify', expiresInSeconds: 600 }
  },
  async check(phone, code) {
    return phone === fakeVerifierState.phone && code === fakeVerifierState.code
      ? { ok: true, status: 200, provider: 'twilio-verify' }
      : { ok: false, status: 400, error: 'That verification code is not correct.' }
  },
}
const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-profile-ws-'))
const fakeWorkspacesByPath = new Map()
let fakeWorkspaceCount = 0
const fakeWorkspaceRegistry = {
  async resolveByPath(workspacePath) { return fakeWorkspacesByPath.get(workspacePath) || undefined },
  async create(workspacePath, title) {
    const workspace = { id: 'ws-fake-' + (++fakeWorkspaceCount), title }
    fakeWorkspacesByPath.set(workspacePath, workspace)
    return workspace
  },
}
const profileRuntime = createProfilesRuntime({ verifier: fakeVerifier, workspaceRegistry: fakeWorkspaceRegistry, workspaceRoot })
await profileRuntime.open({ get: (name) => (name === 'storageDomain' ? fakeStorageDomain : null) })
const emptyProfile = profileRuntime.snapshot()
assert.equal(emptyProfile.preview, true)
assert.equal(emptyProfile.account, null)
assert.equal(emptyProfile.hasAccounts, false)
assert.equal(emptyProfile.smsConfigured, true)
assert.equal(emptyProfile.verification.provider, 'twilio-verify')
assert.equal(emptyProfile.verification.route, 'https://verify.test')
assert.equal(emptyProfile.gateway.connected, false)
assert.equal(emptyProfile.plans.free.requestLimit, 50)
assert.equal(emptyProfile.plans.free.maxDesktops, 1)
assert.equal(emptyProfile.plans.paid.maxDesktops, 4)
await assert.rejects(() => profileRuntime.ensureWorkspace(), /Sign in/i)
const signupOtp = await profileRuntime.sendOtp({ mode: 'signup', phone: '(415) 555-0123' })
assert.equal(signupOtp.previewCode, undefined, 'the Host must not return a local code')
assert.equal(signupOtp.delivery, 'sms')
assert.equal(signupOtp.smsSent, true)
assert.equal(signupOtp.message, 'Verification code sent by SMS.')
assert.match(signupOtp.challengeId, /^otp_/)
assert.equal(fakeVerifierState.phone, '+14155550123')
assert.equal(fakeVerifierState.starts, 1)
assert.equal(profileRuntime.snapshot().hasAccounts, false, 'an unverified signup must not create an account')
const signupVerified = await profileRuntime.verifyOtp({ challengeId: signupOtp.challengeId, code: fakeVerifierState.code })
assert.equal(signupVerified.next, 'profile')
assert.ok(signupVerified.setupToken.startsWith('setup_'))
assert.equal(signupVerified.apiKey, signupVerified.account.apiKey)
assert.ok(signupVerified.apiKey.startsWith('aios_preview_'))
assert.equal(signupVerified.account.profileComplete, false)
assert.equal(profileRuntime.snapshot().account, null, 'account must not be active before profile activation')
assert.equal(profileRuntime.snapshot().hasAccounts, true)
await assert.rejects(() => profileRuntime.activateProfile({ setupToken: 'setup_wrong', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' }), /expired|setup/i)
const activatedProfile = await profileRuntime.activateProfile({ setupToken: signupVerified.setupToken, firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' })
assert.equal(activatedProfile.next, 'welcome')
assert.equal(activatedProfile.account.profileComplete, true)
assert.equal(activatedProfile.account.onboardedAt, null)
assert.equal(activatedProfile.account.requestLimit, 50)
assert.equal(activatedProfile.account.maxDesktops, 1)
assert.equal(activatedProfile.account.desktops[0].name, 'User 1')
assert.equal(profileRuntime.snapshot().account.id, activatedProfile.account.id)
const updatedProfile = await profileRuntime.updateProfile({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada.updated@example.com' })
assert.equal(updatedProfile.account.email, 'ada.updated@example.com')
const completedRuntimeProfile = await profileRuntime.completeOnboarding()
assert.ok(completedRuntimeProfile.account.onboardedAt, 'complete must set onboardedAt')
assert.equal(completedRuntimeProfile.account.workspaceId, null, 'a profile starts without a conversation workspace')
const ensuredWorkspace = await profileRuntime.ensureWorkspace()
assert.equal(ensuredWorkspace.workspaceId, 'ws-fake-1')
assert.equal(ensuredWorkspace.account.workspaceId, 'ws-fake-1')
assert.equal(ensuredWorkspace.workspacePath, path.join(workspaceRoot, completedRuntimeProfile.account.id))
assert.equal(fs.statSync(ensuredWorkspace.workspacePath).isDirectory(), true)
assert.equal(profileRuntime.snapshot().account.workspaceId, 'ws-fake-1')
const ensuredAgain = await profileRuntime.ensureWorkspace()
assert.equal(ensuredAgain.workspaceId, 'ws-fake-1', 'ensure_workspace must reuse the profile workspace')
assert.equal(fakeWorkspaceCount, 1, 'ensure_workspace must create only one workspace')
await assert.rejects(() => profileRuntime.sendOtp({ mode: 'signup', phone: '4155550123' }), /already has an account/)
await assert.rejects(() => profileRuntime.sendOtp({ mode: 'login', phone: '4155550199' }), /No local account/)
fakeVerifierState.failStart = true
await assert.rejects(() => profileRuntime.sendOtp({ mode: 'signup', phone: '(415) 555-0111' }), /not available yet/)
assert.equal(fakeVerifierState.starts, 1, 'a failed upstream start must not consume a start slot')
fakeVerifierState.failStart = false
const loginOtp = await profileRuntime.sendOtp({ mode: 'login', phone: '+1 415 555 0123' })
const wrongCode = String((Number(fakeVerifierState.code) + 1) % 1000000).padStart(6, '0')
await assert.rejects(() => profileRuntime.verifyOtp({ challengeId: loginOtp.challengeId, code: wrongCode }), /not correct/)
const loggedInProfile = await profileRuntime.verifyOtp({ challengeId: loginOtp.challengeId, code: fakeVerifierState.code })
assert.equal(loggedInProfile.next, 'desktop')
await assert.rejects(() => profileRuntime.reset({}), /Confirm/)
const resetProfile = await profileRuntime.reset({ confirm: 'reset' })
assert.equal(resetProfile.account, null)
assert.equal(resetProfile.hasAccounts, false)
const loggedOutProfile = await profileRuntime.logout()
assert.equal(loggedOutProfile.account, null)
await assert.rejects(() => profileRuntime.ensureWorkspace(), /Sign in/i)
await profileRuntime.close()
assert.equal(profileStore.closed, true)
fs.rmSync(workspaceRoot, { recursive: true, force: true })
// Identity MCP tools + loopback server (fake Worker and clock; no real SMS).
const identityCalls = []
let identityFailStarts = false
let identityClock = 1000000
const identityWorker = {
  async start(phone) {
    identityCalls.push({ op: 'start', phone })
    if (identityFailStarts) return { ok: false, status: 503, error: 'Text verification is not available yet.' }
    return { ok: true, expiresInSeconds: 600 }
  },
  async check(phone, code) {
    identityCalls.push({ op: 'check', phone, code })
    return phone === '+14155550123' && code === '123456' ? { ok: true } : { ok: false, status: 400, error: 'That verification code is not correct.' }
  },
}
const identityTools = createIdentityTools({ worker: identityWorker, now: () => identityClock })
assert.deepEqual(Object.keys(identityTools), [...IDENTITY_MCP_TOOL_NAMES])
const startedIdentity = await identityTools.identity_verify_start.execute({ phone: '(415) 555-0123' })
assert.equal(startedIdentity.ok, true)
assert.equal(startedIdentity.phone, '+14155550123')
assert.equal(startedIdentity.formattedPhone, '(415) 555-0123')
assert.equal(startedIdentity.smsSent, true)
assert.equal(startedIdentity.provider, 'twilio-verify')
assert.equal(startedIdentity.transport, 'identity-mcp')
assert.equal(startedIdentity.expiresInSeconds, 600)
assert.equal('code' in startedIdentity, false)
assert.equal('previewCode' in startedIdentity, false)
assert.equal(identityTools.identity_verify_start.parameters.required[0], 'phone')
const identityBadPhone = await identityTools.identity_verify_start.execute({ phone: '12345' })
assert.equal(identityBadPhone.ok, false)
assert.equal(identityBadPhone.status, 400)
const identityBadCode = await identityTools.identity_verify_check.execute({ phone: '+14155550123', code: 'abc' })
assert.equal(identityBadCode.ok, false)
assert.equal(identityBadCode.status, 400)
assert.equal(identityCalls.filter((call) => call.op === 'check').length, 0, 'invalid code format must not reach the provider')
const identityChecked = await identityTools.identity_verify_check.execute({ phone: '(415) 555-0123', code: '123456' })
assert.equal(identityChecked.ok, true)
assert.equal(identityChecked.verified, true)
const identityWrongCode = await identityTools.identity_verify_check.execute({ phone: '+14155550123', code: '654321' })
assert.equal(identityWrongCode.ok, false)
assert.equal(identityWrongCode.status, 400)
assert.match(identityWrongCode.error, /not correct/)
// Throttle: 3 successful starts per phone per 15 minutes; failures do not consume a slot.
identityFailStarts = true
const identityFailedStart = await identityTools.identity_verify_start.execute({ phone: '(415) 555-0111' })
assert.equal(identityFailedStart.ok, false)
assert.equal(identityFailedStart.status, 503)
identityFailStarts = false
for (let i = 0; i < IDENTITY_START_LIMIT; i++) {
  const result = await identityTools.identity_verify_start.execute({ phone: '(415) 555-0111' })
  assert.equal(result.ok, true)
}
const startsBeforeThrottle = identityCalls.filter((call) => call.op === 'start').length
const identityThrottled = await identityTools.identity_verify_start.execute({ phone: '(415) 555-0111' })
assert.equal(identityThrottled.ok, false)
assert.equal(identityThrottled.status, 429)
assert.ok(identityThrottled.retryAfterSeconds > 0)
assert.equal(identityCalls.filter((call) => call.op === 'start').length, startsBeforeThrottle, 'the throttled start must not reach the provider')
identityClock += 15 * 60 * 1000 + 1
const identityAfterWindow = await identityTools.identity_verify_start.execute({ phone: '(415) 555-0111' })
assert.equal(identityAfterWindow.ok, true)
// Loopback MCP protocol: auth, initialize, tools/list, tools/call, unknown tool.
const identityServer = await startIdentityMcpServer({ resolveTool: (name) => identityTools[name] })
const identityPost = async (body, token = identityServer.token) => {
  const response = await fetch(identityServer.url, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}
assert.equal((await identityPost({ jsonrpc: '2.0', id: 0, method: 'ping' }, '')).status, 401)
const identityInit = await identityPost({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'verify', version: '1' } } })
assert.equal(identityInit.body.result.serverInfo.name, IDENTITY_MCP_SERVER_NAME)
const identityList = await identityPost({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })
assert.deepEqual(identityList.body.result.tools.map((tool) => tool.name), [...IDENTITY_MCP_TOOL_NAMES])
const identityProtocolCall = await identityPost({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'identity_verify_check', arguments: { phone: '+14155550123', code: '123456' } } })
assert.equal(identityProtocolCall.body.result.content[0].type, 'text')
assert.equal(JSON.parse(identityProtocolCall.body.result.content[0].text).verified, true)
const identityUnknown = await identityPost({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'identity_profile_snapshot', arguments: {} } })
assert.equal(identityUnknown.body.error.code, -32602)
// The Host verifier calls the MCP server over JSON-RPC, not the Worker directly.
const mcpVerifierTools = createIdentityTools({ worker: identityWorker, now: () => identityClock })
const mcpVerifierServer = await startIdentityMcpServer({ resolveTool: (name) => mcpVerifierTools[name] })
const mcpVerifier = createIdentityMcpVerifier(mcpVerifierServer)
assert.equal(mcpVerifier.configured, true)
assert.equal(mcpVerifier.transport, 'identity-mcp')
const mcpVerifierStart = await mcpVerifier.start('+14155550123')
assert.equal(mcpVerifierStart.ok, true)
assert.equal(mcpVerifierStart.expiresInSeconds, 600)
const mcpVerifierCheck = await mcpVerifier.check('+14155550123', '123456')
assert.equal(mcpVerifierCheck.ok, true)
assert.equal(mcpVerifierCheck.verified, true)
const mcpVerifierWrong = await mcpVerifier.check('+14155550123', '000000')
assert.equal(mcpVerifierWrong.ok, false)
assert.equal(mcpVerifierWrong.status, 400)
const mcpVerifierDown = createIdentityMcpVerifier({ url: 'http://127.0.0.1:1/mcp', token: 'x' }, { fetchImpl: async () => { throw new Error('offline') } })
const mcpVerifierDownResult = await mcpVerifierDown.start('+14155550123')
assert.equal(mcpVerifierDownResult.ok, false)
assert.match(mcpVerifierDownResult.error, /unreachable/i)
await identityServer.close()
await mcpVerifierServer.close()
assert.ok(host.includes("const BROWSER_CAPTURE_ROUTE = '/aios-browser/capture'"))
assert.ok(host.includes("const VAULT_ROUTE = '/aios-watchdog/credentials'"))
assert.ok(host.includes('const VAULT_REFS = ['))
for (const ref of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'GITHUB_PUBLISH_TOKEN', 'GITHUB_PAT', 'HOST_TOKEN', 'FINDINGS_TOKEN']) {
  assert.ok(host.includes("'" + ref + "'"), 'vault built-in ref missing: ' + ref)
}
assert.ok(host.includes("searchParams.get('refs')"), 'vault route must accept owner-added ref names')
assert.ok(host.includes('isCustom: !builtIn'), 'vault route must mark owner-added refs')
assert.ok(host.includes('extraRefs.length >= 64'), 'vault route must cap owner-added refs')
assert.ok(host.includes("path: VAULT_ROUTE"))
assert.ok(host.includes("Vault metadata is read-only") || host.includes("Vault metadata is read-only;"))
assert.ok(host.includes("execFile('powershell.exe'"))
assert.ok(host.includes('export function assessDeviceSecurity'))
assert.ok(host.includes('export async function collectDeviceSecurity'))
assert.ok(host.includes("const DECISIONS_ROUTE = '/api/aios-chat/decisions'"), 'Host must register the chat decisions route')
assert.ok(host.includes('export function listDecisionArtifacts'), 'Host must list open update decisions')
assert.ok(host.includes('export function recordDecisionFromChat'), 'Host must record chat decisions into update artifacts')
assert.ok(host.includes('export async function handleBrowserCaptureRequest'))
assert.ok(host.includes("const CONNECTIONS_ROUTE = '/api/aios-watchdog/connections'"))
assert.ok(host.includes("const PERMISSIONS_ROUTE = '/api/aios-watchdog/permissions'"))
assert.ok(host.includes('collectWatchdogConnectionsStatus'))
assert.ok(host.includes('collectPermissionsSnapshot'))
assert.ok(host.includes("const CONNECTION_DOMAIN_NAME = 'aios_watchdog_connections'"))
assert.ok(host.includes('connectionRuntime.applyChange'))
assert.ok(host.includes('connectionRuntime.snapshot'))
assert.ok(host.includes('parsed.search || parsed.hash'), 'connection URLs must not store query/fragment credentials')
assert.ok(host.includes('tools.guard((execution) =>'))
assert.ok(host.includes("ctx.inject(['storageDomain']"))
assert.ok(host.includes('evaluateToolAccess'))
assert.ok(host.includes('describeCredentialReadiness'))
assert.ok(host.includes('collectMcpToolGroups'))
assert.ok(host.includes('path: CONNECTIONS_ROUTE'))
assert.ok(host.includes('connection.fetch.register'))
assert.equal(spec.shellExperience.dataWindows.watchdog.connectionsRoute, '/api/aios-watchdog/connections')
assert.equal(spec.shellExperience.dataWindows.watchdog.permissionsRoute, '/api/aios-watchdog/permissions')
assert.match(spec.shellExperience.dataWindows.watchdog.navigation, /Permissions/)
assert.match(spec.shellExperience.dataWindows.watchdog.permissions.enforcement, /ctx\.tools\.guard/)
assert.match(spec.shellExperience.dataWindows.watchdog.connections.staging.store, /aios_watchdog_connections/)
assert.ok(!host.includes('SYSTEM_ROUTE'), 'the old System route must be replaced by Connections')
assert.ok(!client.includes('/aios-watchdog/system'), 'the old System view must be removed')
assert.ok(host.includes('startWatchdogMcpServer'))
assert.ok(host.includes('WATCHDOG_MCP_TOOL_NAMES'))
assert.equal(spec.shellExperience.dataWindows.watchdog.connections.mcpServer.name, 'watchdog')
assert.deepEqual(spec.shellExperience.dataWindows.watchdog.connections.mcpServer.tools, [...WATCHDOG_MCP_TOOL_NAMES])
assert.equal(spec.shellExperience.dataWindows.watchdog.vault.ownerOnly, true)
assert.deepEqual(spec.shellExperience.dataWindows.watchdog.vault.builtInRefs, ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'GITHUB_PUBLISH_TOKEN', 'GITHUB_PAT', 'HOST_TOKEN', 'FINDINGS_TOKEN'])
assert.deepEqual(spec.shellExperience.dataWindows.watchdog.connections.providers, ['cloudflare', 'github', 'findings', 'runner', 'approvals'])
assert.ok(host.includes("if (name === 'activation_status')"))
assert.ok(host.includes("if (name === 'admin_requests_list')"))
assert.deepEqual([...WATCHDOG_MCP_TOOL_NAMES], [
  'admin_request_create',
  'admin_request_get',
  'admin_requests_list',
  'activation_status',
  'resource_copy_request',
  'resource_copy_receipt',
  'cloudflare_parity_inventory',
])
for (const forbidden of ['approval_decision', 'gate_result_record', 'storeCredential']) {
  assert.ok(!WATCHDOG_MCP_TOOL_NAMES.includes(forbidden), 'MCP server must not expose ' + forbidden)
}
assert.ok(host.includes("x-aios-capture"))
assert.ok(client.includes('h(NativeBrowserFrame'))
assert.ok(client.includes("bridge.acquire('aios-desktop-browser')"))
assert.ok(client.includes("fetch('/aios-browser/capture?'"))
assert.ok(client.includes("session.prompt(parts, 'queue')"))
assert.ok(client.includes("type: 'image',"))
assert.ok(!client.includes('if (!text || running) return'))
assert.ok(client.includes("h('iframe', {"))
assert.ok(client.includes('.aiosn-app-subtitle { display: none; }'))
assert.ok(client.includes('.aiosn-drawer-item-desc { display: none; }'))
assert.ok(!client.includes("t('watchdog.scope')"))
assert.ok(!client.includes("t('browser.noteDesktop')"))
assert.ok(!client.includes("t('welcome.cta')"))
assert.ok(client.includes("t('browser.startPrompt')"))
assert.ok(client.includes("'browser.invalidUrl':"), 'browser must explain invalid addresses')
assert.ok(client.includes("'browser.invalidProtocol':"), 'browser must explain unsupported schemes')
assert.ok(client.includes('noValidate: true'), 'browser form must let scheme-less addresses reach the normalizer')
assert.ok(client.includes("inputMode: 'url'"), 'browser address must keep URL keyboard hints')
assert.ok(client.includes("type: 'text', inputMode: 'url'"), 'browser address must use a text input with URL keyboard hints')
for (const readOnlyGuard of ['Stop-Process', 'Remove-Item', 'Set-ItemProperty', 'New-ItemProperty', 'Set-MpPreference', 'Start-Process', 'Remove-MpThreat']) {
  assert.ok(!host.includes(readOnlyGuard), 'Watchdog host probe must stay read-only, found ' + readOnlyGuard)
}

// Every literal t('key') is present in the English dictionary.
const usedKeys = new Set(Array.from(client.matchAll(/\bt\('([^']+)'/g), (match) => match[1]))
for (const key of usedKeys) {
  assert.ok(client.includes("'" + key + "':"), 'missing locale key: ' + key)
}

// Runtime contract constants kept in sync between code, spec, and visible docs.
for (const literal of [
  'aiosDesktopApps',
  'aios-desktop-native',
  'aios-companion',
  'aios-desktop-option',
  'project-office-projects',
  '/api/present.host',
  '/api/present.open',
  '/api/changes.summary',
  '/api/changes.diff',
  '/api/changes.open',
  'dsh-resource://changes-review/session/',
  'conversation.chat.turnTail',
  'deliverables.file.actions',
  'deliverables.review.file.actions',
  'sidebar.right.pane.tab',
]) assert.ok(client.includes(literal), 'missing contract literal: ' + literal)
for (const route of spec.uiDeliverables.routes) assert.ok(client.includes(route.path), route.path)
for (const token of spec.nativeSurfaces.hostThemeTokensObserved) assert.ok(client.includes(token), token)
for (const preset of spec.nativeSurfaces.designSystem.presets) assert.ok(client.includes("id: '" + preset + "'"), preset)

// Load the browser factory in a VM without starting a browser.
let definition
const sandbox = {
  window: { __ModuleLoader__: { load(value) { definition = value } } },
  console: { error() {}, warn() {}, log() {} },
  setTimeout,
  clearTimeout,
  URL,
  URLSearchParams,
  localStorage: { getItem() { return null }, setItem() {} },
  navigator: { clipboard: { async writeText() {} } },
}
const voiceExports = '    return {\n      __test: { parseDesktopVoiceCommand, encodeVoiceWav, cleanChatText, readChatMessages, spokenReplyText, VOICE_MODE_PREFIX, windowUsesContentChatSplit, boundChatForApp, readWorkMode, readPlayerChatId, rememberPlayerChatId, playerChatOpenForView, resolveBrowserAddress, parseInlineMarkdown, parseMarkdownBlocks, statsTotals, formatDurationMs, formatTokenCount, formatPercentValue, trajectorySummary, groupTrajectoryNodes, desktopLabelFor, Desktop, DEFAULT_DESIGN, APPS, appAllowedInWebProfile, canManageUsers, WEB_PROFILE_EXCLUDED_APP_IDS },'
const testClient = client.replace('    return {\n      inject: [', voiceExports + '\n      inject: [')
assert.notEqual(testClient, client, 'voice parser test instrumentation must attach')
vm.runInNewContext(testClient, sandbox, { filename: 'client.js' })
assert.equal(definition.id, pkg.name)
class ReactStubComponent {}
const reactStub = {
  createElement() { return null },
  Component: ReactStubComponent,
  Fragment: {},
  useState(value) { return [typeof value === 'function' ? value() : value, () => {}] },
  useCallback(fn) { return fn },
  useEffect() {},
  useMemo(fn) { return fn() },
  useRef(value) { return { current: value } },
}
const plugin = definition.factory((id) => {
  assert.equal(id, 'react')
  return reactStub
})
const voiceTest = plugin.__test
assert.equal(typeof voiceTest.parseDesktopVoiceCommand, 'function')
assert.equal(voiceTest.parseDesktopVoiceCommand('Open Chat + Browser').appId, 'chat-browser')
assert.equal(voiceTest.parseDesktopVoiceCommand('open browser').appId, 'chat-browser')
assert.equal(voiceTest.parseDesktopVoiceCommand('open canvas').appId, 'chat-canvas')
assert.equal(voiceTest.parseDesktopVoiceCommand('open chat').appId, 'open-chat')
assert.equal(voiceTest.parseDesktopVoiceCommand('open chat window').appId, 'open-chat')
assert.equal(voiceTest.parseDesktopVoiceCommand('open memory').appId, 'memory')
assert.equal(voiceTest.parseDesktopVoiceCommand('open the project manager and telemetry').appId, 'project-manager')
assert.equal(voiceTest.parseDesktopVoiceCommand('open video reviewer').appId, 'video-reviewer')
assert.equal(voiceTest.parseDesktopVoiceCommand('open profile').appId, 'profile')
assert.equal(voiceTest.parseDesktopVoiceCommand('open user profile').appId, 'profile')
assert.equal(voiceTest.desktopLabelFor((key, params) => key + ':' + JSON.stringify(params), { desktops: [{ id: 'desktop-1', name: 'User 1' }] }, 0, 'desktop-1'), 'User 1')
assert.equal(voiceTest.desktopLabelFor((key, params) => key + ':' + JSON.stringify(params), null, 1, 'desktop-2'), 'vdesk.label:{"n":"2"}')
assert.equal(voiceTest.parseDesktopVoiceCommand('hide the app menu').type, 'dock-hide')
assert.equal(voiceTest.parseDesktopVoiceCommand('show app menu').type, 'dock-show')
assert.equal(voiceTest.parseDesktopVoiceCommand('make it dark').type, 'theme')
assert.equal(voiceTest.parseDesktopVoiceCommand('go to desktop 2').type, 'desktop-goto')
assert.equal(voiceTest.parseDesktopVoiceCommand('close window').type, 'window-close')
assert.equal(voiceTest.resolveBrowserAddress('example.com').ok, true)
assert.equal(voiceTest.resolveBrowserAddress('example.com').url, 'https://example.com/')
assert.equal(voiceTest.resolveBrowserAddress('https://example.com/a').url, 'https://example.com/a')
assert.equal(voiceTest.resolveBrowserAddress('localhost:3000').url, 'http://localhost:3000/')
assert.equal(voiceTest.resolveBrowserAddress('ftp://example.com').errorKey, 'browser.invalidProtocol')
assert.equal(voiceTest.resolveBrowserAddress('http://').errorKey, 'browser.invalidUrl')
assert.equal(voiceTest.resolveBrowserAddress('   ').empty, true)
assert.deepEqual({ ...voiceTest.parseDesktopVoiceCommand('send hello there') }, { type: 'chat', text: 'hello there' })
assert.equal(voiceTest.parseDesktopVoiceCommand('what is the weather').text, 'what is the weather')
assert.equal(voiceTest.cleanChatText('<system-reminder>internal</system-reminder>'), '')
assert.equal(voiceTest.cleanChatText('hello <system-reminder>internal</system-reminder> world'), 'hello  world')
assert.equal(voiceTest.cleanChatText(voiceTest.VOICE_MODE_PREFIX + 'hello there'), 'hello there')
const transcript = voiceTest.readChatMessages([
  { type: 'event', event: { type: 'user/message', seq: 1, data: { content: [{ type: 'text', text: voiceTest.VOICE_MODE_PREFIX + 'spoken question' }] } } },
  { type: 'event', event: { type: 'assistant/message', seq: 2, data: { content: [{ type: 'text', text: 'Spoken answer' }] } } },
  { type: 'event', event: { type: 'user/message', seq: 3, data: { content: [{ type: 'text', text: 'typed question' }] } } },
])
assert.deepEqual(Array.from(transcript, (item) => [item.role, item.text]), [['assistant', 'Spoken answer'], ['user', 'typed question']])
assert.equal(voiceTest.spokenReplyText('**Hello** there. Second sentence! Third sentence.'), 'Hello there. Second sentence!')
assert.ok(voiceTest.spokenReplyText('A'.repeat(1000)).length <= 600)
assert.deepEqual(Array.from(voiceTest.APPS.filter((app) => !app.optionsOnly), (app) => app.id), ['open-chat', 'chat-browser', 'chat-canvas', 'project-manager', 'container', 'video-reviewer'], 'Container must be a first-class home app outside Open Chat')
const openChatApp = voiceTest.APPS.find((app) => app.id === 'open-chat')
assert.equal(typeof openChatApp.icon, 'function', 'open-chat must carry its custom icon component')
assert.equal(openChatApp.glyph, 'chat', 'open-chat keeps the shared chat glyph as the fallback')
assert.equal(voiceTest.APPS.find((app) => app.id === 'chat-browser').icon, undefined, 'only Open Chat gets the brand icon')
assert.deepEqual(Array.from(voiceTest.APPS.filter((app) => app.optionsOnly), (app) => app.id), ['profile', 'platform-accounts', 'memory', 'watchdog', 'api', 'design', 'deliverables'])
assert.deepEqual(Array.from(voiceTest.APPS.filter((app) => voiceTest.windowUsesContentChatSplit(app.id)), (app) => app.id), ['project-manager', 'container', 'video-reviewer', 'profile', 'platform-accounts', 'memory', 'api', 'design', 'deliverables'], 'Watchdog is content-first: no embedded chat pane or chat split by default; chat comes from the footer Chat launcher')
assert.equal(voiceTest.canManageUsers({ role: 'admin' }), true)
assert.equal(voiceTest.canManageUsers({ role: 'user' }), false)
assert.equal(voiceTest.canManageUsers(null), false)
assert.deepEqual(Array.from(voiceTest.WEB_PROFILE_EXCLUDED_APP_IDS), ['chat-browser', 'video-reviewer', 'deliverables', 'watchdog'])
assert.deepEqual(Array.from(voiceTest.APPS.filter((app) => voiceTest.appAllowedInWebProfile(app)), (app) => app.id), ['open-chat', 'chat-canvas', 'project-manager', 'container', 'profile', 'platform-accounts', 'memory', 'api', 'design'])
assert.equal(voiceTest.windowUsesContentChatSplit('starter-app'), true)
assert.equal(voiceTest.windowUsesContentChatSplit('chat-browser'), false)
assert.equal(voiceTest.windowUsesContentChatSplit('chat-canvas'), false)
assert.equal(voiceTest.windowUsesContentChatSplit('open-chat'), false)
assert.equal(voiceTest.windowUsesContentChatSplit('watchdog'), false, 'Watchdog must open content-first without an embedded chat pane by default')

// Game chat binding: the pinned session is the only chat scope returned, and a
// missing session falls back to the scoped default instead of pointing at it.
const boundSessions = { list: { getSnapshot: () => ({ phase: 'ready', byId: {
  'session-game': { sessionId: 'session-game', displayTitle: 'Game build', origin: 'main', updatedAt: 10 },
  'session-other': { sessionId: 'session-other', displayTitle: 'Other work', origin: 'main', updatedAt: 20 },
} }) } }
const boundChat = voiceTest.boundChatForApp({ id: 'will-run', title: 'Will Run', chat: { sessionId: 'session-game', label: 'Will Run — game chat' } }, boundSessions)
assert.equal(boundChat.sessionId, 'session-game')
assert.equal(boundChat.label, 'Will Run — game chat')
assert.deepEqual(Array.from(boundChat.scope.ids), ['session-game'])
assert.equal(boundChat.scope.ready, true)
assert.equal(voiceTest.boundChatForApp({ id: 'will-run', title: 'Will Run', chat: { sessionId: 'session-missing', label: 'Missing' } }, boundSessions), null, 'a missing game chat must fall back')
assert.equal(voiceTest.boundChatForApp({ id: 'plain', title: 'Plain' }, boundSessions), null, 'apps without a chat pin keep the scoped default')
const titleBound = voiceTest.boundChatForApp({ id: 'by-title', title: 'By title', chat: { title: 'Other work', label: 'Other game chat' } }, boundSessions)
assert.equal(titleBound.sessionId, 'session-other')
assert.equal(voiceTest.readWorkMode(), 'developer', 'work mode defaults to Developer Mode')
// Player Mode's clean chat id is stored per app and read back from storage.
const playerStore = new Map()
sandbox.localStorage.getItem = (key) => (playerStore.has(key) ? playerStore.get(key) : null)
sandbox.localStorage.setItem = (key, value) => { playerStore.set(key, String(value)) }
assert.equal(voiceTest.readPlayerChatId('will-run'), '', 'no player chat is assumed before one is created')
voiceTest.rememberPlayerChatId('will-run', 'session-player')
assert.equal(playerStore.get('aios.playerchat.v1.will-run'), 'session-player')
assert.equal(voiceTest.readPlayerChatId('will-run'), 'session-player')
assert.equal(voiceTest.readPlayerChatId('other-game'), '', 'player chat ids are per app')
// The learning session exposes the game chat; the game view keeps it closed.
assert.equal(voiceTest.playerChatOpenForView('play'), false, 'Play must open with the chat overlay closed')
assert.equal(voiceTest.playerChatOpenForView('learn'), true, 'Learn must expose the right-side chat overlay')
assert.equal(voiceTest.playerChatOpenForView('build'), true, 'Build must expose the right-side chat overlay')
assert.equal(voiceTest.playerChatOpenForView(undefined), false, 'an unknown view falls back to the game with chat closed')

// Formatted chat: markdown is parsed into React-ready tokens and blocks, and
// links only ever become anchors for http(s)/mailto URLs.
const markdownInline = voiceTest.parseInlineMarkdown('**bold** and `code` and [site](https://example.com)')
assert.deepEqual(Array.from(markdownInline, (token) => token.type), ['strong', 'text', 'code', 'text', 'link'])
assert.equal(markdownInline[0].children[0].text, 'bold')
assert.equal(markdownInline[2].text, 'code')
assert.equal(markdownInline[4].href, 'https://example.com')
const markdownBlocks = voiceTest.parseMarkdownBlocks('# Title\n\n- one\n- two\n\n```js\nconst a = 1\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |')
assert.deepEqual(Array.from(markdownBlocks, (block) => block.type), ['heading', 'list', 'code', 'table'])
assert.equal(markdownBlocks[0].text, 'Title')
assert.deepEqual(Array.from(markdownBlocks[1].items), ['one', 'two'])
assert.equal(markdownBlocks[2].text, 'const a = 1')
assert.deepEqual(Array.from(markdownBlocks[3].head), ['A', 'B'])
assert.deepEqual(Array.from(markdownBlocks[3].rows[0]), ['1', '2'])
assert.equal(voiceTest.parseInlineMarkdown('[x](javascript:alert(1))')[0].type, 'filelink', 'unsafe link schemes must not become anchors')
const scriptLikeMarkdown = voiceTest.parseInlineMarkdown('<script>alert(1)</script>')
assert.deepEqual(Array.from(scriptLikeMarkdown, (token) => token.type), ['text'], 'raw HTML must stay inert text')
const bareLink = voiceTest.parseInlineMarkdown('see https://example.com/a.')
assert.equal(bareLink[1].type, 'link')
assert.equal(bareLink[1].href, 'https://example.com/a')

// Statistics totals derive from the native StatsSnapshot steps, never invented.
const statsSnapshot = {
  turns: [
    { turn: 1, steps: [
      { step: 1, output: 120, model: 1500, tool: 300, wall: 1900, cacheRead: 40, cacheWrite: 10, retries: 1, toolErrors: 0, running: false, interrupted: false, aborted: false },
      { step: 2, output: 80, model: 500, tool: 200, wall: 800, cacheRead: 20, cacheWrite: 0, retries: 0, toolErrors: 1, running: true, interrupted: false, aborted: false },
    ] },
  ],
  stepCount: 2,
}
const statsTotals = voiceTest.statsTotals(statsSnapshot)
assert.equal(statsTotals.turns, 1)
assert.equal(statsTotals.steps, 2)
assert.equal(statsTotals.output, 200)
assert.equal(statsTotals.modelMs, 2000)
assert.equal(statsTotals.toolMs, 500)
assert.equal(statsTotals.wallMs, 2700)
assert.equal(statsTotals.cacheRead, 60)
assert.equal(statsTotals.cacheWrite, 10)
assert.equal(statsTotals.retries, 1)
assert.equal(statsTotals.toolErrors, 1)
assert.equal(statsTotals.running, 1)
assert.equal(voiceTest.statsTotals(null).turns, 0)
assert.equal(voiceTest.formatDurationMs(1500), '1.50 s')
assert.equal(voiceTest.formatDurationMs(42), '42 ms')
assert.equal(voiceTest.formatDurationMs(null), '—')
assert.equal(voiceTest.formatTokenCount(1234567), '1,234,567')
assert.equal(voiceTest.formatPercentValue(0.5), '50.0%')

// Trajectory tab-bar info derives from the native snapshot counts and the
// latest-120 display window.
const fullTrajectory = voiceTest.trajectorySummary({ eventNodes: new Array(319), requests: new Array(124), runningCalls: [], partial: null })
assert.equal(fullTrajectory.nodes, 319)
assert.equal(fullTrajectory.requests, 124)
assert.equal(fullTrajectory.runningCalls, 0)
assert.equal(fullTrajectory.visible, 120)
assert.equal(fullTrajectory.trimmed, true)
const shortTrajectory = voiceTest.trajectorySummary({ eventNodes: [1, 2, 3], requests: [1], runningCalls: [1], partial: { turn: 1, step: 2, blocks: [] } })
assert.equal(shortTrajectory.visible, 3)
assert.equal(shortTrajectory.trimmed, false)
assert.equal(shortTrajectory.runningCalls, 1)
assert.equal(shortTrajectory.partial, true)
assert.equal(voiceTest.trajectorySummary(null), null)

// Trajectory groups: message nodes stay flat, assistant and tool-result nodes
// collapse into one group per turn/step.
const groupedTrajectory = voiceTest.groupTrajectoryNodes([
  { kind: 'user', seq: 1 },
  { kind: 'assistant', seq: 2, turn: 1, step: 1, blocks: [] },
  { kind: 'tool-result', seq: 3, name: 'pwsh' },
  { kind: 'assistant', seq: 4, turn: 1, step: 2, blocks: [] },
  { kind: 'tool-result', seq: 5, name: 'read' },
  { kind: 'assistant', seq: 6, turn: 1, step: 3, blocks: [] },
  { kind: 'tool-result', seq: 7, name: 'read' },
])
assert.deepEqual(Array.from(groupedTrajectory, (group) => group.kind), ['messages', 'step', 'step', 'step'])
assert.equal(groupedTrajectory[1].step, 1)
assert.deepEqual(Array.from(groupedTrajectory[1].nodes, (node) => node.seq), [2, 3])
assert.deepEqual(Array.from(groupedTrajectory[2].nodes, (node) => node.seq), [4, 5])
assert.deepEqual(Array.from(groupedTrajectory[3].nodes, (node) => node.seq), [6, 7])
const wav = voiceTest.encodeVoiceWav(new Float32Array([0, 0.5, -0.5]))
assert.equal(wav.byteLength, 50)
assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF')
const smokeSessions = { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} } }
const smokeDesktop = voiceTest.Desktop({
  t: (key) => key,
  native: { openConversation() {}, openProjectLab() {}, openPlugins() {}, openSession() {}, selectPanel() {}, openCompanion() {}, startSession() {}, pickDirectory: async () => null },
  registry: { list: () => [], subscribe: () => () => {} },
  designStore: { getSnapshot: () => voiceTest.DEFAULT_DESIGN, subscribe: () => () => {} },
  bridge: { takePending: () => null, subscribe: () => () => {} },
  sessions: smokeSessions,
  speech: null,
})
assert.equal(smokeDesktop, null, 'React stub createElement returns null after evaluating all Desktop hooks')
assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'layout', 'uiWorkspace', 'sidebarRight', 'sidebarRightTabs', 'sessions', 'remote', 'workspaces'])

const effects = []
const slots = []
const tabTypes = []
const layouts = []
const provided = {}
const openTabs = []
const sessions = {
  list: {
    getSnapshot: () => ({ byId: {
      s1: { sessionId: 's1', title: 'Main chat', origin: 'main', running: true, updatedAt: 20 },
      s2: { sessionId: 's2', title: 'Sidechat', origin: 'side', running: false, updatedAt: 10 },
    } }),
    subscribe: () => () => {},
  },
}
const ctx = {
  effect(fn, label) { const dispose = fn(); effects.push({ label, dispose }); return typeof dispose === 'function' ? dispose : () => {} },
  provide(name, value) { provided[name] = value },
  locale: {
    register() { return () => {} },
    bind() { return (key) => key },
  },
  slots: {
    inject(name, callback) {
      const effect = callback()
      if (effect && typeof effect[Symbol.iterator] === 'function') {
        for (const item of effect) if (typeof item === 'function') effects.push({ label: 'slot ' + name, dispose: item })
      } else if (typeof effect === 'function') effects.push({ label: 'slot ' + name, dispose: effect })
      return () => {}
    },
    register(options, component) { slots.push({ options, component }); return () => {} },
  },
  layout: { selectPanel(id) { layouts.push(id) } },
  uiWorkspace: { startSession() {}, pickDirectory: async () => null, openSession() {} },
  sidebarRight: {
    mounted: { getSnapshot: () => 's1' },
    openTab(kind, options) { openTabs.push({ kind, options }) },
  },
  sidebarRightTabs: { register(definition) { tabTypes.push(definition); return () => {} } },
  sessions,
}
plugin.apply(ctx)

const registry = provided.aiosDesktopApps
assert.ok(registry, 'aiosDesktopApps service must be provided')
assert.equal(typeof registry.register, 'function')
assert.equal(typeof registry.list, 'function')
assert.equal(typeof registry.get, 'function')
assert.equal(typeof registry.subscribe, 'function')
assert.deepEqual(Array.from(registry.list(), (app) => app.id), ['starter-app'])
assert.equal(registry.get('starter-app').launch.kind, 'window')
assert.equal(typeof registry.get('starter-app').launch.render, 'function')

let notifications = 0
const unsubscribe = registry.subscribe(() => { notifications += 1 })
const disposeTest = registry.register({
  id: 'test-companion', title: 'Test companion', description: 'A companion app',
  tone: 'success', glyph: 'grid',
  launch: { kind: 'companion', title: 'Test view', render: () => ({}) },
})
assert.equal(registry.get('test-companion').launch.title, 'Test view')
assert.equal(notifications, 1)
assert.throws(() => registry.register({ id: 'test-companion', title: 'Duplicate', launch: { kind: 'action', run() {} } }), /already registered/)
assert.throws(() => registry.register({ id: 'Bad Id', title: 'Bad', launch: { kind: 'action', run() {} } }), /must match/)
assert.throws(() => registry.register({ id: 'api', title: 'Reserved', launch: { kind: 'action', run() {} } }), /reserved/)
assert.throws(() => registry.register({ id: 'no-render', title: 'No render', launch: { kind: 'companion' } }), /render function/)
assert.throws(() => registry.register({ id: 'bad-kind', title: 'Bad kind', launch: { kind: 'iframe' } }), /launch.kind/)

const disposePanel = registry.register({ id: 'test-panel', title: 'Panel', launch: { kind: 'panel', panelId: 'my-panel' } })
const disposeAction = registry.register({ id: 'test-action', title: 'Action', launch: { kind: 'action', run() {} } })
const disposeWindow = registry.register({ id: 'test-window', title: 'Window', launch: { kind: 'window', render: () => ({}), defaultSize: { w: 9999, h: 10 } } })
assert.deepEqual(Object.assign({}, registry.get('test-window').launch.defaultSize), { w: 1400, h: 240 })
const disposePlayer = registry.register({
  id: 'test-player', title: 'Test player', description: 'A player app',
  player: true, chat: { sessionId: 'session-test', label: 'Test game chat' },
  launch: { kind: 'window', render: () => ({}), defaultSize: { w: 900, h: 600 } },
})
assert.equal(registry.get('test-player').player, true, 'player opt-in must survive registration')
assert.equal(registry.get('test-player').chat.sessionId, 'session-test', 'game chat session must survive registration')
assert.equal(registry.get('test-player').chat.label, 'Test game chat', 'game chat label must survive registration')
assert.equal(registry.get('test-window').player, false, 'ordinary window apps are not player apps')
assert.equal(registry.get('test-window').chat, null, 'ordinary window apps have no chat pin')
disposePlayer()
assert.equal(registry.get('test-player'), undefined)
disposePanel(); disposePanel()
disposeAction()
disposeWindow()
assert.equal(registry.get('test-panel'), undefined)
assert.equal(registry.get('test-action'), undefined)
assert.equal(registry.get('test-window'), undefined)
disposeTest(); disposeTest()
assert.equal(registry.get('test-companion'), undefined)
unsubscribe()

assert.ok(slots.some(({ options }) => options.name === 'sidebar.panellist' && options.id === 'aios-desktop-native'))
assert.ok(slots.some(({ options }) => options.name === 'main' && options.key === 'aios-desktop-native'))
assert.ok(slots.some(({ options }) => options.name === 'sidebar.right.pane.tab' && options.key === '@local/dsh-aios-desktop-native/companion'))
assert.ok(slots.some(({ options }) => options.name === 'sidebar.right.pane.tab.title' && options.key === '@local/dsh-aios-desktop-native/companion'))
assert.ok(slots.some(({ options }) => options.name === 'sidebar.right.pane.tab' && options.key === '@local/dsh-aios-desktop-native/desktop-option'))
assert.ok(tabTypes.some((entry) => entry.kind === 'aios-companion' && entry.multiple === true))
const optionType = tabTypes.find((entry) => entry.kind === 'aios-desktop-option')
assert.equal(optionType.guide[0].title(), 'panel')
assert.equal(optionType.guide[0].order, 35)

// Rendering helpers read real session rows and collapse to a small safe shape.
const exampleClient = read('examples/hello-desktop-app/client.js')
new vm.Script(exampleClient, { filename: 'examples/hello-desktop-app/client.js' })
assert.match(exampleClient, /aiosDesktopApps\.register/)
assert.match(exampleClient, /kind: 'panel'/)

// Watchdog device-security assessment: pure fixtures, no PowerShell run.
const dayMs = 86400000
const securityNow = Date.parse('2026-12-28T12:00:00Z')
const healthyRaw = {
  os: { caption: 'Microsoft Windows 11 Pro', version: '10.0.26100' },
  avProducts: [{ name: 'Windows Defender', state: 397568 }],
  defender: { antivirusEnabled: true, realTimeProtectionEnabled: true, signatureAge: 1, quickScanAge: 3 },
  firewall: [{ name: 'Domain', enabled: true }, { name: 'Private', enabled: true }, { name: 'Public', enabled: true }],
  encryption: { protectionStatus: 'On', volumeStatus: 'FullyEncrypted', encryptionPercentage: 100 },
  screenSaver: { active: '1', secure: '1', timeout: '600' },
  systemPolicy: { inactivityTimeoutSecs: 0, enableLua: 1 },
  rdpDeny: 1,
  localAccounts: { available: true, enabledCount: 2, guestEnabled: false, adminEnabled: false },
  remoteTools: [],
  listenerCount: 12,
  latestUpdate: { id: 'KB123456', installedOn: new Date(securityNow - 5 * dayMs).toISOString() },
  systemIntegrity: { checked: 9, suspicious: [] },
  failedSignIns: { available: true, count: 0, truncated: false },
  defenderDetections: { available: true, count: 0, truncated: false },
  newServices: { available: true, count: 0, truncated: false },
}
const securityCheck = (assessment, id) => assessment.checks.find((item) => item.id === id)
const healthyAssessment = assessDeviceSecurity(healthyRaw, securityNow)
assert.equal(healthyAssessment.checks.length, 16)
assert.equal(healthyAssessment.posture, 'protected')
assert.deepEqual(healthyAssessment.summary, { good: 14, attention: 0, risk: 0, unknown: 0, info: 2 })
assert.equal(securityCheck(healthyAssessment, 'antivirus').status, 'good')
assert.equal(securityCheck(healthyAssessment, 'disk-encryption').status, 'good')
assert.equal(securityCheck(healthyAssessment, 'screen-lock').status, 'good')
assert.equal(securityCheck(healthyAssessment, 'windows-updates').status, 'good')
assert.equal(securityCheck(healthyAssessment, 'network-listeners').status, 'info')

const partialAssessment = assessDeviceSecurity({
  ...healthyRaw,
  encryption: null,
  encryptionError: 'Access denied',
  failedSignIns: { available: false, error: 'Attempted to perform an unauthorized operation.' },
}, securityNow)
assert.equal(partialAssessment.posture, 'partial')
assert.equal(securityCheck(partialAssessment, 'disk-encryption').status, 'unknown')
assert.match(securityCheck(partialAssessment, 'disk-encryption').value, /admin/i)
assert.equal(securityCheck(partialAssessment, 'failed-sign-ins').status, 'unknown')
assert.match(securityCheck(partialAssessment, 'failed-sign-ins').detail, /administrator/i)

const attentionAssessment = assessDeviceSecurity({
  ...healthyRaw,
  defender: { ...healthyRaw.defender, realTimeProtectionEnabled: false },
  firewall: [{ name: 'Domain', enabled: true }, { name: 'Private', enabled: false }, { name: 'Public', enabled: false }],
  screenSaver: { active: '1', secure: '', timeout: '' },
  remoteTools: ['AnyDesk', 'TeamViewer'],
  failedSignIns: { available: true, count: 4, truncated: false },
  latestUpdate: { id: 'KB000001', installedOn: new Date(securityNow - 120 * dayMs).toISOString() },
}, securityNow)
assert.equal(attentionAssessment.posture, 'risk')
assert.equal(securityCheck(attentionAssessment, 'antivirus').status, 'risk')
assert.equal(securityCheck(attentionAssessment, 'firewall').status, 'attention')
assert.equal(securityCheck(attentionAssessment, 'screen-lock').status, 'attention')
assert.equal(securityCheck(attentionAssessment, 'remote-access-tools').status, 'attention')
assert.equal(securityCheck(attentionAssessment, 'failed-sign-ins').status, 'attention')
assert.equal(securityCheck(attentionAssessment, 'windows-updates').status, 'attention')

const activityOnlyAssessment = assessDeviceSecurity({
  ...healthyRaw,
  remoteTools: ['rustdesk'],
  defenderDetections: { available: true, count: 2, truncated: false },
  newServices: { available: true, count: 1, truncated: false },
  localAccounts: { available: true, enabledCount: 3, guestEnabled: false, adminEnabled: true },
}, securityNow)
assert.equal(activityOnlyAssessment.posture, 'attention')
assert.equal(securityCheck(activityOnlyAssessment, 'defender-detections').status, 'attention')
assert.equal(securityCheck(activityOnlyAssessment, 'new-services').status, 'attention')
assert.equal(securityCheck(activityOnlyAssessment, 'builtin-admin').status, 'attention')
assert.equal(securityCheck(activityOnlyAssessment, 'guest-account').status, 'good')

const masqueradeAssessment = assessDeviceSecurity({
  ...healthyRaw,
  systemIntegrity: { checked: 9, suspicious: ['lsass'] },
  localAccounts: { available: true, enabledCount: 3, guestEnabled: true, adminEnabled: false },
}, securityNow)
assert.equal(masqueradeAssessment.posture, 'risk')
assert.equal(securityCheck(masqueradeAssessment, 'system-integrity').status, 'risk')
assert.equal(securityCheck(masqueradeAssessment, 'guest-account').status, 'risk')

const policyLockAssessment = assessDeviceSecurity({
  ...healthyRaw,
  screenSaver: { active: '0', secure: '', timeout: '' },
  systemPolicy: { inactivityTimeoutSecs: 300, enableLua: 1 },
}, securityNow)
assert.equal(securityCheck(policyLockAssessment, 'screen-lock').status, 'good')
assert.equal(policyLockAssessment.posture, 'protected')

const missingAvAssessment = assessDeviceSecurity({
  ...healthyRaw,
  defender: null,
  defenderError: 'Get-MpComputerStatus is not recognized',
}, securityNow)
assert.equal(securityCheck(missingAvAssessment, 'antivirus').status, 'unknown')
const noAvProductsAssessment = assessDeviceSecurity({ ...healthyRaw, defender: null, avProducts: [] }, securityNow)
assert.equal(securityCheck(noAvProductsAssessment, 'antivirus').status, 'risk')

const captureOk = parseCaptureRegion(new URLSearchParams('x=10&y=20&width=800&height=600'))
assert.equal(captureOk.ok, true)
assert.deepEqual(captureOk.region, { x: 10, y: 20, width: 800, height: 600 })
assert.equal(parseCaptureRegion(new URLSearchParams('x=10&y=20&width=2&height=600')).ok, false)
assert.equal(parseCaptureRegion(new URLSearchParams('x=10&y=20&width=9000&height=600')).ok, false)
assert.equal(parseCaptureRegion(new URLSearchParams('x=abc&y=20&width=800&height=600')).ok, false)
const unmarkedCapture = await handleBrowserCaptureRequest(new Request('http://127.0.0.1/aios-browser/capture?x=0&y=0&width=100&height=100'))
assert.equal(unmarkedCapture.status, 403)
const postCapture = await handleBrowserCaptureRequest(new Request('http://127.0.0.1/aios-browser/capture', { method: 'POST', headers: { 'x-aios-capture': 'browser-pane' } }))
assert.equal(postCapture.status, 405)

// The Watchdog MCP server is an authenticated loopback bridge over the existing
// administrator tool allowlist. Exercise the MCP handshake/fallback, discovery,
// call dispatch, notification handling, and refusal of non-allowlisted tools.
const fakeMcpCalls = []
const fakeMcpTools = Object.fromEntries(WATCHDOG_MCP_TOOL_NAMES.map((name) => [name, {
  description: 'test ' + name,
  parameters: { type: 'object', properties: { request: {}, requestId: { type: 'string' } }, additionalProperties: true },
  async execute(args, exec) {
    fakeMcpCalls.push({ name, args, agent: exec.agent && exec.agent.id })
    return { ok: true, tool: name, echo: args }
  },
}]))
const mcpTestServer = await startWatchdogMcpServer({ resolveTool: (name) => fakeMcpTools[name] })
const mcpPost = async (body, token = mcpTestServer.token) => {
  const response = await fetch(mcpTestServer.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}
assert.equal((await mcpPost({ jsonrpc: '2.0', id: 0, method: 'ping' }, '')).status, 401)
const mcpDiscover = await mcpPost({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: {} })
assert.equal(mcpDiscover.status, 200)
assert.equal(mcpDiscover.body.error.code, -32601)
const mcpInit = await mcpPost({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'verify', version: '1' } } })
assert.equal(mcpInit.body.result.protocolVersion, '2024-11-05')
assert.equal(mcpInit.body.result.serverInfo.name, 'watchdog')
const mcpNotification = await fetch(mcpTestServer.url, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: 'Bearer ' + mcpTestServer.token },
  body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
})
assert.equal(mcpNotification.status, 202)
const mcpList = await mcpPost({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} })
assert.deepEqual(mcpList.body.result.tools.map((tool) => tool.name), [...WATCHDOG_MCP_TOOL_NAMES])
assert.equal(mcpList.body.result.tools[0].inputSchema.type, 'object')
const mcpCallResult = await mcpPost({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'admin_request_create', arguments: { request: { schema: 'watchdog_admin_request@1', operation: 'inventory' } } } })
assert.equal(mcpCallResult.body.result.content[0].type, 'text')
assert.deepEqual(JSON.parse(mcpCallResult.body.result.content[0].text), {
  ok: true,
  tool: 'admin_request_create',
  echo: { request: { schema: 'watchdog_admin_request@1', operation: 'inventory' } },
})
assert.equal(fakeMcpCalls.at(-1).agent, 'mcp:watchdog')
const mcpRefusedTool = await mcpPost({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'approval_decision', arguments: {} } })
assert.equal(mcpRefusedTool.body.error.code, -32602)
const mcpBatch = await mcpPost([
  { jsonrpc: '2.0', id: 6, method: 'ping', params: {} },
  { jsonrpc: '2.0', id: 7, method: 'tools/list', params: {} },
])
assert.equal(mcpBatch.body.length, 2)
const mcpGet = await fetch(mcpTestServer.url, { method: 'GET', headers: { authorization: 'Bearer ' + mcpTestServer.token } })
assert.equal(mcpGet.status, 405)
await mcpTestServer.close()

// Per-agent permissions: the guard policy is pure and testable without a
// running Agent. No rule = unchanged DSH allow-all; an exact agent rule
// replaces the default; allowlist and blocklist both cover tool globs and MCP
// server connections.
assert.equal(mcpServerOfTool('mcp__board__get_project'), 'board')
assert.equal(mcpServerOfTool('mcp__microsoft_learn__search'), 'microsoft_learn')
assert.equal(mcpServerOfTool('read'), null)
assert.equal(policyPatternMatches('mcp__board__*', 'mcp__board__get_project'), true)
assert.equal(policyPatternMatches('mcp__board__*', 'mcp__cloudflare__list'), false)
assert.equal(policyPatternMatches('read', 'write'), false)
assert.equal(policyAgentKeyIsValid('session-123'), true)
assert.equal(policyAgentKeyIsValid('default'), false)
let policy = initialPolicyDocument()
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-a' }, name: 'read' }), undefined, 'no rule must leave DSH allow-all')
policy = applyPolicyRuleChange(policy, {
  action: 'set',
  agentId: 'default',
  rule: { mode: 'allowlist', tools: ['read'], connections: ['board'] },
})
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-a' }, name: 'read' }), undefined)
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-a' }, name: 'write' }).info.code, 'not_permitted')
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-a' }, name: 'mcp__board__get_project' }), undefined)
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-a' }, name: 'mcp__cloudflare__list' }).info.code, 'not_permitted')
policy = applyPolicyRuleChange(policy, {
  action: 'set',
  agentId: 'session-b',
  rule: { mode: 'blocklist', tools: ['write'], connections: ['board'] },
})
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-b' }, name: 'read' }), undefined)
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-b' }, name: 'write' }).info.code, 'blocked')
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-b' }, name: 'mcp__board__x' }).info.code, 'blocked')
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-b' }, name: 'mcp__cloudflare__x' }), undefined)
assert.equal(evaluateToolAccess(policy, { agent: { id: 'session-c' }, name: 'write' }).info.code, 'not_permitted', 'default rule must apply to other agents')
policy = applyPolicyRuleChange(policy, { action: 'delete', agentId: 'session-b' })
assert.equal(policy.agents['session-b'], undefined)
assert.equal(policy.revision, 3)
assert.throws(() => validatePolicyDocument({
  version: 1,
  revision: 0,
  defaults: { mode: 'allowlist', tools: ['bad name'], connections: [] },
  agents: {},
}), /invalid pattern/)
assert.throws(() => validatePolicyDocument({ version: 2, revision: 0, defaults: null, agents: {} }), /unsupported policy version/)

console.log('PASS: manifest, runtime factory, slots, registry lifecycle, in-desktop apps, home shell, data windows, design contract, deliverables contract, watchdog security assessment, browser capture contract, preserved developer spec, watchdog MCP server, watchdog agent permissions')
