# Original AI OS UI Shell developer reference

These files are the developer specification and supporting source from the supplied
`ai-os---voice-interface (3).zip` template. They are copied here **verbatim** so they
ship in this bundle (`package.json` includes `docs/` and `spec/`). They were not
rewritten, condensed, or replaced by the DSH-native guide in
[`../../DEVELOPER_API.md`](../../DEVELOPER_API.md).

## Preserved files

| File | Origin in the template | Notes |
| --- | --- | --- |
| `AI_OS_UI_SHELL_DEVELOPER_SPEC.md` | `docs/AI_OS_UI_SHELL_DEVELOPER_SPEC.md` | Byte-for-byte copy. The original Menu, Window & Developer UI Actions specification. |
| `uiShellSpec.ts` | `shared/uiShellSpec.ts` | Byte-for-byte copy. `DeveloperUIActionManifest`, style-control defaults, four sample manifests, and the full spec markdown. |
| `uiShellTokens.ts` | `shared/uiShellTokens.ts` | Byte-for-byte copy. AI OS theme presets, tokens, W3C/CSS export definitions. |
| `governanceTypes.ts` | `shared/governanceTypes.ts` | Byte-for-byte copy. Governance, product tiers, and readiness factors used by the manifest. |
| `DeveloperLabSpecView.tsx` | `src/components/DeveloperLabSpecView.tsx` | Byte-for-byte copy. The original six-section developer spec view and manifest builder. |
| `DesignSettingsOverlay.tsx` | `src/components/DesignSettingsOverlay.tsx` | Byte-for-byte copy. The original design controls and token inspector. |
| `themeEngine.ts` | `src/lib/themeEngine.ts` | Byte-for-byte copy. The original theme engine. |
| `AI_OS_SHELL_SPEC.md` | `AI_OS_SHELL_SPEC_MARKDOWN` in `shared/uiShellSpec.ts` | Extracted unchanged from the source constant; this is what the original **Copy Full Spec** button copied. |

The DSH-native app descriptor schema (`spec/desktop-app-manifest.schema.json`) is a
separate contract for the active `aiosDesktopApps` registry. The original
`DeveloperUIActionManifest` is also available as
`spec/developer-ui-action-manifest.schema.json` (derived from `uiShellSpec.ts`) and as
four sample manifests in `spec/developer-ui-action-manifests.sample.json`.

## In the desktop

Open **Admin → Developer API** in the native desktop. The **Developer Spec** tab opens
first and renders the preserved specification with its original sections, source
markdown, and sample manifests. The **Shell API** tab documents the active native
extension contract.
