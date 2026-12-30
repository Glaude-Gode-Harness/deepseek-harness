# Landscape and problem boundary

## What exists now

- The current workspace is a single installable DSH bundle, `@local/dsh-aios-desktop-native`, with one root package and three example bundles (`examples/will-run`, `examples/pulsegrid`, `examples/hello-desktop-app`). All four declare `dsh.bundle.patch`; none declares `engines.dsh`, `meta.detail` or `docs/DETAIL.md`. The root has the richest packaging (files includes docs, locale, icon, patch and runtime); the examples vary and Hello has no README and no docs/locale in `files`.
- Open Chat is currently an app inside the root client bundle (`client.js` has a built-in app id `open-chat` with Chat, Trajectory, Statistics, Reasoning and Container tabs). It is not a standalone package. A pilot "migrate Open Chat first" therefore means extracting an app and defining its dependency on the shared shell/kernel, not merely moving a directory.
- The local inventory baseline finds active bundle candidates in the current repo, `Harness`, `glaude-gode-v2`, the `dsh-bundles` clone and `AI-OS-SHELL`; it also finds duplicate/vendor/worktree copies, old archives and market indexes. Several named repositories are missing or empty. No locally inspected package declares `engines.dsh`.
- The local `dsh-bundles` market index is format 1, uses npm sources, and is stated to be the single source of published versions. At the pinned commit the committed Plugin Monitor package and index both list 0.2.0; the dirty working tree changes only the package to 0.2.1.
- The installed DSH validator enforces the format-1 fields and source shapes, including npm or git with lowercase 40-hex commit and optional relative path. It does **not** compare the index to package.json and does **not** enforce "last commit changing the bundle path". That rule is a generator/parity policy, not a DSH rule.

## Product packaging boundary

The owner wants a product that can be bundled and sold. The immediate gate is the bundle manifest: a package without `dsh.bundle.patch` can install as an ordinary dependency and activate no layer; docs that are not packaged with the resolved `meta.detail` file are not available to the runtime; and an `engines.dsh` range that excludes the running runtime causes refusal. The root bundle already has `dsh.bundle.patch`; the missing pieces are engines, detail/docs packaging and explicit policy checks (icon, files, naming, dependency delivery, packed content).

The unified repository is a distribution layer, not a merge of every source repository. Its target pattern is one repo, separate self-contained bundle directories, one format-1 registry index derived from package manifests, and docs that describe a migration map. DeepSeek Harness is the upstream base/reference and must not be vendored. Cloudflare OS and its starter/template repos, governance docs and Design-Skills are not DSH bundles.

## Proposed shipping boundary (owner must approve)

| Disposition | Candidates | Reason |
|---|---|---|
| Phase 1 packaging fix, not the migration pilot | current `@local/dsh-aios-desktop-native` as the desktop product bundle (published name/scope TBD) | Existing product surface; already a bundle; needs engines/detail/docs gate and an owner-chosen publication identity. Fixing this repository is separate from the Phase 2 migration pilot. |
| Phase 2 pilot first, extraction required | Open Chat | Owner-directed pilot order: Open Chat, then Will Run, then system plugins. Open Chat is currently an app inside root `client.js`; it requires a shared client/kernel contract before extraction as a separate bundle. |
| Phase 2 pilot second, standalone candidate | Will Run | Already a standalone bundle; needs engines/detail/docs gate and re-packaging before publication. |
| Ship later, extract or adapt | Project Manager, Memory, Watchdog, Browser, Canvas, Video Reviewer; `Harness` project-office/token-monitor/dependency-hygiene/mcp-supabase as approved | Currently either apps inside the desktop or separate local bundles with metadata/licensing gaps. |
| Reference only / hold | examples Pulsegrid and Hello, legacy `glaude-gode-v2` desktop, old `dsh-ai-os` archive, dsh-bundles vendor copies, worktrees, cloudflare-os and Cloudflare apps | Reference, example, duplicate, legacy or non-bundle; not first-party shipping candidates. |
| Exclude until resolved | AI-OS-SHELL, race-team-memory, any UNLICENSED or hardcoded-path bundle, and the existing dsh-bundles publisher entries | Licence/ownership, portability or publisher-plane conflicts; owner decision and remediation required. |

The pilot order is owner direction: Open Chat, then Will Run, then system plugins. The remainder of the catalogue and licence/hold decisions remain owner-gated. The mapping from inventory items to this matrix is the Phase 0 output (`docs/audits/aios-plugin-inventory-2026-12-29.json` and the target repository's `docs/MIGRATION_MAP.md`).

## Implementation boundary for this plan

Phase 1 implements the **read-only inventory tooling**, the **fail-closed bundle manifest gate**, the **current repository bundle packaging fixes**, and the **registry validator/parity contract**. It does not create or publish the unified repository, extract Open Chat, install any bundle, or change a profile. The target `ai-os-plugins` blueprint, ship/hold matrix and pilot sequence are specified in this plan; creating the repository and executing the migration require a separate reviewed implementation plan after owner decisions and a complete inventory.
