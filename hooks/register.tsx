import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { AjanSatiri, Dil, Kilit, ModelAile, Oneri, Oturum, Seviye, UltraDurum } from '../types'
import {
  BAGLAM_SINIRI,
  STORE_TOPLAM,
  ayarOku,
  ayarYaz,
  calismaKlasoru,
  durumBasligi,
  istatistikKomutu,
  kuralKomutu,
  kurallariGetir,
  panelBasligi,
  panelKomutu,
} from './durum'
import { bosIstatistik, tahmin, turEkle, turKaydi } from './istatistik'
import { kurallariUygula } from './kurallar'
import type { Kural } from './kurallar'
import { METIN } from './metin'
import type { Ayar, Mod, UltracodeModu } from './metin'
import { menuyuAc } from './modmenu'
import { aile, devamModeli, modelKarari } from './model'
import { PANE, paneliCiz } from './panel'
import {
  SEVIYELER,
  SIRA,
  SISTEM,
  atlanirMi,
  baglamYaz,
  bosMu,
  cevabiCoz,
  devamGerekcesi,
  modelIstemi,
  onayMi,
  sade,
  seviyeMi,
  tekrarGerekcesi,
  tekrarMi,
  tekrarSeviyesi,
  ultracodeUygunMu,
  ultracodeYazildiMi,
  yerelSiniflandir,
  yerelYeniIs,
} from './siniflandir'
import type { Gecmis, Tavsiye } from './siniflandir'
import {
  akisAjaniBasladi,
  akisAjaniBitti,
  akisBasladi,
  akisBitti,
  akisSayisi,
  akislariDenetle,
  bildirimCoz,
  ultraEtiketi,
  ultraKarti,
} from './ultra'
import type { AkisSayisi } from './ultra'

// Oturumun değerleri ($.state): yeniden yüklemede korunur. Alanlar değişirse `shape` etiketini artır.
const oneri = atom({ plugin: 'efor-modu', key: 'oneri' } as const, null, { shape: 'oneri-3' })
const oturum = atom({ plugin: 'efor-modu', key: 'oturum' } as const, { sorma: false }, { shape: 'oturum-1' })
const ajanlar = atom({ plugin: 'efor-modu', key: 'ajanlar' } as const, [], { shape: 'ajanlar-1' })
const istatistik = atom({ plugin: 'efor-modu', key: 'istatistik' } as const, bosIstatistik(), {
  shape: 'istatistik-1',
})

const SORU_BEKLEME_MS = 6000
const HAIKU_ZAMAN_ASIMI_MS = 10000
const AJAN_SINIRI = 50
const MODEL_SIRASI: Record<ModelAile, number> = { haiku: 0, sonnet: 1, opus: 2 }

// ---------------------------------------------------------------- sınıflandırma

/** İşi ölçer: Haiku'ya sorar, cevap gelmezse ücretsiz yerel kurallara düşer. */
const hamSiniflandir = async (
  $: EngineInterface,
  metin: string,
  ayar: Ayar,
  gecmis: Gecmis = [],
): Promise<Tavsiye> => {
  if (ayar.yontem === 'model') {
    try {
      await update($, istatistik, i => ({ ...i, haikuCagrisi: i.haikuCagrisi + 1 }))
      const r = await $.model.complete({
        model: 'haiku',
        system: SISTEM(ayar.dil),
        prompt: modelIstemi(metin, baglamYaz(gecmis)),
        maxTokens: 400,
        effort: 'low',
        timeoutMs: HAIKU_ZAMAN_ASIMI_MS,
      })
      if (r.isAnswered) {
        const t = cevabiCoz(r.text)
        if (t) return t.yeniIs === undefined ? { ...t, yeniIs: yerelYeniIs(metin) } : t
      }
    } catch {
      // yerel sınıflandırıcıya düş
    }
  }
  return yerelTavsiye(metin, ayar.dil, gecmis)
}

/** Ücretsiz yerel ölçüm: Haiku kapalıyken, cevap vermezse ya da gecikirse. */
const yerelTavsiye = (metin: string, dil: Dil, gecmis: Gecmis): Tavsiye => {
  // Kısa onayda ("evet yap") yerel kurallar asıl işi önceki cevaptan okur.
  const sonCevap = [...gecmis].reverse().find(m => m.rol === 'assistant')?.metin ?? ''
  const icerik = atlanirMi(metin) && sonCevap ? `${sonCevap.slice(-1500)}\n${metin}` : metin
  return { ...yerelSiniflandir(icerik, dil), yeniIs: yerelYeniIs(metin) }
}

type SonTavsiye = Tavsiye & { kural?: Kural }

/** Süren işin kilidini ve tekrar yükseltmesini, en son kullanıcı kurallarını uygular: son söz kişinindir. */
const sonTavsiye = async (
  $: EngineInterface,
  t: Tavsiye,
  metin: string,
  dil: Dil,
  gecmis: Gecmis = [],
): Promise<SonTavsiye> => {
  let sonuc: SonTavsiye = t

  // Aynı işin devamında seviye aşağı zıplamaz; yukarı çıkabilir.
  const { kilit } = await read($, oturum)
  if (kilit && t.yeniIs === false && SIRA[sonuc.seviye] < SIRA[kilit.seviye]) {
    sonuc = { ...sonuc, seviye: kilit.seviye, gerekce: devamGerekcesi(dil) }
  }

  // Düzelmeyen bir şey yeniden istendi: işin devamıdır ve her tekrar bir kademe yükseltir.
  const oncekiIstekler = gecmis.filter(m => m.rol === 'user').map(m => m.metin)
  // Haiku önceki mesajları gördüyse kararı onundur; anahtar kelimeler yalnız o bakamadıysa konuşur.
  const haikuBakti = gecmis.length > 0 && t.tekrar !== undefined
  if (t.tekrar || (!haikuBakti && tekrarMi(metin, oncekiIstekler))) {
    sonuc = {
      ...sonuc,
      tekrar: true,
      yeniIs: false,
      seviye: tekrarSeviyesi(sonuc.seviye, kilit?.seviye),
      gerekce: tekrarGerekcesi(dil),
    }
  }

  const kurallar = await kurallariGetir($)
  if (kurallar.length === 0) return sonuc
  const { seviye, kural } = kurallariUygula(sonuc.seviye, kurallar, await calismaKlasoru($), metin)
  return { ...sonuc, seviye, ...(kural ? { kural } : {}) }
}

const tamSiniflandir = async (
  $: EngineInterface,
  metin: string,
  ayar: Ayar,
  gecmis: Gecmis = [],
): Promise<SonTavsiye> =>
  sonTavsiye($, await hamSiniflandir($, metin, ayar, gecmis), metin, ayar.dil, gecmis)

