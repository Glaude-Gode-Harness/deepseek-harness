# FlowGate DSH 0.4 compatibility snapshot

- **Source:** FlowGate repository (`ChthollyWn/dsh-flowgate`) main branch, read-only clone at commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, retrieved 2026-12-30.
- **Declared package version:** `0.1.0` (npm latest and repository main both report `0.1.0`; npm publishes only `0.0.0-stage` and `0.1.0`).
- **`engines.dsh`:** `>=0.2.1-rc.5 <0.3.0`
- **Peer requirements:** DSH session package `>=0.2.1-rc.5 <0.3.0`; Cordis `>=4.0.2 <5.0.0`.
- **README compatibility line:** "Host: DeepSeek Harness (DSH) `>=0.2.1-rc.5 <0.3.0` (Desktop / Web)".
- **Published candidate record:** npm `0.1.0` tag commit `c193e9806bd8ded202086395582acd98e239f5b2`; repository main `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` is nine commits ahead and still version `0.1.0`.
- **Install attempt on DSH 0.4.0-rc.1 (isolated profile, 2026-12-30):** rejected before install with
  `Plugin dsh-flowgate@0.1.0 is incompatible with dsh 0.4.0-rc.1: requirements {"engines.dsh":">=0.2.1-rc.5 <0.3.0"}.`
  Nothing was installed; no version exemption was granted.
- **Runtime evidence:** the running Host is DSH `0.4.0-rc.1`; FlowGate is not installed in any profile and no gating tool/host was exercised.

This snapshot records the compatibility boundary only. It is not a FlowGate source copy and states no approval to bypass the engine gate.
