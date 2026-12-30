# AI OS Desktop (Native) — package detail

AI OS Desktop is a native DeepSeek Harness bundle that adds a desktop shell, built-in apps, profile onboarding, Watchdog controls, local preview accounts, and developer inspection surfaces.

## Included surfaces

- AI OS desktop canvas with native windows, app launcher, user menu, Admin controls, and Chat surface.
- Browser, Canvas, Project Manager, Memory, Watchdog, Platform Accounts, User Manager, and developer API views.
- Local profile onboarding with phone verification through the configured provider, local preview API keys, roles, groups, and shared-account web profiles.
- DeepSeek speech-to-text for voice input, with the existing text-to-speech route used for spoken replies.

## Installation and automation

This package is private and local-first. Publication requires owner-approved package identity, licence, and registry source decisions. The packaging gate validates the bundle manifest, locale metadata, detail document, icon, and packed file list without installing or publishing anything.

## Data and security notes

Local profile data is stored on this host. Reviews and inventory scans read repository files without changing them. The package does not contain credentials; credential references are resolved through the host vault by name only.

## Limits

Local profiles share one host process and are a UI/product scope boundary, not OS-level isolation. Cloudflare gateway billing, marketplace publication, and Phase 2 bundle migration remain separate owner-gated work.
