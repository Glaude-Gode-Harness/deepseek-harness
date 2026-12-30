/*
 * Will Run — AI OS Desktop plugin.
 *
 * Game-first: in Player Mode (`props.fill === true`) the shell owns the top bar
 * (title, user menu, Play/Learn/Build, Chat, Share). This plugin renders only the
 * active view edge-to-edge:
 *   - play:  the sandboxed Three.js game document (srcDoc: GAME_HTML)
 *   - learn: Lesson 1, "Learn How To Create Your Own Game!" (six phases, 20 kid-first steps)
 *   - build: the same course opened at its Phase 6 "Build" step
 *
 * In a normal desktop window (`fill` false) a compact toolbar offers the same
 * Play / Learn / Build views plus in-app Full screen (AI OS Player Mode) and
 * Phone mode. The browser Fullscreen API is never used: full screen stays
 * inside the AI OS app and never takes over the computer or the AI OS launcher.
 *
 * The sandboxed game frame has an opaque origin, so localStorage is unavailable
 * inside it. The host persists the local leaderboard under the same key the
 * standalone game uses and hands it back in the hello message. Only value-only
 * game state crosses the bridge. The host persists 1-2 presentation settings.
 * The lesson iframe posts a value-only `{source:'will-run-lesson', type:'play'}`
 * when its "Play Will Run" links are clicked.
 *
 * The build step embeds the complete game and lesson documents into constants.
 */
const GAME_HTML = __WILL_RUN_GAME_HTML__
const LESSON_HTML = __WILL_RUN_LESSON_HTML__

const BOARD_KEY = 'will-run.leaderboard.v1'

function normalizeBoard(value) {
  const out = { name: 'COURIER', runs: 0, entries: [] }
  if (!value || typeof value !== 'object') return out
  if (typeof value.name === 'string' && value.name.trim()) out.name = value.name.trim().slice(0, 12).toUpperCase()
  const runs = Number(value.runs)
  out.runs = Number.isFinite(runs) ? Math.max(0, Math.trunc(runs)) : 0
  if (Array.isArray(value.entries)) {
    out.entries = value.entries.filter((entry) => entry && typeof entry === 'object').map((entry) => ({
      name: (typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : out.name).slice(0, 12).toUpperCase(),
      cash: Number.isFinite(Number(entry.cash)) ? Math.trunc(Number(entry.cash)) : 0,
      signs: Number.isFinite(Number(entry.signs)) ? Math.max(0, Math.trunc(Number(entry.signs))) : 0,
      windows: Number.isFinite(Number(entry.windows)) ? Math.max(0, Math.trunc(Number(entry.windows))) : 0,
      at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : 0,
    })).sort((a, b) => b.cash - a.cash || b.signs - a.signs).slice(0, 5)
  }
  return out
}

function readBoard() {
  try {
    const raw = window.localStorage.getItem(BOARD_KEY)
    if (raw) return normalizeBoard(JSON.parse(raw))
  } catch (_error) { /* storage unavailable: start empty */ }
  return { name: 'COURIER', runs: 0, entries: [] }
}

function writeBoard(value) {
  try { window.localStorage.setItem(BOARD_KEY, JSON.stringify(normalizeBoard(value))) } catch (_error) { /* storage unavailable */ }
}

