/*
 * Build the pulsegrid DSH Client module.
 *
 * DSH loads a Client plugin as one lazy factory (window.__ModuleLoader__.load),
 * so the pure game core is inlined into the generated client.js. Run:
 *   node examples/pulsegrid/scripts/build-client.mjs
 * Optional Worker base URL is compiled into the plugin:
 *   PULSEGRID_API_BASE=https://pulsegrid-service.<subdomain>.workers.dev
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PACKAGE_ROOT = path.resolve(HERE, '..')

export function normalizeApiBase(value) {
  const base = String(value || '').trim().replace(/\/+$/, '')
  if (base && !/^https?:\/\/[^\s]+$/i.test(base)) {
    throw new Error('PULSEGRID_API_BASE must be an http(s) URL or empty for local-demo mode')
  }
  return base
}

export function buildClient(apiBase = '') {
  const base = normalizeApiBase(apiBase)
  const corePath = path.join(PACKAGE_ROOT, 'src', 'game-core.js')
  const uiPath = path.join(PACKAGE_ROOT, 'src', 'client-ui.js')
  const core = fs.readFileSync(corePath, 'utf8').replace(/^export\s+/gm, '')
  const ui = fs.readFileSync(uiPath, 'utf8').replaceAll('__PULSEGRID_API_BASE__', JSON.stringify(base))
  return [
    '/*',
    ' * GENERATED FILE — do not edit client.js by hand.',
    ' * Source: src/game-core.js + src/client-ui.js',
    ' * Build:  node examples/pulsegrid/scripts/build-client.mjs',
    ' * API base baked in: ' + (base || '(local-demo mode; Worker not configured)'),
    ' */',
    "window.__ModuleLoader__.load({",
    "  id: '@local/dsh-pulsegrid',",
    '  factory(require) {',
    "    'use strict'",
    "    const React = require('react')",
    '    const h = React.createElement',
    core,
    ui,
    '  },',
    '})',
    '',
  ].join('\n')
}

function main() {
  const base = normalizeApiBase(process.env.PULSEGRID_API_BASE)
  const output = buildClient(base)
  const target = path.join(PACKAGE_ROOT, 'client.js')
  fs.writeFileSync(target, output, 'utf8')
  console.log(`built ${path.relative(process.cwd(), target) || 'client.js'} (${Buffer.byteLength(output, 'utf8')} bytes; API base ${base ? 'configured' : 'empty — local demo mode'})`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    console.error(String(error && error.message ? error.message : error))
    process.exitCode = 1
  }
}
