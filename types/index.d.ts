export type Seviye = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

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
}

declare module 'claude-code' {
  interface PluginState {
    'efor-modu': { oneri: Shaped<Oneri | null> }
  }
}
