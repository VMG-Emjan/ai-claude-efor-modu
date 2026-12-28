[← Back to README](../README.md)

# Modes


| Mode | Behaviour |
| --- | --- |
| **ask** | If the effort doesn't fit, it asks *before* the turn starts: "Use Low (recommended) / Keep Max / Don't ask again this session". The choice applies to that turn; the third option switches to banners for the rest of the session |
| **suggest** | Never asks; only shows the suggestion banner above the prompt |
| **auto** (default) | Applies the recommended effort to each turn by itself. While it is on, a line above the prompt shows the level each message runs on. Never touches your saved effort setting and picks at most Extra instead of Max |

## Picker sync

In auto mode the plugin changes the effort of each message, but the desktop app's effort
picker keeps showing your own setting: the app ignores `/effort` when a plugin runs it.
The app has a tool that does move the picker, and it asks for your approval. If you want
the picker to follow auto mode, allow that tool in `~/.claude/settings.json`:

```json
{ "permissions": { "allow": ["mcp__ccd_session_mgmt__set_session_effort"] } }
```

The rule also lets Claude itself change a session's effort without asking. Without the
rule the plugin leaves the picker alone; the effort is still applied. `/efor picker off`
or the button in the pane turns the sync off.

The plugin remembers the level you had picked. Token estimates compare with that level, and
the picker goes back to it in that chat when you leave auto mode or turn the sync off.
