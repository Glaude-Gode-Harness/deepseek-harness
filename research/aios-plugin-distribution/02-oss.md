# Prior art, upstream and references

## DeepSeek Harness

DeepSeek Harness is the upstream base and reference. It is pinned by the running 0.4.0-rc.1 runtime and its installed package source; it is **not** vendored into the plugin repository and not a bundle candidate. The gate's `engines.dsh` range is checked against that runtime.

## dsh-bundles distribution reference

- The local `Platform-Economics/dsh-bundles` clone (commit `acac3e77d723a812a0654bac5dc36ae05e5c003d`) is a public distribution pattern: separate bundle directories, `market/index.json` in format 1, a README that does not restate versions, and the index as the single published-version source.
- Its README says bundles install from npm at the exact version named in the index. The installed DSH validator also accepts git sources with an exact lowercase 40-hex commit and optional path. We will support both source types in the generator/validator; the local clone's npm-only practice is a reference, not a restriction.
- The local clone carries duplicate/vendor copies and a dirty working tree where Plugin Monitor's package is 0.2.1 while the index stays 0.2.0; both committed files are 0.2.0 at the pin. It is therefore a pattern to copy, not a repository to merge blindly. Existing dsh-bundles entries may remain with their current publisher unless the owner decides to migrate them.
- This plan's target layout follows the same pattern but improves it with a derived index, a parity gate and a generated last-commit policy for git sources.

## Other references

- Cloudflare OS, its starter/template repos and app-builders are references/applications and API/schema sources, not bundles. Where relied on, they belong in the external-dependency register. They are not placed under `bundles/`.
- Design-Skills is a skills source. Skills are not DSH bundles unless packaged inside a bundle and satisfying the bundle manifest gate.
- AI-OS-SHELL is an OS-shell source and currently a local DSH bundle with an UNLICENSED/no-license-file gap; it is a hold/adapt candidate, not an automatic import.
- `Harness` and `glaude-gode-v2` contain governance apps, skills, services and legacy archives; only items that satisfy the bundle classification belong in a bundle directory.
- AI-OS-Governance is governance documentation (contract/policy authority), not plugins. The owner-provided three-plane model is recorded as direction; a matching three-plane statement was not found in the local governance clone, so registry ownership/plane remains an owner question.

## Licence notes (not legal advice)

- The current root package declares MIT in `package.json`; no root `LICENSE` file was found in this scan.
- The local dsh-bundles bundles declare Apache-2.0 and have a `LICENSE` file.
- race-team-memory and AI-OS-SHELL are UNLICENSED; mcp-supabase has no licence field and no README; AI-OS-SHELL also has conflicts (it describes replacing the former desktop).
- Every bundle selected to ship needs an explicit owner/licence review before publication. This plan does not make a legal determination.
