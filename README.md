<div align="center">

<img src="docs/assets/logo.svg" alt="Efor Modu logo" width="120">

# Efor Modu

**Effort advisor plugin for Claude Code.**

Every request is measured on five dimensions and matched to an effort level, Low to Max.<br />
It tells you, asks you, or switches for you when your current setting doesn't fit.

[![Version](https://img.shields.io/badge/version-0.6.0-4493f8?style=flat-square)](.claude-plugin/plugin.json)
[![CI](https://img.shields.io/github/actions/workflow/status/VMG-Emjan/ai-claude-efor-modu/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/VMG-Emjan/ai-claude-efor-modu/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-61%20passing-2ea44f?style=flat-square)](docs/development.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757?style=flat-square)](.claude-plugin/marketplace.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-hooks-3178c6?style=flat-square&logo=typescript&logoColor=white)](hooks)

<sub>**English** · [Türkçe sürüm (Releases)](https://github.com/VMG-Emjan/ai-claude-efor-modu/releases/tag/v0.3.0-tr) · *A Turkish-language edition is available under Releases.*</sub>

<a href="#get-started"><img alt="Get started" src="https://img.shields.io/badge/Get%20started-4493F8?style=for-the-badge" height="40"></a> <a href="docs/how-it-decides.md"><img alt="How it decides" src="https://img.shields.io/badge/How%20it%20decides-24292f?style=for-the-badge" height="40"></a> <a href="docs/commands.md"><img alt="Commands" src="https://img.shields.io/badge/Commands-24292f?style=for-the-badge" height="40"></a>

<br />

<img src="docs/assets/hero.svg" alt="A request is measured by Haiku or the free local keyword rules on five dimensions; a fixed rule turns them into a level, which is asked, suggested or applied." width="1000" />

<sub>Measure the task, apply one fixed rule, then ask, suggest or switch.</sub>

<img src="docs/assets/readme/screen-classifier.jpg" alt="Terminal output of the local keyword classifier on six requests: low, medium, high, high, xhigh and one low, plus a retry raised to high." width="1000" />

<sub>Real output of the plugin's own keyword fallback (`hooks/siniflandir.ts`) run with Node on six sample requests. No API call.</sub>

</div>

## What Efor Modu does

**Effort advisor plugin for Claude Code.** Every time you send a request, it measures
what the task needs, picks the matching reasoning effort level (Low, Medium, High,
Extra, Max) and tells you, asks you, or switches for you when your current setting
doesn't fit. Optionally it does the same for the model.

Too much effort on a simple task burns tokens and overthinks; too little on an
unforgiving task skips the self-checks. Efor Modu ("effort mode" in Turkish) keeps the
two matched, keeps a task on one level while it runs, and shows what that saved.

> ⚡ Effort mode · This is a Low task — you're on Max.
> A short summary task. Lower effort finishes faster and spends fewer tokens.
> [ Switch to Low ]  [ Hide ]

In auto mode the line above the prompt shows the level the message runs on, for example
`⚡ Effort mode · auto This message runs on Medium.` The app's own effort
picker follows it only if you allow that ([picker sync](docs/modes.md#picker-sync)).

In ask and suggest mode the status line reports the outcome after each turn, for example
`⚡ Low saved ~3.6k tokens (Max would be ~4.0k)` or
`⚡ Medium fit · 2.1k tokens; High would be ~3.6k`.

The interface is English by default; `/efor lang tr` switches it to Turkish. The
classifier understands requests in both languages.

| Feature | What it does |
|---|---|
| Five-dimension classifier | risk, scope, verify, duration, ambiguity → one fixed rule → level ([details](docs/how-it-decides.md)) |
| Modes | auto (default), ask, suggest ([details](docs/modes.md)) |
| Task lock and retries | follow-ups never drop the level; retries climb to at least High ([details](docs/how-it-decides.md#task-lock)) |
| Folder and word rules | `/efor rule add folder "Tekla MCP" at-least high` ([details](docs/how-it-decides.md#rules)) |
| Model suggestions | optional auto model with strict downgrade rules ([details](docs/model-suggestions-and-auto-model.md)) |
| Ultracode | Auto, Ask or Off for large tasks that split into parts ([details](docs/modes.md#ultracode)) |
| Effort pane and stats | settings buttons, agents, tokens, estimated savings ([details](docs/effort-pane.md)) |

## Get started

```
/plugin marketplace add VMG-Emjan/ai-claude-efor-modu
/plugin install efor-modu@ai-claude-efor-modu
```

Or clone it and try it without installing:

```
git clone https://github.com/VMG-Emjan/ai-claude-efor-modu.git efor-modu
claude --plugin-dir efor-modu
```

Turn it off temporarily with `/efor off`. All commands: [Commands](docs/commands.md).

## Showcases

### Five scores, one fixed rule

<img src="docs/assets/readme/classify.svg" alt="The lease contract request scores risk 2 and verify 2, so the rule picks High." width="800" />

<img src="docs/assets/readme/screen-classifier.jpg" alt="Terminal output of the keyword classifier; the third line rates the lease contract request High." width="800" />

<sub>Real output of the keyword fallback in `hooks/siniflandir.ts`, run with Node on sample requests (no Haiku call).</sub>

### Retries climb, follow-ups hold

<img src="docs/assets/readme/retry.svg" alt="A retry such as 'still broken, same error' is raised one level above the lock, at least High, at most Extra." width="800" />

<sub>The last line of the same real output above: `"still broken, same error"` is detected as a retry and a Medium lock becomes High.</sub>

### Validated and tested on every push

<img src="docs/assets/readme/ci.svg" alt="The CI workflow runs claude plugin validate and claude plugin test on Node 22." width="800" />

<img src="docs/assets/readme/screen-ci.jpg" alt="GitHub Actions run #4 of CI for version 0.3.0: status Success, plugin job passed in 14 seconds." width="800" />

<sub>The real GitHub Actions run page of this repository (CI #4, version 0.3.0, Success).</sub>

## How it works

The hook in [`hooks/register.tsx`](hooks/register.tsx) sends each request to a small Haiku call in the background;
if Haiku does not answer, local keyword rules produce the same five dimensions instantly. `seviyeHesapla` turns them
into a level with one rule, so the same task always gets the same answer. It never blocks a turn.
Details: [How it decides](docs/how-it-decides.md) · [Design notes](docs/design-notes.md) · [Project layout](docs/project-layout.md).

## Quality

- CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs `claude plugin validate .` and `claude plugin test .` on every push; the latest run on `main` passed.
- 61 tests in `hooks/efor.test.tsx` and `hooks/v2.test.tsx` (classifier, level rule, task lock, retries, context setting, rules, model safety rules, savings, interface language); run them with `claude plugin test .`.

## Known limitations

- The keyword fallback only knows fixed phrases; a request it does not recognise is rated Medium. With Haiku answering, the request is classified by the model instead. The terminal output above was recorded with version 0.3.0; the fallback has improved since.
- Savings are estimates from per-level multipliers; input tokens are not counted.
- Auto model never goes below Sonnet and never switches mid-task.

## Documentation

| Page | Contents |
|---|---|
| [How it decides](docs/how-it-decides.md) | Dimensions, level rule, retries, task lock, rules |
| [Modes](docs/modes.md) | ask, suggest, auto |
| [Model suggestions and auto model](docs/model-suggestions-and-auto-model.md) | The five safety rules |
| [Effort pane](docs/effort-pane.md) | Main chat, agents, tokens |
| [Commands](docs/commands.md) | Every `/efor` command |
| [Install](docs/install.md) | Marketplace or plugin folder |
| [Project layout](docs/project-layout.md) | Files |
| [Development](docs/development.md) | Validate and test |
| [Design notes](docs/design-notes.md) | Never blocks, untrusted input, state |
| [License](docs/license.md) | MIT |
| [CHANGELOG](CHANGELOG.md) | What changed |
