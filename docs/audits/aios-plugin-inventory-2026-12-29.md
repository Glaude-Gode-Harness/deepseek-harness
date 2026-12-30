# AI OS plugin inventory

- **Generated:** 2026-12-30T08:05:32.737Z
- **Run:** inv-94e7d8fbbd7a723a
- **Mode:** read_only_local_bounded
- **Status:** COMPLETE
- **Complete:** yes
- **Migration decision:** ELIGIBLE_FOR_OWNER_REVIEW
- **Scope owner approved:** yes
- **Scope mode:** split-primary-reference
- **Scope repositories:** 22 (6 primary, 16 reference-only); aliases/copies: 5
- **Snapshot semantics:** point-in-time working-tree scan; primary sources are read in place at their current HEAD (not detached at pinned commits). Commit, branch/detached and dirty state are recorded below; reference-only pins come from the frozen reference cache.
- **Source roots:** runtime-supplied labels mapped by `research/aios-plugin-distribution/inventory-source-map.json`; no host paths are stored in this report.

## Known coverage gaps

- `GAP-REFERENCE-PIN-ONLY` — Reference-only repositories are pin-verified from the frozen reference cache; they are not content-scanned for bundle candidates, so each has itemCount 0 in this inventory.
- `GAP-PRIMARY-SNAPSHOT` — Primary bundle sources are scanned in place as point-in-time working-tree snapshots; HEAD, branch/detached state and dirty state are recorded, but they are not detached at pinned commits and the scan is not a clean-checkout reproduction.
- `GAP-ALIASES-NOT-SCANNED` — Local alias/copy locations are mapped to canonical scope records and are not scanned as separate repositories.
- `GAP-PHASE2-OWNER` — Phase 2 target repository, published registry URL, clean-profile install, Open Chat extraction, resource/Container-tab declaration, fleet-wide inventory and licence decisions remain owner-gated and are not claimed by this Phase 1 inventory.

## Primary source snapshot

| Repository | Status | HEAD | Branch | Detached | Dirty |
|---|---|---|---|---|---|
| Glaude-Gode-Harness/AI-OS-Harness | scanned | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | feat/watchdog-relay-6ebd-email-db-20261224 | no | yes |
| Glaude-Gode-Harness/AI-OS-SHELL | scanned | 9a54b2ded1669d43ffc1028c8fb59d2bd46f1339 | main | no | yes |
| Platform-Economics/dsh-bundles | scanned | acac3e77d723a812a0654bac5dc36ae05e5c003d | feat/plugin-library-review | no | yes |
| Platform-Economics/dsh-race-team | scanned | 11175820f3058451043957f9ce16995d87a3ce39 | main | no | yes |
| Platform-Economics/Glaude-Gode-Harness | scanned | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | docs/telemetry-inventory-2026-12-20 | no | yes |
| Platform-Economics/glaude-gode-v2 | scanned | b8844d6a041fba553e63104fd823e6e1b268da17 | feat/d7-pit-wall | no | yes |

## Repositories

