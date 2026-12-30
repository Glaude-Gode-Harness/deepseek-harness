# Legal policy referral — AI OS plugin-distribution plan

**Status:** advisory recommendations requested; not a hard implementation blocker.
**Plan:** `plans/aios-plugin-distribution.plan.md` (revision 1, `in_review`).
**Formal review result:** `.review/gate-result-aios-plugin-distribution.json` (decision `fail`; the only blocking item is SEC-008. Each item below is an advisory policy/legal recommendation, not a gate blocker).
**Source return:** `.review/returns/formal-plan-policy.json` (policy-router).
**Reviewer to respond:** legal policy reviewer, through the owner (`human:Jason Trindade`).

The plan team asks the legal policy reviewer for recommendations on the following eight items. Recommendations will be recorded and considered by the owner; no item is represented as a legal determination by an agent, and none is a hard blocker to starting T-837.

1. **POL-001 — retention/deletion.** Recommend whether the derived local ledger and inventory audit evidence need a retention or deletion period, and if so what period and disposal record.
2. **POL-002 — personal/regulated data.** Recommend whether repository labels, relative paths, commits, classifications and gate digests in local evidence require minimization, redaction or other handling; confirm no personal/regulated data is expected.
3. **POL-003 — workspace policy.** Recommend whether the workspace owner/administrator should record allow/deny permission for AI OS plugin bundles and any later install/distribution.
4. **POL-004 — compliance/records sufficiency.** Recommend whether the review gate, ledger and audit evidence satisfy any applicable records obligations or need additional controls.
5. **POL-005 — marketplace identity.** Recommend what verified developer/business identity and published scope the owner should record before any marketplace distribution, and confirm the package cannot override it.
6. **POL-006 — outreach/consent.** Recommend whether any outreach-consent obligation applies now; this slice does no messaging, network publication or outreach. If later publishing requires consent/sender/unsubscribe records, specify them.
7. **POL-007 — artwork licence.** Recommend the source/originality/redistribution and attribution requirements for the shipped bundle icons and any feature image in detail documents.
8. **POL-008 — third-party terms.** Recommend how to treat the pinned Apache-2.0 `dsh-bundles` reference, installed DSH documentation/source and any later copied/embedded third-party content, including NOTICE/attribution requirements.

No secret value or credential file is part of this referral. The separate SEC-008 host-side token-file residual is tracked in plan §10/§20 and the formal review result; it is not a legal policy recommendation.
