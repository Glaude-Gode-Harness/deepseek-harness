# Qualification, ship/hold matrix and gated continuation

## Adopt

- Adopt the DSH bundle/profile distinction and the installed `dsh.bundle.patch`, `engines.dsh`, locale/meta.detail/icon rules as the authoritative contract.
- Adopt the dsh-bundles pattern of separate bundle directories, one format-1 registry index and no version restatement in the README.
- Adopt the owner's manifest-gate checklist as a fail-closed local policy where the installed runtime only recommends or does not enforce it (`files`/packed list, explicit `engines.dsh`, `meta.detail` packaging, icon/name/dependency policy, reserved-scope prohibition).

## Adapt

- Adapt the official format-1 index with a generated index derived from package manifests and a parity check. Official DSH has no `dist-tags`; latest is derived from versions. Do not copy the peer sample's `dist-tags`.
- Adapt git source pins with a generator policy: the commit is the last commit that changed the bundle directory, not the registry-update commit. This is not enforced by DSH; record it as our policy and verify it.
- Adapt the current desktop bundle incrementally: first fix its manifest/detail/engines and gate it; then extract Open Chat as a separately reviewed bundle after the shared client/kernel boundary is defined.

## Hold / reject

- Reject vendoring DeepSeek Harness or placing Cloudflare OS/starter/app-builders/Design-Skills/gov docs into `bundles/`.
- Reject `dist-tags` in the AI OS format-1 index; reject a hand-edited index or README-restated versions.
- Reject migration before a complete inventory and owner name/plane/source decisions.
- Hold UNLICENSED/ambiguous bundles (AI-OS-SHELL, race-team-memory) and examples until owner decisions; do not ship hardcoded absolute paths or missing metadata.

## Proposed ship matrix (owner approval required)

1. **Phase 1 packaging fix:** gate and package the existing desktop bundle in its current repository under an owner-chosen published identity when publication is approved. This plan fixes its manifest, engines, detail docs and validation; it does not publish it and does not make it the migration pilot.
2. **Phase 2 pilot, owner-directed order:** extract Open Chat as the first separate bundle, then migrate Will Run as the standalone game bundle, then system plugins as inventory and owner decisions allow. Open Chat extraction requires a shared client/kernel contract and regression tests; it is not a copy-only migration.
3. **Later / hold:** project manager, memory, watchdog, browser, canvas, video reviewer, project-office, token-monitor, dependency-hygiene, mcp-supabase and existing dsh-bundles entries, subject to source-of-truth, licence and parity checks.
4. **Not bundles:** governance docs, Harness fork, Cloudflare OS and apps, Design-Skills unless packaged inside a compliant bundle, examples/reference archives and worktree/vendor copies.

## Still open

Target repo name/owner/plane; public package scope; npm vs git source and last-commit policy; missing repo access for a complete inventory; registry URL/hosting; clean-profile install test authority; licence/ship decisions; resource declaration and Container tab design for the target repo. The pilot order is fixed by owner direction and is not reopened. See `open-questions.json`.