const STYLE = `
.wrp-root {
  --wrp-border: var(--aios-border-subtle, rgba(125, 176, 226, 0.22));
  --wrp-panel: var(--aios-surface-elevated, #0d1c30);
  --wrp-text: var(--aios-text-primary, #e8f2ff);
  --wrp-muted: var(--aios-text-secondary, #9fb3c8);
  --wrp-accent: var(--aios-accent, #b48cff);
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  color: var(--wrp-text);
  font-family: ui-sans-serif, system-ui, "Segoe UI", sans-serif;
  padding: 2px 2px 16px;
  box-sizing: border-box;
}
.wrp-root *, .wrp-root *::before, .wrp-root *::after { box-sizing: border-box; }
.wrp-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 7px 9px;
  border: 1px solid var(--wrp-border);
  border-radius: 12px;
  background: var(--wrp-panel);
}
.wrp-tabs { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 999px; border: 1px solid var(--wrp-border); background: rgba(255,255,255,.04); }
.wrp-tab { appearance: none; height: 26px; padding: 0 12px; border-radius: 999px; border: 1px solid transparent; background: transparent; color: var(--wrp-muted); font: inherit; font-size: 11.5px; font-weight: 750; cursor: pointer; white-space: nowrap; }
.wrp-tab:hover { color: var(--wrp-text); }
.wrp-tab.is-active { color: #17110a; background: linear-gradient(135deg, #ffd166, #ffb24a); border-color: rgba(255,255,255,.25); }
.wrp-tab:focus-visible { outline: 2px solid var(--wrp-accent); outline-offset: 2px; }
.wrp-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.wrp-btn { appearance: none; border: 1px solid var(--wrp-border); background: rgba(180, 140, 255, 0.12); color: var(--wrp-text); font: inherit; font-size: 12px; font-weight: 750; padding: 8px 11px; border-radius: 9px; cursor: pointer; white-space: nowrap; }
.wrp-btn:hover { border-color: var(--wrp-accent); }
.wrp-btn:focus-visible { outline: 2px solid var(--wrp-accent); outline-offset: 2px; }
.wrp-btn[aria-pressed="true"] { background: rgba(180, 140, 255, 0.28); border-color: var(--wrp-accent); color: #fff; }
.wrp-frame {
  width: 100%;
  border: 1px solid var(--wrp-border);
  border-radius: 16px;
  overflow: hidden;
  background: #0a0e13;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35);
}
.wrp-frame iframe { display: block; width: 100%; border: 0; background: #0a0e13; color-scheme: dark; }
.wrp-frame.wrp-lesson { background: #060a1c; }
.wrp-frame.wrp-lesson iframe { background: #060a1c; }
.wrp-frame.wrp-shop { background: #171323; }
@media (max-width: 620px) {
  .wrp-bar { align-items: center; }
  .wrp-tabs { flex: 1 1 auto; justify-content: center; }
  .wrp-actions { width: auto; }
  .wrp-actions .wrp-btn { flex: 0 1 auto; }
}
/* Phone mode: a tall 390px device frame; the game switches to its mobile layout
   when the host sends presentation "phone". */
.wrp-frame.wrp-phone {
  width: min(392px, 100%);
  height: clamp(560px, calc(100vh - 190px), 800px);
  height: clamp(560px, calc(100dvh - 190px), 800px);
  margin: 0 auto;
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 42px;
  background: linear-gradient(160deg, #241c33 0%, #0c0914 55%, #07060c 100%);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.wrp-frame.wrp-phone iframe { height: 100% !important; border-radius: 32px; }
/* In-app full screen. The Full screen button asks the AI OS shell to switch to
   Player Mode (the game fills the AI OS canvas, with the shell's own top bar and
   the persistent footer). .is-expanded is only the fallback inside the AI OS app
   when the shell does not answer that request. There is no browser fullscreen. */
.wrp-root.is-expanded {
  width: 100vw; height: 100vh; max-height: none; margin: 0; padding: 0; gap: 0;
  background: #070b11; overflow: hidden; border-radius: 0;
  position: fixed; inset: 0; z-index: 2147483000;
}
.wrp-root.is-expanded .wrp-bar { flex: none; margin: 8px 10px 6px; padding: 6px 10px; border-radius: 10px; }
.wrp-root.is-expanded .wrp-frame {
  flex: 1 1 auto; min-height: 0; width: 100%; border: 0; border-radius: 0; box-shadow: none;
}
.wrp-root.is-expanded .wrp-frame iframe { height: 100% !important; }
.wrp-root.is-expanded .wrp-frame.wrp-phone {
  flex: 1 1 auto; width: min(392px, 100%); max-width: 392px; height: auto; margin: 8px auto 14px;
  border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 42px; box-shadow: 0 28px 80px rgba(0, 0, 0, 0.6);
}
/* Player Mode: the desktop gives this plugin the whole game pane (props.fill).
   There is no plugin chrome; the active view fills the pane edge-to-edge. */
.wrp-root.is-fill { flex: 1 1 auto; min-height: 0; height: auto; width: 100%; max-width: none; margin: 0; padding: 0; gap: 0; }
.wrp-root.is-fill .wrp-frame { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; border: 0; border-radius: 0; box-shadow: none; background: #070b11; }
.wrp-root.is-fill .wrp-frame.wrp-lesson { background: #060a1c; }
.wrp-root.is-fill .wrp-frame.wrp-shop { background: #171323; }
.wrp-root.is-fill .wrp-frame iframe { flex: 1 1 auto; min-height: 0; height: 100% !important; }
.wrp-root.is-fill .wrp-frame.wrp-phone { flex: 1 1 auto; height: auto; width: min(392px, 100%); max-width: 392px; margin: 0 auto; }
`

