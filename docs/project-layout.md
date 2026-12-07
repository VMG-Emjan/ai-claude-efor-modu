[← Back to README](../README.md)

# Project layout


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
