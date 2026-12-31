/**
 * Test helper: a Container with a valid commit-pinned GitHub validation record.
 * The GitHub pin gate requires a container (and its Super Container parent) to
 * be validated before normal tools are allowed; existing container tests use
 * this helper to construct that baseline while pin-gate tests build their own.
 */
import { applyContainerChange } from '../../lib/containers.js'
import { computeGithubPinsDigest } from '../../lib/github-pins.js'

export const GOOD_GITHUB_PINS = [
  {
    url: 'https://github.com/example/repo/blob/' + 'a'.repeat(40) + '/README.md',
    label: 'test pin',
    priority: 1,
    mustExist: true,
  },
]

export function validGithubValidation(pins, checkedAt = '2026-12-30T16:00:00.000Z', checkedBy = 'usr_admin0001') {
  const results = pins.map(pin => ({
    url: pin.url,
    expected: pin.mustExist ? 'exists' : 'absent',
    exists: pin.mustExist !== false,
    status: pin.mustExist !== false ? 'exists' : 'missing',
    httpStatus: pin.mustExist !== false ? 200 : 404,
    checkedAt,
    error: null,
  }))
  return {
    status: 'valid',
    checkedAt,
    checkedBy,
    pinsDigest: computeGithubPinsDigest(pins),
    results,
  }
}

export function recordValidGithubValidation(doc, containerId, context) {
  const record = doc.containers[containerId]
  if (!record) throw new Error('container not found for test validation')
  return applyContainerChange(doc, {
    action: 'record_github_validation',
    containerId,
    validation: validGithubValidation(record.github, context && context.now ? context.now : undefined),
  }, context)
}

export function createValidatedContainer(doc, input, context) {
  const result = applyContainerChange(doc, Object.assign({
    action: 'create', github: GOOD_GITHUB_PINS,
  }, input), context)
  const validated = recordValidGithubValidation(result.document, result.containerId, context)
  return { document: validated.document, containerId: result.containerId, container: validated.container }
}
