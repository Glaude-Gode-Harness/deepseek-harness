# Landscape

The repository already has two enforcement layers:

1. DSH's filesystem sandbox and approval pipeline decide whether an operation may execute at all.
2. Repository scripts (`verify`, `plan-gate`, `security-structure-check`) check artifacts after they exist.

Neither layer answers "is this write allowed by the repository's declared structure right now?" before the write executes. The Host also registers `ctx.tools.guard` for per-agent permissions; that callback is the existing pre-dispatch hook where a monotonic repo policy can be added without changing the visible tool set.

The main gap observed in the repository audit is not missing prose: the developer docs, structure contract and container pin already exist. The gap is that an agent can write an artifact that contradicts them and only discover it when someone later runs a scanner or review.
