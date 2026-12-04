import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Oneri, Seviye } from '../types'
import {
  AD,
  SIRA,
  SISTEM,
  atlanirMi,
  bosMu,
  cevabiCoz,
  modelIstemi,
  sade,
  seviyeMi,
  yerelSiniflandir,
} from './siniflandir'
import type { Tavsiye } from './siniflandir'

// Şeridin gösterdiği öneri. Alanlar değişirse `shape` etiketini artır.
const oneri = atom({ plugin: 'efor-modu', key: 'oneri' } as const, null, { shape: 'oneri-1' })

type Ayar = { acik: boolean; mod: 'sor' | 'oneri' | 'oto'; yontem: 'model' | 'yerel' }

/** Kalıcı ayarlar ($.store, oturumlar arası). Varsayılan: açık, sor modu, Haiku ile. */
const ayarOku = async ($: EngineInterface): Promise<Ayar> => {
  const [acik, mod, yontem] = await Promise.all([
    $.store.get('acik'),
    $.store.get('mod'),
    $.store.get('yontem'),
  ])
  return {
    acik: acik !== false,
    mod: mod === 'oto' ? 'oto' : mod === 'oneri' ? 'oneri' : 'sor',
    yontem: yontem === 'yerel' ? 'yerel' : 'model',
  }
}

const baslik = (a: Ayar): string =>
  `⚡ Efor modu açık${a.mod === 'oto' ? ' · oto' : a.mod === 'oneri' ? ' · öneri' : ''}${a.yontem === 'yerel' ? ' · yerel' : ''}`

/** İşi sınıflandırır: Haiku'ya sorar, cevap gelmezse ücretsiz yerel kurallara düşer. */
const siniflandir = async (
  $: EngineInterface,
  metin: string,
  yontem: Ayar['yontem'],
  baglam = '',
): Promise<Tavsiye> => {
  if (yontem === 'model') {
    try {
      const r = await $.model.complete({
        model: 'haiku',
        system: SISTEM,
        prompt: modelIstemi(metin, baglam),
        maxTokens: 400,
        effort: 'low',
        timeoutMs: 10000,
      })
      if (r.isAnswered) {
        const t = cevabiCoz(r.text)
        if (t) return t
      }
    } catch {
      // yerel sınıflandırıcıya düş
    }
  }
  // Kısa onayda ("evet yap") yerel kurallar asıl işi önceki cevaptan okur.
  return yerelSiniflandir(atlanirMi(metin) && baglam ? `${baglam.slice(-1500)}\n${metin}` : metin)
}

/** Claude'un son cevabı: "evet yap", "şimdi kodla" gibi devam mesajlarının hangi işi başlattığını anlamak için. */
const sonCevap = async ($: EngineInterface): Promise<string> => {
  try {
    const mesajlar = await $.session.messages()
    if (!Array.isArray(mesajlar)) return ''
    for (let i = mesajlar.length - 1; i >= 0; i--) {
      const m = mesajlar[i]
      if (m && m.role === 'assistant' && m.text) return m.text
    }
  } catch {
    // bağlam olmadan sınıflandır
  }
  return ''
}

// Kullanıcının kendi yazdığı istemler: terminal, telefon/web köprüsü, masaüstü uygulaması (SDK).
const KULLANICI = new Set(['composer', 'bridge', 'sdk'])

type Bekleyen = {
  sira: number
  is: Promise<Tavsiye | undefined>
  tavsiye?: Tavsiye
  /** İsteğin turunun ilk adımında görülen efor. */
  mevcut?: Seviye
  /** Oto modda bu tura uygulanan seviye. */
  uygulanan?: Seviye
}

// Modülün kendi değişkenleri: yeniden yüklemede sıfırlanır, kalıcı olan $.store ve $.state'tir.
let sayac = 0
let bekleyen: Bekleyen | null = null
/** Ana döngünün son adımında görülen efor (oturumun kendi ayarı). */
let sonEfor: Seviye | undefined
/** /effort çalıştırılamazsa bu oturumda mod üzerinden uygulanan seviye. */
let oturumSeviyesi: Seviye | undefined
/** Oto modun ezdiği tur. */
let oto: { turnId: string; seviye: Seviye } | null = null

