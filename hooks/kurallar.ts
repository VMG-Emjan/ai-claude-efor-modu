import type { Seviye } from '../types'
import { SEVIYELER, SIRA, sade, seviyeMi } from './siniflandir'

/**
 * Kullanıcının tanımladığı kural: bir klasörde ya da bir kelime geçen isteklerde
 * eforun alt (`min`) ya da üst (`max`) sınırı.
 */
export type Kural = {
  id: number
  tur: 'klasor' | 'kelime'
  /** Sade (küçük harf, Türkçe karakter sadeleştirilmiş) aranan metin. */
  desen: string
  /** Kişinin yazdığı hâliyle, listede göstermek için. */
  yazilan: string
  sinir: 'min' | 'max'
  seviye: Seviye
}

export const KURAL_SINIRI = 30

const SEVIYE_ADI: Record<string, Seviye> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  extra: 'xhigh',
  xhigh: 'xhigh',
  max: 'max',
}

const kuralMi = (k: unknown): k is Kural => {
  if (!k || typeof k !== 'object') return false
  const o = k as Record<string, unknown>
  return (
    typeof o.id === 'number' &&
    (o.tur === 'klasor' || o.tur === 'kelime') &&
    typeof o.desen === 'string' &&
    o.desen.length > 0 &&
    typeof o.yazilan === 'string' &&
    (o.sinir === 'min' || o.sinir === 'max') &&
    seviyeMi(o.seviye)
  )
}

/** Depodan okunan değeri doğrular; bozuk kayıtları atar. */
export const kurallariOku = (x: unknown): Kural[] => (Array.isArray(x) ? x.filter(kuralMi) : [])

/**
 * `/efor kural ekle <klasör|kelime> <metin> <min|max> <seviye>` satırının
 * `ekle`den sonrasını çözer. Metin tırnak içinde boşluk taşıyabilir. Türkçe ve
 * İngilizce sözcükler kabul edilir: klasor/folder, kelime/word, min/en-az, max/en-fazla.
 */
export const kuralCoz = (
  arg: string,
  id: number,
): { kural: Kural } | { hata: 'bicim' | 'seviye' } => {
  const m = arg.trim().match(/^(\S+)\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s+(.+?)\s+(\S+)$/)
  if (!m) return { hata: 'bicim' }
  const tur = sade(m[1] ?? '')
  const yazilan = (m[2] ?? m[3] ?? m[4] ?? '').trim()
  const sinirYazi = sade(m[5] ?? '').replace(/[-_]/g, ' ')
  const seviye = SEVIYE_ADI[sade(m[6] ?? '')]
  const turu = ['klasor', 'folder', 'dizin'].includes(tur)
    ? 'klasor'
    : ['kelime', 'word', 'keyword', 'baglam', 'context'].includes(tur)
      ? 'kelime'
      : undefined
  const sinir = ['min', 'en az', 'at least', 'minimum'].includes(sinirYazi)
    ? 'min'
    : ['max', 'en fazla', 'at most', 'maximum'].includes(sinirYazi)
      ? 'max'
      : undefined
  if (!turu || !sinir || !yazilan) return { hata: 'bicim' }
  if (!seviye) return { hata: 'seviye' }
  return { kural: { id, tur: turu, desen: sade(yazilan), yazilan, sinir, seviye } }
}

/**
 * Uyan kuralları uygular: önce `max` (düşürme), sonra `min` (yükseltme).
 * Bir `max` ile bir `min` çelişirse `min` kazanır: hata affetmeyen tarafta kalmak güvenlidir.
 */
export const kurallariUygula = (
  seviye: Seviye,
  kurallar: readonly Kural[],
  cwd: string,
  metin: string,
): { seviye: Seviye; kural?: Kural } => {
  const klasor = sade(cwd.replace(/\\/g, '/'))
  const istek = sade(metin)
  const uyan = kurallar.filter(k =>
    k.tur === 'klasor' ? klasor.includes(k.desen) : istek.includes(k.desen),
  )
  let sonuc = seviye
  let etkili: Kural | undefined
  for (const k of uyan.filter(k => k.sinir === 'max')) {
    if (SIRA[sonuc] > SIRA[k.seviye]) {
      sonuc = k.seviye
      etkili = k
    }
  }
  for (const k of uyan.filter(k => k.sinir === 'min')) {
    if (SIRA[sonuc] < SIRA[k.seviye]) {
      sonuc = k.seviye
      etkili = k
    }
  }
  return etkili ? { seviye: sonuc, kural: etkili } : { seviye: sonuc }
}

export const seviyeListesi = (): string =>
  SEVIYELER.map(s => (s === 'xhigh' ? 'extra' : s)).join(', ')
