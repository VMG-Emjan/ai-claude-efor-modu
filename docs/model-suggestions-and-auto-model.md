[← Back to README](../README.md)

# Model suggestions and auto model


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
