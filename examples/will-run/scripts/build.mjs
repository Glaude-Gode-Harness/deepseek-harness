/*
 * Build Will Run into:
 *   game/Will-Run.html  — a standalone, self-contained 3D game (QA / sharing)
 *   client.js           — the generated DSH Client plugin module that embeds
 *                         that game in a sandboxed iframe beside the Chat Assistant
 *
 * Run from the repository root:
 *   node examples/will-run/scripts/build.mjs
 *
 * No dependencies, no network. Three.js r160 is vendored under src/game/vendor
 * with its MIT licence header preserved.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const pkg = JSON.parse(read('package.json'))

export const GAME_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  "connect-src 'none'",
  'worker-src blob:',
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

const SHELL_CSS = `
html { color-scheme: dark; }
html, body { margin: 0; padding: 0; background: #0a0e13; }
body {
  padding: 12px;
  box-sizing: border-box;
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
*, *::before, *::after { box-sizing: border-box; }
`

const SCRIPTS = [
  'src/game/vendor/three-r160.js',
  'src/game/world.js',
  'src/game/physics.js',
  'src/game/deliveries.js',
  'src/game/tricks.js',
  'src/game/rider.js',
  'src/game/renderer.js',
  'src/game/audio.js',
  'src/game/app.js',
]

export function buildGameHtml() {
  const body = read('src/game/body.html').trim()
  const css = read('src/game/game.css').trim()
  const scripts = SCRIPTS.map((file) => {
    const source = read(file)
    if (/<\/script/i.test(source)) throw new Error('Source contains a closing script tag and cannot be inlined: ' + file)
    return '<!-- ' + file + ' -->\n<script>\n' + source + '\n</script>'
  }).join('\n')
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="referrer" content="no-referrer">',
    '<meta http-equiv="Content-Security-Policy" content="' + GAME_CSP + '">',
    '<meta name="description" content="Will Run — Country Club Cash Run. A self-contained 3D wheelie and paper-throw arcade. Original procedural world, embedded audio, Three.js r160 (MIT).">',
    '<title>Will Run — Country Club Cash Run</title>',
    '<style>',
    SHELL_CSS,
    css,
    '</style>',
    '</head>',
    '<body>',
    body,
    scripts,
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

export function buildClient(gameHtml) {
  const html = gameHtml === undefined ? buildGameHtml() : gameHtml
  const lessonHtml = read('src/lesson/will-run-lesson.html')
  const ui = read('src/plugin-ui.js')
    .replace('const GAME_HTML = __WILL_RUN_GAME_HTML__', () => 'const GAME_HTML = ' + JSON.stringify(html))
    .replace('const LESSON_HTML = __WILL_RUN_LESSON_HTML__', () => 'const LESSON_HTML = ' + JSON.stringify(lessonHtml))
  if (ui.includes('__WILL_RUN_GAME_HTML__')) throw new Error('Plugin template token was not substituted')
  if (ui.includes('__WILL_RUN_LESSON_HTML__')) throw new Error('Lesson template token was not substituted')
  return [
    '/*',
    ' * GENERATED FILE — do not edit client.js by hand.',
    ' * Source: src/plugin-ui.js + the game document built from src/game/*',
    ' * and the lesson document at src/lesson/will-run-lesson.html.',
    ' * Build:  node examples/will-run/scripts/build.mjs',
    ' * Three.js r160 is vendored with its MIT licence; the game and audio are embedded.',
    ' */',
    'window.__ModuleLoader__.load({',
    "  id: '@local/dsh-will-run',",
    '  factory(require) {',
    "    'use strict'",
    "    const React = require('react')",
    '    const h = React.createElement',
    ui,
    '  },',
    '})',
    '',
  ].join('\n')
}

function main() {
  const gameHtml = buildGameHtml()
  const client = buildClient(gameHtml)
  fs.mkdirSync(path.join(ROOT, 'game'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'game', 'Will-Run.html'), gameHtml, 'utf8')
  fs.writeFileSync(path.join(ROOT, 'client.js'), client, 'utf8')
  console.log('built game/Will-Run.html (' + Buffer.byteLength(gameHtml, 'utf8') + ' bytes)')
  console.log('built client.js (' + Buffer.byteLength(client, 'utf8') + ' bytes) for ' + pkg.name)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    console.error(String(error && error.message ? error.message : error))
    process.exitCode = 1
  }
}
