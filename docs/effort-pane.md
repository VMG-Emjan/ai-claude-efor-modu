[← Back to README](../README.md)

# Effort pane


`/efor pane` opens a side pane (it reopens in later sessions; `/efor pane off` closes it):

- **Settings** — buttons for effort mode on/off, the mode, ultracode, picker sync and language. The
  Settings button above the prompt opens the pane too
- **Effort level** — the level in use with a five-step bar, the model and the task lock
- **Agents** — every subagent of the session with its type, effort, model, output
  tokens and status (running, done, failed, stopped), plus the effort its task
  suggests when it differs
- **Tokens** — a bar chart of recent turns, *estimated without effort mode* (grey) next
  to *actual* (orange), with the session total; the terminal gets a text chart

`/efor stats` prints the same numbers in the chat, with totals across sessions.

Savings are **estimates**: output (including thinking) tokens are scaled by rough
per-level multipliers (Low 0.45 · Medium 1 · High 1.7 · Extra 2.5 · Max 4). Input
tokens are not counted, since effort does not change them.
