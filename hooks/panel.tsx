import type { EngineInterface, RenderInput } from 'claude-code'

import type { AjanSatiri, Dil, Istatistik, Kilit, Seviye, UltraDurum } from '../types'
import { kisa, metinGrafik, svgGrafik } from './istatistik'
import { METIN } from './metin'
import { SEVIYELER } from './siniflandir'
import type { Ayar, Mod, UltracodeModu } from './metin'

export const PANE = 'efor'

export type PanelVerisi = {
  dil: Dil
  ayar: Ayar
  eylem: {
    acKapa: () => Promise<unknown>
    mod: (mod: Mod) => Promise<unknown>
    secici: () => Promise<unknown>
    ultracode: (u: UltracodeModu) => Promise<unknown>
    dil: () => Promise<unknown>
    izinMenusu: () => Promise<unknown>
    eforMenusu: () => Promise<unknown>
  }
  ana: { efor?: Seviye; model?: string }
  kilit?: Kilit
  ultra?: UltraDurum
  ajanlar: readonly AjanSatiri[]
  istatistik: Istatistik
}

const ISARET: Record<AjanSatiri['durum'], string> = {
  calisiyor: '●',
  bitti: '✓',
  hata: '✗',
  durdu: '■',
}

/** Panelin ağacı: çalışan seviye, ayar düğmeleri, ajanlar ve token grafiği; her biri kendi kartında. */
export function paneliCiz($: EngineInterface, e: RenderInput, v: PanelVerisi) {
  const t = METIN[v.dil]
  const tablo = $.ui.resolve(e) as Record<string, any>
  const { Box, Text, Button } = tablo
  const terminal = e.surface === 'terminal'
  // Terminal SVG çizmez: orada düz metin çubukları kullanılır.
  const Svg = terminal ? undefined : (tablo.Svg as any)
  const satirSiniri = Math.max(3, ((e as { viewport?: { rows?: number } }).viewport?.rows ?? 30) - 24)
  const ajanlar = [...v.ajanlar].reverse().slice(0, satirSiniri)
  const sira = v.ana.efor ? SEVIYELER.indexOf(v.ana.efor) : -1

  const kart = (icerik: unknown) => (
    <Box flexDirection="column" gap="sm" borderStyle="round" borderColor="promptBorder" paddingX="md" paddingY="sm">
      {icerik}
    </Box>
  )
  // Solda ad ve kısa açıklama, sağda düğmeler; dar panelde düğmeler alta iner.
  const ayarSatiri = (ad: string, aciklama: string | undefined, dugmeler: unknown) => (
    <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" columnGap="md" rowGap="xs">
      <Box flexDirection="column">
        <Text weight="medium">{ad}</Text>
        {aciklama ? (
          <Text dimColor size="footnote">
            {aciklama}
          </Text>
        ) : null}
      </Box>
      <Box flexDirection="row" gap="xs">
        {dugmeler}
      </Box>
    </Box>
  )
  const dugme = (key: string, label: string, secili: boolean, onPress: () => Promise<unknown>) => (
    <Button key={key} label={label} variant={secili ? 'primary' : 'secondary'} onPress={onPress} />
  )
  const acKapaDugmesi = (key: string, acik: boolean, onPress: () => Promise<unknown>) =>
    dugme(key, acik ? t.ayarAcik : t.ayarKapali, acik, onPress)

  return (
    <Box flexDirection="column" gap="md">
      {kart([
        <Text dimColor size="footnote">
          {t.panelSeviye}
        </Text>,
        <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" columnGap="md">
          <Text size="title" weight="semibold">
            {v.ana.efor ? t.ad(v.ana.efor) : '—'}
          </Text>
          {v.ana.model ? <Text dimColor>{v.ana.model}</Text> : null}
        </Box>,
        terminal ? (
          <Text color="claude">{SEVIYELER.map((_, i) => (i <= sira ? '■' : '□')).join(' ')}</Text>
        ) : (
          <Box flexDirection="row" gap="xs">
            {SEVIYELER.map((s, i) => (
              <Box key={`seviye-${s}`} flexGrow={1} height={0.3} backgroundColor={i <= sira ? 'claude' : 'promptBorder'} />
            ))}
          </Box>
        ),
        v.kilit ? (
          <Text dimColor size="footnote">
            {t.panelKilit(v.kilit.seviye)}
          </Text>
        ) : null,
      ])}

      {kart([
        <Text bold>{t.ayarlar}</Text>,
        ayarSatiri(
          t.ayarEfor,
          v.ayar.acik ? undefined : t.kapaliAciklama,
          acKapaDugmesi('ayar-acik', v.ayar.acik, v.eylem.acKapa),
        ),
        ayarSatiri(
          t.ayarMod,
          v.ayar.acik ? t.modAciklama[v.ayar.mod] : undefined,
          (['oto', 'sor', 'oneri'] as const).map(mod =>
            dugme(`ayar-${mod}`, t.modAdi[mod], v.ayar.acik && v.ayar.mod === mod, () => v.eylem.mod(mod)),
          ),
        ),
        ayarSatiri(
          t.ayarUltracode,
          v.ultra ? t.ultraDurum[v.ultra] : v.ayar.acik ? t.ultraAciklama[v.ayar.ultracode] : undefined,
          (['oto', 'sor', 'kapali'] as const).map(u =>
            dugme(`ayar-ultra-${u}`, t.ultraAdi[u], v.ayar.acik && v.ayar.ultracode === u, () => v.eylem.ultracode(u)),
          ),
        ),
        // Uygulamanın menüleri yalnız masaüstündedir; başka yüzeyde bu satırlar çizilmez.
        e.surface === 'desktop'
          ? ayarSatiri(
              t.ayarUltraAnahtar,
              t.ultraAnahtarAciklama,
              dugme('ayar-efor-menu', t.izinAc, false, v.eylem.eforMenusu),
            )
          : null,
        ayarSatiri(t.ayarSecici, t.seciciAciklama, acKapaDugmesi('ayar-secici', v.ayar.secici, v.eylem.secici)),
        e.surface === 'desktop'
          ? ayarSatiri(t.ayarIzin, t.izinAciklama, dugme('ayar-izin', t.izinAc, false, v.eylem.izinMenusu))
          : null,
        ayarSatiri(
          t.ayarDil,
          undefined,
          dugme('ayar-dil', v.dil === 'tr' ? 'Türkçe' : 'English', false, v.eylem.dil),
        ),
      ])}

      {kart([
        <Text bold>{t.panelTasarruf}</Text>,
        Svg && v.istatistik.son.length > 0 ? (
          <Svg
            source={svgGrafik(v.istatistik, v.dil)}
            alt={t.panelGrafikAlt}
            width={340}
            height={170}
            isInteractive
          />
        ) : (
          <Box flexDirection="column">
            {metinGrafik(v.istatistik, v.dil).map(s => (
              <Text key={s} dimColor={v.istatistik.turSayisi === 0}>
                {s}
              </Text>
            ))}
          </Box>
        ),
        v.istatistik.turSayisi > 0 ? (
          <Text dimColor size="footnote">
            {t.panelOzet(v.istatistik.turSayisi, kisa(v.istatistik.cikti))}
          </Text>
        ) : null,
      ])}

      {kart([
        <Text bold>{t.panelAjanlar}</Text>,
        ajanlar.length === 0 ? <Text dimColor>{t.panelAjanYok}</Text> : null,
        ...ajanlar.map(a => (
          <Box key={a.id} flexDirection="column">
            <Text>
              <Text color={a.durum === 'calisiyor' ? 'claude' : a.durum === 'hata' ? 'error' : undefined}>
                {ISARET[a.durum]}{' '}
              </Text>
              <Text bold={a.durum === 'calisiyor'}>{a.ad}</Text>
              <Text dimColor> · {a.tur}</Text>
            </Text>
            <Text dimColor size="footnote">
              {a.efor ? t.ad(a.efor) : '—'}
              {a.model ? ` · ${a.model}` : ''}
              {a.cikti > 0 ? ` · ${kisa(a.cikti)} token` : ''}
              {` · ${t.durumAdi[a.durum]}`}
              {a.oneri && a.efor && a.oneri !== a.efor ? ` · ${t.panelOneri(a.oneri)}` : ''}
            </Text>
          </Box>
        )),
      ])}
    </Box>
  )
}