/**
 * Son `tur` kullanıcı mesajı ve son `tur` Claude cevabı, eskiden yeniye: devam mesajlarının
 * hangi işi sürdürdüğünü ve aynı şeyin tekrar istenip istenmediğini anlamak için.
 */
const gecmisOku = async ($: EngineInterface, tur: number): Promise<Gecmis> => {
  if (tur <= 0) return []
  try {
    const mesajlar = await $.session.messages()
    if (!Array.isArray(mesajlar)) return []
    const sayac = { user: 0, assistant: 0 }
    const secilen: Gecmis = []
    for (let i = mesajlar.length - 1; i >= 0; i--) {
      const m = mesajlar[i]
      if (!m || !m.text || (m.role !== 'user' && m.role !== 'assistant')) continue
      if (sayac[m.role] >= tur) continue
      sayac[m.role]++
      secilen.unshift({ rol: m.role, metin: m.text })
      if (sayac.user >= tur && sayac.assistant >= tur) break
    }
    return secilen
  } catch {
    return []
  }
}

// ---------------------------------------------------------------- tur durumu (modülün kendi değişkenleri)

// Kullanıcının kendi yazdığı istemler: terminal, telefon/web köprüsü, masaüstü uygulaması (SDK).
const KULLANICI = new Set(['composer', 'bridge', 'sdk'])

type Bekleyen = {
  sira: number
  is: Promise<SonTavsiye | undefined>
  /** Haiku tur başlayana kadar yetişmezse kullanılan yerel tavsiye. */
  yedek: () => Promise<SonTavsiye>
  tavsiye?: SonTavsiye
  /** İsteğin turunun ilk adımında görülen efor. */
  mevcut?: Seviye
  /** Bu tura uygulanan seviye (oto mod ya da sorudaki "evet"). */
  uygulanan?: Seviye
  /** Oto modelin bu tura uyguladığı model. */
  uygulananModel?: ModelAile
  /** Gösterilecek model önerisi. */
  modelOneri?: ModelAile
  /** Kişi soruda mevcut eforla devam etmeyi seçti. */
  reddedildi?: boolean
  /** Turun ilk adımında görülen model. */
  model?: string
  /** İş kilidi bu istek için güncellendi mi. */
  kilitlendi?: boolean
  /** Öneri sayacı bu istek için artırıldı mı. */
  sayildi?: boolean
  /** İsteğin metni (model düşürmede yerel "yeni iş" denetimi için). */
  metin?: string
  /** İşin devamıysa, süren işin kilit seviyesi. */
  kilitSeviyesi?: Seviye
  /** İş ultracode ile yapılacak: kişi yazdı, soruya evet dedi ya da ayarı Oto. */
  ultracode?: boolean
}

// Her oturum kendi sürecinde çalışır: bu değişkenler o oturumundur. Yeniden yüklemede
// sıfırlanırlar; kalıcı olması gerekenler (kilit, "sorma", istatistik) $.state'tedir.
let sayac = 0
let bekleyen: Bekleyen | null = null
/** Ana döngünün son adımında görülen efor ve model (oturumun kendi ayarı). */
let sonEfor: Seviye | undefined
let sonModel: string | undefined
/** /effort çalıştırılamazsa bu oturumda mod üzerinden uygulanan seviye. */
let oturumSeviyesi: Seviye | undefined
/** Bu turun yeniden yazımları. */
let tur: { turnId: string; seviye?: Seviye; model?: ModelAile } | null = null
/** Turların token kaydı için baz ve kullanılan efor. */
const turlar = new Map<string, { baz: Seviye; kullanilan: Seviye }>()
/** Alt ajanlarda son görülen efor/model; gereksiz yazmayı önler. */
const ajanGorulen = new Map<string, string>()

const etkinEfor = (gorulen: Seviye | undefined): Seviye | undefined => oturumSeviyesi ?? gorulen

/** Son turun gerçekten çalıştığı efor: mod bir seviye uyguladıysa o, yoksa oturumun ayarı. */
const calisanEfor = (): Seviye | undefined => tur?.seviye ?? etkinEfor(sonEfor)

// ---------------------------------------------------------------- değerlendirme

async function degerlendir($: EngineInterface, b: Bekleyen): Promise<void> {
  if (bekleyen !== b || !b.tavsiye) return
  const mevcut = etkinEfor(b.mevcut ?? sonEfor)
  if (!mevcut) return
  const t = b.tavsiye
  const ayar = await ayarOku($)
  const m = METIN[ayar.dil]
  const { sorma } = await read($, oturum)

  // Tavsiye tur başladıktan sonra geldiyse (öneri modu beklemez): kilit ve model önerisi şimdi.
  if (b.mevcut !== undefined && !b.kilitlendi) await kilitle($, b, t, b.uygulanan ?? mevcut)
  if (!ayar.modelOto && !b.modelOneri && b.model) {
    const oneriModeli = modelKarari(t, b.model, modelBaglami(b, b.kilitSeviyesi)).oneri
    if (oneriModeli) b.modelOneri = oneriModeli
  }

  // Sor modunda (sorma seçilmediyse) tek yol soru penceresidir: şerit çıkmaz.
  if ((ayar.mod === 'sor' && !sorma) || b.reddedildi) {
    await update($, oneri, () => null)
    $.ui.status(b.uygulanan ? m.durumTur(b.uygulanan) : m.durumMevcut(mevcut))
    return
  }

  const ortak = { sira: b.sira, mevcut, gerekce: t.gerekce, kaynak: t.kaynak }
  // Oto modda seviyeyi kişi seçmez: ayarıyla karşılaştırılmaz, yalnız çalışan seviye gösterilir.
  // Karar tur başında verilir; ondan önce gösterilecek bir şey yoktur.
  const oto = ayar.mod === 'oto'
  if (oto && b.mevcut === undefined) return
  if (b.uygulanan || b.uygulananModel || oto) {
    const v: Oneri = {
      ...ortak,
      durum: 'oto',
      tavsiye: b.uygulanan ?? mevcut,
      ...(b.uygulananModel ? { uygulananModel: b.uygulananModel } : {}),
      ...(b.modelOneri ? { model: b.modelOneri } : {}),
    }
    await update($, oneri, () => v)
    if (b.modelOneri) await oneriSay($, b)
    $.ui.status(oto ? undefined : m.durumOto(b.uygulanan ?? mevcut))
    return
  }

  if (t.seviye === mevcut && !b.modelOneri) {
    await update($, oneri, () => null)
    $.ui.status(m.durumUygun(mevcut))
    return
  }

  const v: Oneri = {
    ...ortak,
    durum: 'hazir',
    tavsiye: t.seviye,
    ...(b.modelOneri ? { model: b.modelOneri } : {}),
  }
  await update($, oneri, () => v)
  await oneriSay($, b)
  $.ui.status(t.seviye === mevcut ? m.durumUygun(mevcut) : m.durumUyumsuz(t.seviye, mevcut))
}