const etkinEfor = (gorulen: Seviye | undefined): Seviye | undefined => oturumSeviyesi ?? gorulen

async function degerlendir($: EngineInterface, b: Bekleyen): Promise<void> {
  if (bekleyen !== b || !b.tavsiye) return
  const mevcut = etkinEfor(b.mevcut ?? sonEfor)
  if (!mevcut) return
  const t = b.tavsiye

  // Sor modunda tek yol soru penceresidir: şerit çıkmaz, yalnız durum satırı güncellenir.
  if ((await ayarOku($)).mod === 'sor') {
    await update($, oneri, () => null)
    $.ui.status(
      b.uygulanan
        ? `⚡ Efor modu: bu tur ${AD[b.uygulanan].ad}`
        : `⚡ Efor modu: ${AD[mevcut].ad}`,
    )
    return
  }

  if (b.uygulanan) {
    const v: Oneri = {
      sira: b.sira,
      durum: 'oto',
      tavsiye: b.uygulanan,
      mevcut,
      gerekce: t.gerekce,
      kaynak: t.kaynak,
    }
    await update($, oneri, () => v)
    $.ui.status(`⚡ Efor modu · oto: bu tur ${AD[b.uygulanan].ad}`)
    return
  }

  if (t.seviye === mevcut) {
    await update($, oneri, () => null)
    $.ui.status(`⚡ Efor modu: ${AD[mevcut].ad} bu iş için uygun`)
    return
  }

  const v: Oneri = {
    sira: b.sira,
    durum: 'hazir',
    tavsiye: t.seviye,
    mevcut,
    gerekce: t.gerekce,
    kaynak: t.kaynak,
  }
  await update($, oneri, () => v)
  $.ui.status(`⚡ Efor modu: bu iş ${AD[t.seviye].lik}, sen ${AD[mevcut].da}sın`)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'efor',
      description: 'Efor modu: her isteğe uygun efor seviyesini önerir (aç, kapat, oto, durum ya da bir iş tarif et)',
      argumentHint: '[aç | kapat | oto | öneri | durum | iş tarifi]',
    })
    const ayar = await ayarOku($)
    $.ui.status(ayar.acik ? baslik(ayar) : undefined)
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta || !KULLANICI.has(e.origin.kind) || bosMu(e.text)) {
      return next(e)
    }
    const ayar = await ayarOku($)
    if (!ayar.acik) return next(e)

    const is = sonCevap($)
      .then(baglam => siniflandir($, e.text, ayar.yontem, baglam))
      .catch(() => undefined)
    const b: Bekleyen = { sira: ++sayac, is }
    bekleyen = b
    oto = null
    await update($, oneri, () => null)
    void is.then(t => {
      if (t && bekleyen === b) {
        b.tavsiye = t
        return degerlendir($, b)
      }
    }).catch(() => {
      // oturum kapanmış ya da eklenti yeniden yüklenmiş olabilir
    })
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) return yield* next(e)

    const gorulen = seviyeMi(e.effort) ? e.effort : undefined
    if (gorulen) sonEfor = gorulen

    try {
      const b = bekleyen
      if (e.index === 0 && b && b.mevcut === undefined && gorulen) {
        b.mevcut = gorulen
        const ayar = await ayarOku($)
        if (ayar.acik && ayar.mod === 'sor') {
          const t =
            b.tavsiye ??
            (await Promise.race([b.is, $.clock.sleep(6000).then(() => undefined)]))
          if (t) {
            b.tavsiye = t
            const simdiki = etkinEfor(gorulen)
            if (simdiki && t.seviye !== simdiki) {
              const evet = `${AD[t.seviye].ad} ile yap (önerilen)`
              const hayir = `${AD[simdiki].ad} ile devam et`
              let secim = hayir
              try {
                secim = await $.ui.ask(
                  `Bu iş ${AD[t.seviye].lik}${t.gerekce ? ` (${t.gerekce})` : ''}. Hangi eforla yapayım?`,
                  { options: [evet, hayir], header: 'Efor' },
                )
              } catch {
                // kapatıldıysa olduğu gibi devam
              }
              if (secim === evet) {
                b.uygulanan = t.seviye
                oto = { turnId: e.turnId, seviye: t.seviye }
              } else {
                bekleyen = null
                await update($, oneri, () => null)
              }
            }
          }
        } else if (ayar.acik && ayar.mod === 'oto') {
          const t =
            b.tavsiye ??
            (await Promise.race([b.is, $.clock.sleep(6000).then(() => undefined)]))
          if (t) {
            b.tavsiye = t
            // Max 4 kat token yer ve fazla düşünmeye yatkındır: oto mod en fazla Extra seçer.
            const hedef: Seviye = t.seviye === 'max' ? 'xhigh' : t.seviye
            if (hedef !== etkinEfor(gorulen)) {
              b.uygulanan = hedef
              oto = { turnId: e.turnId, seviye: hedef }
            }
          }
        }
        void degerlendir($, b)
      }
    } catch {
      // efor modu hiçbir zaman turu durdurmaz
    }

    if (oto && oto.turnId === e.turnId) return yield* next({ ...e, effort: oto.seviye })
    if (oturumSeviyesi && gorulen && oturumSeviyesi !== gorulen) {
      return yield* next({ ...e, effort: oturumSeviyesi })
    }
    return yield* next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const o = await read($, oneri)
    if (!o || e.props.hasSurvey) return next(e)

    const { Box, Text, Button } = $.ui.resolve(e)
    const gizle = () => update($, oneri, v => (v && v.sira === o.sira ? null : v))
    const gizleButonu = <Button key="gizle" label="Gizle" hotkey="2" dimColor onPress={gizle} />

    if (o.durum === 'oto') {
      return (
        <Box flexDirection="column">
          <Text>
            <Text bold color="claude">⚡ Efor modu · oto </Text>
            Bu tur {AD[o.tavsiye].da} çalışıyor; senin ayarın {AD[o.mevcut].ad}.
          </Text>
          {o.gerekce !== '' && <Text dimColor>{o.gerekce}</Text>}
          {gizleButonu}
        </Box>
      )
    }

    if (o.durum === 'gecildi') {
      return (
        <Box flexDirection="column">
          <Text>
            <Text bold color="success">✓ </Text>
            Efor {AD[o.tavsiye].a} alındı. Sonraki mesajlarda geçerli.
          </Text>
          {gizleButonu}
        </Box>
      )
    }

    const asagi = SIRA[o.tavsiye] < SIRA[o.mevcut]
    const fayda = asagi
      ? 'Düşük efor daha hızlı biter ve daha az token harcar.'
      : 'Yüksek efor işi birkaç kez kontrol ederek yapar.'
    const gec = async () => {
      await update($, oneri, (v): Oneri | null =>
        v && v.sira === o.sira ? { ...v, durum: 'gecildi' } : v,
      )
      try {
        await $.command.run({ command: 'effort', args: o.tavsiye })
      } catch {
        // /effort bu oturumda çalışmıyorsa seviyeyi mod kendisi uygular (yalnız bu oturum).
        oturumSeviyesi = o.tavsiye
        $.ui.toast(`/effort çalıştırılamadı; ${AD[o.tavsiye].ad} bu oturumda efor modu üzerinden uygulanacak.`)
      }
    }

    return (
      <Box flexDirection="column">
        <Text>
          <Text bold color="claude">⚡ Efor modu </Text>
          Bu iş {AD[o.tavsiye].lik} — sen {AD[o.mevcut].da} kalmışsın.
        </Text>
        <Text dimColor>
          {o.gerekce !== '' ? `${o.gerekce}. ` : ''}
          {fayda}
        </Text>
        <Box flexDirection="row" gap={1}>
          <Button
            key="gec"
            label={`${AD[o.tavsiye].a} ${asagi ? 'geç' : 'çık'}`}
            hotkey="1"
            variant="primary"
            onPress={gec}
          />
          {gizleButonu}
        </Box>
      </Box>
    )
  })

  on('command.run', { command: 'efor' }, async ($, e) => {
    const arg = e.args.trim()
    const k = sade(arg)
    const ayar = await ayarOku($)
    const yaz = async (yeni: Partial<Ayar>): Promise<Ayar> => {
      const a = { ...ayar, ...yeni }
      await Promise.all([
        $.store.set('acik', a.acik),
        $.store.set('mod', a.mod),
        $.store.set('yontem', a.yontem),
      ])
      $.ui.status(a.acik ? baslik(a) : undefined)
      return a
    }

    if (k === '' || k === 'durum' || k === 'yardim' || k === 'help') {
      const mevcut = etkinEfor(sonEfor)
      return {
        text: [
          `⚡ Efor modu ${ayar.acik ? 'AÇIK' : 'KAPALI'} · ${ayar.mod === 'oto' ? 'oto' : ayar.mod === 'oneri' ? 'öneri' : 'sor'} · sınıflandırma: ${ayar.yontem === 'yerel' ? 'yerel kurallar' : 'Haiku'}`,
          mevcut ? `Şu anki efor: ${AD[mevcut].ad}` : 'Şu anki efor: ilk mesajdan sonra görünür',
          '',
          '/efor aç · /efor kapat',
          '/efor oto: önerilen eforu her tura kendisi uygular (Max yerine en fazla Extra)',
          '/efor sor: efor uymazsa iş başlamadan sorar (varsayılan)',
          '/efor öneri: yalnızca öneri şeridi gösterir, sormaz',
          '/efor yerel: Haiku yerine ücretsiz anahtar kelime kuralları',
          '/efor model: Haiku ile sınıflandırır (varsayılan)',
          '/efor <iş tarifi>: o iş için hangi eforun uygun olduğunu söyler',
        ].join('\n'),
      }
    }
    if (['ac', 'acik', 'on'].includes(k)) {
      await yaz({ acik: true })
      return { text: 'Efor modu açıldı. Her isteğinde eforun uygun mu diye bakacağım.' }
    }
    if (['kapat', 'kapali', 'off'].includes(k)) {
      await yaz({ acik: false })
      bekleyen = null
      oto = null
      oturumSeviyesi = undefined
      await update($, oneri, () => null)
      return { text: 'Efor modu kapatıldı. Tekrar açmak için: /efor aç' }
    }
    if (['oto', 'otomatik', 'auto'].includes(k)) {
      await yaz({ acik: true, mod: 'oto' })
      return {
        text: 'Oto mod açık: önerilen efor her tura kendiliğinden uygulanır (en fazla Extra). Kayıtlı efor ayarın değişmez.',
      }
    }
    if (['sor', 'sorarak'].includes(k)) {
      await yaz({ acik: true, mod: 'sor' })
      return { text: 'Sor modu açık: efor işe uymazsa iş başlamadan hangi eforla yapacağımı sorarım.' }
    }
    if (['oneri', 'manuel'].includes(k)) {
      await yaz({ acik: true, mod: 'oneri' })
      return { text: 'Öneri modu açık: uygun olmayan eforda istem kutusunun üstünde öneri çıkar.' }
    }
    if (k === 'yerel') {
      await yaz({ yontem: 'yerel' })
      return { text: 'Sınıflandırma artık ücretsiz yerel kurallarla yapılıyor (Haiku çağrılmaz).' }
    }
    if (['model', 'haiku'].includes(k)) {
      await yaz({ yontem: 'model' })
      return { text: 'Sınıflandırma artık Haiku ile yapılıyor (her istekte küçük bir çağrı).' }
    }

    const t = await siniflandir($, arg, ayar.yontem)
    const mevcut = etkinEfor(sonEfor)
    return {
      text: [
        `Önerilen efor: ${AD[t.seviye].ad}${t.gerekce ? ` (${t.gerekce})` : ''}`,
        mevcut ? `Şu anki efor: ${AD[mevcut].ad}${mevcut === t.seviye ? ', uygun.' : ''}` : '',
        mevcut === t.seviye ? '' : `Geçmek için: /effort ${t.seviye}`,
      ]
        .filter(Boolean)
        .join('\n'),
    }
  })
}
