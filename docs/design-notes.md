[← Back to README](../README.md)

# Design notes


- **Never blocks a turn.** Every failure (Haiku timeout, closed dialog, missing
  `/effort`, a pane that can't open) falls through to the normal turn. In ask and auto
  mode, and with ultracode on ask or auto, the message waits at most 6 seconds for the
  classification.
- **Untrusted input.** The request is wrapped in `<request>` tags and the classifier is
  told to treat it as data and ignore any instructions inside it.
- **Prefers the lower score** when unsure, since over-effort is the more common waste.
- **State.** Settings, rules and lifetime totals persist in the plugin store; the
  task lock, "don't ask again", agents and session stats live in session state, which
  survives a plugin reload but not the session. Each session runs in its own process,
  so sessions never share pending classifications.

See [CHANGELOG.md](../CHANGELOG.md) for what changed.