/** Tur başında tavsiyeyi bekler (en fazla birkaç saniye); Haiku yetişmezse yerel kurallar karar verir. */
const tavsiyeBekle = async ($: EngineInterface, b: Bekleyen): Promise<SonTavsiye> =>
  b.tavsiye ??
  (await Promise.race([b.is, $.clock.sleep(SORU_BEKLEME_MS).then(() => undefined)])) ??
  (await b.yedek())

/** Sor modu: efor uymuyorsa iş başlamadan sorar. Üçüncü seçenek bu oturumda sormayı kapatır. */
async function sor($: EngineInterface, b: Bekleyen, t: SonTavsiye, simdiki: Seviye, dil: Dil) {
  const m = METIN[dil]
  const evet = m.evet(t.seviye)
  const hayir = m.hayir(simdiki)
  let secim = hayir
  await oneriSay($, b)
  try {
    secim = await $.ui.ask(m.soru(t.seviye, t.gerekce), {
      options: [evet, hayir, m.sorma],
      header: m.soruBasligi,
    })
  } catch {
    // kapatıldıysa olduğu gibi devam
  }
  if (secim === evet) {
    b.uygulanan = t.seviye
    await update($, istatistik, i => ({ ...i, kabul: i.kabul + 1 }))
  } else if (secim === m.sorma) {
    // Bu tur mevcut eforla sürer; aynı istek için ayrıca şerit gösterilmez.
    b.reddedildi = true
    await update($, oturum, o => ({ ...o, sorma: true }))
  } else {
    b.reddedildi = true
  }
}

/** Süren işte ultracode sorusuna hayır denildi: devam mesajlarında yeniden sorulmaz. */
let ultracodeRed = false

// Modele giden not kişinin gerçek seçimini anlatır; kişinin mesajına dokunulmaz, onun yazdığı gibi gösterilmez.
const ULTRACODE_NOTU: Record<'oto' | 'sor', string> = {
  oto: "The user has the efor-modu plugin's Ultracode setting on Auto. With it they ask that large requests, as judged by the plugin, be done with multi-agent orchestration, and this request was judged large. Treat this as the user's opt-in to the Workflow tool for this request only; it is not session-wide ultracode.",
  sor: "Before this request started, the efor-modu plugin asked the user whether to do it with ultracode (multi-agent orchestration with the Workflow tool, which uses more tokens). The user answered yes. Treat this as the user's opt-in to the Workflow tool for this request only; it is not session-wide ultracode.",
}

const workflowVarMi = async ($: EngineInterface): Promise<boolean> => {
  try {
    return (await $.tool.list()).some(a => a.name === 'Workflow')
  } catch {
    return false
  }
}

/**
 * Büyük ve parçalara bölünebilen işte ultracode'u ister: ayar Oto ise sormadan, Sor ise kişi evet derse.
 * İstek modele gitmeden karar verilmelidir; bu yüzden tavsiye burada beklenir (tur başında yeniden beklenmez).
 * Workflow'un kendi izin sorusu ve sınırları aynen kalır.
 */
async function ultracodeKarari(
  $: EngineInterface,
  b: Bekleyen,
  metin: string,
  turSuruyor: boolean,
): Promise<string | undefined> {
  if (ultracodeYazildiMi(metin)) {
    b.ultracode = true
    await ultraYaz($, 'istendi')
    return undefined
  }
  const { ultracode, dil } = await ayarOku($)
  if (ultracode === 'kapali' || turSuruyor || !(await workflowVarMi($))) return undefined
  const t = await tavsiyeBekle($, b)
  b.tavsiye ??= t
  if (t.yeniIs !== false) ultracodeRed = false
  if (!ultracodeUygunMu(t.boyut)) return undefined
  if (ultracode === 'sor') {
    const { ultracodeSorma } = await read($, oturum)
    if (ultracodeSorma || ultracodeRed) return undefined
    const m = METIN[dil]
    let secim = m.ultraHayir
    try {
      secim = await $.ui.ask(m.ultraSoru, { options: [m.ultraEvet, m.ultraHayir, m.sorma], header: 'Ultracode' })
    } catch {
      // kapatıldıysa ya da soracak kimse yoksa normal devam
    }
    if (secim === m.sorma) await update($, oturum, o => ({ ...o, ultracodeSorma: true }))
    if (secim !== m.ultraEvet) {
      ultracodeRed = true
      return undefined
    }
  }
  b.ultracode = true
  await ultraYaz($, 'istendi')
  return ULTRACODE_NOTU[ultracode]
}

/** Ultracode'un görünen durumu; 'istendi' dışındakiler yalnız bu mesajda istenmişse yazılır. */
const ultraYaz = ($: EngineInterface, durum: UltraDurum) =>
  update($, oturum, o => (durum === 'istendi' || o.ultra ? { ...o, ultra: durum } : o))

/** Son iş akışı da bitince, bu mesajda başlamış olan ultracode'un sonucunu yazar. */
const ultraSonu = ($: EngineInterface, durum: 'bitti' | 'durdu') =>
  update($, oturum, o => (o.ultra === 'basladi' ? { ...o, ultra: durum } : o))

/** Bir istek için öneri sayacını en fazla bir kez artırır. */
async function oneriSay($: EngineInterface, b: Bekleyen) {
  if (b.sayildi) return
  b.sayildi = true
  await update($, istatistik, i => ({ ...i, oneriler: i.oneriler + 1 }))
}

/** Süren işin kilidini günceller: yeni işte baştan kurar, devamda yalnız yükseltir. */
async function kilitle($: EngineInterface, b: Bekleyen, t: SonTavsiye, calisan: Seviye) {
  b.kilitlendi = true
  const oturumModeli = aile(b.model)
  await update($, oturum, (o): Oturum => {
    const k = o.kilit
    if (t.yeniIs !== false || !k) {
      return {
        ...o,
        kilit: {
          seviye: calisan,
          sira: b.sira,
          ...(b.uygulananModel ? { model: b.uygulananModel } : {}),
          ...(oturumModeli ? { oturumModeli } : {}),
        },
      }
    }
    if (SIRA[calisan] <= SIRA[k.seviye]) return o
    // İş ağırlaştı: High ve üstünde, düşürülmüş bir kilit modeli artık geçerli değil.
    const { model: _eski, ...kalan } = k
    return { ...o, kilit: SIRA[calisan] >= SIRA.high ? { ...kalan, seviye: calisan } : { ...k, seviye: calisan } }
  })
}