| Repository | Scope | Status | Pinned | Verified | Commit | Unborn | Dirty | Items | Unavailable reason |
|---|---|---|---|---|---|---|---|---:|---|
| cloudflare/api-schemas | reference-only | pinned-reference | yes | yes | e4aa4bb26d48b0433245e61b439c281206375992 | no | n/a | 0 |  |
| cloudflare/chanfana | reference-only | pinned-reference | yes | yes | 9d081bd4eb2ec59955f0842152a5d5ad3ea8404d | no | n/a | 0 |  |
| cloudflare/cloudflare-docs | reference-only | pinned-reference | yes | yes | b344eabda5a7a57fab3d337807dd3d6de90670c8 | no | n/a | 0 |  |
| cloudflare/cloudflare-os | reference-only | pinned-reference | yes | yes | f348329877d85e98087aa80f5ff984f1d20b2b67 | no | n/a | 0 |  |
| cloudflare/cloudflare-os-starter | reference-only | pinned-reference | yes | yes | 5e0f4af6f3e5b6db8dcbfaf05598109267778e48 | no | n/a | 0 |  |
| cloudflare/cloudflare-os-workshop | reference-only | pinned-reference | yes | yes | 7478a241b84c054d1aadb39493a9944f8752c05f | no | n/a | 0 |  |
| cloudflare/gatelogic | reference-only | pinned-reference | yes | yes | aceb09df3accf6f8a31f7edc1aa7db0ecb6711a6 | no | n/a | 0 |  |
| cloudflare/security-audit-skill | reference-only | pinned-reference | yes | yes | ff8913ca900023b4b50b7d0db54fb9c321d7d29f | no | n/a | 0 |  |
| cloudflare/templates | reference-only | pinned-reference | yes | yes | 9674298a122ac464f8d4d8d2b38c3491d6b35d18 | no | n/a | 0 |  |
| cloudflare/workers-graphql-gateway-example | reference-only | pinned-reference | yes | yes | 0d7f6cd8ce84926801b67947a9990fa342d46104 | no | n/a | 0 |  |
| cloudflare/workers-sdk | reference-only | pinned-reference | yes | yes | d60b13aa4ecf7a240ec745423cbc956915d152ed | no | n/a | 0 |  |
| deepseek-ai/deepseek-harness | reference-only | pinned-reference | yes | yes | da0d9842537f4ce472691d53ad9467eaa5a0b0a8 | no | n/a | 0 |  |
| Glaude-Gode-Harness/AI-OS-Governance | reference-only | pinned-reference | yes | yes | 5bef95c22961d100ad7f972595095f89507a86ff | no | n/a | 0 |  |
| Glaude-Gode-Harness/AI-OS-Harness | primary | scanned | no | no | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | no | yes | 8 |  |
| Glaude-Gode-Harness/ai-os-merge-docs | reference-only | pinned-reference | yes | yes | fc0bdadcf510c20fff249b8e9db9462c9ddf9dfc | no | n/a | 0 |  |
| Glaude-Gode-Harness/AI-OS-SHELL | primary | scanned | no | no | 9a54b2ded1669d43ffc1028c8fb59d2bd46f1339 | no | yes | 1 |  |
| Glaude-Gode-Harness/Design-Skills | reference-only | pinned-reference | yes | yes | 209b204d31022ce7e669604e0bf6a1d8d99ec143 | no | n/a | 0 |  |
| Platform-Economics/Assumable-Loan-Marketplace | reference-only | pinned-reference | yes | yes | eabff3d1444f0425a78fdda7eaf1bca4063b2427 | no | n/a | 0 |  |
| Platform-Economics/dsh-bundles | primary | scanned | no | no | acac3e77d723a812a0654bac5dc36ae05e5c003d | no | yes | 11 |  |
| Platform-Economics/dsh-race-team | primary | scanned | no | no | 11175820f3058451043957f9ce16995d87a3ce39 | no | yes | 1 |  |
| Platform-Economics/Glaude-Gode-Harness | primary | scanned | no | no | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | no | yes | 5 |  |
| Platform-Economics/glaude-gode-v2 | primary | scanned | no | no | b8844d6a041fba553e63104fd823e6e1b268da17 | no | yes | 37 |  |

## Blocking findings

- none

## Items

