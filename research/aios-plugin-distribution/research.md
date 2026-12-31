# AI OS plugin distribution — research index

**Slice / planId:** `aios-plugin-distribution`
**Planner/researcher:** `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`)
**Date:** 2026-12-29 UTC
**Status:** research recorded; implementation delivered (T-837). Independent documentationGate and schemaGate reviews are recorded pass on 2026-12-30 at `.review/gate-result-aios-plugin-distribution-documentation.json` (`documentation-gate-reviewer`, 10/10 checks; initial fail for documentation-state defects repaired and re-reviewed to pass) and `.review/gate-result-aios-plugin-distribution-schema.json` (`schema-gate-reviewer`, 12/12 checks); the formal plan review remains r5 at `.review/gate-result-aios-plugin-distribution-r5.json`. OQ-05 is reconciled for Phase 1 in `open-questions.json`; Phase 2 owner decisions remain open.

## Artefact list

- [01-landscape.md](01-landscape.md) — current bundle, inventory and product-packaging boundary.
- [02-oss.md](02-oss.md) — DeepSeek Harness upstream, dsh-bundles reference pattern and other repositories.
- [03-specs/schemas/README.md](03-specs/schemas/README.md) — schema-to-table and research-entry derivation map.
- [04-capabilities.md](04-capabilities.md) — verified DSH capabilities, packaging constraints and local gaps.
- [05-qualification.md](05-qualification.md) — adopt/adapt/hold/reject decisions, ship matrix and gated next phase.
- [pinned/dsh-bundle-market-contract.md](pinned/dsh-bundle-market-contract.md) — pinned DSH 0.4.0-rc.1 runtime contract.
- [pinned/dsh-bundles-pattern.md](pinned/dsh-bundles-pattern.md) — pinned local dsh-bundles pattern (commit `acac3e77…`).
- [pinned/owner-direction-2026-12-29.md](pinned/owner-direction-2026-12-29.md) — owner packaging and repository direction.
- [owner-direction-2026-12-29.md](owner-direction-2026-12-29.md) — working direction copy.
- [inventory-baseline.json](inventory-baseline.json) — local read-only inventory baseline and gaps.
- [external-dependencies.json](external-dependencies.json) — canonical external-contract register.
- [reference-source-pins.md](reference-source-pins.md) — reference-only pin evidence (16/16 verified) and computed cache verification semantics.
- [inventory-source-map.json](inventory-source-map.json) — runtime env-name map for the six primary source labels; no host paths stored.
- [provenance.json](provenance.json) — machine-readable claims and sources.
- [open-questions.json](open-questions.json) — owner and inventory gaps.
- [engine-proof.mjs](engine-proof.mjs) — `node:sqlite` forward/insert/query/rollback proof for the local gate ledger.
- [engine-proof-containers.mjs](engine-proof-containers.mjs) — `node:sqlite` forward/insert/read-back/guard/rollback proof for the T-866 Container and connection OAuth/allowedTools projection, including JSON Schema validation of runtime-built shapes.

## Findings that shape the plan

