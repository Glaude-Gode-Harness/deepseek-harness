# Reference-only source pins — reference cache verification 2026-12-30

Reference-only repositories are pinned by commit in [`external-dependencies.json`](../external-dependencies.json), by git tree hash in [`reference-baseline-manifest.json`](../reference-baseline-manifest.json), and by a clean checkout in the reference cache. The cache is **outside this workspace** at a runtime-supplied root: pass `--cache-root <root>` or set `AIOS_REFERENCE_CACHE`. The host path is deliberately omitted from this artifact. Clones use `<cache-root>/<org>__<repo>`; the local `cache-index.json` maps repo to cache directory and tree hash and lives in the cache root, not in the repository.

## Frozen reference set

Clones are frozen at pin time. The Phase 1 reference-cache tool never materializes, fetches, pulls, switches branches, or updates an existing checkout. Re-pinning is deliberate: the operator materializes the new commit in the external cache outside the tool, updates the authority commit in `external-dependencies.json`, runs `--re-pin` to record the observed `treeHash` and `retrievedAt` in the reference-baseline manifest, and re-runs verification.

Materialization reused existing clean pinned checkouts where they existed (moving and detaching them rather than copying), reused the existing full DeepSeek Harness clone through a clean detached worktree at the pinned commit, and created shallow detached fetches at the exact pinned SHA for the remaining references. No upstream repository was modified, installed, or published.

## Computed verification

Command: `node scripts/reference-cache.mjs --check --cache-root <root>` (the root was supplied at runtime); `--check` computes verification and compares it with the committed report without writing. Explicit operator refresh: `node scripts/reference-cache.mjs --verify --out research/aios-plugin-distribution/reference-cache-verification.json`. Output report: [`reference-cache-verification.json`](../reference-cache-verification.json).

For each of the 16 references the script checks, and fails closed unless all are true:

- the cache directory exists and is a git work tree;
- `git rev-parse HEAD` equals the authority `commitSha` in `external-dependencies.json`;
- the checkout is detached HEAD, not attached to a branch;
- `git status --porcelain --untracked-files=all` is empty;
- `git rev-parse HEAD^{tree}` equals the frozen tree hash in the reference-baseline manifest.

Result at `2026-12-30T08:00:23Z`: **16/16 verified, 0 unverified, 0 global errors**. `status: VERIFIED` in the authority register is necessary but not sufficient; the inventory completeness gate consumes the computed cache verification and fails closed when the cache root is absent or a check fails.

`reference-baseline-manifest.json` also carries an append-only `pinHistory`. A deliberate `--re-pin` records the old and new commit and tree hashes for every added, updated or removed reference. Current history records `Platform-Economics/Assumable-Loan-Marketplace` added at `eabff3d...` / `f4b15d02...`; `cloudflare/templates` added at `9674298a...` / `52f8dcb4...`; and `Glaude-Gode-Harness/app-builders` (old tree `52f8dcb4...`) and `Glaude-Gode-Harness/cloudflare-os-starter-2` (old tree `4c363f5a...`) removed on `2026-12-30T07:29:11Z`.

