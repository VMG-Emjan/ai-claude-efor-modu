<div align="center">

<img src="docs/assets/logo.svg" alt="Efor Modu logo" width="96">

# Efor Modu

**Claude Code picks the right effort level for every message, so you don't have to.**

[![Version](https://img.shields.io/badge/version-0.7.1-4493f8?style=flat-square)](CHANGELOG.md)
[![CI](https://img.shields.io/github/actions/workflow/status/VMG-Emjan/ai-claude-efor-modu/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/VMG-Emjan/ai-claude-efor-modu/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)

[Install](#install) · [What it does](#what-it-does) · [Settings](#settings) · [Commands](docs/commands.md) · [Changelog](CHANGELOG.md)

<img src="docs/assets/hero.svg" alt="Four requests and the level each one runs on: a button colour on Low, an Excel export on Medium, an invoice VAT bug on High, and a security audit of every module on Extra with ultracode." width="1000" />

</div>

Low effort is quick but skips checks. High effort checks its work but overthinks small
things. Efor Modu ("effort mode" in Turkish) reads each message, sets the level that fits,
and starts the work. A colour change finishes fast, and an invoice bug gets the care it needs.

## Install

```
/plugin marketplace add VMG-Emjan/ai-claude-efor-modu
/plugin install efor-modu@ai-claude-efor-modu
```

Restart Claude Code. Auto mode is on from the first message, with nothing to set up.
The interface is in English; `/efor lang tr` switches it to Turkish. Requests are
understood in both languages.

## What it does

| You write | It runs on | Why |
|---|---|---|
| "make this button blue" | Low | One small thing, a mistake costs little |
| "add an Excel export button to the customer list" | Medium | Ordinary work |
| "find out why the app sometimes closes by itself" | High | Needs the root cause |
| "VAT on the invoice is wrong, fix it" | High | Money, must be exact |
| "move the whole project to TypeScript, keep going until it is done" | Extra | Whole project, long run |

A small Haiku call scores the request on risk, scope, checking, duration and ambiguity.
One fixed rule turns the scores into a level. If Haiku does not answer, local keyword
rules decide. [How it decides](docs/how-it-decides.md)

- **It remembers the task.** "Also fix this line" stays on the level of the task it belongs to.
- **It notices failed attempts.** "Still broken, same error" moves up to at least High.
- **It asks before going big.** For a large task that splits into parts, it can offer
  [ultracode](docs/modes.md#ultracode): many agents work on it and check each other.
- **You have the last word.** A rule such as `/efor rule add folder "Billing" at-least high`
  always wins. [Rules](docs/how-it-decides.md#rules)

## Settings

Press **Settings** above the prompt, or type `/efor pane`.

<img src="docs/assets/readme/pane.svg" alt="Drawing of the settings pane: the current effort level with a five-step bar, then buttons for effort mode, mode, ultracode, ultracode for the whole chat, picker sync, permission mode and language." width="800" />

<sub>A drawing of the pane, not a screenshot. The app sets the fonts and button style.</sub>

| Setting | Choices |
|---|---|
| **Mode** | **Auto** sets the level itself · **Ask** asks when the level does not fit · **Suggest** only shows a suggestion |
| **Ultracode** | **Auto** requests it for large tasks · **Ask** asks you first (default) · **Off** never suggests it |
| **Sync the picker** | The desktop app's effort picker follows the level. It needs [a permission you add once](docs/modes.md#picker-sync) |
| **Ultracode for the whole chat** | Opens the desktop app's effort menu, where you turn on the app's own setting (the button works on Windows) |
| **Permission mode** | Opens the desktop app's own mode menu, and you pick the mode there (the button works on Windows) |

The pane also shows running agents with their levels, and token use per message.
`/efor off` turns everything off. [All commands](docs/commands.md)

## Good to know

- **A short wait.** The message waits for the score, usually one or two seconds and at most
  six. After that the local rules decide.
- **Haiku calls.** Each message makes one small Haiku call. `/efor local` uses the free
  keyword rules instead; they know fewer phrases and rate unknown requests Medium.
- **Auto stops at Extra.** It never picks Max by itself.
- **Token savings are estimates**, based on rough per-level multipliers.
- **Ultracode here covers one task.** While it runs, a card above the prompt and a label next to the pickers show it. The app's own Ultracode setting is for the whole chat and does not change.
- **Ultracode uses many more tokens.** Claude Code's own permission question and limits still apply.

## More

[Modes](docs/modes.md) ·
[Effort pane](docs/effort-pane.md) ·
[Model suggestions](docs/model-suggestions-and-auto-model.md) ·
[Design notes](docs/design-notes.md) ·
[Development](docs/development.md) ·
[Project layout](docs/project-layout.md)

Older [Turkish-language edition](https://github.com/VMG-Emjan/ai-claude-efor-modu/releases/tag/v0.3.0-tr) (0.3.0) · [MIT license](LICENSE)