| Item | Repository | Path | Name | Version | Kind | Target action | Owner plane | Source commit | Classification | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| inv-6952afb229ff8262 | Glaude-Gode-Harness/AI-OS-Harness | . | dsh-race-team | 0.1.0 | bundle | hold | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | bundle discovered from repository metadata; read-only classification; UNLICENSED requires owner decision |
| inv-db31940ca2dd6676 | Glaude-Gode-Harness/AI-OS-Harness | seats/workspaces | workspaces |  | harness | exclude | system_governance | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | harness discovered from repository metadata; read-only classification |
| inv-641c86692d702e0a | Glaude-Gode-Harness/AI-OS-Harness | skills/ai-first-research-library | ai-first-research-library |  | skill | adapt | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | skill discovered from repository metadata; read-only classification |
| inv-6f63577b84ac0d05 | Glaude-Gode-Harness/AI-OS-Harness | skills/design-layout | design-layout |  | skill | adapt | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | skill discovered from repository metadata; read-only classification |
| inv-f8d0223b70b590a8 | Glaude-Gode-Harness/AI-OS-Harness | skills/github-repo-delivery | github-repo-delivery |  | skill | adapt | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | skill discovered from repository metadata; read-only classification |
| inv-746e95cdfb9a389f | Glaude-Gode-Harness/AI-OS-Harness | skills/onboarding-research | onboarding-research |  | skill | adapt | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | skill discovered from repository metadata; read-only classification |
| inv-ce286cbb278e2de5 | Glaude-Gode-Harness/AI-OS-Harness | skills/publishing | publishing |  | skill | adapt | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | skill discovered from repository metadata; read-only classification |
| inv-3424cbbdd0153678 | Glaude-Gode-Harness/AI-OS-Harness | skills/race-team-guardrails | race-team-guardrails |  | skill | adapt | marketplace_apps | af43daaa4dac6142c4d788d0b457ae82b01b5ec5 | classified | skill discovered from repository metadata; read-only classification |
| inv-641f661b71c11a54 | Glaude-Gode-Harness/AI-OS-SHELL | . | @local/dsh-aios-shell-studio | 0.1.0 | bundle | hold | marketplace_apps | 9a54b2ded1669d43ffc1028c8fb59d2bd46f1339 | classified | bundle discovered from repository metadata; read-only classification; UNLICENSED requires owner decision |
| inv-83a748c44e181745 | Platform-Economics/dsh-bundles | design/dsh/design-gate/skills/design-gate | design-gate |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-aa463e372cd92704 | Platform-Economics/dsh-bundles | design/dsh/design-gate | @glaudegode/dsh-design-gate | 0.1.0 | bundle | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | bundle discovered from repository metadata; read-only classification |
| inv-b1cbdf17db385692 | Platform-Economics/dsh-bundles | director/dsh/director-research-kit/skills/package-marketplace-plugin | package-marketplace-plugin |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-17b08641c7b0426a | Platform-Economics/dsh-bundles | director/dsh/director-research-kit/skills/vertical-research | vertical-research |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-ed7c7f0a91c782db | Platform-Economics/dsh-bundles | director/dsh/director-research-kit | @glaudegode/dsh-director-research-kit | 1.0.5 | bundle | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | bundle discovered from repository metadata; read-only classification |
| inv-4e1e7d439c1097f7 | Platform-Economics/dsh-bundles | factory/dsh/plugin-factory/skills/audit-chatgpt-plugin | audit-chatgpt-plugin |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-135316c458a23cff | Platform-Economics/dsh-bundles | factory/dsh/plugin-factory/skills/create-chatgpt-plugin | create-chatgpt-plugin |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-e83ffd09cb99acaa | Platform-Economics/dsh-bundles | factory/dsh/plugin-factory/skills/publish-chatgpt-plugin | publish-chatgpt-plugin |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-dae72346f4aef1ea | Platform-Economics/dsh-bundles | factory/dsh/plugin-factory | @glaudegode/dsh-plugin-factory | 0.2.1 | bundle | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | bundle discovered from repository metadata; read-only classification |
| inv-5620e13dc5123220 | Platform-Economics/dsh-bundles | factory/dsh/plugin-monitor/skills/monitor-runbook | monitor-runbook |  | skill | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | skill discovered from repository metadata; read-only classification |
| inv-6d840a888e24911f | Platform-Economics/dsh-bundles | factory/dsh/plugin-monitor | @glaudegode/dsh-plugin-monitor | 0.2.1 | bundle | adapt | marketplace_apps | acac3e77d723a812a0654bac5dc36ae05e5c003d | classified | bundle discovered from repository metadata; read-only classification |
| inv-fec0a4dc0dad9a51 | Platform-Economics/dsh-race-team | . | dsh-race-team | 0.1.0 | bundle | hold | marketplace_apps | 11175820f3058451043957f9ce16995d87a3ce39 | classified | bundle discovered from repository metadata; read-only classification; UNLICENSED requires owner decision |
| inv-ac3b5225a3bd3947 | Platform-Economics/Glaude-Gode-Harness | dep-hygiene | @local/dsh-dependency-hygiene | 0.1.0 | bundle | adapt | marketplace_apps | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | classified | bundle discovered from repository metadata; read-only classification |
| inv-2e99f2159005bf82 | Platform-Economics/Glaude-Gode-Harness | mcp-supabase | @local/mcp-supabase | 1.0.0 | bundle | adapt | marketplace_apps | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | classified | bundle discovered from repository metadata; read-only classification |
| inv-c0651e4d794f4dc8 | Platform-Economics/Glaude-Gode-Harness | plugin | @local/dsh-project-office | 0.29.0 | bundle | adapt | marketplace_apps | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | classified | bundle discovered from repository metadata; read-only classification |
| inv-5d68e785c998fab2 | Platform-Economics/Glaude-Gode-Harness | race-team-memory | @local/race-team-memory | 0.1.0 | bundle | hold | marketplace_apps | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | classified | bundle discovered from repository metadata; read-only classification; UNLICENSED requires owner decision |
| inv-85a963c72d6aa062 | Platform-Economics/Glaude-Gode-Harness | token-monitor | @local/dsh-token-monitor | 0.1.0 | bundle | adapt | marketplace_apps | 15e6ddb8bf5c85e927ef3d292edf817be19add90 | classified | bundle discovered from repository metadata; read-only classification |
| inv-01922a05af5a83cc | Platform-Economics/glaude-gode-v2 | . | glaude-gode-v2 | 0.0.0 | harness | exclude | system_governance | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | harness discovered from repository metadata; read-only classification |
| inv-192b59823e30528b | Platform-Economics/glaude-gode-v2 | bundle/skills/gate-review | gate-review |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-0e75baeb7c962df0 | Platform-Economics/glaude-gode-v2 | bundle/skills/handoff-manager | handoff-manager |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-9dc9f08fa2cb34c6 | Platform-Economics/glaude-gode-v2 | bundle/skills/lap-card | lap-card |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-2d0eb70436ccd15b | Platform-Economics/glaude-gode-v2 | bundle/skills/lead | lead |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-2a8a5bfe1cbcd800 | Platform-Economics/glaude-gode-v2 | bundle/skills/project-interviewer | project-interviewer |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-180f1afa50c8c035 | Platform-Economics/glaude-gode-v2 | bundle/skills/repo-publishing | repo-publishing |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-29753e83fe3c1960 | Platform-Economics/glaude-gode-v2 | bundle/skills/repo-repair | repo-repair |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-e3c4ea43e204a052 | Platform-Economics/glaude-gode-v2 | bundle/skills/repo-review | repo-review |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-0c6c63198e0b841c | Platform-Economics/glaude-gode-v2 | bundle/skills/repo-supervisor | repo-supervisor |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-8cf9d561adf06b4f | Platform-Economics/glaude-gode-v2 | bundle/skills/supervisor | supervisor |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-ea154a2ca034c583 | Platform-Economics/glaude-gode-v2 | bundle/skills/two-loops | two-loops |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-475b6755d632cffc | Platform-Economics/glaude-gode-v2 | plugins/_template/skills/example-seat | example-seat |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-b5d313020b85cb1a | Platform-Economics/glaude-gode-v2 | plugins/aios-desktop | @local/dsh-aios-desktop | 0.1.0 | bundle | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | bundle discovered from repository metadata; read-only classification |
| inv-857814e5d96a7b7c | Platform-Economics/glaude-gode-v2 | plugins/board-seat/skills/board-seat | board-seat |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-3d03407c2495555e | Platform-Economics/glaude-gode-v2 | plugins/cf-host/skills/cf-host | cf-host |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-683b81b8aed8faea | Platform-Economics/glaude-gode-v2 | plugins/coding-lab | @local/dsh-project-office | 0.29.0 | bundle | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | bundle discovered from repository metadata; read-only classification |
| inv-f3974e99692cc1af | Platform-Economics/glaude-gode-v2 | plugins/coding-runbook/skills/coding-runbook | coding-runbook |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-e7c797f8dabe645a | Platform-Economics/glaude-gode-v2 | plugins/gate-review/skills/gate-review | gate-review |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-4670b692f5cb0b50 | Platform-Economics/glaude-gode-v2 | plugins/handoff-manager/skills/handoff-manager | handoff-manager |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-8ebd15b914a26ca4 | Platform-Economics/glaude-gode-v2 | plugins/lap-card/skills/lap-card | lap-card |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-979715c0f67df4d9 | Platform-Economics/glaude-gode-v2 | plugins/lead/skills/lead | lead |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-60290135bf1d2dab | Platform-Economics/glaude-gode-v2 | plugins/plan-review/skills/plan-review | plan-review |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-321f014bc8aa5cb1 | Platform-Economics/glaude-gode-v2 | plugins/planning-runbook/skills/planning-runbook | planning-runbook |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-471f28998459dbef | Platform-Economics/glaude-gode-v2 | plugins/preflight-check/skills/preflight-check | preflight-check |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-0391b4df526f084f | Platform-Economics/glaude-gode-v2 | plugins/project-interviewer/skills/project-interviewer | project-interviewer |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-6aa10a550588e5d6 | Platform-Economics/glaude-gode-v2 | plugins/repo-publishing/skills/repo-publishing | repo-publishing |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-966644eff935b5ba | Platform-Economics/glaude-gode-v2 | plugins/repo-repair/skills/repo-repair | repo-repair |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-aafc3cae95baccd2 | Platform-Economics/glaude-gode-v2 | plugins/repo-review/skills/repo-review | repo-review |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-78fa30572d979130 | Platform-Economics/glaude-gode-v2 | plugins/repo-supervisor/skills/repo-supervisor | repo-supervisor |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-ade3806ec61da6cc | Platform-Economics/glaude-gode-v2 | plugins/review-a-lap/skills/review-a-lap | review-a-lap |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-c8ed0732a3e19c91 | Platform-Economics/glaude-gode-v2 | plugins/runbook-preflight/skills/runbook-preflight | runbook-preflight |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-a6e2be9a433ab870 | Platform-Economics/glaude-gode-v2 | plugins/sign-off/skills/sign-off | sign-off |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-6900a3fd62741870 | Platform-Economics/glaude-gode-v2 | plugins/supervisor/skills/supervisor | supervisor |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-46385afbc21fa19f | Platform-Economics/glaude-gode-v2 | plugins/track-observer/skills/track-observer | track-observer |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-e0cb47f45882d870 | Platform-Economics/glaude-gode-v2 | plugins/two-loops/skills/two-loops | two-loops |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
| inv-a7470322833d5318 | Platform-Economics/glaude-gode-v2 | plugins/verify-changes/skills/verify-changes | verify-changes |  | skill | adapt | marketplace_apps | b8844d6a041fba553e63104fd823e6e1b268da17 | classified | skill discovered from repository metadata; read-only classification |