| Repository | Pinned commit | Tree hash (`HEAD^{tree}`) | Cache directory | Retrieved | Computed status |
|---|---|---|---|---|---|
| `cloudflare/api-schemas` | `e4aa4bb26d48b0433245e61b439c281206375992` | `9589b00c25c061c67a352a0e291a1be569db2fd8` | `cloudflare__api-schemas` | 2026-12-30 | VERIFIED |
| `cloudflare/chanfana` | `9d081bd4eb2ec59955f0842152a5d5ad3ea8404d` | `cf4b56f42e09200a85bec20ab32975fe1bf0f9c7` | `cloudflare__chanfana` | 2026-12-30 | VERIFIED |
| `cloudflare/cloudflare-docs` | `b344eabda5a7a57fab3d337807dd3d6de90670c8` | `5cc9a3a2203879a828390ed874bd361936b186dd` | `cloudflare__cloudflare-docs` | 2026-12-30 | VERIFIED |
| `cloudflare/cloudflare-os` | `f348329877d85e98087aa80f5ff984f1d20b2b67` | `7195924b3146f9d8e6bc19802669db7635e144c3` | `cloudflare__cloudflare-os` | 2026-12-30 | VERIFIED |
| `cloudflare/cloudflare-os-starter` | `5e0f4af6f3e5b6db8dcbfaf05598109267778e48` | `e02db8c7f26bab6ed4b8e6415a2cd2ccafd2bcab` | `cloudflare__cloudflare-os-starter` | 2026-12-30 | VERIFIED |
| `cloudflare/cloudflare-os-workshop` | `7478a241b84c054d1aadb39493a9944f8752c05f` | `638e38c134119203c77acacc0efd8365695306a3` | `cloudflare__cloudflare-os-workshop` | 2026-12-30 | VERIFIED |
| `cloudflare/gatelogic` | `aceb09df3accf6f8a31f7edc1aa7db0ecb6711a6` | `54664b506a6c84f04db2ae2a889d80636d1584e1` | `cloudflare__gatelogic` | 2026-12-30 | VERIFIED |
| `cloudflare/security-audit-skill` | `ff8913ca900023b4b50b7d0db54fb9c321d7d29f` | `5d52e76930018cd663e3b1cbc6c4d99415bf3915` | `cloudflare__security-audit-skill` | 2026-12-30 | VERIFIED |
| `cloudflare/templates` | `9674298a122ac464f8d4d8d2b38c3491d6b35d18` | `52f8dcb4e12fce581dcf0e28613c0e1d7128ff9e` | `cloudflare__templates` | 2026-12-30 | VERIFIED |
| `cloudflare/workers-graphql-gateway-example` | `0d7f6cd8ce84926801b67947a9990fa342d46104` | `d2ca4d81bfb9d3ad420d14026d45a854396ba717` | `cloudflare__workers-graphql-gateway-example` | 2026-12-30 | VERIFIED |
| `cloudflare/workers-sdk` | `d60b13aa4ecf7a240ec745423cbc956915d152ed` | `a5a5fa55ed40c3fb58ba978e3bc4b1c80889c5fa` | `cloudflare__workers-sdk` | 2026-12-30 | VERIFIED |
| `deepseek-ai/deepseek-harness` | `da0d9842537f4ce472691d53ad9467eaa5a0b0a8` | `7af730822488501dfada892ac749a314c2ee5547` | `deepseek-ai__deepseek-harness` | 2026-12-30 | VERIFIED |
| `Glaude-Gode-Harness/AI-OS-Governance` | `5bef95c22961d100ad7f972595095f89507a86ff` | `e675daf0509276bfea9eb1e27bba2b6358213595` | `Glaude-Gode-Harness__AI-OS-Governance` | 2026-12-30 | VERIFIED |
| `Glaude-Gode-Harness/ai-os-merge-docs` | `fc0bdadcf510c20fff249b8e9db9462c9ddf9dfc` | `20526975829b2d4c041862fbec27f2ecb766ae08` | `Glaude-Gode-Harness__ai-os-merge-docs` | 2026-12-30 | VERIFIED |
| `Glaude-Gode-Harness/Design-Skills` | `209b204d31022ce7e669604e0bf6a1d8d99ec143` | `3a4bbbcd11c1c299e328919ced8344deeee43a4f` | `Glaude-Gode-Harness__Design-Skills` | 2026-12-30 | VERIFIED |
| `Platform-Economics/Assumable-Loan-Marketplace` | `eabff3d1444f0425a78fdda7eaf1bca4063b2427` | `f4b15d0248e13b7f9e9820c51349b3bab88f6983` | `Platform-Economics__Assumable-Loan-Marketplace` | 2026-12-30 | VERIFIED |

## Pin notes

- **`Glaude-Gode-Harness/ai-os-merge-docs`** — the cache checkout is the existing `ai-os-merge-docs` clone moved to the cache, at `fc0bdadcf510c20fff249b8e9db9462c9ddf9dfc`; its raw commit records parent `9a2570149e892f68f83aa7455a8a3268cfdd670a`, matching the owner-supplied `fc0bdad…` / parent `9a25701`. The `ai-os-desktop-2027` workspace remains a separate root at `4944dbf829faf2113fd9570e3894f1c0c7c29d97` and is not claimed to equal the upstream commit.
- **`cloudflare/cloudflare-os-starter`** — canonical upstream at tree `e02db8c7...`. The owner-organization import `Glaude-Gode-Harness/cloudflare-os-starter-2` (root source-import commit `bd872730...`, tree `4c363f5a...`) is collapsed into an alias/import note under this canonical repo by owner decision 2026-12-30; it is no longer a separate reference pin or cache entry. The import tree lacks `.github` and the `cloudflare-os` submodule gitlink.
- **`Glaude-Gode-Harness/Design-Skills`** — commit `209b204d…` exists in the public fork (GitHub commit API checked; signed commit) and the cache checkout verifies at tree `3a4bbbcd…`.
- **`deepseek-ai/deepseek-harness`** — cache checkout is a clean detached worktree from the existing full local clone at the pinned commit, tree `7af73082…`; it is not a new object-store clone.
- **`cloudflare/templates`** — canonical upstream for the former `Glaude-Gode-Harness/app-builders` fork; owner direction 2026-12-30 named canonical `cloudflare/templates` as App Builders. Commit `9674298a...` is canonical `cloudflare/templates` main HEAD (PGP-verified; tree `52f8dcb4...`); the fork is retained only as an alias and is not a separate pin.
- **`Platform-Economics/Assumable-Loan-Marketplace`** — owner-supplied reference commit `eabff3d1444f0425a78fdda7eaf1bca4063b2427` (parent `889d0ebf2ac9a089703ee2fe6eada6c5bc70b87a`, tree `f4b15d0248e13b7f9e9820c51349b3bab88f6983`; GitHub commit page shown by the owner on 2026-12-30). The repository is private to the public API; the cache checkout is a clean detached worktree created from the existing local clone at that exact commit, and the pin is recorded as a reference-only pin. It is not a bundle source.
- The local cache index and all materialized clones live outside the workspace repository. No host absolute path appears in this note, the authority register, the frozen baseline manifest, or the verification report.
