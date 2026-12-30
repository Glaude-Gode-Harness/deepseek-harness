import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const clientPath = path.join(root, 'client.js')
const specPath = path.join(root, 'docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md')
const fullSpecPath = path.join(root, 'docs/reference/ai-os-ui-shell/AI_OS_SHELL_SPEC.md')
const samplesPath = path.join(root, 'spec/developer-ui-action-manifests.sample.json')

const md = fs.readFileSync(specPath, 'utf8')
const fullMd = fs.readFileSync(fullSpecPath, 'utf8')
const samples = JSON.parse(fs.readFileSync(samplesPath, 'utf8'))
let client = fs.readFileSync(clientPath, 'utf8')

const block = [
  '    // Preserved verbatim from the supplied template (not rewritten).',
  '    const AI_OS_UI_SHELL_DEVELOPER_SPEC_MD = ' + JSON.stringify(md),
  '    const AI_OS_SHELL_FULL_SPEC_MD = ' + JSON.stringify(fullMd),
  '    const DEVELOPER_UI_ACTION_SAMPLES = ' + JSON.stringify(samples),
].join('\n') + '\n'

const existing = /\n    \/\/ Preserved verbatim from the supplied template \(not rewritten\)\.[\s\S]*?\n    const DEVELOPER_UI_ACTION_SAMPLES = [^\n]+\n/
if (existing.test(client)) {
  client = client.replace(existing, '\n' + block)
} else {
  const marker = "    const SPEC_VERSION = '1.0.0'\n"
  if (!client.includes(marker)) throw new Error('SPEC_VERSION marker missing from client.js')
  client = client.replace(marker, marker + '\n' + block)
}
fs.writeFileSync(clientPath, client)
console.log('Embedded preserved developer spec (' + md.length + ' chars), full spec (' + fullMd.length + ' chars), and ' + samples.length + ' sample manifests.')
