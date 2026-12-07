# Changelog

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
