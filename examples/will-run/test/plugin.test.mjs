import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { buildGameHtml, buildClient, GAME_CSP } from '../scripts/build.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const json = (relative) => JSON.parse(read(relative))
const pkg = json('package.json')

test('the committed game and client are reproducible from source', () => {
  const gameHtml = buildGameHtml()
  const client = buildClient(gameHtml)
  assert.equal(read('game/Will-Run.html'), gameHtml)
  assert.equal(read('client.js'), client)
  assert.ok(!client.includes('__WILL_RUN_GAME_HTML__'))
  assert.ok(!client.includes('__WILL_RUN_LESSON_HTML__'))
  assert.ok(client.includes('const GAME_HTML = '))
  assert.ok(client.includes('const LESSON_HTML = '))
  assert.ok(fs.existsSync(path.join(ROOT, 'src', 'lesson', 'will-run-lesson.html')), 'lesson source exists')
})

test('the standalone game is self-contained and CSP-hardened', () => {
  const html = read('game/Will-Run.html')
  assert.ok(html.startsWith('<!doctype html>'))
  assert.ok(html.includes('<title>Will Run — Country Club Cash Run</title>'))
  assert.ok(html.includes('Content-Security-Policy'))
  assert.ok(GAME_CSP.includes("default-src 'none'"))
  assert.ok(GAME_CSP.includes("script-src 'unsafe-inline'"))
  assert.ok(GAME_CSP.includes("connect-src 'none'"))
  assert.ok(GAME_CSP.includes("frame-src 'none'"))
  assert.ok(!/https?:\/\//i.test(GAME_CSP), 'CSP must not allowlist any remote host')
  assert.ok(!/<link\b/i.test(html), 'no external link tags')
  assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(html), 'no external script tags')
  assert.ok(!/@import\b/i.test(html), 'no CSS imports')
  assert.ok(!/url\(\s*["']?https?:/i.test(html), 'no remote CSS URLs')
  assert.ok(!/data-visualize-standalone|codex-visualization/i.test(html), 'Codex visualization shell is stripped')
  assert.ok(html.includes('Three.js license')) // MIT notice carried with the vendored engine
  assert.ok(html.includes('Three.js r160') || html.includes('THREE r160') || html.includes('three.js authors'))
  assert.ok(!/localStorage\.setItem\((?!BOARD_KEY)/.test(html), 'only the local leaderboard key is persisted')
})

test('the game posts a value-only state bridge and a measured height to its AI OS host', () => {
  const html = read('game/Will-Run.html')
  for (const marker of ["source: 'will-run'", "type: 'state'", "type: 'height'", "data.source !== 'aios-host'", 'snapshotForHost', 'hostWindow.postMessage']) {
    assert.ok(html.includes(marker), 'game bridge missing ' + marker)
  }
  assert.ok(read('client.js').includes("source: 'aios-host'"), 'plugin bridge hello missing')
  assert.ok(!/document\.cookie|fetch\(\s*['"]https?:/.test(html), 'no cookies or remote fetch in game code')
  assert.ok(!/localStorage\.setItem\((?!BOARD_KEY)/.test(html), 'only the local leaderboard key is persisted')
})

test('the plugin embeds the kid-first "Learn How To Create Your Own Game!" course and routes its Play link', () => {
  const client = read('client.js')
  const lesson = read('src/lesson/will-run-lesson.html')
  // North star and all 20 steps from the owner's six phases.
  assert.ok(lesson.includes('Learn How To '), 'lesson north star present')
  assert.ok(lesson.includes('Create Your Own Game!'), 'lesson north star tagline present')
  for (const step of [
    'Start with an Idea', 'Do Some Research', 'Get Ready To Direct The Team',
    'Look Up Similar Games', 'Look at Popular Games', 'Research Game Rewards System', 'Find A Big Audience',
    'Pick A Target Audience', 'Pick A Theme', 'Create A Challenge', 'Create A Rewards System',
    'Explain The Competition', 'Create A Reason To Share', 'Create A Method To Share',
    'Create A Simple Plan', 'Ask AI to Review Your Plan', 'Approve Your Plan',
    'Build', 'Test', 'Publish',
  ]) {
    assert.ok(lesson.includes("'" + step + "'"), 'missing course step ' + step)
  }
  for (const phase of ['Idea Time', 'Look Around', 'Design It', 'Share It', 'Plan It', 'Build It']) {
    assert.ok(lesson.includes("name: '" + phase + "'"), 'missing course phase ' + phase)
  }
  assert.equal((lesson.match(/tryIt:/g) || []).length, 20, 'each of the 20 steps has a short try-it action')
  assert.equal((lesson.match(/\bnum: \d, name: '/g) || []).length, 6, 'the course has six phases')
  // Navigation: a big primary Next control, a Play link, and a build target.
  assert.ok(lesson.includes('id="next"'), 'the primary Next button exists')
  assert.ok(!lesson.includes('big-cta') && !lesson.includes('hero-cta'), 'the cover must not repeat the Start Learning button in the hero; the footer Next is the only one')
  assert.ok(lesson.includes("if (atCover) nextBtn.textContent = '🚀 Start Learning'"), 'the footer Next button is the single Start Learning action on the cover')
  assert.ok(lesson.includes('data-play'), 'the lesson exposes a Play action')
  assert.ok(lesson.includes("source: 'will-run-lesson'"), 'lesson posts Play back to the plugin')
  assert.ok(lesson.includes("source !== 'aios-will-run'"), 'lesson accepts host goto messages')
  assert.ok(lesson.includes("data.target === 'build'"), 'lesson routes a build goto target')
  assert.ok(lesson.includes("slide.dataset.key = 'build'"), 'the Build step is addressable')
  // The old technical deep-dive and its Wheelie Lab/quiz must be gone.
  for (const gone of ['Inside <em>Will Run</em>', 'Wheelie Lab', 'Game Engine Quiz', 'Build Your Own']) {
    assert.ok(!lesson.includes(gone), 'old lesson content should be gone: ' + gone)
  }
  for (const marker of [
    "const LESSON_HTML = ",
    'srcDoc: LESSON_HTML',
    "sandbox: 'allow-scripts'",
    "source: 'aios-will-run'",
    "target: viewRef.current === 'build' ? 'build' : 'learn'",
    "'data-view': view",
    'wrp-frame wrp-lesson',
    'wrp-frame wrp-shop',
    "src: '/aios-will-run/shop'",
    "data-testid': 'will-run-view-'",
    "view === 'build' ? 'Lesson 1 — Build — Learn How To Create Your Own Game!' : 'Lesson 1 — Learn How To Create Your Own Game!'",
  ]) {
    assert.ok(client.includes(marker), 'lesson integration marker missing ' + marker)
  }
// The plugin's own Play/Shop/Learn/Build tabs (windowed / standalone, no fill) must
// switch the local view. Only Player Mode (fill: true) is host-controlled.
assert.ok(client.includes("const controlledView = hostFill && props && (props.playerView === 'shop' || props.playerView === 'learn' || props.playerView === 'build' || props.playerView === 'play') ? props.playerView : null"), 'host-controlled view must be limited to Player Mode fill mode')
assert.ok(client.includes("if (controlledView) {") && client.includes("else {\n      setLocalView(next)\n    }") , 'windowed tabs must fall back to local view switching')
  // The lesson stays a self-contained offline document inside the client bundle.
  assert.ok(!/https?:\/\/[^\s"']+\.(?:js|css|png|jpg|webp|mp3)/i.test(lesson), 'lesson has no remote runtime assets')
  assert.ok(!client.includes('Copy run brief for chat'), 'old player chrome copy control removed')
  assert.ok(!client.includes('The native Chat Assistant is beside this window'), 'old player chrome note removed')
  assert.ok(client.includes('aios-player-share'), 'plugin emits share data for the shell Share menu')
  assert.ok(client.includes('type: \'goto\''), 'plugin tells the lesson which slide to open')
})

test('the game has a live start screen, local leaderboard, phone layout and no OS fullscreen', () => {
  const html = read('game/Will-Run.html')
  for (const marker of [
    'data-start="true"', 'data-wr="start-play"', 'data-wr="start-board-toggle"', 'data-wr="start-demo"',
    'data-wr="menu"', 'data-wr="start-board"', 'data-wr="courier-name"', 'class="wr-start-logo"', 'BOARD_KEY = \'will-run.leaderboard.v1\'',
    "type: 'leaderboard'", 'recordRun', "data-wr-mode", "type === 'presentation'",
  ]) {
    assert.ok(html.includes(marker), 'start/mode marker missing ' + marker)
  }
  // Full screen stays inside AI OS: the game never asks the browser or the
  // host for OS full screen.
  assert.ok(!html.includes('requestFullscreen'), 'the game must not request the OS Fullscreen API')
  assert.ok(!html.includes('request-fullscreen'), 'the game must not ask the host for OS full screen')
  assert.ok(html.includes("startPlayBtn.addEventListener('click',()=>beginPlay())"), 'Play game starts in place without requesting fullscreen')
  const css = read('src/game/game.css')
  for (const marker of ['[data-start="true"] .wr-start', 'html[data-wr-mode="phone"]', 'html[data-wr-mode="fullscreen"]', '.wr-start-logo', '.wr-start-card']) {
    assert.ok(css.includes(marker), 'start/mode CSS missing ' + marker)
  }
  assert.ok(!css.includes('html:fullscreen'), 'the game stylesheet must not rely on OS fullscreen')
  assert.ok(!/https?:\/\//.test(css), 'no remote CSS assets')
})

test('package.json, cordis row, host half and locale understand the AI OS bundle', async () => {
  assert.equal(pkg.name, '@local/dsh-will-run')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.dsh.client.immediately, true)
  for (const key of ['.', './client', './cordis.patch.yml', './package.json', './locale/*.json', './icon']) assert.ok(key in pkg.exports, 'missing export ' + key)
  assert.ok(pkg.files.includes('client.js') && pkg.files.includes('game') && pkg.files.includes('icon.svg'))
  assert.match(read('cordis.patch.yml'), /id: will-run/)
  assert.ok(read('cordis.patch.yml').includes("name: '@local/dsh-will-run'"))
  const host = await import('../index.js')
  assert.equal(typeof host.apply, 'function')
  const locale = json('locale/en.json')
  assert.equal(locale.meta.title, 'Will Run')
  assert.ok(locale.meta.description.length > 20 && locale.meta.description.length <= 320)
  assert.ok(fs.statSync(path.join(ROOT, 'icon.svg')).size < 256 * 1024)
  assert.match(read('icon.svg'), /<svg[^>]+viewBox="0 0 36 36"/)
  assert.match(read('icon.svg'), /wrIconSky/, 'icon has the custom sunset art')
  assert.match(read('icon.svg'), /wrIconClip/, 'icon artwork is clipped to its own rounded tile so it can fill the frame')
  assert.match(read('icon.svg'), /<rect x="0" y="0" width="36" height="36"/, 'icon background is full-bleed')
  assert.ok(!/<script/i.test(read('icon.svg')), 'icon has no script')
  assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(read('icon.svg')), 'icon has no remote references')
})

test('client.js loads as a DSH Client module and registers one AI OS window app', () => {
  let loaded = null
  const sandbox = { window: { __ModuleLoader__: { load(spec) { loaded = spec } } }, console }
  vm.runInNewContext(read('client.js'), sandbox, { filename: 'client.js' })
  assert.ok(loaded)
  assert.equal(loaded.id, pkg.name)
  const fakeReact = { createElement: (...args) => args, useRef: () => ({ current: null }), useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useEffect: () => {} }
  let requested = null
  const plugin = loaded.factory((name) => { requested = name; return fakeReact })
  assert.equal(requested, 'react')
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'aiosDesktopApps'])
  const registered = []
  const labels = []
  const ctx = {
    effect(fn, label) { labels.push(label); return fn() },
    aiosDesktopApps: { register(descriptor) { registered.push(descriptor); return () => {} } },
  }
  plugin.apply(ctx)
  assert.deepEqual(labels, ['will-run.tile'])
  assert.equal(registered.length, 1)
  const app = registered[0]
  assert.equal(app.id, 'will-run')
  assert.equal(app.title, 'Will Run')
  assert.match(app.id, /^[a-z0-9][a-z0-9._-]{1,63}$/)
  assert.equal(app.launch.kind, 'window')
  assert.equal(typeof app.launch.render, 'function')
  assert.equal(typeof app.icon, 'function', 'tile uses a custom icon component')
  assert.ok(app.launch.defaultSize.w >= 320 && app.launch.defaultSize.w <= 1400)
  assert.ok(app.launch.defaultSize.h >= 240 && app.launch.defaultSize.h <= 1000)
  assert.ok(app.description.length <= 320)
})

test('the plugin embeds the game in a sandboxed frame and never exposes secrets or Node APIs', () => {
  const client = read('client.js')
  assert.ok(client.includes("sandbox: 'allow-scripts'"))
  assert.ok(client.includes('srcDoc: GAME_HTML'))
  assert.ok(client.includes('onMessage'))
  assert.ok(client.includes("'will-run'") || client.includes('will-run'))
  assert.ok(!/allow-same-origin|allow-top-navigation|allow-popups|allow-forms/i.test(client), 'frame sandbox stays minimal')
  assert.ok(!/require\(['"]node:|child_process|fs\.readFile|process\.env/.test(client))
  assert.ok(!/dangerouslySetInnerHTML|innerHTML\s*=|\beval\s*\(/.test(client))
})

test('plugin chrome adds the custom icon, in-app full screen, phone mode and presentation bridge', () => {
  const client = read('client.js')
  for (const marker of [
    'function WillRunIcon', 'icon: WillRunIcon', 'wrp-phone', "allow: 'autoplay'",
    "type: 'presentation'", "type: 'leaderboard'", "data.type === 'request-fullscreen'",
    'wrp-root.is-expanded', "'will-run-fullscreen'", "'will-run-phone-mode'", 'data-phone', 'BOARD_KEY', 'normalizeBoard',
    "data.type === 'enter-fullscreen'", 'togglePhoneMode', 'phoneModeRef.current = false',
    'aios-player-mode-request', 'if (hostFill) return',
    'wrp-tabs', 'wrp-tab', 'wrp-lesson', 'LESSON_HTML',
  ]) {
    assert.ok(client.includes(marker), 'plugin chrome missing ' + marker)
  }
  // In-app full screen only: the plugin asks the AI OS shell for Player Mode and
  // never calls the browser Fullscreen API or grants the game iframe fullscreen.
  assert.ok(!client.includes('requestFullscreen'), 'the plugin must not request OS full screen')
  assert.ok(!client.includes('document.exitFullscreen'), 'the plugin must not call the OS fullscreen exit')
  assert.ok(!client.includes('fullscreenElement'), 'the plugin must not track OS fullscreen state')
  assert.ok(!client.includes('allowFullScreen'), 'the game iframe must not be granted browser fullscreen')
  assert.ok(!client.includes('autoplay; fullscreen'), 'the game iframe allow list must not include fullscreen')
  assert.ok(client.includes("window.dispatchEvent(new CustomEvent('aios-player-mode-request', { detail: { appId: 'will-run', view: viewRef.current } }))"), 'Full screen must ask the AI OS shell for the in-app full-stage view')
  // The icon is an inline SVG; it must not load remote images or scripts.
  const iconBlock = client.slice(client.indexOf('function WillRunIcon'), client.indexOf('function copyText'))
  assert.ok(iconBlock.includes("h('svg'"), 'icon renders an svg')
  assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(iconBlock), 'icon has no remote references')
  // Only value-only messages may be posted into the frame or up to the host.
  assert.ok(!/postMessage\([^)]*GAME_HTML/.test(client))
})

test('Will Run opts into Player Mode, pins its game chat and fills the player pane', () => {
  const client = read('client.js')
  for (const marker of [
    'player: true',
    "sessionId: 'session-1cd028bb-2e05-4254-98cd-72a515781ba4'",
    "label: 'Will Run — game chat'",
    'hostFill',
    "props && props.fill === true",
    '.wrp-root.is-fill',
    "(hostFill || fullscreenRef.current) ? 'fullscreen' : 'normal'",
    'wrTileClip',
  ]) {
    assert.ok(client.includes(marker), 'player-mode integration missing ' + marker)
  }
  // The player pane asks the game for its full-height layout, and the game
  // keeps its phone preview as the explicit override.
  const presentation = client.slice(client.indexOf('function currentPresentation()'), client.indexOf('function postHello()'))
  assert.ok(presentation.includes("if (phoneModeRef.current) return 'phone'"))
  assert.ok(presentation.includes('hostFill'))
})

test('Play, Learn and Build switch views in windowed mode and follow the host in Player Mode', () => {
  let loaded = null
  const noop = () => {}
  const events = []
  const sandbox = {
    window: { __ModuleLoader__: { load(spec) { loaded = spec } }, setTimeout: () => 0, clearTimeout: noop, addEventListener: noop, removeEventListener: noop, dispatchEvent: (event) => { events.push(event); return true } },
    document: { addEventListener: noop, removeEventListener: noop },
    navigator: {},
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init && init.detail } },
    console,
  }
  let activeRender = null
  const React = {
    createElement(type, props, ...children) {
      const flat = []
      const push = (value) => {
        if (Array.isArray(value)) value.forEach(push)
        else if (value !== null && value !== undefined && value !== false && value !== true) flat.push(value)
      }
      children.forEach(push)
      return { type, props: Object.assign({}, props || {}), children: flat }
    },
    useRef(initial) {
      const runtime = activeRender
      const i = runtime.index++
      if (!runtime.hooks[i]) runtime.hooks[i] = { value: { current: initial } }
      return runtime.hooks[i].value
    },
    useState(initial) {
      const runtime = activeRender
      const i = runtime.index++
      if (!runtime.hooks[i]) runtime.hooks[i] = { value: typeof initial === 'function' ? initial() : initial }
      const set = (next) => {
        const value = typeof next === 'function' ? next(runtime.hooks[i].value) : next
        if (Object.is(value, runtime.hooks[i].value)) return
        runtime.hooks[i].value = value
        runtime.rerender()
      }
      return [runtime.hooks[i].value, set]
    },
    useEffect(fn, deps) {
      const runtime = activeRender
      const i = runtime.index++
      if (!runtime.hooks[i]) runtime.hooks[i] = { deps: undefined, cleanup: undefined }
      const hook = runtime.hooks[i]
      const changed = !deps || !hook.deps || deps.length !== hook.deps.length || deps.some((dep, k) => !Object.is(dep, hook.deps[k]))
      if (changed) runtime.pendingEffects.push({ hook, fn, deps })
    },
  }
  vm.runInNewContext(read('client.js'), sandbox, { filename: 'client.js' })
  const plugin = loaded.factory(() => React)
  const registered = []
  plugin.apply({ effect(fn) { return fn() }, aiosDesktopApps: { register(descriptor) { registered.push(descriptor); return noop } } })
  const app = registered[0]

  function resolve(node) {
    if (node === null || node === undefined || typeof node !== 'object') return node
    if (Array.isArray(node)) return node.map(resolve).flat()
    if (typeof node.type === 'function') return resolve(node.type(node.props))
    return { type: node.type, props: node.props, children: node.children.map(resolve).flat() }
  }
  function mount(initialProps) {
    const runtime = {
      hooks: [], index: 0, pendingEffects: [], tree: null, props: initialProps,
      rerender() {
        runtime.index = 0
        runtime.pendingEffects = []
        const previous = activeRender
        activeRender = runtime
        try { runtime.tree = resolve(app.launch.render(runtime.props)) } finally { activeRender = previous }
        const effects = runtime.pendingEffects.slice()
        runtime.pendingEffects = []
        for (const item of effects) {
          if (item.hook.cleanup) { try { item.hook.cleanup() } catch (error) { /* ignore */ } }
          item.hook.deps = item.deps
          const cleanup = item.fn()
          item.hook.cleanup = typeof cleanup === 'function' ? cleanup : undefined
        }
      },
    }
    runtime.rerender()
    return runtime
  }
  function all(node, predicate, out = []) {
    if (!node || typeof node !== 'object') return out
    if (Array.isArray(node)) { node.forEach((child) => all(child, predicate, out)); return out }
    if (predicate(node)) out.push(node)
    if (node.children) node.children.forEach((child) => all(child, predicate, out))
    return out
  }
  const byTestId = (tree, id) => all(tree, (node) => node.props && node.props['data-testid'] === id)[0]
  const iframes = (tree) => all(tree, (node) => node.type === 'iframe')
  const click = (tree, id) => {
    const el = byTestId(tree, id)
    assert.ok(el && typeof el.props.onClick === 'function', 'missing clickable ' + id)
    el.props.onClick()
  }
  const baseProps = { app: { id: 'will-run', title: 'Will Run', description: '', tone: 'brand', glyph: 'app' }, t: (key) => key, design: {}, close: noop, openApp: noop, openPanel: noop }

  // Developer Mode window / standalone: the plugin's own tabs switch the local
  // view even when the host passes a default playerView without a handler.
  const local = mount(Object.assign({}, baseProps, { fill: false, playerView: 'play', onPlayerViewChange: undefined }))
  assert.equal(local.tree.props['data-view'], 'play')
  assert.equal(iframes(local.tree)[0].props.title, 'Will Run — Country Club Cash Run')
  click(local.tree, 'will-run-view-learn')
  assert.equal(local.tree.props['data-view'], 'learn')
  assert.equal(iframes(local.tree)[0].props.title, 'Lesson 1 — Learn How To Create Your Own Game!')
  assert.ok(iframes(local.tree)[0].props.srcDoc.includes('Create Your Own Game!'))
  assert.ok(iframes(local.tree)[0].props.srcDoc.includes('Lesson 1'))
  assert.equal(byTestId(local.tree, 'will-run-view-learn').props['aria-selected'], 'true')
  click(local.tree, 'will-run-view-build')
  assert.equal(local.tree.props['data-view'], 'build')
  assert.equal(iframes(local.tree)[0].props.title, 'Lesson 1 — Build — Learn How To Create Your Own Game!')
  assert.ok(iframes(local.tree)[0].props.srcDoc.includes("slide.dataset.key = 'build'"), 'Build opens the Phase 6 Build step')
  click(local.tree, 'will-run-view-play')
  assert.equal(local.tree.props['data-view'], 'play')
  assert.equal(iframes(local.tree)[0].props.title, 'Will Run — Country Club Cash Run')
  // In-app full screen: the window's Full screen button asks the AI OS shell for
  // the full-stage Player Mode view; it never calls the browser Fullscreen API.
  assert.equal(iframes(local.tree)[0].props.allow, 'autoplay', 'the game frame is not granted browser fullscreen')
  assert.ok(!('allowFullScreen' in iframes(local.tree)[0].props), 'the game frame has no allowFullScreen flag')
  click(local.tree, 'will-run-fullscreen')
  const modeRequests = events.filter((event) => event.type === 'aios-player-mode-request')
  assert.equal(modeRequests.length, 1, 'Full screen must ask the AI OS shell once')
  assert.equal(modeRequests[0].type, 'aios-player-mode-request')
  assert.deepEqual(JSON.parse(JSON.stringify(modeRequests[0].detail)), { appId: 'will-run', view: 'play' })

  // Player Mode (fill): the desktop shell draws the tabs; the plugin follows
  // props.playerView and does not render its own tab bar.
  const player = mount(Object.assign({}, baseProps, { fill: true, playerView: 'play', onPlayerViewChange: noop }))
  assert.equal(iframes(player.tree)[0].props.title, 'Will Run — Country Club Cash Run')
  assert.equal(all(player.tree, (node) => /^will-run-view-/.test((node.props && node.props['data-testid']) || '')).length, 0, 'Player Mode uses the shell tabs, not the plugin tabs')
  assert.equal(byTestId(player.tree, 'will-run-fullscreen'), undefined, 'Player Mode already fills the AI OS canvas; no plugin Full screen button')
  player.props = Object.assign({}, player.props, { playerView: 'learn' })
  player.rerender()
  assert.equal(player.tree.props['data-view'], 'learn')
  assert.equal(iframes(player.tree)[0].props.title, 'Lesson 1 — Learn How To Create Your Own Game!')
  player.props = Object.assign({}, player.props, { playerView: 'build' })
  player.rerender()
  assert.equal(player.tree.props['data-view'], 'build')
  assert.equal(iframes(player.tree)[0].props.title, 'Lesson 1 — Build — Learn How To Create Your Own Game!')
})
