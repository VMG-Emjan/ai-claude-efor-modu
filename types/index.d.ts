export type Seviye = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type ModelAile = 'haiku' | 'sonnet' | 'opus'
export type Dil = 'tr' | 'en'

/** İstem kutusunun üstündeki şeridin gösterdiği öneri. */
export type Oneri = {
  /** Hangi isteme ait (oturum içi sıra numarası). */
  sira: number
  /** hazir: öneri gösteriliyor; gecildi: kullanıcı butona bastı; oto: mod kendisi uyguladı. */
  durum: 'hazir' | 'gecildi' | 'oto'
  tavsiye: Seviye
  mevcut: Seviye
  gerekce: string
  kaynak: 'model' | 'yerel'
  /** Önerilen model ailesi; yalnız şu anki modelden farklıysa. */
  model?: ModelAile
  /** Oto modelin bu tura uyguladığı model ailesi. */
  uygulananModel?: ModelAile
  /** Bu iş ultracode (çok ajanlı çalışma) ile istendi. */
  ultracode?: boolean
}

/** Süren işin kilidi: aynı işin devam mesajları bu seviyenin altına inmez. */
export type Kilit = {
  seviye: Seviye
  /** Oto modelin bu işe seçtiği model; işin sonuna kadar sabit kalır. */
  model?: ModelAile
  /** Kilit kurulurken oturumun kendi modeli: kişi sonradan değiştirirse kilit modeli bırakılır. */
  oturumModeli?: ModelAile
  /** Kilidi açan isteğin sıra numarası. */
  sira: number
}

/** Bu oturuma özel durum (yeniden yüklemede korunur, oturum bitince gider). */
export type Oturum = {
  /** "Bu oturumda bir daha sorma" seçildi mi. */
  sorma: boolean
  /** Ultracode sorusunda "bu oturumda bir daha sorma" seçildi mi. */
  ultracodeSorma?: boolean
  kilit?: Kilit
  /** Seçici eşitlendiyse: kişinin kendi ayarı ve seçiciye bizim koyduğumuz seviye. */
  secici?: { kisi: Seviye; ayarlanan: Seviye }
}

/** Paneldeki bir ajan satırı. */
export type AjanSatiri = {
  id: string
  ad: string
  tur: string
  durum: 'calisiyor' | 'bitti' | 'hata' | 'durdu'
  efor?: Seviye
  model?: string
  /** Ajanın görevine göre yerel kuralların önerdiği efor. */
  oneri?: Seviye
  cikti: number
}

/** Tamamlanan bir turun token kaydı. */
export type TurKaydi = {
  /** Turun çalıştığı efor. */
  kullanilan: Seviye
  /** Efor modu olmasaydı çalışacağı efor (kullanıcının kendi ayarı). */
  baz: Seviye
  cikti: number
  /** Tahmini fark: artı kazanılan, eksi fazladan harcanan çıktı token'ı. */
  fark: number
}

export type Istatistik = {
  turSayisi: number
  cikti: number
  tasarruf: number
  oneriler: number
  kabul: number
  haikuCagrisi: number
  dagilim: Record<Seviye, number>
  son: TurKaydi[]
}

declare module 'claude-code' {
  interface PluginState {
    'efor-modu': {
      oneri: Shaped<Oneri | null>
      oturum: Shaped<Oturum>
      ajanlar: Shaped<AjanSatiri[]>
      istatistik: Shaped<Istatistik>
    }
  }
}
