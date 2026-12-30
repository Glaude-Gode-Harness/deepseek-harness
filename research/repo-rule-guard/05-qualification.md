# Qualification and limits

## Adopt

- Add policy data at `settings/repo-rules.json`; no secret values, only layout and contract rules.
- Add a dependency-free pure evaluator at `lib/repo-rules.js`.
- Evaluate it from the existing `ctx.tools.guard` chain in `index.js`.
- Add `scripts/repo-rules-check.mjs` to validate the whole repository and wire it into `npm run check`.

## Adapt

- FlowGate's deny + unlock explanation shape is adapted to a repository policy guard, without adopting its stage machine or host dependency.
- The Chat Container docs pin remains prompt context. The guard reads the repository policy directly; it does not trust prompt text for enforcement.

## Reject

- Prompt-only reminders.
- A new runtime dependency or direct FlowGate installation on an unqualified host.
- Claiming shell coverage beyond the host sandbox: the guard denies common shell mutation patterns, but arbitrary executable code is still bounded by DSH's filesystem sandbox and review.

## Known limitations

- `apply_patch` on governed JSON or route-bearing source is denied; use `write`/`edit` so the guard can validate the proposed post-image, or run a reviewed repository script.
- `write`/`edit` outside this repository is not governed by this repository's policy; the DSH sandbox governs outside-root access.
- The policy file itself can be edited only through the same guard, so a write that would break policy validation is denied fail-closed.