const modelBaglami = (b: Bekleyen, kilitSeviyesi: Seviye | undefined) => ({
  ...(b.metin !== undefined ? { yerelYeniIs: yerelYeniIs(b.metin) } : {}),
  ...(kilitSeviyesi ? { kilitSeviyesi } : {}),
})

/** Oto model kararı ya da gösterilecek model önerisi. */
function modelSec(b: Bekleyen, t: SonTavsiye, model: string, ayar: Ayar, kilit?: Kilit) {
  // Yeni işte önceki işin kilidi düşürme kararına engel olmaz; devamda olur.
  const baglam = modelBaglami(b, t.yeniIs === false ? kilit?.seviye : undefined)
  if (ayar.modelOto) {
    const kilitli =
      t.yeniIs === false && kilit?.model
        ? devamModeli(t, model, kilit.model, kilit.oturumModeli)
        : undefined
    const hedef = kilitli ?? modelKarari(t, model, baglam).oto
    if (hedef && hedef !== aile(model)) b.uygulananModel = hedef
    return
  }
  const oneriModeli = modelKarari(t, model, baglam).oneri
  if (oneriModeli) b.modelOneri = oneriModeli
}

const SECICI_ARACI = 'mcp__ccd_session_mgmt__set_session_effort'

/**
 * Masaüstü uygulamasının efor seçicisini uygulanan seviyeye getirir. Uygulama eklentilerin /effort
 * komutunu seçiciye yansıtmaz; bunun için kendi aracı vardır ve kişinin onayını ister. $.tool.call bu
 * onayı sormadan çalışacağından önce denetlenir: kişi araca kalıcı izin vermediyse çağrılmaz.
 */
async function seciciyiAyarla($: EngineInterface, hedef: Seviye): Promise<boolean> {
  try {
    const input = { session_id: 'self', effort: hedef }
    const { decision } = await $.tool.check({ tool: SECICI_ARACI, input })
    if (decision !== 'allow') return false
    const sonuc = await $.tool.call({ tool: SECICI_ARACI, ...input })
    return sonuc.deny === undefined && sonuc.isError !== true
  } catch {
    // araç yalnız masaüstü uygulamasında vardır; yoksa seçici olduğu gibi kalır
    return false
  }
}

/**
 * Uygulamanın kendi Ultracode anahtarı bu sohbette açık mı. Seçiciye seviye yazmak bazı durumlarda bu
 * anahtarı kapatır; açıkken seçiciye dokunulmaz.
 */
async function uygulamaUltra($: EngineInterface): Promise<boolean> {
  try {
    return (await $.settings.read({ source: 'flag', key: 'ultracode' })) === true
  } catch {
    return false
  }
}

/** Seçiciyi `hedef`e getirir ve kişinin kendi ayarını sonradan geri dönmek için saklar. */
async function seciciyiEsitle($: EngineInterface, hedef: Seviye, kisi: Seviye) {
  if (!(await seciciyiAyarla($, hedef))) return
  await update($, oturum, o => ({ ...o, secici: { kisi, ayarlanan: hedef } }))
}

/** Oto mod ya da eşitleme kapanınca seçiciyi kişinin kendi ayarına döndürür. */
async function seciciyiGeriAl($: EngineInterface) {
  const { secici } = await read($, oturum)
  if (!secici || (await uygulamaUltra($))) return
  if (secici.kisi !== secici.ayarlanan && !(await seciciyiAyarla($, secici.kisi))) return
  await update($, oturum, ({ secici: _eski, ...o }) => o)
}

/** Kişinin kendi eforu: motorun gösterdiği seviye bizim seçiciye koyduğumuzsa onun altında kalan ayar. */
async function kisiEforu($: EngineInterface, gorulen: Seviye): Promise<Seviye> {
  const { secici } = await read($, oturum)
  return secici && secici.ayarlanan === gorulen ? secici.kisi : gorulen
}

/** Ayarı yazar; sonuçta oto eşitleme kapanıyorsa seçiciyi geri verir. */
async function ayarDegistir($: EngineInterface, ayar: Ayar, yeni: Partial<Ayar>): Promise<Ayar> {
  const a = await ayarYaz($, ayar, yeni)
  if (!(a.acik && a.mod === 'oto' && a.secici)) void seciciyiGeriAl($).catch(() => undefined)
  return a
}

/** Tur başı kararı: sor / oto efor / oto model, kilit ve token kaydı. */
async function turBasi($: EngineInterface, b: Bekleyen, turnId: string, gorulen: Seviye, model: string) {
  b.mevcut = gorulen
  b.model = model
  const ayar = await ayarOku($)
  if (!ayar.acik) return
  const simdiki = etkinEfor(gorulen) ?? gorulen
  const kisi = await kisiEforu($, gorulen)
  const { sorma, kilit } = await read($, oturum)
  const bekle = (ayar.mod !== 'oneri' && !(ayar.mod === 'sor' && sorma)) || ayar.modelOto
  let t = bekle ? await tavsiyeBekle($, b) : b.tavsiye
  // Ajanları yöneten ana model az düşünürse ultracode zayıflar: en az High (kişinin kuralı yine üstündür).
  const anahtarAcik = await uygulamaUltra($)
  if (t && (b.ultracode || anahtarAcik) && !t.kural && SIRA[t.seviye] < SIRA.high) t = { ...t, seviye: 'high' }
  if (t) {
    b.tavsiye = t
    if (ayar.mod === 'sor' && !sorma && t.seviye !== simdiki) await sor($, b, t, simdiki, ayar.dil)
    if (ayar.mod === 'oto') {
      // Max 4 kat token yer ve fazla düşünmeye yatkındır: oto mod en fazla Extra seçer.
      const hedef: Seviye = t.seviye === 'max' ? 'xhigh' : t.seviye
      if (hedef !== simdiki) b.uygulanan = hedef
      // Beklenmez: iş zaten bu seviyeyle başlar, seçici arkadan yetişir.
      if (ayar.secici && !anahtarAcik && hedef !== gorulen) void seciciyiEsitle($, hedef, kisi).catch(() => undefined)
    }
    if (t.yeniIs === false && kilit) b.kilitSeviyesi = kilit.seviye
    modelSec(b, t, model, ayar, kilit)
    await kilitle($, b, t, b.uygulanan ?? simdiki)
  }
  turlar.set(turnId, { baz: oturumSeviyesi ?? kisi, kullanilan: b.uygulanan ?? simdiki })
  tur = {
    turnId,
    ...(b.uygulanan ? { seviye: b.uygulanan } : {}),
    ...(b.uygulananModel ? { model: b.uygulananModel } : {}),
  }
  // Oturum kapanmış ya da eklenti yeniden yüklenmiş olabilir: hata turu etkilemez.
  void degerlendir($, b).catch(() => undefined)
}

