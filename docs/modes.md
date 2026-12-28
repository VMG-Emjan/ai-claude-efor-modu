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

## Ultracode

Effort sets how much Claude thinks. Ultracode sets how the work is done: Claude splits it
between many agents and has the results checked. It suits large work with independent
parts, such as auditing a whole codebase or changing hundreds of files. It uses many more
tokens, so a hard but single problem gets higher effort instead.

| Setting | On a large task that splits into parts |
| --- | --- |
| **ask** (default) | Asks before the task starts |
| **auto** | Requests ultracode without asking |
| **off** | Never suggests it; typing `ultracode` yourself still works |

The plugin adds a note to that one message that says what you chose, and does not change
your text. It covers only that task: the Ultracode setting in the app's effort menu is for the
whole chat, and the plugin neither changes nor sees it, so it does not turn on there. Claude
Code's own permission question and limits still apply. To use ultracode for the whole chat,
pick it in that menu or type `/effort ultracode`.

The Ultracode row in the pane, and in auto mode the line above the prompt, say what happened to
the last message: requested, started, finished, stopped, could not start, or not used by Claude.

While a workflow runs, a card above the prompt shows how many agents are working and done, and in
the desktop app a label next to the pickers shows the same ("Ultracode 3/8"). The second number
counts the agents started so far, so it can grow. Both close when the work ends.

If you turn on the app's own Ultracode setting, the plugin keeps effort at High or above in that
chat and does not move the picker. Nothing happens where the Workflow tool is not available.
