import type { EngineInterface } from 'claude-code'

import type { Dil, Istatistik } from '../types'
import { metinGrafik } from './istatistik'
import { KURAL_SINIRI, kuralCoz, kurallariOku, seviyeListesi } from './kurallar'
import type { Kural } from './kurallar'
import { METIN, kuralSatiri } from './metin'
import type { Ayar } from './metin'
import { PANE } from './panel'
import { sade } from './siniflandir'

export const STORE_TOPLAM = 'toplam'
/** Sınıflandırmaya bağlam olarak giden önceki tur sayısı (her turda bir kullanıcı, bir Claude mesajı). */
export const BAGLAM_VARSAYILAN = 3
export const BAGLAM_SINIRI = 10

// ---------------------------------------------------------------- ayarlar

/** Kalıcı ayarlar ($.store, oturumlar arası). Varsayılan: açık, oto mod, Haiku, İngilizce arayüz, 3 tur bağlam. */
export async function ayarOku($: EngineInterface): Promise<Ayar> {
  const [acik, mod, yontem, dil, modelOto, panel, baglam, secici, ultracode] = await Promise.all(
    ['acik', 'mod', 'yontem', 'dil', 'modelOto', 'panel', 'baglam', 'secici', 'ultracode'].map(k => $.store.get(k)),
  )
  return {
    acik: acik !== false,
    mod: mod === 'sor' ? 'sor' : mod === 'oneri' ? 'oneri' : 'oto',
    yontem: yontem === 'yerel' ? 'yerel' : 'model',
    dil: dil === 'tr' ? 'tr' : 'en',
    modelOto: modelOto === true,
    panel: panel === true,
    secici: secici !== false,
    ultracode: ultracode === 'oto' ? 'oto' : ultracode === 'kapali' ? 'kapali' : 'sor',
    baglam:
      typeof baglam === 'number' && Number.isInteger(baglam) && baglam >= 0 && baglam <= BAGLAM_SINIRI
        ? baglam
        : BAGLAM_VARSAYILAN,
  }
}

/**
 * Alttaki durum satırının başlangıç yazısı. Oto modda boştur: istem kutusunun üstündeki satır aynı
 * bilgiyi verir, alttaki dar yer model ve efor seçicisine kalır.
 */
export const durumBasligi = (a: Ayar): string | undefined =>
  a.acik && a.mod !== 'oto' ? METIN[a.dil].baslik(a) : undefined

export async function ayarYaz($: EngineInterface, ayar: Ayar, yeni: Partial<Ayar>): Promise<Ayar> {
  const a = { ...ayar, ...yeni }
  await Promise.all(Object.entries(yeni).map(([k, v]) => $.store.set(k, v)))
  $.ui.status(durumBasligi(a))
  // Ayarlar $.store'dadır; şerit ve panel yeni değeri ancak yeniden çizilince gösterir.
  $.ui.invalidate('ui.render')
  return a
}

export async function kurallariGetir($: EngineInterface): Promise<Kural[]> {
  return kurallariOku(await $.store.get('kurallar'))
}

export async function calismaKlasoru($: EngineInterface): Promise<string> {
  try {
    return await $.session.cwd()
  } catch {
    return ''
  }
}

export const panelBasligi = (dil: Dil) => (dil === 'en' ? 'Effort' : 'Efor')

export async function kuralKomutu($: EngineInterface, arg: string, dil: Dil): Promise<string> {
  const m = METIN[dil]
  const parca = arg.trim().split(/\s+/)
  const alt = sade(parca[1] ?? '')
  const kurallar = await kurallariGetir($)
  const liste = () =>
    kurallar.length
      ? [m.kuralListeBasligi, ...kurallar.map(k => kuralSatiri(dil, k))].join('\n')
      : m.kuralYok

  if (alt === '' || alt === 'yardim' || alt === 'help') return `${m.kuralYardim}\n\n${liste()}`
  if (alt === 'liste' || alt === 'list') return liste()
  if (['sil', 'remove', 'delete', 'kaldir'].includes(alt)) {
    const id = Number(parca[2])
    if (!kurallar.some(k => k.id === id)) return m.kuralBulunamadi(parca[2] ?? '')
    await $.store.set('kurallar', kurallar.filter(k => k.id !== id))
    return m.kuralSilindi(id)
  }
  if (['ekle', 'add'].includes(alt)) {
    if (kurallar.length >= KURAL_SINIRI) return m.kuralDolu(KURAL_SINIRI)
    const geri = arg.trim().replace(/^\S+\s+\S+\s*/, '')
    const sonuc = kuralCoz(geri, Math.max(0, ...kurallar.map(k => k.id)) + 1)
    if ('hata' in sonuc) return sonuc.hata === 'seviye' ? m.kuralSeviye(seviyeListesi()) : m.kuralBicim
    await $.store.set('kurallar', [...kurallar, sonuc.kural])
    return m.kuralEklendi(sonuc.kural)
  }
  return `${m.kuralBicim}\n\n${m.kuralYardim}`
}

export async function istatistikKomutu($: EngineInterface, dil: Dil, i: Istatistik): Promise<string> {
  const toplam = ((await $.store.get(STORE_TOPLAM)) ?? {}) as { tur?: number; tasarruf?: number }
  return METIN[dil].istatistik(
    {
      tur: i.turSayisi,
      cikti: i.cikti,
      tasarruf: i.tasarruf,
      oneriler: i.oneriler,
      kabul: i.kabul,
      haiku: i.haikuCagrisi,
    },
    { tur: toplam.tur ?? 0, tasarruf: toplam.tasarruf ?? 0 },
    metinGrafik(i, dil),
  )
}

export async function panelKomutu($: EngineInterface, ayar: Ayar, kapat: boolean): Promise<string> {
  const m = METIN[ayar.dil]
  if (kapat) {
    await ayarYaz($, ayar, { panel: false })
    try {
      await $.ui.close({ id: PANE })
    } catch {
      // zaten kapalı
    }
    return m.panelKapandi
  }
  await ayarYaz($, ayar, { panel: true })
  const r = await $.ui.open({ id: PANE, title: panelBasligi(ayar.dil) })
  if (r.isPlaced) return m.panelAcildi
  const neden = (r as { reason?: string }).reason ?? ''
  return `${m.panelAcildi}\n${m.panelBekliyor(neden)}`
}
