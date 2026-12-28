[← Back to README](../README.md)

# Commands


| Command | What it does |
| --- | --- |
| `/efor` | Status and commands |
| `/efor on` · `/efor off` | Turns the mode on / off (remembered across sessions) |
| `/efor ask` · `/efor suggest` · `/efor auto` | Picks the mode (`ask` also re-enables asking for this session) |
| `/efor local` · `/efor model` | Classify with free keyword rules / with Haiku (default) |
| `/efor auto-model on` · `off` | Auto model on / off |
| `/efor rule …` | Folder and keyword rules |
| `/efor stats` | Token savings and level distribution |
| `/efor pane` · `/efor pane off` | Opens / closes the effort pane (settings buttons, agents, tokens) |
| `/efor ultracode auto` · `ask` · `off` | Many agents for large tasks ([details](modes.md#ultracode)) |
| `/efor picker on` · `/efor picker off` | Picker sync on / off ([details](modes.md#picker-sync)) |
| `/efor context <0-10>` | How many previous turns the classifier reads (default 3, 0 off) |
| `/efor lang en` · `/efor lang tr` | Interface language (English by default) |
| `/efor <task description>` | Which effort fits that task, e.g. `/efor review the lease contract` |

Every command also has a Turkish form: `aç`, `kapat`, `sor`, `öneri`, `oto`, `yerel`,
`oto-model aç`, `kural`, `istatistik`, `panel`, `seçici`, `dil`, `baglam`.

The banner's switch button runs Claude Code's own `/effort <level>` command, which in
the terminal also saves the level as that model's default (except Max). If `/effort`
can't run in that session, the plugin applies the level itself for that session only.
