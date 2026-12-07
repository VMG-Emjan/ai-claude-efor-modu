import type { EngineInterface, RenderInput } from 'claude-code'

import type { AjanSatiri, Dil, Istatistik, Kilit, Seviye } from '../types'
import { kisa, metinGrafik, svgGrafik } from './istatistik'
import { METIN } from './metin'

export const PANE = 'efor'

export type PanelVerisi = {
  dil: Dil
  ana: { efor?: Seviye; model?: string }
  kilit?: Kilit
  ajanlar: readonly AjanSatiri[]
  istatistik: Istatistik
}

const ISARET: Record<AjanSatiri['durum'], string> = {
  calisiyor: '●',
  bitti: '✓',
  hata: '✗',
  durdu: '■',
}

/** Panelin ağacı: ana sohbetin eforu, ajanlar tablosu ve token grafiği. */
export function paneliCiz($: EngineInterface, e: RenderInput, v: PanelVerisi) {
  const t = METIN[v.dil]
  const tablo = $.ui.resolve(e) as Record<string, any>
  const { Box, Text } = tablo
  // Terminal SVG çizmez: orada düz metin çubukları kullanılır.
  const Svg = e.surface === 'terminal' ? undefined : (tablo.Svg as any)
  const satirSiniri = Math.max(3, ((e as { viewport?: { rows?: number } }).viewport?.rows ?? 30) - 16)
  const ajanlar = [...v.ajanlar].reverse().slice(0, satirSiniri)

  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="column">
        <Text bold>{t.panelAna}</Text>
        <Text>
          {v.ana.efor ? t.ad(v.ana.efor) : '—'}
          {v.ana.model ? <Text dimColor> · {v.ana.model}</Text> : null}
        </Text>
        {v.kilit ? <Text dimColor>{t.panelKilit(v.kilit.seviye)}</Text> : null}
      </Box>

      <Box flexDirection="column">
        <Text bold>{t.panelAjanlar}</Text>
        {ajanlar.length === 0 ? <Text dimColor>{t.panelAjanYok}</Text> : null}
        {ajanlar.map(a => (
          <Box key={a.id} flexDirection="column">
            <Text>
              <Text color={a.durum === 'calisiyor' ? 'claude' : a.durum === 'hata' ? 'error' : undefined}>
                {ISARET[a.durum]}{' '}
              </Text>
              <Text bold={a.durum === 'calisiyor'}>{a.ad}</Text>
              <Text dimColor> · {a.tur}</Text>
            </Text>
            <Text dimColor>
              {'  '}
              {a.efor ? t.ad(a.efor) : '—'}
              {a.model ? ` · ${a.model}` : ''}
              {a.cikti > 0 ? ` · ${kisa(a.cikti)} token` : ''}
              {` · ${t.durumAdi[a.durum]}`}
              {a.oneri && a.efor && a.oneri !== a.efor ? ` · ${t.panelOneri(a.oneri)}` : ''}
            </Text>
          </Box>
        ))}
      </Box>

      <Box flexDirection="column">
        <Text bold>{t.panelTasarruf}</Text>
        {Svg && v.istatistik.son.length > 0 ? (
          <Box flexDirection="column">
            <Svg
              source={svgGrafik(v.istatistik, v.dil)}
              alt={t.panelGrafikAlt}
              width={340}
              height={170}
              isInteractive
            />
            <Text dimColor>{t.panelGrafikAlt}</Text>
          </Box>
        ) : (
          metinGrafik(v.istatistik, v.dil).map(s => <Text key={s}>{s}</Text>)
        )}
        <Text dimColor>
          {v.istatistik.turSayisi} · {kisa(v.istatistik.cikti)} token ·{' '}
          {v.istatistik.tasarruf >= 0 ? '+' : ''}
          {kisa(v.istatistik.tasarruf)}
        </Text>
      </Box>
    </Box>
  )
}