/** Yeni bir isteğin sınıflandırmasını arka planda başlatır. */
async function istegiBaslat($: EngineInterface, metin: string): Promise<Bekleyen | undefined> {
  const ayar = await ayarOku($)
  if (!ayar.acik) return undefined

  // Süren işe kısa onay ("evet", "devam"): Haiku çağrılmaz, iş kilidin seviyesinde sürer.
  const { kilit } = await read($, oturum)
  const devam: SonTavsiye | undefined =
    kilit && onayMi(metin)
      ? { seviye: kilit.seviye, gerekce: devamGerekcesi(ayar.dil), kaynak: 'yerel', yeniIs: false }
      : undefined
  // Geçmiş, mesaj sohbete eklenmeden okunur: yoksa istek kendisinin tekrarı sanılabilir.
  const gecmis = devam ? [] : await gecmisOku($, ayar.baglam)
  const is: Promise<SonTavsiye | undefined> = devam
    ? Promise.resolve(devam)
    : tamSiniflandir($, metin, ayar, gecmis).catch(() => undefined)
  const yedek = () => sonTavsiye($, yerelTavsiye(metin, ayar.dil, gecmis), metin, ayar.dil, gecmis)
  // `tur` burada sıfırlanmaz: kuyruktaki bir istek, süren turun yeniden yazımını bozmamalı.
  const b: Bekleyen = { sira: ++sayac, is, yedek, metin }
  bekleyen = b
  await update($, oneri, () => null)
  await update($, oturum, ({ ultra: _eski, ...o }) => o)
  void is
    .then(t => {
      if (t && bekleyen === b) {
        // Tur yedek tavsiyeyle başladıysa geç gelen cevap onu değiştirmez.
        b.tavsiye ??= t
        return degerlendir($, b)
      }
    })
    .catch(() => {
      // oturum kapanmış ya da eklenti yeniden yüklenmiş olabilir
    })
  return b
}

// ---------------------------------------------------------------- token kaydı

/** Tur bitince çıktı token'ını kaydeder ve durum satırında kazancı söyler. */
async function turSonu($: EngineInterface, turnId: string, cikti: number) {
  const kayit = turlar.get(turnId)
  turlar.delete(turnId)
  if (!kayit) return
  const ayar = await ayarOku($)
  if (!ayar.acik) return
  const m = METIN[ayar.dil]
  const k = turKaydi(kayit.baz, kayit.kullanilan, cikti)
  await update($, istatistik, i => turEkle(i, k))
  const eski = (await $.store.get(STORE_TOPLAM)) as { tur?: number; tasarruf?: number } | undefined
  await $.store.set(STORE_TOPLAM, {
    tur: (eski?.tur ?? 0) + 1,
    tasarruf: (eski?.tasarruf ?? 0) + k.fark,
  })
  // Oto modda durum satırı boş kalır; token kaydı /efor istatistik'tedir.
  if (ayar.mod === 'oto') return
  if (k.baz === k.kullanilan) {
    const komsu: Seviye = SEVIYELER[SIRA[k.kullanilan] + 1] ?? 'xhigh'
    $.ui.status(m.turUygun(k, { seviye: komsu, token: tahmin(komsu, k.kullanilan, cikti) }))
  } else {
    $.ui.status(k.fark >= 0 ? m.turKazanc(k) : m.turFazla(k))
  }
}

// ---------------------------------------------------------------- ajanlar

const ajanGuncelle = ($: EngineInterface, id: string, fn: (a: AjanSatiri) => AjanSatiri) =>
  update($, ajanlar, list => list.map(a => (a.id === id ? fn(a) : a)))

const ajanEkle = ($: EngineInterface, satir: AjanSatiri) =>
  update($, ajanlar, list => [...list.filter(a => a.id !== satir.id), satir].slice(-AJAN_SINIRI))

async function ajanAdimi($: EngineInterface, id: string, effort: unknown, model: string) {
  const efor = seviyeMi(effort) ? effort : undefined
  const imza = `${efor ?? ''}|${model}`
  if (ajanGorulen.get(id) === imza) return
  ajanGorulen.set(id, imza)
  const list = await read($, ajanlar)
  if (!list.some(a => a.id === id)) {
    await ajanEkle($, {
      id,
      ad: id.slice(0, 10),
      tur: '?',
      durum: 'calisiyor',
      model,
      cikti: 0,
      ...(efor ? { efor } : {}),
    })
    return
  }
  await ajanGuncelle($, id, a => ({ ...a, model, ...(efor ? { efor } : {}) }))
}

// ---------------------------------------------------------------- komutlar

const KOMUT = {
  yardim: ['', 'durum', 'yardim', 'help', 'status'],
  ac: ['ac', 'acik', 'on'],
  kapat: ['kapat', 'kapali', 'off'],
  oto: ['oto', 'otomatik', 'auto'],
  sor: ['sor', 'sorarak', 'ask'],
  oneri: ['oneri', 'manuel', 'suggest'],
  yerel: ['yerel', 'local'],
  model: ['model', 'haiku'],
  istatistik: ['istatistik', 'stats', 'stat'],
}

const OTO_MODEL =
  /^(?:oto[- ]?model|model[- ]?oto|auto[- ]?model|model[- ]?auto)(?: (ac|acik|on|kapat|kapali|off))?$/
const DIL = /^(?:dil|lang|language) (en|tr|english|ingilizce|turkce|turkish)$/
const SECICI = /^(?:secici|picker)(?: (ac|acik|on|kapat|kapali|off))?$/
const ULTRACODE = /^ultracode (oto|otomatik|auto|sor|ask|kapat|kapali|off)$/
const PANEL = /^(?:panel|pane|ayarlar|settings)(?: (ac|on|kapat|off))?$/
const BAGLAM = /^(?:baglam|context)(?: (\S+))?$/
const KURAL = /^(?:kural|kurallar|rule|rules)(?: |$)/

