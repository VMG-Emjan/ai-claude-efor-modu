import type { Dil, Istatistik, Seviye, TurKaydi } from '../types'
import { SEVIYELER } from './siniflandir'

/**
 * Eforun çıktı (düşünme dahil) token'ına kaba etkisi, Medium = 1. Gözlemlere dayalı
 * tahmindir, ölçüm değildir: Max'ın yaklaşık 4 kat harcadığı bilinir, aradakiler
 * buna göre dağıtıldı. Girdi token'ı eforla değişmediği için hesaba katılmaz.
 */
export const CARPAN: Record<Seviye, number> = { low: 0.45, medium: 1, high: 1.7, xhigh: 2.5, max: 4 }

export const SON_TUR_SINIRI = 24

export const bosIstatistik = (): Istatistik => ({
  turSayisi: 0,
  cikti: 0,
  tasarruf: 0,
  oneriler: 0,
  kabul: 0,
  haikuCagrisi: 0,
  dagilim: { low: 0, medium: 0, high: 0, xhigh: 0, max: 0 },
  son: [],
})

/** `kullanilan` eforla `cikti` token harcayan tur, `hedef` eforla yaklaşık ne harcardı. */
export const tahmin = (hedef: Seviye, kullanilan: Seviye, cikti: number): number =>
  Math.round((cikti * CARPAN[hedef]) / CARPAN[kullanilan])

/** Artı: efor modu sayesinde kazanılan; eksi: yükseltmenin fazladan harcadığı. */
export const fark = (baz: Seviye, kullanilan: Seviye, cikti: number): number =>
  tahmin(baz, kullanilan, cikti) - cikti

export const turKaydi = (baz: Seviye, kullanilan: Seviye, cikti: number): TurKaydi => ({
  kullanilan,
  baz,
  cikti,
  fark: fark(baz, kullanilan, cikti),
})

/** Yeni bir tur kaydıyla yeni bir istatistik döner (eskisine dokunmaz). */
export const turEkle = (ist: Istatistik, k: TurKaydi): Istatistik => ({
  ...ist,
  turSayisi: ist.turSayisi + 1,
  cikti: ist.cikti + k.cikti,
  tasarruf: ist.tasarruf + k.fark,
  dagilim: { ...ist.dagilim, [k.kullanilan]: ist.dagilim[k.kullanilan] + 1 },
  son: [...ist.son, k].slice(-SON_TUR_SINIRI),
})

export const kisa = (n: number): string => {
  const a = Math.abs(n)
  const isaret = n < 0 ? '-' : ''
  if (a >= 1_000_000) return `${isaret}${(a / 1_000_000).toFixed(1)}M`
  if (a >= 1000) return `${isaret}${(a / 1000).toFixed(1)}k`
  return `${isaret}${a}`
}

const ADI: Record<Seviye, string> = { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra', max: 'Max' }

const kacis = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const RENK = { harcanan: '#d97757', baz: '#8a8f98', yazi: '#8a8f98', kazanc: '#3fa66b', fazla: '#d0544a' }

/**
 * Son turların çubuk grafiği (masaüstü): her turda iki çubuk, efor modu olmadan
 * tahmini harcama (gri) ve gerçek harcama (turuncu).
 */
export const svgGrafik = (ist: Istatistik, dil: Dil): string => {
  const turlar = ist.son.slice(-12)
  const G = 340
  const Y = 170
  const alt = 128
  const ust = 22
  const enBuyuk = Math.max(1, ...turlar.map(t => Math.max(t.cikti, t.cikti + t.fark)))
  const aralik = turlar.length ? (G - 20) / turlar.length : 0
  const cubuk = Math.max(3, Math.min(12, aralik / 3))
  const yukseklik = (n: number) => Math.max(1, ((alt - ust) * n) / enBuyuk)
  const cubuklar = turlar
    .map((t, i) => {
      const x = 14 + i * aralik
      const bazH = yukseklik(t.cikti + t.fark)
      const gercekH = yukseklik(t.cikti)
      const ipucu = kacis(
        `${ADI[t.baz]} → ${ADI[t.kullanilan]}: ${kisa(t.cikti)} (${dil === 'en' ? 'est. without' : 'tahmini modsuz'} ${kisa(t.cikti + t.fark)})`,
      )
      return (
        `<g><title>${ipucu}</title>` +
        `<rect x="${x.toFixed(1)}" y="${(alt - bazH).toFixed(1)}" width="${cubuk.toFixed(1)}" height="${bazH.toFixed(1)}" rx="1.5" fill="${RENK.baz}" opacity="0.55"/>` +
        `<rect x="${(x + cubuk + 1).toFixed(1)}" y="${(alt - gercekH).toFixed(1)}" width="${cubuk.toFixed(1)}" height="${gercekH.toFixed(1)}" rx="1.5" fill="${RENK.harcanan}"/>` +
        `</g>`
      )
    })
    .join('')
  const toplamRenk = ist.tasarruf >= 0 ? RENK.kazanc : RENK.fazla
  const baslik =
    dil === 'en'
      ? `${ist.tasarruf >= 0 ? 'Saved' : 'Extra'} ~${kisa(Math.abs(ist.tasarruf))} output tokens (est.)`
      : `Tahmini ${ist.tasarruf >= 0 ? 'kazanç' : 'fazladan harcama'}: ~${kisa(Math.abs(ist.tasarruf))} çıktı token'ı`
  const [bazYazi, gercekYazi] =
    dil === 'en'
      ? ['without effort mode (est.)', 'actual']
      : ['efor modu olmasa (tahmini)', 'gerçek']
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${G} ${Y}" width="${G}" height="${Y}" font-family="system-ui, sans-serif">` +
    `<text x="14" y="14" font-size="12" font-weight="600" fill="${toplamRenk}">${kacis(baslik)}</text>` +
    `<line x1="10" y1="${alt + 0.5}" x2="${G - 6}" y2="${alt + 0.5}" stroke="${RENK.yazi}" stroke-opacity="0.4"/>` +
    cubuklar +
    `<rect x="14" y="${alt + 16}" width="9" height="9" rx="1.5" fill="${RENK.baz}" opacity="0.55"/>` +
    `<text x="27" y="${alt + 24}" font-size="10.5" fill="${RENK.yazi}">${kacis(bazYazi)}</text>` +
    `<rect x="190" y="${alt + 16}" width="9" height="9" rx="1.5" fill="${RENK.harcanan}"/>` +
    `<text x="203" y="${alt + 24}" font-size="10.5" fill="${RENK.yazi}">${kacis(gercekYazi)}</text>` +
    `</svg>`
  )
}

/** Terminal için düz metin çubuk grafiği: her seviyede kaç tur çalıştı. */
export const metinGrafik = (ist: Istatistik, dil: Dil): string[] => {
  const enBuyuk = Math.max(1, ...SEVIYELER.map(s => ist.dagilim[s]))
  const satirlar = SEVIYELER.filter(s => ist.dagilim[s] > 0).map(s => {
    const n = ist.dagilim[s]
    const blok = '█'.repeat(Math.max(1, Math.round((n * 20) / enBuyuk)))
    return `${ADI[s].padEnd(7)}${blok} ${n}`
  })
  if (satirlar.length === 0) return [dil === 'en' ? 'No turns measured yet.' : 'Henüz ölçülen tur yok.']
  return satirlar
}
