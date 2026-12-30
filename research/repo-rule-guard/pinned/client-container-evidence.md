# Container pin is prompt context, not a guard

**Source:** `client.js` L6392–L6395 (plugin 0.1.0), sanitized excerpt.

When a session has a docs pin, `client.js` constructs a string beginning with `<system-reminder>Container pin for this session:` and appends it to the user's text before calling `reference.binding.session.prompt(...)`.

The pin is therefore a prompt instruction telling the model to prefer the pinned documentation repository. It does not read or enforce any repository file, does not inspect tool arguments, and does not return a guard denial. The code-level repair must move the rules into a deterministic guard and keep the pin as contextual guidance only.
