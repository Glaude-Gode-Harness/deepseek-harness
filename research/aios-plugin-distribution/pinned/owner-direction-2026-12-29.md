# Owner direction — AI OS bundle packaging and unified plugin repository

**Recorded:** 2026-12-29 UTC.
**Source:** owner/peer-review instruction in this session.

## Product direction

We are moving toward a product we can bundle and sell. This is where we decide what ships and how it is packaged. The work must not skip steps, must cover a complete list, and must use subagents with separate reviewers and verification of work.

## Bundle manifest gate

- A bundle without `dsh.bundle.patch` installs as an ordinary dependency and activates no layer; install success is not activation success.
- A bundle is a package with `dsh.bundle`; a profile is a composition with `dsh.profile`. We ship bundles, not a profile.
- Required gate checks: `dsh.bundle.patch` present; `engines.dsh` SemVer range including the running DSH range; `meta.detail` resolves to an existing file inside the package and `files` includes docs; `files` covers patch + runtime + icon + docs (verify the packed file list); locale `meta.title`/`meta.description` are recognizable plain text; no reserved official-scope identifiers; dependency delivery minimized; optional market index entry validated.
- Detail content: one optional feature image; no external links/images or promotional details; plain-text title/description; detail document max 1 MiB by default.
- Icon: original or redistributable; SVG/PNG/JPEG/WebP; ≤256 KiB; no absolute paths/URLs.
- The current desktop bundle already declares `dsh.bundle` but lacks docs packaging (`meta.detail`, `docs/DETAIL.md`) and `engines.dsh`; if the AI OS Bundle is a new install package it needs its own manifest.

## Unified plugin repository

- Inventory first, then registry: inventory every plugin/bundle across the named repositories; classify each item as bundle, plain cordis plugin, skill, app, harness fork, governance doc, reference or archive; create one distribution repo with separate bundle directories and one official format-1 registry index; gate migration behind manifest + registry validation.
- Deterministic read-only inventory; no agent reading around. Use credentials or local clones where public pages are unavailable.
- Target layout: root README/LICENSE/NOTICE; `registry/index.json` (official format 1, single published-version source), optional `registry/schema.json`; `bundles/<name>/` self-contained packages; `skills/` only for imported skill bundles; docs INVENTORY/MIGRATION_MAP/PLUGIN_STANDARD; scripts inventory/validate-bundles/build-registry/check-parity; CI validate workflow.
- Registry rules: format 1; unique npm-valid names; exact SemVer; publishTimestamp in Unix seconds; source npm or git with lowercase 40-hex commit and safe path; `engines.dsh` copied unchanged from package manifest; generator/parity checks; README must not restate versions; never hand-edit the index.
- Source pin policy: for git sources the commit should be the last commit that changed the bundle path; the installed DSH validator does not enforce this, so the generator must.
- Immediate decisions: unified repo name and owner; use the dsh-bundles pattern as a seed; pilot Open Chat first, then Will Run, then system plugins; registry URL; do the manifest gate now.

## Required review discipline

The plan must be reviewed by separate reviewers; the owner asked for subagents with separate reviewers and verification of work. No claim is accepted without a reproducible command/output.
