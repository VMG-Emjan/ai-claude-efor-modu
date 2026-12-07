import type { ModelAile, Seviye } from '../types'
import { SIRA } from './siniflandir'
import type { Tavsiye } from './siniflandir'

export const GUC: Record<ModelAile, number> = { haiku: 0, sonnet: 1, opus: 2 }

/**
 * Model adından aileyi çıkarır. Tanınmayan bir model (yeni bir aile, özel bir id)
 * undefined döner ve efor modu ona hiç dokunmaz.
 */
export const aile = (model: string | undefined): ModelAile | undefined => {
  const m = (model ?? '').toLowerCase()
  if (m.includes('haiku')) return 'haiku'
  if (m.includes('sonnet')) return 'sonnet'
  if (m.includes('opus')) return 'opus'
  return undefined
}

/** İşin gerektirdiği en düşük model ailesi. */
export const gerekenModel = (t: Tavsiye): ModelAile => {
  const b = t.boyut
  if (SIRA[t.seviye] >= SIRA.high || (b !== undefined && b.risk >= 2)) return 'opus'
  if (
    t.seviye === 'low' &&
    b !== undefined &&
    b.kapsam === 0 &&
    b.risk === 0 &&
    b.dogrulama === 0 &&
    b.belirsizlik === 0
  ) {
    return 'haiku'
  }
  return 'sonnet'
}

export type ModelKarari = {
  /** Gösterilecek öneri (şerit, soru): şu anki aileden farklıysa. */
  oneri?: ModelAile
  /** Oto modelin bu işe uygulayacağı aile; yalnız güvenli durumlarda. */
  oto?: ModelAile
}

/** Düşürmeye engel olan, sınıflandırmanın dışından gelen bilgiler. */
export type Baglam = {
  /** Yerel kuralların "yeni iş mi" tahmini; Haiku ile çelişirse düşürülmez. */
  yerelYeniIs?: boolean
  /** Süren işin kilit seviyesi; High ve üstündeyse düşürülmez. */
  kilitSeviyesi?: Seviye
}

/**
 * Model önerisi ve oto model kararı. Yanlış modele atamayı önleyen kurallar:
 *
 * 1. Tanınmayan model ailesine dokunulmaz.
 * 2. Yükseltme (daha güçlü model) her zaman güvenlidir: risk ya da seviye High ve
 *    üstüyse oto model yükseltir.
 * 3. Düşürme (önerisi de) yalnız şu koşulların HEPSİ tutunca yapılır:
 *    - sınıflandırmayı Haiku yaptı (yerel anahtar kelime tahmini yetmez),
 *    - Haiku da yerel kurallar da yeni bir iş başladığını söylüyor,
 *    - süren işin kilidi High'ın altında,
 *    - risk, doğrulama, belirsizlik ve süre sıfır, kapsam en fazla 1,
 *      kişi "maliyet önemli değil, en iyisi olsun" demedi.
 * 4. Oto model hiçbir zaman Haiku'ya düşürmez: en düşük Sonnet. Haiku yalnız öneri
 *    olarak gösterilir, kararı kişi verir.
 * 5. Alt ajanların modeline dokunulmaz (bu fonksiyon yalnız ana döngü için çağrılır).
 */
export const modelKarari = (
  t: Tavsiye,
  mevcutModel: string | undefined,
  baglam: Baglam = {},
): ModelKarari => {
  const simdiki = aile(mevcutModel)
  if (!simdiki) return {}
  const gereken = gerekenModel(t)
  if (gereken === simdiki) return {}

  if (GUC[gereken] > GUC[simdiki]) return { oneri: gereken, oto: gereken }

  const b = t.boyut
  const guvenliDusurme =
    t.kaynak === 'model' &&
    t.yeniIs === true &&
    baglam.yerelYeniIs !== false &&
    (baglam.kilitSeviyesi === undefined || SIRA[baglam.kilitSeviyesi] < SIRA.high) &&
    b !== undefined &&
    b.risk === 0 &&
    b.dogrulama === 0 &&
    b.belirsizlik === 0 &&
    b.sure === 0 &&
    !b.enIyisi &&
    b.kapsam <= 1
  // Güvenli olmayan düşürme önerilmez de: her orta işte "Sonnet yeter" demek gürültü olur.
  if (!guvenliDusurme) return {}
  const otoHedef: ModelAile = GUC[gereken] < GUC.sonnet ? 'sonnet' : gereken
  return otoHedef === simdiki ? { oneri: gereken } : { oneri: gereken, oto: otoHedef }
}

/**
 * İşin devamında kilitteki modelin kullanılıp kullanılmayacağı:
 * - kişi işin ortasında modeli kendisi değiştirdiyse (oturum modeli kilit anındakinden
 *   farklıysa) kilit modeli bırakılır, kişinin seçimi kalır;
 * - kilit modeli işin bu adımda gerektirdiğinden zayıfsa güçlü olan seçilir.
 */
export const devamModeli = (
  t: Tavsiye,
  mevcutModel: string | undefined,
  kilitModeli: ModelAile,
  kilitAnindakiModel: ModelAile | undefined,
): ModelAile | undefined => {
  const simdiki = aile(mevcutModel)
  if (!simdiki || simdiki !== kilitAnindakiModel) return undefined
  const gereken = gerekenModel(t)
  return GUC[kilitModeli] >= GUC[gereken] ? kilitModeli : gereken
}
