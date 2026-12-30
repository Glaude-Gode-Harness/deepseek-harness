# Audit summary (sanitized)

Derived from `docs/audits/security-structure-audit-2026-12-29.md` (AUDIT-2026-12-29-01). Raw host-specific paths and credential-file names are intentionally omitted here; the original audit record remains the authoritative evidence and is exempt from the normal artifact scan as retained audit evidence.

| Finding | What it establishes | Why it matters to this slice |
|---|---|---|
| AUD-01 | A deployment path used a host-side parameter source instead of the owner-only credential route | A prompt or prose contract did not prevent the bypass |
| AUD-04 | The plan/manifest lacked an application path structure and carried host-specific path literals | Structure must be a machine-checkable contract before an agent writes |
| AUD-05 | Out-of-tree placement and link-based reliance existed instead of relocation | The guard must reject symlink escape and out-of-root targets |
| AUD-07 | A manifest gate was hand-rolled while the declared JSON Schema was not the authoritative enforcement input | Schema checks must execute in code against real files |
| AUD-08 | Green verification and review records coexisted with structural/credential failures | Post-hoc checks are insufficient; deny before dispatch |

Conclusion used by the plan: the existing `ctx.tools.guard` callback is the nearest deterministic veto point for structured tool writes; the repository's docs, contracts and Container pin are inputs to policy, not substitutes for enforcement.
