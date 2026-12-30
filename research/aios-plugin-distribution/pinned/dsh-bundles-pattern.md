# dsh-bundles distribution pattern (reference)

**Reference:** local read-only clone of `Platform-Economics/dsh-bundles` at commit `acac3e77d723a812a0654bac5dc36ae05e5c003d`, read 2026-12-29. No files were changed.

## Observed pattern

- `market/index.json` is the published plugin-market index in format 1. The README states it is the single source of truth for the published version and must not restate a version; the index owns the version so the README cannot drift (`README.md:15-17`).
- The local clone's index lists three published bundles: Director Research Kit 1.0.5, Plugin Factory 0.2.1 and Execution Monitor 0.2.0. It uses `source.type: "npm"` with nonstandard extra `name` and `version` fields that the installed format-1 parser drops; the authoritative npm version is the version entry's `version`, and the plugin name is the entry's top-level `name`. The index carries icons under the market service's URL rules. The clone's README says a published version is immutable and a new version is a new publish + index entry, never an edited pin (`README.md:23-35`).
- At the pinned commit, the committed Plugin Monitor package and the clone's market index both list 0.2.0. The local working tree has an uncommitted package change to 0.2.1 while the index still lists 0.2.0. That is a dirty-worktree version decision/finding for the inventory and parity gate, not committed drift at `acac3e77`; it is not a pattern to copy.
- The index has root `format`, localized `title`/`description`, optional root metadata (categories/labels/sortKeys) and `plugins[]` with localized titles/descriptions, source, engines and versions. It does not use `dist-tags`.
- Package directories are separate self-contained bundle directories. The local clone has four bundle directories; design-gate is not in the index (unpublished) and its own README is absent.
- The installed DSH validator supports both npm and git source entries (see the pinned DSH contract). The dsh-bundles clone currently uses npm. The "commit must be the last commit that changed the bundle path" rule is **not** enforced by the installed DSH validator; it is a generator/parity policy the AI OS registry can enforce for git sources.

## Use in this plan

The target repository layout will follow this one-repo/many-bundle-directories/one-format-1-index pattern, but the registry generator will make the index derived from package manifests and will cross-check registry ↔ package manifest. The existing dsh-bundles repository is a pattern reference and an owner/plane decision, not a repo to merge blindly.
