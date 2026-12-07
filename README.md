# Efor Modu

> 🇹🇷 **Türkçe sürüm:** Bu projenin Türkçe belgeli hâli [Releases → Türkçe sürüm](https://github.com/VMG-Emjan/ai-claude-efor-modu/releases/tag/v0.3.0-tr) altında. *(A Turkish-language edition is available under Releases.)*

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

After each turn the status line reports the outcome, for example
`⚡ Low saved ~3.6k tokens (Max would be ~4.0k)` or
`⚡ Medium fit · 2.1k tokens; High would be ~3.6k`.

The interface is English by default; `/efor lang tr` switches it to Turkish. The
classifier understands requests in both languages.

## How it decides

The classifier does not guess a level directly. It **measures the task on five
dimensions**, and a fixed rule turns the scores into a level, so the same task always
gets the same answer:

| Dimension | Scale |
| --- | --- |
| risk | 0 harmless · 1 small cost of a mistake · 2 money, legal, security, exact data · 3 irreversible or production |
| scope | 0 one small thing · 1 one normal task · 2 several connected parts · 3 a whole app, system or codebase |
| verify | 0 no checking · 1 normal care · 2 end-to-end check, audit, root cause |
| duration | 0 minutes · 1 up to an hour · 2 hours unattended |
| ambiguity | 0 clear · 1 some interpretation · 2 open design decisions |

| Level | Rule (first match wins) |
| --- | --- |
| Extra | scope 3 **and** (duration 2 **or** risk ≥ 2) |
| Max | as Extra, **and** the user explicitly wants the best one-shot result regardless of cost |
| High | risk ≥ 2, **or** verify 2, **or** scope ≥ 2 with ambiguity ≥ 1 |
| Low | scope 0, risk 0, verify 0 |
| Medium | everything else (the recommended default) |

The scores come from a small Haiku call (low effort, a few hundred tokens) that runs in
the background. If Haiku doesn't answer, free local keyword rules produce the same
dimensions instantly. Keywords match at word start, so `tax` matches *taxes* but not
*taxi*, and `auth` no longer matches *author*.

It also reads **the last few turns of the conversation** (3 by default: your last 3
messages and Claude's last 3 replies, each cut to its last 600 characters), so a short
follow-up like "yes, do it" is rated by the work it starts, and a repeated request is
recognised. `/efor context <0-10>` sets how many turns it reads; `0` turns context off.
More context costs a few hundred extra Haiku input tokens per request and adds no
noticeable delay. Slash commands, background notifications and empty prompts are
ignored.

### Retries

When you ask again for something that did not work ("still broken", "same error",
"hâlâ olmadı", or a request very close to one of your recent messages), the task is
treated as a **retry**: it needs root-cause work, not the same quick answer. Each retry
raises the effort one level above the task lock, at least High and at most Extra. Haiku
flags retries too (`retry` in its answer); the keyword check works even without Haiku.

### Task lock

Haiku also says whether a request starts **new work** or **continues** the current
task. While a task continues, its effort never drops: "also fix this line" in the
middle of a High task stays on High (it can still go up). A new task releases the lock.
Plain approvals such as "yes" or "continue" skip the Haiku call entirely and stay on
the lock's level.

### Rules

Pin effort for a folder or for requests that mention a word:

```
/efor rule add folder "Tekla MCP" at-least high
/efor rule add word contract at-least high
/efor rule add folder Catalog at-most medium
/efor rule list · /efor rule remove <no>
```

A folder rule matches the session's working folder, a word rule the request text.
When an at-least and an at-most rule disagree, at-least wins (the safer side).
Turkish forms also work: `/efor kural ekle klasör "Tekla MCP" en-az high`.

## Modes

| Mode | Behaviour |
| --- | --- |
| **ask** (default) | If the effort doesn't fit, it asks *before* the turn starts: "Use Low (recommended) / Keep Max / Don't ask again this session". The choice applies to that turn; the third option switches to banners for the rest of the session |
| **suggest** | Never asks; only shows the suggestion banner above the prompt |
| **auto** | Applies the recommended effort to each turn by itself. Never touches your saved effort setting and picks at most Extra instead of Max |

## Model suggestions and auto model

The banner can also say *"Sonnet is enough for this task"* or *"This task needs a
stronger model: Opus"*, with a button that runs `/model`. With
`/efor auto-model on` the plugin picks the model per turn. Because a wrong model is
worse than a wasted token, auto model is off by default and follows strict rules:

1. **Upgrades are always allowed.** Risk ≥ 2 or level ≥ High moves to Opus.
2. **Downgrades need all of these:** Haiku (not the keyword fallback) classified the
   request; both Haiku and the keyword rules say it starts a **new** task; the running
   task's lock is below High; risk, verify, ambiguity and duration are all 0 with
   scope ≤ 1; and you did not ask for the best result regardless of cost. The same
   rules gate the downgrade *suggestion*, so the banner does not nag on every task.
3. **Never below Sonnet.** Haiku is only ever suggested; you decide.
4. **Never mid-task.** The model chosen for a task stays until a new task begins, which
   also keeps the prompt cache warm. If a follow-up turns risky, the stronger model
   wins; if you switch the model yourself mid-task, your choice is kept.
5. **Unknown model families and subagents are never touched.**

## Effort pane

`/efor pane` opens a side pane (it reopens in later sessions; `/efor pane off` closes it):

- **Main chat** — current effort, model and the task lock
- **Agents** — every subagent of the session with its type, effort, model, output
  tokens and status (running, done, failed, stopped), plus the effort its task
  suggests when it differs
- **Tokens** — a bar chart of recent turns, *estimated without effort mode* (grey) next
  to *actual* (orange), with the session total; the terminal gets a text chart

`/efor stats` prints the same numbers in the chat, with totals across sessions.

Savings are **estimates**: output (including thinking) tokens are scaled by rough
per-level multipliers (Low 0.45 · Medium 1 · High 1.7 · Extra 2.5 · Max 4). Input
tokens are not counted, since effort does not change them.

## Commands

| Command | What it does |
| --- | --- |
| `/efor` | Status and commands |
| `/efor on` · `/efor off` | Turns the mode on / off (remembered across sessions) |
| `/efor ask` · `/efor suggest` · `/efor auto` | Picks the mode (`ask` also re-enables asking for this session) |
| `/efor local` · `/efor model` | Classify with free keyword rules / with Haiku (default) |
| `/efor auto-model on` · `off` | Auto model on / off |
| `/efor rule …` | Folder and keyword rules |
| `/efor stats` | Token savings and level distribution |
| `/efor pane` · `/efor pane off` | Opens / closes the effort pane |
| `/efor context <0-10>` | How many previous turns the classifier reads (default 3, 0 off) |
| `/efor lang en` · `/efor lang tr` | Interface language (English by default) |
| `/efor <task description>` | Which effort fits that task, e.g. `/efor review the lease contract` |

Every command also has a Turkish form: `aç`, `kapat`, `sor`, `öneri`, `oto`, `yerel`,
`oto-model aç`, `kural`, `istatistik`, `panel`, `dil`, `baglam`.

The banner's switch button runs Claude Code's own `/effort <level>` command, which in
the terminal also saves the level as that model's default (except Max). If `/effort`
can't run in that session, the plugin applies the level itself for that session only.

## Install

```
/plugin install efor-modu --marketplace VMG-Emjan/ai-claude-efor-modu
```

Or clone it and try it without installing:

```
git clone https://github.com/VMG-Emjan/ai-claude-efor-modu.git efor-modu
claude --plugin-dir efor-modu
```

The plugin is read from its folder, so you can edit a file and run `/reload-plugins` in
an open session. Turn it off temporarily with `/efor off`.

## Project layout

```
.claude-plugin/plugin.json      plugin manifest
.claude-plugin/marketplace.json one-line install from this repository
hooks/hooks.json                registers the hook module
hooks/register.tsx              hooks: classification flow, ask dialog, banner, /efor command
hooks/durum.ts                  settings, rule and pane commands
hooks/siniflandir.ts            dimensions, the level rule, Haiku prompt, keyword rules
hooks/kurallar.ts               folder and keyword rules
hooks/model.ts                  model suggestion and the auto-model safety rules
hooks/istatistik.ts             token estimates, SVG and text charts
hooks/metin.ts                  Turkish and English interface text
hooks/panel.tsx                 the effort pane
hooks/*.test.tsx                tests
types/index.d.ts                shared types and plugin state declaration
```

## Development

- `claude plugin validate .` checks the manifest, hooks and types
- `claude plugin test .` runs the tests

## Design notes

- **Never blocks a turn.** Every failure (Haiku timeout, closed dialog, missing
  `/effort`, a pane that can't open) falls through to the normal turn. In ask and auto
  mode the turn waits at most 6 seconds for the classification.
- **Untrusted input.** The request is wrapped in `<request>` tags and the classifier is
  told to treat it as data and ignore any instructions inside it.
- **Prefers the lower score** when unsure, since over-effort is the more common waste.
- **State.** Settings, rules and lifetime totals persist in the plugin store; the
  task lock, "don't ask again", agents and session stats live in session state, which
  survives a plugin reload but not the session. Each session runs in its own process,
  so sessions never share pending classifications.

See [CHANGELOG.md](CHANGELOG.md) for what changed.

## License

[MIT](LICENSE)