async function modKomutu($: EngineInterface, ayar: Ayar, k: string): Promise<string | undefined> {
  const m = METIN[ayar.dil]
  const modlar: [string[], Mod, string][] = [
    [KOMUT.oto, 'oto', m.otoAcik],
    [KOMUT.sor, 'sor', m.sorAcik],
    [KOMUT.oneri, 'oneri', m.oneriAcik],
  ]
  for (const [sozler, mod, cevap] of modlar) {
    if (!sozler.includes(k)) continue
    await ayarDegistir($, ayar, { acik: true, mod })
    if (mod === 'sor') await update($, oturum, o => ({ ...o, sorma: false }))
    return cevap
  }
  if (KOMUT.yerel.includes(k)) {
    await ayarYaz($, ayar, { yontem: 'yerel' })
    return m.yerelAcik
  }
  if (KOMUT.model.includes(k)) {
    await ayarYaz($, ayar, { yontem: 'model' })
    return m.modelAcik
  }
  const otoModel = k.match(OTO_MODEL)
  if (otoModel) {
    const kapat = ['kapat', 'kapali', 'off'].includes(otoModel[1] ?? '')
    await ayarYaz($, ayar, { modelOto: !kapat })
    return kapat ? m.modelOtoKapali : m.modelOtoAcik
  }
  return undefined
}

/** Efor modunu açar ya da kapatır; /efor komutu ve paneldeki düğme aynı yolu kullanır. */
async function acKapa($: EngineInterface, ayar: Ayar, acik: boolean): Promise<string> {
  await ayarDegistir($, ayar, { acik })
  if (acik) return METIN[ayar.dil].acildi
  bekleyen = null
  tur = null
  oturumSeviyesi = undefined
  await update($, oneri, () => null)
  await update($, oturum, ({ kilit: _kilit, ...o }) => o)
  return METIN[ayar.dil].kapandi
}

async function ultracodeAyarla($: EngineInterface, ayar: Ayar, ultracode: UltracodeModu): Promise<string> {
  await ayarYaz($, ayar, { ultracode })
  if (ultracode === 'sor') {
    ultracodeRed = false
    await update($, oturum, ({ ultracodeSorma: _eski, ...o }) => o)
  }
  return METIN[ayar.dil].ultraAyarlandi(ultracode)
}

async function eforKomutu($: EngineInterface, arg: string): Promise<string> {
  const k = sade(arg)
  const ayar = await ayarOku($)
  const m = METIN[ayar.dil]

  if (KOMUT.yardim.includes(k)) {
    const { kilit, sorma } = await read($, oturum)
    return m.yardim(ayar, calisanEfor(), kilit?.seviye, sorma)
  }
  if (KOMUT.ac.includes(k)) return acKapa($, ayar, true)
  if (KOMUT.kapat.includes(k)) return acKapa($, ayar, false)
  const secici = k.match(SECICI)
  if (secici) {
    const kapat = ['kapat', 'kapali', 'off'].includes(secici[1] ?? '')
    await ayarDegistir($, ayar, { secici: !kapat })
    return kapat ? m.seciciKapali : m.seciciAcik
  }
  const ultra = k.match(ULTRACODE)?.[1]
  if (ultra) {
    return ultracodeAyarla($, ayar, ['sor', 'ask'].includes(ultra) ? 'sor' : ['kapat', 'kapali', 'off'].includes(ultra) ? 'kapali' : 'oto')
  }
  const mod = await modKomutu($, ayar, k)
  if (mod) return mod
  const dil = k.match(DIL)
  if (dil) {
    const yeni: Dil = ['en', 'english', 'ingilizce'].includes(dil[1] ?? '') ? 'en' : 'tr'
    await ayarYaz($, ayar, { dil: yeni })
    return METIN[yeni].dilAyarlandi
  }
  const baglam = k.match(BAGLAM)
  if (baglam) {
    if (baglam[1] === undefined) return m.baglamDurum(ayar.baglam)
    const n = Number(baglam[1])
    if (!Number.isInteger(n) || n < 0 || n > BAGLAM_SINIRI) return m.baglamHata(BAGLAM_SINIRI)
    await ayarYaz($, ayar, { baglam: n })
    return m.baglamAyarlandi(n)
  }
  const panel = k.match(PANEL)
  if (panel) return panelKomutu($, ayar, ['kapat', 'off'].includes(panel[1] ?? ''))
  if (KOMUT.istatistik.includes(k)) return istatistikKomutu($, ayar.dil, await read($, istatistik))
  if (KURAL.test(k)) return kuralKomutu($, arg, ayar.dil)

  const t = await tamSiniflandir($, arg, ayar)
  return m.oneriSonucu(t.seviye, t.gerekce, etkinEfor(sonEfor), t.kural)
}

// ---------------------------------------------------------------- şerit (istem kutusunun üstü)

type SeritGirdisi = Parameters<EngineInterface['ui']['resolve']>[0]

/** Şeritten paneli açan düğme; "sonraki oturumlarda da aç" ayarına dokunmaz. */
function ayarlarDugmesi($: EngineInterface, e: SeritGirdisi, dil: Dil) {
  const { Button } = $.ui.resolve(e)
  const ac = async () => {
    try {
      await $.ui.open({ id: PANE, title: panelBasligi(dil) })
    } catch {
      // panel açılamazsa /efor komutları çalışmaya devam eder
    }
  }
  return <Button key="ayarlar" label={METIN[dil].ayarlar} dimColor onPress={ac} />
}

/** Oto mod açıkken gösterilecek öneri yoksa: modun açık olduğunu söyleyen tek satır. */
function otoSatiri($: EngineInterface, e: SeritGirdisi, ayar: Ayar) {
  const { Box, Text } = $.ui.resolve(e)
  return (
    <Box flexDirection="row" gap={1}>
      <Text dimColor>{METIN[ayar.dil].baslik(ayar)}</Text>
      {ayarlarDugmesi($, e, ayar.dil)}
    </Box>
  )
}