1. **Install success is not activation.** A package without `dsh.bundle.patch` can install as a plain dependency but is not a profile layer; `plugin_manager.installBundle` rejects it as `not-bundle`, while generic `dsh plugin add` warns and adds no layer. The gate must require a non-empty patch declaration and verify patch files.
2. **`engines.dsh` has precise semantics.** It alone decides when present; matching uses `includePrerelease: true`; the product range `>=0.4.0-rc.1 <0.5.0-0` accepts the running 0.4.0-rc.1 and compatible 0.4.x, and rejects 0.4.0-beta.1 and every 0.5.0 prerelease. The old `<0.5.0` upper bound leaks `0.5.0-rc.1` under DSH semantics. The current root and all local bundle candidates lack an explicit range.
3. **Detail/docs are not runtime-enforced packaging.** The runtime reads installed locale/docs/icon; a declared detail missing is an error with no README fallback, but `files` completeness is our packaging responsibility. The current root has no `meta.detail` and no `docs/DETAIL.md`; examples have similar gaps.
4. **Official market format 1 has no `dist-tags`.** The peer sample's `dist-tags` is not part of format 1; latest is derived from versions. The AI OS index schema and generator must omit it and reject it in the stricter gate.
5. **Format-1 validator does not enforce package parity or last-commit pinning.** It checks shape and source syntax (npm/git, lowercase 40-hex commit, optional path). The AI OS registry generator/validator must compare package manifest ↔ registry and enforce the git "last commit changing bundle path" policy as generator policy.
6. **Open Chat is not a standalone bundle.** It is an app inside the root client; a pilot extraction needs a shared shell/kernel boundary and regression tests. The first shippable product is the existing desktop bundle after gate fixes; extraction follows in a reviewed Phase 2 plan.
7. **Inventory is scoped and gap-declared for Phase 1.** Locally accessible clones show many candidates, duplicates, a dirty working-tree package/index divergence and metadata/licence gaps. The owner-approved split scope (`docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`) resolves the Phase 1 availability question: 6 primary bundle sources are scanned as point-in-time working-tree snapshots and 16 reference-only pins are verified from the frozen cache (16/16). The delivered audit declares its coverage gaps (`GAP-REFERENCE-PIN-ONLY`, `GAP-PRIMARY-SNAPSHOT`, `GAP-ALIASES-NOT-SCANNED`, `GAP-PHASE2-OWNER`) and does not claim a clean-checkout or fleet-wide complete inventory; OQ-01/02/03/06/07/08 remain Phase 2 owner decisions.

## Rejected options

- Vendor DeepSeek Harness or use its official package scopes as our bundle identity.
- Put Cloudflare OS/starter/app-builders/Design-Skills/governance docs under `bundles/`.
- Hand-edit `registry/index.json`, restate versions in README, or use `dist-tags`.
- Migrate bundles before inventory and owner name/plane/source decisions.
- Treat "install succeeded" or "directory exists" as manifest/docs/activation success.
- Claim the node:sqlite ledger proof as a hosted database or as validation of a published registry; the ledger is local and non-authoritative.

## Evidence index

- `CAP-BUNDLE-PATCH`, `CAP-ENGINES`, `CAP-META-DETAIL`, `CAP-MARKET-INDEX`, `CAP-PACKAGING-POLICY`, `CAP-REGISTRY-PATTERN`, `CAP-CURRENT-BUNDLE-GAPS`, `CAP-INVENTORY-BASELINE`, `CAP-OWNER-DIRECTION`
- `ENT-BUNDLE-MANIFEST`, `ENT-BUNDLE-LOCALE`, `ENT-MARKET-INDEX`, `ENT-INVENTORY`, `ENT-GATE`
- `DEC-MANIFEST-OWNER`, `DEC-PHASE2-GATE`, `REJ-DIST-TAGS`, `REJ-VENDOR-HARNESS`, `REJ-IMPORT-CLOUDFLARE`
- T-866 / REP-020 Container schema package: `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `ENT-CONNECTION-OAUTH`; `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-ATTACHMENTS`, `FLD-CONTAINER-GRANTS`, `FLD-CONTAINERS-REVISION`, `FLD-CONTAINER-ROLE-GRANTS`, `FLD-CONNECTION-OAUTH`, `FLD-CONNECTION-ALLOWED-TOOLS`; schemas `spec/schemas/aios-plugin-distribution/container-record.schema.json`, `containers-document.schema.json`, `connection-oauth.schema.json`; migration `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql` (+ rollback); proof `engine-proof-containers.mjs`; evidence `docs/audits/aios-container-schema-engine-proof-2026-12-30.md` and independent-review candidate `docs/audits/aios-container-schema-gate-candidate-2026-12-30.json`. The T-866 schemaGate record `.review/gate-result-aios-plugin-distribution-schema-t866.json` is created only by an independent reviewer.
