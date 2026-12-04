# Efor Modu

> 🇹🇷 **Türkçe sürüm:** Bu projenin Türkçe belgeli hâli [Releases → Türkçe sürüm](https://github.com/VMG-Emjan/ai-claude-efor-modu/releases/tag/v0.1.0-tr) altında. *(A Turkish-language edition is available under Releases.)*

**Effort advisor plugin for Claude Code.** Every time you send a request, it checks
which reasoning effort level (Low, Medium, High, Extra, Max) the task actually needs
and tells you, or switches for you, when your current setting doesn't fit.

Too much effort on a simple task burns tokens and overthinks; too little on an
unforgiving task skips the self-checks. Efor Modu ("effort mode" in Turkish) keeps the
two matched without you having to think about it.

> ⚡ Efor modu · This task is Low-level, but you're still on Max.
> A short summary task. Lower effort finishes faster and spends fewer tokens.
> [ Switch to Low ]  [ Hide ]

It works the other way too: give it an unforgiving task while you're on Low and it
suggests moving up to High. When the effort already fits, it shows nothing except a
status line such as "Medium fits this task".

> The plugin's own UI text is Turkish; the classifier understands both Turkish and
> English requests.

## How it decides

Based on Anthropic's effort guidance:

| Level | When |
| --- | --- |
| Low | Brainstorming, idea lists, quick rewrites, small edits, sorting and organizing, short summaries, translations, rough drafts |
| Medium | Most everyday work: scripts, posts, emails, meeting summaries, ordinary coding (recommended default) |
| High | Unforgiving work: finance, legal, contracts, security; end-to-end checks of finished work; "why" questions; creating skills or agents |
| Extra | Long, hard and important work that runs unattended for hours: apps from scratch, large migrations and refactors |
| Max | Everything in Extra **plus** "best possible one-shot result, cost doesn't matter". Very rare: about 4x the tokens and prone to overthinking |

Each request is classified with a small Haiku call (low effort, a few hundred tokens).
If Haiku doesn't answer, it falls back to free, instant keyword rules. The call runs in
the background and never delays your request.

For short follow-ups like "yes, do it" or "now code it", Claude's previous reply is
passed as context so the classifier rates the work being started, not the two words.

It ignores slash commands, background notifications and empty prompts.

## Modes

| Mode | Behaviour |
| --- | --- |
| **ask** (default) | If the effort doesn't fit, it asks *before* the turn starts: "Do it with Low (recommended) / Continue with Extra". Your choice applies to that turn only |
| **suggest** | Never asks; only shows the suggestion banner above the prompt |
| **auto** | Applies the recommended effort to each turn by itself. Never touches your saved effort setting and picks at most Extra instead of Max |

## Commands

| Command | What it does |
| --- | --- |
| `/efor` | Shows status and commands |
| `/efor aç` · `/efor kapat` | Turns the mode on / off (remembered across sessions) |
| `/efor oto` | Auto mode |
| `/efor sor` | Ask mode (default) |
| `/efor öneri` | Suggest mode |
| `/efor yerel` | Use the free keyword rules instead of Haiku |
| `/efor model` | Classify with Haiku again (default) |
| `/efor <task description>` | Tells you which effort fits that task, e.g. `/efor review the lease contract` |

English aliases also work: `/efor on`, `/efor off`, `/efor auto`, `/efor help`.

The banner's switch button runs Claude Code's own `/effort <level>` command, which in
the terminal also saves the level as that model's default (except Max). If you press it
mid-turn, the change applies from the next message. If `/effort` can't run in that
session, the plugin applies the level itself for that session only.

## Install

Clone into a local marketplace folder, then add and install it:

```
git clone https://github.com/VMG-Emjan/ai-claude-efor-modu.git efor-modu
claude plugin marketplace add "<marketplace folder containing efor-modu>"
claude plugin install efor-modu@<marketplace-name>
```

To try it without installing:

```
claude --plugin-dir "<path to efor-modu>"
```

The plugin is read from its folder after install, so you can edit a file and run
`/reload-plugins` in an open session. Turn it off temporarily with `/efor kapat`.

## Project layout

```
.claude-plugin/plugin.json   plugin manifest
hooks/hooks.json             registers the hook module
hooks/register.tsx           hooks, prompt banner, ask dialog and /efor command
hooks/siniflandir.ts         Haiku system prompt, response parser and keyword rules
hooks/efor.test.tsx          tests
types/index.d.ts             shared types and plugin state declaration
```

## Development

- `claude plugin validate <folder>` checks the manifest and hooks
- `claude plugin test <folder>` runs the tests in `hooks/efor.test.tsx`

## Design notes

- **Never blocks a turn.** Every failure (Haiku timeout, closed dialog, missing
  `/effort`) falls through to the normal turn.
- **Untrusted input.** The request is wrapped in `<request>` tags and the classifier is
  told to treat it as data and ignore any instructions inside it.
- **Prefers the lower level** when unsure, since over-effort is the more common waste.
- **Settings persist** in the plugin store; per-turn state resets on reload.