function serit($: EngineInterface, e: SeritGirdisi, o: Oneri, dil: Dil, ultra?: UltraDurum) {
  const m = METIN[dil]
  const { Box, Text, Button } = $.ui.resolve(e)
  const gizle = () => update($, oneri, v => (v && v.sira === o.sira ? null : v))
  const gizleButonu = <Button key="gizle" label={m.gizle} hotkey="2" dimColor onPress={gizle} />
  const ad = dil === 'en' ? 'Effort mode' : 'Efor modu'

  const hedefModel = o.model
  const modelGec = async () => {
    if (!hedefModel) return
    await update($, oneri, v => (v && v.sira === o.sira ? null : v))
    try {
      await $.command.run({ command: 'model', args: hedefModel })
    } catch {
      $.ui.toast(m.modelCalismadi(hedefModel))
    }
  }
  const simdikiModel = aile(sonModel)
  const yukariModel =
    hedefModel !== undefined &&
    simdikiModel !== undefined &&
    MODEL_SIRASI[hedefModel] > MODEL_SIRASI[simdikiModel]

  if (o.durum === 'oto') {
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text>
            <Text bold color="claude">⚡ {ad} · {dil === 'en' ? 'auto' : 'oto'} </Text>
            {m.otoBanner(o.tavsiye)}
            {ultra ? ` ${m.ultraDurum[ultra]}` : ''}
            {o.uygulananModel ? ` ${m.modelUygulandi(o.uygulananModel)}` : ''}
            {hedefModel ? ` ${m.modelOneri(hedefModel, yukariModel)}` : ''}
          </Text>
          {ayarlarDugmesi($, e, dil)}
        </Box>
        {o.gerekce !== '' && <Text dimColor>{o.gerekce}</Text>}
        {hedefModel && (
          <Box flexDirection="row" gap={1}>
            <Button key="model" label={m.modelButon(hedefModel)} hotkey="3" onPress={modelGec} />
            {gizleButonu}
          </Box>
        )}
      </Box>
    )
  }

  if (o.durum === 'gecildi') {
    return (
      <Box flexDirection="column">
        <Text>
          <Text bold color="success">✓ </Text>
          {m.gecildi(o.tavsiye)}
        </Text>
        {gizleButonu}
      </Box>
    )
  }

  const eforFarkli = o.tavsiye !== o.mevcut
  const asagi = SIRA[o.tavsiye] < SIRA[o.mevcut]
  const gec = async () => {
    await update($, oneri, (v): Oneri | null => (v && v.sira === o.sira ? { ...v, durum: 'gecildi' } : v))
    await update($, istatistik, i => ({ ...i, kabul: i.kabul + 1 }))
    try {
      await $.command.run({ command: 'effort', args: o.tavsiye })
    } catch {
      // /effort bu oturumda çalışmıyorsa seviyeyi mod kendisi uygular (yalnız bu oturum).
      oturumSeviyesi = o.tavsiye
      $.ui.toast(m.effortCalismadi(o.tavsiye))
    }
  }

  return (
    <Box flexDirection="column">
      <Text>
        <Text bold color="claude">⚡ {ad} </Text>
        {eforFarkli ? m.uyumsuz(o.tavsiye, o.mevcut) : ''}
        {hedefModel ? ` ${m.modelOneri(hedefModel, yukariModel)}` : ''}
      </Text>
      <Text dimColor>
        {o.gerekce !== '' ? `${o.gerekce}. ` : ''}
        {eforFarkli ? (asagi ? m.faydaAsagi : m.faydaYukari) : ''}
      </Text>
      <Box flexDirection="row" gap={1}>
        {eforFarkli && (
          <Button key="gec" label={m.gecButon(o.tavsiye, asagi)} hotkey="1" variant="primary" onPress={gec} />
        )}
        {hedefModel && <Button key="model" label={m.modelButon(hedefModel)} hotkey="3" onPress={modelGec} />}
        {gizleButonu}
      </Box>
    </Box>
  )
}

