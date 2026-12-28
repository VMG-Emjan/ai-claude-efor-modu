# Changelog

## 0.7.1

- **You can see ultracode while it runs.** A card above the prompt and a short label next to the
  model and effort pickers ("Ultracode 3/8": 3 of the 8 agents started so far are done). They
  stay until the work really ends, also when you send another message.
- **Button for the app's own Ultracode setting.** The pane opens the app's effort menu, where you
  can turn ultracode on for the whole chat. The plugin never turns it on.
- When that setting is on, effort stays at High or above and the plugin leaves the picker alone,
  because writing a level there can turn the setting off.

## 0.7.0

- **Clearer ultracode question.** It now says that Yes covers only this task and does not change
  the app's own Ultracode setting, which is for the whole chat.
- **See if ultracode really started.** The pane and the line above the prompt show whether it was
  requested, started, could not start, or was not used by Claude.
- Fixed: agents of a workflow stayed "running" in the pane after they finished.
- **Permission mode button in the pane.** It opens the desktop app's own mode menu; you pick
  the mode there. The plugin never changes the permission mode. On Windows it presses the
  app's shortcut (Ctrl+Shift+M), only while Claude is the window in front; elsewhere, or if
  that fails, it tells you the shortcut.

## 0.6.0

- **Ultracode: Auto, Ask, Off.** For a large task that splits into independent parts, the
  plugin can request ultracode (many agents through the Workflow tool) for that one task.
  Ask is the default: it asks before the task starts. Set it in the pane or with
  `/efor ultracode auto|ask|off`.
- When a task runs with ultracode, or you type the word yourself, effort stays at High or
  above.

## 0.5.0

- **Settings in the pane.** `/efor pane` (or the Settings button above the prompt) now has
  buttons for effort mode on/off, the mode (Auto, Ask, Suggest), picker sync and language.
- **New pane layout.** Cards for the effort level, settings, tokens and agents, with buttons
  on the right and a short line that says what the chosen mode does.
- **Picker sync.** In auto mode the desktop app's own effort picker can follow the level the
  plugin picks. It only happens if you allowed the app's tool
  `mcp__ccd_session_mgmt__set_session_effort` in your permission rules; the plugin checks
  first and never calls it otherwise. `/efor picker off` turns it off. Your own level is remembered
  and comes back when you leave auto mode.
- In auto mode the status line at the bottom stays empty, so it no longer squeezes the model
  and effort pickers; the line above the prompt says the same.
- **Auto mode shows only the level in use** ("This message runs on Medium"), also when it
  equals your own setting. It no longer compares it with your setting, and the token line
  after each turn is gone in auto mode (`/efor stats` still has the numbers).
- `/efor` and the pane show the effort the last turn really ran on.

## 0.4.0

- **Auto mode is now the default.** A new install applies the recommended effort to each
  turn without `/efor auto`. A mode you picked before (`ask`, `suggest`) is kept.
- While auto mode is on, a line above the prompt always says so. Before, nothing showed
  when the effort already fit, so the mode looked off in a new session.
- **Small tasks run on Low.** One small thing whose mistake costs little (a button colour,
  a rename, a commit) is now Low; before, any risk above zero made it Medium.
- **Fewer false retries.** When Haiku has read the previous messages, its answer decides.
  The keywords only speak when it could not, and only match clear complaints: "apply it
  the same way to the other page" no longer raises the effort.
- **Your rules have the last word.** An `at-most` rule now also limits the task lock and
  retries.
- **Better keyword fallback.** A short message is no longer assumed to be a small task,
  "go live" and "delete the customer records" are High, and a colour change on an invoice
  screen is Low.
- If Haiku does not answer within 6 seconds, the turn uses the keyword rules; before, it
  kept your current effort.

## 0.3.0

- **Conversation context setting:** the classifier reads the last N turns (your
  messages and Claude's replies, each cut to 600 characters). Default 3;
  `/efor context <0-10>` changes it, `0` turns it off. Before, only Claude's last
  reply was read.
- **Retry detection:** asking again for something that did not work ("still broken",
  "hâlâ olmadı", or a request close to a recent one) raises the effort one level above
  the task lock each time, at least High and at most Extra. Haiku also reports `retry`.
- Turkish circumflex letters (â, î, û) are normalised, so "hâlâ" matches like "hala".

## 0.2.1

- The interface is now English by default; `/efor lang tr` switches to Turkish.
- MIT license.

## 0.2.0

### Added

- **"Don't ask again this session"** as a third option in the ask dialog; the rest of
  the session falls back to banners. `/efor ask` turns asking back on.
- **Task lock.** The classifier now tells new work from a continuation. While a task
  continues, its effort never drops (it can still rise). Plain approvals ("yes",
  "continue") skip the Haiku call and stay on the lock's level.
- **Dimension-based classifier.** Haiku scores risk, scope, verification, duration and
  ambiguity; a fixed rule turns the scores into a level. The keyword fallback produces
  the same dimensions. The old `{"level": …}` answer is still accepted.
- **Folder and keyword rules:** `/efor rule add folder "<name>" at-least high`,
  `/efor rule add word <word> at-most medium`, `/efor rule list`, `/efor rule remove <no>`.
- **Token savings.** After each turn the status line says what the turn spent and what
  the other level would have cost (estimate). `/efor stats` shows session and lifetime
  totals with a text chart.
- **Effort pane** (`/efor pane`): main chat effort and model, task lock, every subagent
  with its effort, model, tokens and status, and an SVG chart of recent turns.
- **Model suggestions** in the banner, with a button that runs `/model`.
- **Auto model** (`/efor auto-model on`, off by default) with strict safety rules: always
  upgrades for risky work; downgrades only for new, risk-free tasks Haiku is sure about;
  never below Sonnet; never mid-task; never touches subagents or unknown model families.
- **English interface**, now the default; `/efor lang tr` switches to Turkish. Every
  command has an English and a Turkish form.
- One-line install from this repository (`.claude-plugin/marketplace.json`).
- New tests for all of the above.

### Changed

- Keyword rules match at word start (`tax` no longer matches *taxi*, `auth` no longer
  matches *author*).
- The code is split into modules: `kurallar.ts`, `model.ts`, `istatistik.ts`,
  `metin.ts`, `panel.tsx`.

### Fixed

- A classification that finishes after the turn started no longer leaves the task lock
  unset in suggest mode.
- Background work no longer leaves unhandled rejections after a session or plugin reload.

## 0.1.0

- First release: Haiku or keyword classification, ask / suggest / auto modes, banner
  with `/effort` switch, `/efor` command.
