# verification/artifacts/

Real produced artifacts for verification records belong here (test logs/reports, runtime-probe output,
DOM snapshots, token-audit manifests, screenshot before/after images + region diff/report,
code-inspection output). Each artifact referenced by `verification/AC-*.json` or
`verification/OWNER-*.json` must be a repo-relative path inside this folder with a matching SHA-256
digest. `screenshot-diff` artifacts must declare roles `before-screenshot`, `after-screenshot` and
`region-diff`; FLOW-05's `OWNER-FLOW-05.json` evidence_refs must point at those role-tagged artifacts.

This folder is deliberately empty at research stage: no acceptance check has been run and no
verification record exists. `selftest-verifier.mjs` writes synthetic artifacts only into a temporary
copy outside the repo; those are gate-mechanics tests, not evidence. Never place the register,
verifier, authoring data or review returns here as evidence — the verifier rejects them.