// ---------------------------------------------------------------- kancalar

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      await $.command.register({
        name: 'efor',
        description:
          'Effort mode: suggests the right effort for every request (on, off, auto, rule, stats, pane, lang, or describe a task)',
        argumentHint: '[on | off | auto | rule | stats | pane | lang | task]',
      })
      const ayar = await ayarOku($)
      $.ui.status(durumBasligi(ayar))
      if (ayar.panel) {
        void $.ui.open({ id: PANE, title: panelBasligi(ayar.dil) }).catch(() => undefined)
      }
    } catch {
      // efor modu oturumun başlamasını hiçbir zaman engellemez
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta || !KULLANICI.has(e.origin.kind) || bosMu(e.text)) return next(e)
    let not: string | undefined
    try {
      const b = await istegiBaslat($, e.text)
      if (b) not = await ultracodeKarari($, b, e.text, e.turnId !== undefined)
    } catch {
      // efor modu hiçbir zaman kişinin mesajını durdurmaz
    }
    return next(not ? { ...e, context: [...(e.context ?? []), not] } : e)
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) {
      try {
        await ajanAdimi($, e.agentId, e.effort, e.model)
      } catch {
        // panel güncellenemese de ajan çalışır
      }
      return yield* next(e)
    }

    const gorulen = seviyeMi(e.effort) ? e.effort : undefined
    if (gorulen) sonEfor = gorulen
    sonModel = e.model

    try {
      const b = bekleyen
      if (e.index === 0 && b && b.mevcut === undefined && gorulen) {
        await turBasi($, b, e.turnId, gorulen, e.model)
      } else if (e.index === 0 && gorulen && !turlar.has(e.turnId)) {
        // Aynı isteğin yeni bir turu (bildirim, devam): isteğe uygulanan efor/model sürer.
        const ayni = b && b.mevcut !== undefined && (b.uygulanan || b.uygulananModel) ? b : undefined
        const s = etkinEfor(gorulen) ?? gorulen
        const baz = oturumSeviyesi ?? (await kisiEforu($, gorulen))
        turlar.set(e.turnId, { baz, kullanilan: ayni?.uygulanan ?? s })
        if (ayni) {
          tur = {
            turnId: e.turnId,
            ...(ayni.uygulanan ? { seviye: ayni.uygulanan } : {}),
            ...(ayni.uygulananModel ? { model: ayni.uygulananModel } : {}),
          }
        }
      }
    } catch {
      // efor modu hiçbir zaman turu durdurmaz
    }

    const yeniden = tur && tur.turnId === e.turnId ? tur : null
    const oturumda =
      oturumSeviyesi && gorulen && oturumSeviyesi !== gorulen ? oturumSeviyesi : undefined
    const seviye = yeniden?.seviye ?? oturumda
    const model = yeniden?.model
    if (!seviye && !model) return yield* next(e)
    return yield* next({ ...e, ...(seviye ? { effort: seviye } : {}), ...(model ? { model } : {}) })
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    try {
      const cikti = e.usage?.output_tokens ?? 0
      if (e.agentId !== undefined) {
        if (cikti > 0) await ajanGuncelle($, e.agentId, a => ({ ...a, cikti: a.cikti + cikti }))
      } else if (e.usage) {
        await turSonu($, e.turnId, cikti)
      } else {
        turlar.delete(e.turnId)
      }
      if (e.agentId !== undefined) {
        await akisAjaniBitti($, e.agentId)
        const durum: AjanSatiri['durum'] = e.reason === 'answer' ? 'bitti' : e.reason === 'aborted' ? 'durdu' : 'hata'
        await ajanGuncelle($, e.agentId, a => (a.isAkisi ? { ...a, durum } : a))
      } else if (e.reason === 'answer' && (await read($, oturum)).ultra === 'istendi') {
        await ultraYaz($, 'kullanilmadi')
      }
    } catch {
      // kayıt tutulamasa da tur biter
    }
    return r
  })

  // Yalnız izler: çağrı, izin sorusu ve sonuç olduğu gibi kalır.
  on('tool.call', { tool: 'Workflow' }, async ($, e, next) => {
    const r = await next(e)
    try {
      if (e.agentId === undefined) {
        const olmadi = r.deny !== undefined || r.isError === true
        await ultraYaz($, olmadi ? 'baslamadi' : 'basladi')
        if (!olmadi) await akisBasladi($, r.result)
      }
    } catch {
      // durum gösterilemese de iş akışı sürer
    }
    return r
  })

  // İş akışının bittiğini ilk haber veren kayıt budur; kişi durdurduğunda başka haber gelmez.
  on('session.append', { door: 'queue' }, async ($, e, next) => {
    const r = await next(e)
    try {
      const b = bildirimCoz(e.message.content)
      if (b && (await akisBitti($, b.taskId))) await ultraSonu($, b.durum === 'completed' ? 'bitti' : 'durdu')
    } catch {
      // gösterge güncellenemese de bildirim iletilir
    }
    return r
  })

  on('classic.Stop', async ($, e, next) => {
    try {
      // Liste yoksa bilinmiyor demektir, bitti demek değil.
      if (e.background_tasks && (await akislariDenetle($, e.background_tasks))) await ultraSonu($, 'bitti')
    } catch {
      // yedek denetim; tur yine biter
    }
    return next(e)
  })

  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    try {
      if (r && !r.deny && r.agentId && e.workflow) await akisAjaniBasladi($, e.workflow.runId, r.agentId)
    } catch {
      // gösterge güncellenemese de ajan başlar
    }
    try {
      if (r && !r.deny && r.agentId) {
        const ayar = await ayarOku($)
        ajanGorulen.delete(r.agentId)
        await ajanEkle($, {
          id: r.agentId,
          ad: e.description || e.subagentType,
          tur: e.subagentType,
          durum: 'calisiyor',
          model: r.model,
          oneri: yerelSiniflandir(e.prompt, ayar.dil).seviye,
          cikti: 0,
          ...(e.workflow ? { isAkisi: true } : {}),
        })
      }
    } catch {
      // panel güncellenemese de ajan başlar
    }
    return r
  })

  on('agent.report', async ($, e, next) => {
    const r = await next(e)
    try {
      const durum: AjanSatiri['durum'] =
        e.status === 'completed' ? 'bitti' : e.status === 'failed' ? 'hata' : 'durdu'
      await ajanGuncelle($, e.agentId, a => ({ ...a, durum }))
    } catch {
      // panel güncellenemese de rapor iletilir
    }
    return r
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const [ayar, o, list, ist] = await Promise.all([
      ayarOku($),
      read($, oturum),
      read($, ajanlar),
      read($, istatistik),
    ])
    const efor = calisanEfor()
    // Düğmeye basıldığında ayar yeniden okunur: çizimden sonra komutla değişmiş olabilir.
    const eylem = {
      acKapa: async () => {
        const a = await ayarOku($)
        await acKapa($, a, !a.acik)
      },
      mod: async (mod: Mod) => {
        await ayarDegistir($, await ayarOku($), { acik: true, mod })
        if (mod === 'sor') await update($, oturum, x => ({ ...x, sorma: false }))
        // Eski modun şeridi kalmasın; yeni mod sonraki mesajda konuşur.
        await update($, oneri, () => null)
      },
      secici: async () => {
        const a = await ayarOku($)
        await ayarDegistir($, a, { secici: !a.secici })
      },
      ultracode: async (u: UltracodeModu) => {
        const a = await ayarOku($)
        await ultracodeAyarla($, a, u)
        if (!a.acik) await acKapa($, { ...a, ultracode: u }, true)
      },
      dil: async () => {
        const a = await ayarOku($)
        await ayarYaz($, a, { dil: a.dil === 'tr' ? 'en' : 'tr' })
      },
      izinMenusu: async () => {
        if (await menuyuAc($, 'izin')) return
        $.ui.toast(METIN[(await ayarOku($)).dil].izinAcilamadi)
      },
      eforMenusu: async () => {
        if (await menuyuAc($, 'efor')) return
        $.ui.toast(METIN[(await ayarOku($)).dil].eforMenusuAcilamadi)
      },
    }
    return paneliCiz($, e, {
      dil: ayar.dil,
      ayar,
      eylem,
      ana: { ...(efor ? { efor } : {}), ...(sonModel ? { model: sonModel } : {}) },
      ...(o.kilit ? { kilit: o.kilit } : {}),
      ...(o.ultra ? { ultra: o.ultra } : {}),
      ajanlar: list,
      istatistik: ist,
    })
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    let o: Oneri | null = null
    let ayar: Ayar | undefined
    let ultra: UltraDurum | undefined
    let sayi: AkisSayisi | undefined
    try {
      sayi = await akisSayisi($)
      o = await read($, oneri)
      ultra = (await read($, oturum)).ultra
      ayar = await ayarOku($)
    } catch {
      // okunamazsa şerit çizilmez, istem alanı bozulmaz
    }
    if (e.props.hasSurvey) return next(e)
    const dil = ayar?.dil ?? 'en'
    const kart = ayar?.acik ? sayi : undefined
    // Kart çıkınca "başladı" yazısı tekrar olur.
    const alt = o
      ? serit($, e, o, dil, kart && ultra === 'basladi' ? undefined : ultra)
      : ayar?.acik && ayar.mod === 'oto'
        ? otoSatiri($, e, ayar)
        : undefined
    if (!kart) return alt ?? next(e)
    const { Box } = $.ui.resolve(e)
    return (
      <Box flexDirection="column" rowGap="xs">
        {ultraKarti($, e, kart, dil)}
        {alt ?? (await next(e))}
      </Box>
    )
  })

  // Sağ altta, model ve efor seçicisinin yanında: kişinin ultracode'u aradığı yer.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    let sayi: AkisSayisi | undefined
    try {
      if ((await ayarOku($)).acik) sayi = await akisSayisi($)
    } catch {
      // okunamazsa etiket çizilmez
    }
    if (!sayi) return next(e)
    const etiket = ultraEtiketi(sayi)
    if (e.surface !== 'desktop') return next({ ...e, props: { ...e.props, modes: [...e.props.modes, etiket] } })
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={1}>
        {await next(e)}
        <Text bold color="autoAccept">{`● ${etiket}`}</Text>
      </Box>
    )
  })

  on('command.run', { command: 'efor' }, async ($, e) => ({ text: await eforKomutu($, e.args.trim()) }))
}
