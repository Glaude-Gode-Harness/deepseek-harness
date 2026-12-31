# Core Systems (DeepSeek Harness core-guideline sections, pinned)

Source: [docs/core-guidelines/README.md](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/README.md) at `deepseek-ai/deepseek-harness@c66d0951286d8351e85186dc50d660ae2703ba4c`. 5 sections, 14 rules total; all rule IDs and titles below are verbatim from the pinned section pages.

## G: General (README line 11)

Pinned source: [docs/core-guidelines/general.md](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md) — SHA-256 `70971cf3c51b7cc5a3f0b15ee5b34d1da28c47f6222cad029c9efb9f5b31712a`.

| Rule | Title (verbatim) | Line | Pinned link |
|---|---|---:|---|
| G.1 | Write every rule in the standard format | 8 | [G.1](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L8) |
| G.2 | Avoid callbacks in public interface parameters | 61 | [G.2](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L61) |
| G.3 | Add a gate with every new rule that a script can check | 120 | [G.3](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L120) |
| G.4 | Store only state, and compute derived values with a function or method | 164 | [G.4](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L164) |
| G.5 | Never nest a conditional expression, and keep its operands literal-level | 261 | [G.5](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L261) |
| G.6 | Do not implement a specific business need inside infrastructure | 319 | [G.6](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L319) |
| G.7 | Translate external data into domain types at the integration point | 376 | [G.7](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L376) |
| G.8 | Make invalid states unrepresentable | 416 | [G.8](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L416) |
| G.9 | After changing an input, classify each old value by its effect | 449 | [G.9](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/general.md#L449) |

## F: Frontend (README line 21)

Pinned source: [docs/core-guidelines/frontend.md](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/frontend.md) — SHA-256 `c72976f4916acaaf417999404edaf46c93dfe8527ff40d5744b337d5db8168d4`.

| Rule | Title (verbatim) | Line | Pinned link |
|---|---|---:|---|
| F.1 | Use CSS and browser mechanisms for layout and animation instead of real-time JS calibration | 8 | [F.1](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/frontend.md#L8) |
| F.2 | Limit style recalculation to what the interaction changes | 67 | [F.2](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/frontend.md#L67) |

## B: Backend (README line 24)

Pinned source: [docs/core-guidelines/backend.md](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/backend.md) — SHA-256 `982c3d6cd4eedc4df95e37cd842f0fc8be4d8a76d37132a4c5d4b053befdcaca`.

| Rule | Title (verbatim) | Line | Pinned link |
|---|---|---:|---|
| B.1 | Drive plugin work from lifecycle events, not loops that poll Agent state | 8 | [B.1](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/backend.md#L8) |
| B.2 | Register independent entries through a registry instead of listing them in one plugin's config | 86 | [B.2](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/backend.md#L86) |

## D: Data exchange (README line 27)

Pinned source: [docs/core-guidelines/data-exchange.md](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/data-exchange.md) — SHA-256 `158774f304146c588eaf2d348a661f60eb6798adba16b73e01a32932e79af50f`.

No rules at the pinned commit: This section explicitly declares that it has no rules at the pinned commit.

## P: Prompt (README line 28)

Pinned source: [docs/core-guidelines/prompt.md](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/prompt.md) — SHA-256 `c254f220d9ddb78dbab0e5ebf9d9a1f234ed75fb1ab40de4967ed82ba1fd9bcf`.

| Rule | Title (verbatim) | Line | Pinned link |
|---|---|---:|---|
| P.1 | Describe a tool in its schema description, not in a system prompt section | 8 | [P.1](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/prompt.md#L8) |

Boundary: these core guideline sections are the repository-wide coding standard (how to develop in the Harness). Business-domain rules live with the subsystem page, per the README "Status and scope". `docs/architecture.md` (behavior map) and `docs/defensive-patterns/README.md` are context/companion sources, not part of the 5-section core-guideline list.
