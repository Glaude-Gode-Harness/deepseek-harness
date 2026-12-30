# Prior art and pinned reference

## FlowGate (pinned reference only)

- Repository: <https://github.com/ChthollyWn/dsh-flowgate>
- Pinned commit: `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`
- Licence: MIT
- Use: S0–S6 stages, G0–G6 gates, rule ordering and guard denial/unlock structure as **reference data** in the logic-pattern and code-rule catalog. No source code is copied or installed.
- Compatibility: FlowGate's README declares DSH `<0.3.0`; running DSH is `0.4.0-rc.1`. It is not a dependency.

## Peer-named prior art (not installed; reference only)

The peer review names `dsh-knowledge-graph` (local plugin/skill/tool graph and usage stats), `china-nuannuan` (living memory/knowledge graph), LoongSuite (OTel GenAI trace tree), `dsh-plugin-langfuse` (per-session OTel trace export), `dsh-plugin-watchdog` (tracker/rules/audit reports), `dsh-goal-watchdog` (goal idle resume) and `dsh-sentinel` (watch probes). None is installed in the inspected desktop profile and none is used as a dependency. Their ideas inform separation of process/reasoning/supervision nodes, but the RuleGraph bundle owns its normalized schema and does not rely on their formats.

## Cloudflare primitives selected

- Workers: authenticated HTTP ingest/query/conformance API.
- D1: relational graph nodes/edges, ingest idempotency/watermarks, conformance runs.
- Existing `settings/cloudflare.json` parameter source and owner-routed Watchdog deployment route.
- No R2 raw archive in Phase 1 (content and retention risk); no Queue in Phase 1 (single-owner batch volume; revisit only if measured backpressure requires it).
