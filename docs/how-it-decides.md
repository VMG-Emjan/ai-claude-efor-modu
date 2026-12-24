[← Back to README](../README.md)

# How it decides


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
| Low | scope 0, risk ≤ 1, verify 0 |
| Medium | everything else (the recommended default) |

The scores come from a small Haiku call (low effort, a few hundred tokens) that runs in
the background. If Haiku doesn't answer, free local keyword rules produce the same
dimensions instantly; a request they don't recognise stays on Medium. Keywords match at word start, so `tax` matches *taxes* but not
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
decides this from the previous messages (`retry` in its answer); the keyword check is used
only when Haiku did not answer or context is off.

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
Rules are applied last, so an at-most rule also limits the task lock and retries.
When an at-least and an at-most rule disagree, at-least wins (the safer side).
Turkish forms also work: `/efor kural ekle klasör "Tekla MCP" en-az high`.
