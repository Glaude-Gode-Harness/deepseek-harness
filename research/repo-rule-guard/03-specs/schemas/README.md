# Research-to-schema map

Authoritative policy schema: [spec/schemas/repo-rule-guard/repo-rules.schema.json](../../../../spec/schemas/repo-rule-guard/repo-rules.schema.json)

The policy document has six groups:

| Policy group | Research justification |
|---|---|
| `version` | `FLD-POLICY-VERSION`; incompatible policies must fail closed |
| `layout` | `CON-001`, `ENT-POLICY`; approved root and top-level entries |
| `protectedPaths` | `CON-001`; vault, git and dependency trees are not agent-writable |
| `jsonRules` | `CON-003`; governed JSON and OpenAPI files must remain parseable contracts |
| `routeRule` | `CON-003`, `API-001`; Host route constants must stay represented in spec and developer docs |
| `textRules` | `CON-001`; artifact text must not embed absolute host paths; LF is the repository line ending |

The SQL migration/rollback pair in `spec/schemas/repo-rule-guard/migrations/` defines the policy snapshot audit table only. `settings/repo-rules.json` remains the single runtime source; the table is an evidence shape validated by the local SQLite engine in `npm run repo:check`.