function WillRunIcon(props) {
  const size = Number(props && props.size) || 36
  return h('svg', { width: size, height: size, viewBox: '0 0 36 36', role: 'img', 'aria-label': 'Will Run', xmlns: 'http://www.w3.org/2000/svg', focusable: 'false' },
    h('defs', null,
      h('linearGradient', { id: 'wrTileSky', x1: 18, y1: 0, x2: 18, y2: 36, gradientUnits: 'userSpaceOnUse' },
        h('stop', { offset: 0, stopColor: '#2a1058' }),
        h('stop', { offset: '0.55', stopColor: '#8b2b93' }),
        h('stop', { offset: 1, stopColor: '#ff7a45' })
      ),
      h('linearGradient', { id: 'wrTileSun', x1: 20, y1: 4, x2: 33, y2: 17, gradientUnits: 'userSpaceOnUse' },
        h('stop', { offset: 0, stopColor: '#fff3c4' }),
        h('stop', { offset: '0.55', stopColor: '#ffd166' }),
        h('stop', { offset: 1, stopColor: '#ff9e3d' })
      ),
      h('clipPath', { id: 'wrTileClip' }, h('rect', { x: 0, y: 0, width: 36, height: 36, rx: 9.5 }))
    ),
    h('g', { clipPath: 'url(#wrTileClip)' },
      h('rect', { x: 0, y: 0, width: 36, height: 36, fill: 'url(#wrTileSky)' }),
      h('circle', { cx: 27, cy: 10, r: 6.2, fill: 'url(#wrTileSun)' }),
      h('circle', { cx: 27, cy: 10, r: 8, fill: 'none', stroke: '#ffe6a6', strokeOpacity: '0.32', strokeWidth: 1 }),
      h('path', { d: 'M1 25.2C6.5 22.2 11.5 22.8 17.6 24.9 23 26.8 29.2 25.2 35 22.9V26H1Z', fill: '#2b1052' }),
      h('path', { d: 'M11.4 36 20.9 22.4H25.9L36 36Z', fill: '#170d2e' }),
      h('path', { d: 'M26.7 24.3 28.9 27.2M23.4 28.8 24.6 30.6', stroke: '#ffd98a', strokeOpacity: '0.75', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { d: 'M10.2 4.4 5.4 11.7H8.8L7.1 16.9 12.6 8.8H9.3Z', fill: '#ffe9a8' }),
      h('g', { fill: 'none', stroke: '#fff6e6', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('circle', { cx: 11.6, cy: 27.2, r: 4.1 }),
        h('circle', { cx: 24.8, cy: 27.2, r: 4.1 }),
        h('path', { d: 'M11.6 27.2 15.6 20.8H21.2L24.8 27.2M21.2 20.8 18.2 27.2H11.6M15.6 20.8 18.2 27.2M14.3 19.8H17.1M20.0 19.6H22.6' })
      ),
      h('g', { fill: 'none', stroke: '#fff6e6', strokeWidth: 2.1, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M17.9 15.3 15.9 20.5M17.9 15.8 21.4 19.8' })
      ),
      h('circle', { cx: 18.2, cy: 13, r: 2.25, fill: '#fff6e6' }),
      h('path', { d: 'M16.1 12.4a2.3 2.3 0 0 1 3.9-1.3z', fill: '#c9a0ff' }),
      h('circle', { cx: 11.6, cy: 27.2, r: 1.15, fill: '#ffd27a' }),
      h('circle', { cx: 24.8, cy: 27.2, r: 1.15, fill: '#ffd27a' }),
      h('rect', { x: 0.75, y: 0.75, width: 34.5, height: 34.5, rx: 8.9, fill: 'none', stroke: '#ffffff', strokeOpacity: '0.2', strokeWidth: 1.2 })
    )
  )
}

function WillRunApp(props) {
  const hostFill = Boolean(props && props.fill === true)
  // Player Mode (hostFill) controls the view through props.playerView and
  // onPlayerViewChange because the desktop shell draws the Play/Learn/Build
  // tabs. In a normal Developer Mode window or standalone, this plugin draws
  // its own tabs and switches its local view directly. Without the hostFill
  // gate the host's default playerView='play' would make the plugin's own tabs
  // call an onPlayerViewChange that the window host never passed (dead tabs).
  const controlledView = hostFill && props && (props.playerView === 'shop' || props.playerView === 'learn' || props.playerView === 'build' || props.playerView === 'play') ? props.playerView : null
  const rootRef = React.useRef(null)
  const frameRef = React.useRef(null)
  const lessonFrameRef = React.useRef(null)
  const snapshotRef = React.useRef(null)
  const mountedRef = React.useRef(true)
  const helloTimerRef = React.useRef(0)
  const boardRef = React.useRef(null)
  if (boardRef.current === null) boardRef.current = readBoard()
  const enterFsRef = React.useRef(null)
  const viewSwitchRef = React.useRef(null)
  const [snapshot, setSnapshot] = React.useState(null)
  const [board, setBoard] = React.useState(() => boardRef.current)
  const [localView, setLocalView] = React.useState('play')
  const [height, setHeight] = React.useState(700)
  const [phoneMode, setPhoneMode] = React.useState(false)
  // .is-expanded is the in-app fallback only. Full screen normally asks the AI
  // OS shell to switch to its full-stage Player Mode; the browser Fullscreen
  // API is never called, so the computer and the AI OS launcher are not covered.
  const [expanded, setExpanded] = React.useState(false)
  const view = controlledView || localView
  const fullscreen = expanded
  const phoneModeRef = React.useRef(phoneMode)
  const fullscreenRef = React.useRef(fullscreen)
  const expandTimerRef = React.useRef(0)
  const viewRef = React.useRef(view)
  phoneModeRef.current = phoneMode
  fullscreenRef.current = fullscreen
  viewRef.current = view

  function switchView(next) {
    if (next !== 'play' && next !== 'shop' && next !== 'learn' && next !== 'build') return
    if (controlledView) {
      if (typeof props.onPlayerViewChange === 'function') props.onPlayerViewChange(next)
    } else {
      setLocalView(next)
    }
  }
  viewSwitchRef.current = switchView

  function currentPresentation() {
    // Phone preview keeps its phone layout even when the host goes full screen.
    if (phoneModeRef.current) return 'phone'
    return (hostFill || fullscreenRef.current) ? 'fullscreen' : 'normal'
  }

  function postHello() {
    try {
      const frame = frameRef.current
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ source: 'aios-host', type: 'hello', leaderboard: boardRef.current, presentation: currentPresentation() }, '*')
      }
    } catch (_error) { /* iframe not ready */ }
  }

  function postPresentation() {
    try {
      const frame = frameRef.current
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ source: 'aios-host', type: 'presentation', presentation: currentPresentation() }, '*')
      }
    } catch (_error) { /* iframe not ready */ }
  }

  function postLessonSlide() {
    try {
      const frame = lessonFrameRef.current
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ source: 'aios-will-run', type: 'goto', target: viewRef.current === 'build' ? 'build' : 'learn' }, '*')
      }
    } catch (_error) { /* iframe not ready */ }
  }

  function enterFullscreen() {
    if (hostFill) return
    // Full screen is an in-app mode: ask the AI OS shell to open the game in its
    // full-stage Player Mode (the game fills the AI OS canvas; the AI OS top bar
    // and footer stay). Never call the browser Fullscreen API: that takes over
    // the whole computer and hides the AI OS app and launcher.
    phoneModeRef.current = false
    if (mountedRef.current) setPhoneMode(false)
    try {
      window.dispatchEvent(new CustomEvent('aios-player-mode-request', { detail: { appId: 'will-run', view: viewRef.current } }))
    } catch (_error) { /* older host */ }
    // Fallback for a shell without a listener: expand inside the AI OS app only.
    // If the shell switches to Player Mode this window instance unmounts and the
    // cleanup clears the timer, so the fallback never flashes over Player Mode.
    if (expandTimerRef.current) window.clearTimeout(expandTimerRef.current)
    expandTimerRef.current = window.setTimeout(() => {
      expandTimerRef.current = 0
      if (mountedRef.current && !hostFill) setExpanded(true)
    }, 300)
  }

  function exitFullscreen() {
    if (expandTimerRef.current) { window.clearTimeout(expandTimerRef.current); expandTimerRef.current = 0 }
    setExpanded(false)
  }

  function togglePhoneMode() {
    const next = !phoneMode
    // Phone mode is a windowed preview; leave full screen so the device frame
    // is visible instead of a small phone in the middle of a black screen.
    if (next) exitFullscreen()
    phoneModeRef.current = next
    setPhoneMode(next)
  }

  enterFsRef.current = enterFullscreen

  React.useEffect(() => {
    mountedRef.current = true
    function onMessage(event) {
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (data.source === 'will-run-lesson') {
        const lessonFrame = lessonFrameRef.current
        if (lessonFrame && event.source === lessonFrame.contentWindow && data.type === 'play' && viewSwitchRef.current) {
          viewSwitchRef.current('play')
        }
        return
      }
      const frame = frameRef.current
      if (!frame || event.source !== frame.contentWindow) return
      if (data.source !== 'will-run') return
      if (data.type === 'state' && data.snapshot && typeof data.snapshot === 'object') {
        snapshotRef.current = data.snapshot
        if (mountedRef.current) setSnapshot(data.snapshot)
      } else if (data.type === 'height' && Number.isFinite(Number(data.height))) {
        const next = Math.max(260, Math.min(1600, Math.round(Number(data.height))))
        if (mountedRef.current) setHeight(next)
      } else if (data.type === 'leaderboard' && data.leaderboard) {
        const next = normalizeBoard(data.leaderboard)
        boardRef.current = next
        writeBoard(next)
        if (mountedRef.current) setBoard(next)
      } else if (data.type === 'request-fullscreen') {
        // Older game documents may still ask; answer with the in-app mode only.
        if (enterFsRef.current) enterFsRef.current()
      } else if (data.type === 'enter-fullscreen') {
        // Drop the phone preview so the game can use its full-size layout.
        phoneModeRef.current = false
        if (mountedRef.current) setPhoneMode(false)
      }
    }
    window.addEventListener('message', onMessage)
    helloTimerRef.current = window.setTimeout(postHello, 350)
    return () => {
      mountedRef.current = false
      window.removeEventListener('message', onMessage)
      if (helloTimerRef.current) window.clearTimeout(helloTimerRef.current)
      if (expandTimerRef.current) window.clearTimeout(expandTimerRef.current)
    }
  }, [])

  React.useEffect(() => {
    if (!mountedRef.current) return undefined
    const timer = window.setTimeout(postPresentation, 40)
    return () => window.clearTimeout(timer)
  }, [phoneMode, fullscreen])

  // Let the lesson iframe know where to open for Learn (the course cover / north
  // star) and Build (Phase 6 "Build"). The iframe is keyed by view, so onLoad
  // also posts this; the timed post covers reuse/slow layout.
  React.useEffect(() => {
    if (view !== 'learn' && view !== 'build') return undefined
    const first = window.setTimeout(postLessonSlide, 80)
    const second = window.setTimeout(postLessonSlide, 320)
    return () => { window.clearTimeout(first); window.clearTimeout(second) }
  }, [view])

  // A share payload for the shell's Share menu (value-only; no network).
  React.useEffect(() => {
    try {
      window.dispatchEvent(new CustomEvent('aios-player-share', {
        detail: {
          appId: 'will-run',
          title: 'Will Run — Country Club Cash Run',
          tagline: 'Deliver the news. Bank the chaos. A 3D wheelie and paper-throw arcade.',
          best: board && Array.isArray(board.entries) && board.entries.length ? board.entries[0] : null,
          runs: board ? board.runs : 0,
          snapshot: snapshot || null,
        },
      }))
    } catch (_error) { /* older host without CustomEvent */ }
  }, [snapshot, board])

  React.useEffect(() => {
    if (!expanded) return undefined
    function onKey(event) {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  const isPlay = view === 'play'
  return h('div', {
    className: 'wrp-root' + (hostFill ? ' is-fill' : '') + (expanded ? ' is-expanded' : '') + (view === 'learn' || view === 'build' ? ' is-lesson-mode' : ''),
    ref: rootRef,
    'data-aios-game': 'will-run',
    'data-view': view,
    'data-phone': phoneMode ? 'true' : 'false',
    'data-fullscreen': fullscreen ? 'true' : 'false',
  },
    h('style', null, STYLE),
    !hostFill && h('div', { className: 'wrp-bar' },
      h('div', { className: 'wrp-tabs', role: 'tablist', 'aria-label': 'Will Run views' },
        [['play', 'Play'], ['shop', 'Shop'], ['learn', 'Learn'], ['build', 'Build']].map(([key, label]) => h('button', {
          key, type: 'button', role: 'tab',
          className: 'wrp-tab' + (view === key ? ' is-active' : ''),
          'aria-selected': view === key ? 'true' : 'false',
          'data-testid': 'will-run-view-' + key,
          onClick: () => switchView(key),
        }, label))
      ),
      h('div', { className: 'wrp-actions' },
        h('button', { type: 'button', className: 'wrp-btn', onClick: () => { if (fullscreen) exitFullscreen(); else enterFullscreen() }, 'data-testid': 'will-run-fullscreen', 'aria-pressed': fullscreen, title: fullscreen ? 'Exit full screen' : 'Open the full-screen game view inside AI OS' }, fullscreen ? 'Exit full screen' : 'Full screen'),
        isPlay && h('button', { type: 'button', className: 'wrp-btn', onClick: togglePhoneMode, 'data-testid': 'will-run-phone-mode', 'aria-pressed': phoneMode }, phoneMode ? 'Desktop mode' : 'Phone mode')
      )
    ),
    isPlay
      ? h('div', { className: 'wrp-frame' + (phoneMode ? ' wrp-phone' : '') },
          h('iframe', {
            ref: frameRef,
            title: 'Will Run — Country Club Cash Run',
            srcDoc: GAME_HTML,
            sandbox: 'allow-scripts',
            allow: 'autoplay',
            referrerPolicy: 'no-referrer',
            scrolling: 'no',
            loading: 'eager',
            style: phoneMode ? undefined : { height: height + 'px' },
            onLoad: postHello,
          })
        )
      : view === 'shop'
        ? h('div', { className: 'wrp-frame wrp-shop' },
            h('iframe', {
              title: 'Will Run Item Shop',
              src: '/aios-will-run/shop',
              allow: 'autoplay',
              referrerPolicy: 'no-referrer',
              loading: 'eager',
              style: hostFill ? undefined : { height: 'min(78vh, 840px)' },
            })
          )
        : h('div', { className: 'wrp-frame wrp-lesson' },
          h('iframe', {
            key: view,
            ref: lessonFrameRef,
            title: view === 'build' ? 'Lesson 1 — Build — Learn How To Create Your Own Game!' : 'Lesson 1 — Learn How To Create Your Own Game!',
            srcDoc: LESSON_HTML,
            sandbox: 'allow-scripts',
            allow: 'autoplay',
            referrerPolicy: 'no-referrer',
            loading: 'eager',
            style: hostFill ? undefined : { height: 'min(76vh, 760px)' },
            onLoad: () => { postLessonSlide(); window.setTimeout(postLessonSlide, 160) },
          })
        )
  )
}

return {
  inject: ['slots', 'aiosDesktopApps'],
  apply(ctx) {
    ctx.effect(() => ctx.aiosDesktopApps.register({
      id: 'will-run',
      title: 'Will Run',
      description: 'Country Club Cash Run — a 3D wheelie and paper-throw arcade. Play, learn how it was built, and build your own.',
      icon: WillRunIcon,
      tone: 'brand',
      glyph: 'app',
      player: true,
      // The game chat beside Will Run is the conversation the game was built
      // and reviewed in. The desktop pins the chat pane to this session and
      // falls back to the scoped default when the session is not present.
      chat: {
        sessionId: 'session-1cd028bb-2e05-4254-98cd-72a515781ba4',
        label: 'Will Run — game chat',
      },
      launch: {
        kind: 'window',
        defaultSize: { w: 1120, h: 820 },
        render: (props) => h(WillRunApp, props),
      },
    }), 'will-run.tile')
  },
}
