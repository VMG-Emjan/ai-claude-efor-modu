import { expect, mock, test } from 'claude-code/testing'

import { bosIstatistik, fark, svgGrafik, turEkle, turKaydi } from './istatistik'
import { kuralCoz, kurallariUygula } from './kurallar'
import type { Kural } from './kurallar'
import { devamModeli, modelKarari } from './model'
import {
  baglamYaz,
  benzerlik,
  cevabiCoz,
  seviyeHesapla,
  tekrarMi,
  tekrarSeviyesi,
  ultracodeUygunMu,
  ultracodeYazildiMi,
  yerelSiniflandir,
  yerelYeniIs,
} from './siniflandir'
import type { Boyutlar, Tavsiye } from './siniflandir'
import { bildirimCoz, ultraEtiketi } from './ultra'

// ---------------------------------------------------------------- ortak kurulum

const BAND = {
  plugin: 'efor-modu',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 12,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 12 },
    view: {},
  },
} as const

const PANE = {
  plugin: 'efor-modu',
  component: 'Pane',
  requestId: 'efor',
  props: {
    title: 'Efor',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const ADIM_SONU = (e: { turnId: string; index: number }) => ({
  turnId: e.turnId,
  index: e.index,
  answer: '',
  toolUses: [],
  stopReason: 'end_turn' as const,
  usage: null,
})

type Kayit = {
  sorular: string[]
  komutlar: string[]
  eforlar: unknown[]
  modeller: unknown[]
  askSorulari: string[]
  durumlar: (string | undefined)[]
  secici: string[]
  acilan: string[]
  notlar: string[]
  araclar: string[]
  uyarilar: string[]
  saat: { advance: (ms: number) => Promise<unknown> }
}

/**
 * Motorun yerine geçen kancalar. `cevaplar` sırayla Haiku'nun cevapları (son cevap tekrar
 * kullanılır); `secim` soru penceresinde seçilecek seçeneğin sırası (0, 1, 2).
 */
const kur = (
  on: any,
  cevaplar: string[],
  depo: Record<string, unknown> = {},
  secenekler: { secim?: number; cwd?: string; mesajlar?: { role: string; text: string }[]; haikuSusar?: boolean; izin?: 'allow' | 'ask'; workflow?: boolean } = {},
) => {
  mock.store(on, { dil: 'tr', mod: 'sor', ...depo })
  const saat = mock.clock(on) as any
  const k: Kayit = { saat, secici: [], acilan: [], notlar: [], araclar: [], uyarilar: [], sorular: [], komutlar: [], eforlar: [], modeller: [], askSorulari: [], durumlar: [] }
  on('model.complete', (_: unknown, e: { prompt: string }) => {
    const cevap = cevaplar[Math.min(k.sorular.length, cevaplar.length - 1)] ?? ''
    k.sorular.push(e.prompt)
    if (secenekler.haikuSusar) return new Promise<never>(() => {})
    return { value: { isAnswered: true, text: cevap, usage: { input_tokens: 10, output_tokens: 5 } } }
  })
  on('command.run', (_: unknown, e: { command: string; args: string }) => {
    k.komutlar.push(`${e.command} ${e.args}`.trim())
    return { text: '' }
  })
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.messages', () => ({
    value: (
      secenekler.mesajlar ?? [{ role: 'assistant', text: 'Raporu hazırladım, istersen tabloya da dökerim.' }]
    ).map(m => ({ ...m, toolUses: [] })),
  }))
  on('session.cwd', () => ({ value: secenekler.cwd ?? 'C:/Users/u/Desktop/Proje' }))
  on('ui.status', (_: unknown, e: unknown) => {
    k.durumlar.push(typeof e === 'string' ? e : (e as { text?: string } | undefined)?.text)
    return { value: undefined }
  })
  on('ui.toast', (_: unknown, e: any) => {
    k.uyarilar.push(typeof e === 'string' ? e : e.text)
    return { value: undefined }
  })
  on('ui.open', (_: unknown, e: { id: string }) => {
    k.acilan.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => ({ value: undefined }))
  // $.ui.ask, AskUserQuestion aracının bir çağrısıdır: cevabı motor yerine burası verir.
  on('tool.call', (_: unknown, e: { tool: string; questions?: { question: string; options: { label: string }[] }[] }) => {
    k.araclar.push(e.tool)
    if (e.tool.endsWith('set_session_effort')) k.secici.push((e as unknown as { effort: string }).effort)
    if (e.tool !== 'AskUserQuestion' || !e.questions?.[0]) return { result: {} }
    const q = e.questions[0]
    k.askSorulari.push(q.question)
    const secilen = q.options[secenekler.secim ?? 1]?.label ?? ''
    return { result: { questions: e.questions, answers: { [q.question]: secilen } } }
  })
  on('tool.check', (_: unknown, e: { tool: string }) => ({
    decision: e.tool.endsWith('set_session_effort') ? (secenekler.izin ?? 'ask') : 'allow',
  }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('tool.list', () => ({ value: secenekler.workflow ? [{ name: 'Workflow' }] : [] }) as any)
  on('prompt.submit', (_: unknown, e: { text: string; context?: readonly string[] }) => {
    k.notlar.push(...(e.context ?? []))
    return { text: e.text }
  })
  on('turn.step', async function* (
    _: unknown,
    e: { turnId: string; index: number; effort?: unknown; model?: unknown; agentId?: string },
  ) {
    if (e.agentId === undefined) {
      k.eforlar.push(e.effort)
      k.modeller.push(e.model)
    }
    return ADIM_SONU(e)
  })
  on('turn.complete', (_: unknown, e: { answer: string; usage?: unknown }) => ({ text: e.answer, usage: e.usage }))
  let ajanNo = 0
  on('agent.spawn', () => ({ model: 'claude-sonnet-5-5', agentId: `ajan-${++ajanNo}` }))
  on('agent.report', (_: unknown, e: { text: string }) => ({ text: e.text }))
  return k
}

const bekle = async (kosul: () => boolean | Promise<boolean>) => {
  for (let i = 0; i < 50000; i++) {
    if (await kosul()) return
    await Promise.resolve()
  }
}

const efor = (args: string) =>
  ({
    command: 'efor',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 100 },
  }) as const

const istem = (text: string) => ({ text, wait: false, origin: { kind: 'sdk' } }) as const

const adim = async ($: any, turnId: string, index: number, effort: string, model = 'claude-opus-5-5') => {
  for await (const _ of $.turn.step({ turnId, index, model, effort, messageCount: 1 })) {
    // parçaları tüket
  }
}

// Motorun damgaladığı alanların tamamı gerekmez: test yalnız kullanılanları verir.
const turBitti = (turnId: string, output_tokens: number): any => ({
  turnId,
  answer: '',
  durationMs: 1000,
  isAborted: false,
  reason: 'answer' as const,
  usage: { input_tokens: 100, output_tokens, model: 'claude-opus-5-5' },
})

/** Boyutlu bir Haiku cevabı. */
const boyutlu = (
  o: Partial<Record<'risk' | 'scope' | 'verify' | 'duration' | 'ambiguity', number>> & {
    new_task?: boolean
    why?: string
  },
) =>
  JSON.stringify({
    risk: 0,
    scope: 1,
    verify: 0,
    duration: 0,
    ambiguity: 0,
    best_one_shot: false,
    new_task: true,
    why: 'x',
    ...o,
  })

const DUSUK = boyutlu({ scope: 0, why: 'Kısa özet' })
const YUKSEK = boyutlu({ risk: 2, scope: 2, verify: 2, why: 'Finansal iş' })

// ---------------------------------------------------------------- 1. sor modu ve "bir daha sorma"

test('sor modu: efor uymazsa sorar, "evet" önerilen eforu bu tura uygular', async ($, on) => {
  const k = kur(on, [DUSUK], {}, { secim: 0 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  expect(k.askSorulari.length).toBe(1)
  expect(k.askSorulari[0]).toContain("Low'luk")
  expect(k.eforlar).toEqual(['low'])
})

/** İstem kutusunun üstündeki satırın ilk yazısı; satır yoksa boş. */
const seritYazisi = async ($: any): Promise<string> => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const yazi = (await ui.find({ type: 'Text' }))?.text ?? ''
  await ui.unmount()
  return yazi
}

test('ayar yokken oto mod gelir: sormadan uygular ve açık olduğu görünür', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: undefined }, { secim: 0 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await seritYazisi($)).toContain('Efor modu açık · oto')
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  expect(k.askSorulari.length).toBe(0)
  expect(k.eforlar).toEqual(['low'])
})

test('kapalıyken ve sor modunda "oto açık" satırı çıkmaz; kayıtlı sor modu korunur', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: 'sor' }, { secim: 0 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await seritYazisi($)).not.toContain('Efor modu')
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  expect(k.askSorulari.length).toBe(1)
  await $.command.run(efor('oto'))
  await $.command.run(efor('kapat'))
  expect(await seritYazisi($)).not.toContain('Efor modu')
})

test('sor modu: "devam et" seçilince efor değişmez, şerit çıkmaz', async ($, on) => {
  const k = kur(on, [DUSUK], {}, { secim: 1 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  expect(k.eforlar).toEqual(['max'])
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'gec' })).toBeUndefined()
  await ui.unmount()
})

test('"bu oturumda bir daha sorma": sonraki uyumsuzlukta soru yerine şerit çıkar', async ($, on) => {
  const k = kur(on, [DUSUK, DUSUK], {}, { secim: 2 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  expect(k.askSorulari.length).toBe(1)
  expect(k.eforlar).toEqual(['max'])

  await $.prompt.submit(istem('Şu e-postayı da kısaca özetle lütfen'))
  await adim($, 't2', 0, 'max')
  expect(k.askSorulari.length).toBe(1)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Button', key: 'gec' })) !== undefined)
  expect((await ui.find({ type: 'Button', key: 'gec' }))?.text).toBe("Low'a geç")
  await ui.unmount()

  // /efor sor sormayı geri açar
  expect((await $.command.run(efor('sor'))).text).toContain('Sor modu')
  expect((await $.command.run(efor('durum'))).text).not.toContain('sormuyor')
})

// ---------------------------------------------------------------- 2. iş kilidi

test('iş kilidi: aynı işin devamında efor aşağı zıplamaz, yeni işte serbest kalır', async ($, on) => {
  const k = kur(
    on,
    [YUKSEK, boyutlu({ scope: 0, new_task: false, why: 'Küçük düzeltme' }), boyutlu({ scope: 0 })],
    { mod: 'oto' },
  )
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu ayın bordro hesaplarını baştan sona kontrol et'))
  await adim($, 't1', 0, 'medium')
  expect(k.eforlar).toEqual(['high'])

  await $.prompt.submit(istem('şu satırı da düzelt'))
  await adim($, 't2', 0, 'medium')
  expect(k.eforlar[1]).toBe('high')

  // kısa onay Haiku çağırmadan kilitte kalır
  const once = k.sorular.length
  await $.prompt.submit(istem('evet'))
  await adim($, 't3', 0, 'medium')
  expect(k.sorular.length).toBe(once)
  expect(k.eforlar[2]).toBe('high')

  await $.prompt.submit(istem('Yeni bir konu: bana 10 tane başlık fikri ver'))
  await adim($, 't4', 0, 'medium')
  expect(k.eforlar[3]).toBe('low')
})

// ---------------------------------------------------------------- 3. puanlı algoritma

test('seviye hesaplama boyutlardan sabit kurala göre çıkar', () => {
  const b = (o: Partial<Boyutlar>): Boyutlar => ({
    risk: 0,
    kapsam: 1,
    dogrulama: 0,
    sure: 0,
    belirsizlik: 0,
    enIyisi: false,
    ...o,
  })
  expect(seviyeHesapla(b({ kapsam: 0 }))).toBe('low')
  expect(seviyeHesapla(b({}))).toBe('medium')
  expect(seviyeHesapla(b({ risk: 2 }))).toBe('high')
  expect(seviyeHesapla(b({ dogrulama: 2 }))).toBe('high')
  expect(seviyeHesapla(b({ kapsam: 2, belirsizlik: 1 }))).toBe('high')
  expect(seviyeHesapla(b({ kapsam: 2 }))).toBe('medium')
  expect(seviyeHesapla(b({ kapsam: 3, sure: 2 }))).toBe('xhigh')
  expect(seviyeHesapla(b({ kapsam: 3, risk: 2 }))).toBe('xhigh')
  expect(seviyeHesapla(b({ kapsam: 3, sure: 2, enIyisi: true }))).toBe('max')
  expect(seviyeHesapla(b({ kapsam: 3, sure: 1 }))).toBe('medium')
  expect(seviyeHesapla(b({ kapsam: 0, risk: 1 }))).toBe('low')
  expect(seviyeHesapla(b({ kapsam: 0, risk: 1, dogrulama: 1 }))).toBe('medium')
  expect(seviyeHesapla(b({ kapsam: 0, risk: 2 }))).toBe('high')
})

test('boyutlu cevap çözülür, sınır dışı değerler kırpılır, new_task okunur', () => {
  const t = cevabiCoz(
    '{"risk":9,"scope":3,"verify":1,"duration":2,"ambiguity":-1,"best_one_shot":false,"new_task":false,"why":"Büyük iş."}',
  )
  expect(t?.seviye).toBe('xhigh')
  expect(t?.boyut).toEqual({ risk: 3, kapsam: 3, dogrulama: 1, sure: 2, belirsizlik: 0, enIyisi: false, parcali: 0 })
  expect(t?.yeniIs).toBe(false)
  expect(t?.gerekce).toBe('Büyük iş')
})

test('yerel kurallar kelime başından eşleşir ve devam mesajlarını tanır', () => {
  expect(yerelSiniflandir('Bu dosyaları tarihe göre sırala ve listele').seviye).toBe('low')
  expect(
    yerelSiniflandir('Bu taxi uygulamasının ekranına bir buton ekle ve rengini ayarla lütfen').seviye,
  ).toBe('medium')
  expect(yerelSiniflandir('Kira sözleşmesini incele').seviye).toBe('high')
  expect(yerelSiniflandir('Canlı veritabanındaki kayıtları temizle').boyut?.risk).toBe(3)
  expect(
    yerelSiniflandir('Bu author listesini alfabetik yaz ve tabloya dök, başlıkları da düzenle').boyut?.risk,
  ).toBe(0)
  expect(yerelYeniIs('evet')).toBe(false)
  expect(yerelYeniIs('şunu da düzelt')).toBe(false)
  expect(yerelYeniIs('Sıfırdan bir web uygulaması yap')).toBe(true)
})

// ---------------------------------------------------------------- 4. kurallar

test('kural çözme: Türkçe/İngilizce sözcükler, tırnaklı klasör, hatalı biçim', () => {
  const r = kuralCoz('klasör "Tekla MCP" en-az high', 1)
  expect('kural' in r && r.kural).toEqual({
    id: 1,
    tur: 'klasor',
    desen: 'tekla mcp',
    yazilan: 'Tekla MCP',
    sinir: 'min',
    seviye: 'high',
  })
  const r2 = kuralCoz('word contract at-most extra', 2)
  expect('kural' in r2 && r2.kural.seviye).toBe('xhigh')
  expect(kuralCoz('klasör x en-az ultra', 3)).toEqual({ hata: 'seviye' })
  expect(kuralCoz('dosya x en-az high', 3)).toEqual({ hata: 'bicim' })
})

test('kural uygulama: min yükseltir, max düşürür, çelişkide min kazanır', () => {
  const k = (o: Partial<Kural>): Kural => ({
    id: 1,
    tur: 'klasor',
    desen: 'tekla',
    yazilan: 'Tekla',
    sinir: 'min',
    seviye: 'high',
    ...o,
  })
  expect(kurallariUygula('low', [k({})], 'C:/Desktop/Tekla MCP', 'x').seviye).toBe('high')
  expect(kurallariUygula('low', [k({})], 'C:/Desktop/Katalog', 'x').seviye).toBe('low')
  expect(kurallariUygula('xhigh', [k({ sinir: 'max', seviye: 'medium' })], 'C:/Tekla', 'x').seviye).toBe(
    'medium',
  )
  expect(
    kurallariUygula('low', [k({ id: 1, sinir: 'max', seviye: 'low' }), k({ id: 2 })], '/tekla', 'x').seviye,
  ).toBe('high')
  expect(kurallariUygula('low', [k({ tur: 'kelime', desen: 'sozlesme' })], '/', 'Sözleşmeyi oku').seviye).toBe(
    'high',
  )
})

test('/efor kural ekle, liste, sil ve klasör kuralının sınıflandırmaya etkisi', async ($, on) => {
  kur(on, [DUSUK], {}, { cwd: 'C:/Users/u/Desktop/Çalışma/Tekla MCP' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(efor('kural ekle klasör "Tekla MCP" en-az high'))).text).toContain(
    'Kural 1 eklendi',
  )
  expect((await $.command.run(efor('kural liste'))).text).toContain('1. klasör "Tekla MCP" → en az High')

  const r = await $.command.run(efor('bu notları kısaca özetle'))
  expect(r.text).toContain('Önerilen efor: High')
  expect(r.text).toContain('Kural uygulandı')

  expect((await $.command.run(efor('kural sil 1'))).text).toContain('silindi')
  expect((await $.command.run(efor('kural sil 7'))).text).toContain('bulunamadı')
  expect((await $.command.run(efor('kural liste'))).text).toContain('Henüz kural yok')
})

// ---------------------------------------------------------------- 5. token kaydı

test('tasarruf hesabı ve istatistik birikimi', () => {
  expect(fark('max', 'low', 450)).toBe(3550)
  expect(fark('medium', 'medium', 1000)).toBe(0)
  expect(fark('low', 'high', 1700)).toBeLessThan(0)
  const i = turEkle(turEkle(bosIstatistik(), turKaydi('max', 'low', 450)), turKaydi('medium', 'medium', 1000))
  expect(i.turSayisi).toBe(2)
  expect(i.tasarruf).toBe(3550)
  expect(i.dagilim.low).toBe(1)
  const svg = svgGrafik(i, 'tr')
  expect(svg.startsWith('<svg')).toBe(true)
  expect(svg).toContain('kazanç')
  expect(svg).not.toContain('<script')
})

test('tur bitince durum satırı kazancı ya da "uygundu" bilgisini söyler', async ($, on) => {
  const k = kur(on, [DUSUK, boyutlu({ why: 'Günlük iş' })], { mod: 'sor' }, { secim: 0 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  await $.turn.complete(turBitti('t1', 900))
  expect(k.durumlar.some(d => d?.includes('token kazandın'))).toBe(true)

  await $.prompt.submit(
    istem('Müşteri listesini okuyup her biri için kişisel bir e-posta taslağı hazırlayan bir script yaz'),
  )
  await adim($, 't2', 0, 'medium')
  await $.turn.complete(turBitti('t2', 2000))
  expect(k.durumlar.some(d => d?.includes('Medium uygundu') && d.includes("High'da"))).toBe(true)

  const ist = await $.command.run(efor('istatistik'))
  expect(ist.text).toContain('Bu oturum: 2 tur')
  expect(ist.text).toContain('Low')
})

test('oto mod: efor zaten uysa da çalışan seviye görünür, ayarla karşılaştırma ve token satırı çıkmaz', async ($, on) => {
  const k = kur(on, [boyutlu({ why: 'Günlük iş' }), DUSUK], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Müşteri listesine bir tarih filtresi ekle'))
  await adim($, 't1', 0, 'medium')
  expect(await seritYazisi($)).toContain("Bu mesaj Medium'da çalışıyor")
  await $.turn.complete(turBitti('t1', 900))

  // Haiku tur başlamadan cevap verse de "sen Medium'dasın" uyarısı görünmez.
  await $.prompt.submit(istem('Yeni konu: bu notları kısaca özetle'))
  await bekle(() => k.sorular.length === 2)
  expect(await seritYazisi($)).toContain('Efor modu açık · oto')
  await adim($, 't2', 0, 'xhigh')
  expect(await seritYazisi($)).toContain("Bu mesaj Low'da çalışıyor")
  await $.turn.complete(turBitti('t2', 900))
  // Alttaki durum satırı seçicinin yerini daraltmasın diye oto modda hep boştur.
  expect(k.durumlar.length).toBeGreaterThan(0)
  expect(k.durumlar.every(d => d === undefined)).toBe(true)
  expect((await $.command.run(efor(''))).text).toContain('Low')
})

test('oto mod: araca izin varsa uygulamanın seçicisi de uygulanan seviyeye gelir', async ($, on) => {
  const k = kur(on, [DUSUK, DUSUK], { mod: 'oto' }, { izin: 'allow' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  await bekle(() => k.secici.length === 1)
  expect(k.secici).toEqual(['low'])
  // Seçici zaten Low'daysa yeniden çağrılmaz.
  await $.prompt.submit(istem('Yeni konu: şu e-postayı kısaca özetle'))
  await adim($, 't2', 0, 'low')
  expect(k.secici).toEqual(['low'])
})

test('seçici eşitlenince kişinin kendi ayarı unutulmaz: kazanç ona göre hesaplanır, oto kapanınca geri gelir', async ($, on) => {
  const k = kur(on, [DUSUK, DUSUK], { mod: 'oto' }, { izin: 'allow' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  await $.turn.complete(turBitti('t1', 450))
  await bekle(() => k.secici.length === 1)
  // İkinci mesajda motor artık bizim koyduğumuz Low'u gösterir; karşılaştırma yine Extra ile yapılır.
  await $.prompt.submit(istem('Yeni konu: şu e-postayı kısaca özetle'))
  await adim($, 't2', 0, 'low')
  await $.turn.complete(turBitti('t2', 450))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const grafik = (await ui.find({ type: 'Svg' }))?.props.source as string
  expect(grafik.match(/Extra → Low/g)?.length).toBe(2)
  await ui.press({ key: 'ayar-acik' })
  await bekle(() => k.secici.length === 2)
  expect(k.secici).toEqual(['low', 'xhigh'])
  await ui.unmount()
})

test('kişi seçiciyi elle değiştirdiyse geri dönülecek ayar o olur', async ($, on) => {
  const k = kur(on, [DUSUK, DUSUK], { mod: 'oto' }, { izin: 'allow' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  await $.turn.complete(turBitti('t1', 450))
  await bekle(() => k.secici.length === 1)
  await $.prompt.submit(istem('Yeni konu: şu e-postayı kısaca özetle'))
  await adim($, 't2', 0, 'high')
  await $.turn.complete(turBitti('t2', 450))
  await bekle(() => k.secici.length === 2)
  await $.command.run(efor('sor'))
  await bekle(() => k.secici.length === 3)
  expect(k.secici).toEqual(['low', 'low', 'high'])
})

test('araca izin yoksa ya da eşitleme kapalıysa seçiciye dokunulmaz, efor yine uygulanır', async ($, on) => {
  const k = kur(on, [DUSUK, DUSUK], { mod: 'oto' }, { izin: 'ask' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  await $.turn.complete(turBitti('t1', 100))
  expect(k.eforlar).toEqual(['low'])
  expect(k.secici).toEqual([])
})

test('/efor seçici kapat: izin olsa da seçiciye dokunulmaz', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: 'oto' }, { izin: 'allow' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(efor('seçici kapat'))).text).toContain('kapalı')
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  await $.turn.complete(turBitti('t1', 100))
  expect(k.eforlar).toEqual(['low'])
  expect(k.secici).toEqual([])
})

test('panel düğmeleri: modu aç/kapa, mod seç, dil değiştir', async ($, on) => {
  const k = kur(on, [DUSUK, DUSUK], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const bas = async (key: string) => {
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    await ui.press({ key })
    await ui.unmount()
  }
  const etiket = async (key: string) => {
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const yazi = (await ui.find({ type: 'Button', key }))?.text
    await ui.unmount()
    return yazi
  }
  expect(await etiket('ayar-acik')).toBe('Açık')
  await bas('ayar-acik')
  expect(await etiket('ayar-acik')).toBe('Kapalı')
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  expect(k.eforlar).toEqual(['xhigh'])

  // Bir mod seçmek kapalı pluginı da açar.
  await bas('ayar-oto')
  expect(await etiket('ayar-acik')).toBe('Açık')
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't2', 0, 'xhigh')
  expect(k.eforlar).toEqual(['xhigh', 'low'])

  await bas('ayar-dil')
  expect(await etiket('ayar-acik')).toBe('On')
  await bas('ayar-oneri')
  expect((await $.command.run(efor(''))).text?.toLowerCase()).toContain('suggest')
})

test('şeritteki Ayarlar düğmesi paneli açar', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'ayarlar' })
  await ui.unmount()
  expect(k.acilan).toEqual(['efor'])
})

// ---------------------------------------------------------------- ultracode

const DENETIM =
  '{"risk":1,"scope":3,"verify":2,"duration":1,"ambiguity":0,"parallel":2,"best_one_shot":false,"new_task":true,"retry":false,"why":"tüm proje denetimi"}'
const ultraKur = async ($: any, on: any, ultracode: string | undefined, secenekler: object = {}, cevap = DENETIM) => {
  const k = kur(on, [cevap], { mod: 'oto', ...(ultracode ? { ultracode } : {}) }, { workflow: true, ...secenekler })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  return k
}

test('ultracode kararı: büyük ve bölünebilir iş; zor ama tek parça iş değil', () => {
  expect(ultracodeUygunMu(cevabiCoz(DENETIM)?.boyut)).toBe(true)
  expect(ultracodeUygunMu(cevabiCoz(DENETIM.replace('"parallel":2', '"parallel":0'))?.boyut)).toBe(false)
  expect(ultracodeUygunMu(cevabiCoz(DENETIM.replace('"scope":3', '"scope":1'))?.boyut)).toBe(false)
  expect(ultracodeUygunMu(undefined)).toBe(false)
  expect(ultracodeUygunMu(yerelSiniflandir('tüm projeyi güvenlik açısından incele').boyut)).toBe(true)
  expect(ultracodeUygunMu(yerelSiniflandir('fatura kdv hesabı yanlış, düzelt').boyut)).toBe(false)
  expect(ultracodeYazildiMi('Ultracode ile yap')).toBe(true)
  expect(ultracodeYazildiMi('`ultracode` ne demek')).toBe(false)
})

test('ultracode varsayılanı Sor: evet denirse not eklenir, hayır denirse eklenmez', async ($, on) => {
  const k = await ultraKur($, on, undefined, { secim: 0 })
  await $.prompt.submit(istem('Tüm projeyi baştan sona denetle'))
  expect(k.askSorulari.length).toBe(1)
  expect(k.notlar.length).toBe(1)
  expect(k.notlar[0]).toContain('answered yes')
  await adim($, 't1', 0, 'low')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Text', text: /yalnız bu iş için istendi/ })) !== undefined)
  await ui.unmount()
})

test('ultracode Sor: hayır ve "bir daha sorma"', async ($, on) => {
  const k = await ultraKur($, on, 'sor', { secim: 2 })
  await $.prompt.submit(istem('Tüm projeyi baştan sona denetle'))
  await adim($, 't1', 0, 'low')
  await $.turn.complete(turBitti('t1', 10))
  await $.prompt.submit(istem('Yeni konu: bütün sistemi güvenlik için incele'))
  expect(k.askSorulari.length).toBe(1)
  expect(k.notlar).toEqual([])
})

test('ultracode Oto sormadan ister; Kapalı hiç karışmaz; Workflow yoksa istenmez', async ($, on) => {
  const k = await ultraKur($, on, 'oto')
  await $.prompt.submit(istem('Tüm projeyi baştan sona denetle'))
  expect(k.askSorulari).toEqual([])
  expect(k.notlar.length).toBe(1)
  await adim($, 't1', 0, 'low')
  await $.turn.complete(turBitti('t1', 10))
  expect((await $.command.run(efor('ultracode kapat'))).text).toContain('kapalı')
  await $.prompt.submit(istem('Yeni konu: bütün sistemi güvenlik için incele'))
  expect(k.notlar.length).toBe(1)
})

test('ultracode: Workflow aracı yoksa Oto da not eklemez', async ($, on) => {
  const k = await ultraKur($, on, 'oto', { workflow: false })
  await $.prompt.submit(istem('Tüm projeyi baştan sona denetle'))
  expect(k.notlar).toEqual([])
})

test('kişi ultracode yazdıysa sorulmaz ve efor High altına inmez', async ($, on) => {
  const k = await ultraKur($, on, 'sor', {}, DUSUK)
  await $.prompt.submit(istem('ultracode ile notları özetle'))
  await adim($, 't1', 0, 'medium')
  expect(k.askSorulari).toEqual([])
  expect(k.notlar).toEqual([])
  expect(k.eforlar).toEqual(['high'])
})

test('ultracode durumu: istendi, başladı, başlayamadı, kullanılmadı; yeni mesajda silinir', async ($, on) => {
  let cevap: object = { result: { status: 'async_launched' } }
  on('tool.call', { tool: 'Workflow' }, () => cevap as any)
  await ultraKur($, on, undefined, { secim: 0 })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const gorunur = (text: RegExp) => bekle(async () => (await ui.find({ type: 'Text', text })) !== undefined)
  const iste = () => $.prompt.submit(istem('Yeni konu: tüm projeyi baştan sona denetle'))

  await iste()
  await gorunur(/yalnız bu iş için istendi/)
  expect(await $.tool.call({ tool: 'Workflow', script: 'x' } as any)).toMatchObject(cevap)
  await gorunur(/bu iş için başladı/)
  // Başladıysa tur bitince "kullanılmadı" denmez.
  await adim($, 't1', 0, 'low')
  await $.turn.complete(turBitti('t1', 10))
  await gorunur(/bu iş için başladı/)

  await iste()
  cevap = { deny: 'kişi izin vermedi' }
  await $.tool.call({ tool: 'Workflow', script: 'x' } as any)
  await gorunur(/başlayamadı/)

  await iste()
  await adim($, 't3', 0, 'low')
  await $.turn.complete(turBitti('t3', 10))
  await gorunur(/ultracode kullanmadı/)

  await $.prompt.submit(istem('tamam'))
  await gorunur(/Büyük işlerde başlamadan sana sorar/)
  // İstenmemiş işte modelin kendi çağrısı durum yazmaz.
  await $.tool.call({ tool: 'Workflow', script: 'x' } as any)
  await gorunur(/Büyük işlerde başlamadan sana sorar/)
  await ui.unmount()
})

const bildirim = (id: string, durum: string) =>
  `<task-notification>\n<task-id>${id}</task-id>\n<status>${durum}</status>\n<summary>x</summary>\n</task-notification>`
const kuyruga = ($: any, text: string) =>
  $.session.append({ door: 'queue', origin: { kind: 'engine' }, message: { type: 'user', content: [{ type: 'text', text }] } })
const ETIKET = { plugin: 'efor-modu', component: 'SessionMode', props: { modes: [] } } as const

test('iş akışı bildirimi: yalnız motorun zarfı okunur, kişinin yazdığı sayılmaz', () => {
  expect(bildirimCoz([{ type: 'text', text: bildirim('w1', 'killed') }])).toEqual({ taskId: 'w1', durum: 'killed' })
  expect(bildirimCoz(bildirim('w1', 'completed'))).toEqual({ taskId: 'w1', durum: 'completed' })
  expect(bildirimCoz([{ type: 'text', text: `şuna bak: ${bildirim('w1', 'completed')}` }])).toBeUndefined()
  expect(bildirimCoz([{ type: 'text', text: 'devam et' }])).toBeUndefined()
  expect(bildirimCoz(undefined)).toBeUndefined()
  expect(ultraEtiketi({ calisan: 0, biten: 0 })).toBe('Ultracode')
  expect(ultraEtiketi({ calisan: 5, biten: 3 })).toBe('Ultracode 3/8')
})

const canliKur = async ($: any, on: any) => {
  let no = 0
  on('tool.call', { tool: 'Workflow' }, () => ({ result: { status: 'async_launched', taskId: `w${++no}`, runId: `r${no}` } }) as any)
  on('session.append', (_: unknown, e: any, next: any) => next(e))
  on('classic.Stop', () => ({}) as any)
  on('ui.render', { component: 'SessionMode' }, ($$: any, e: any) => $$.ui.resolve(e).Text({ children: '' }))
  await ultraKur($, on, undefined, { secim: 0 })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  return {
    ui,
    gorunur: (text: RegExp) => bekle(async () => (await ui.find({ type: 'Text', text })) !== undefined),
    yok: (text: RegExp) => bekle(async () => (await ui.find({ type: 'Text', text })) === undefined),
    baslat: () => $.tool.call({ tool: 'Workflow', script: 'x' } as any),
    ajan: (runId: string) =>
      $.agent.spawn({ description: 'a', subagentType: 'x', prompt: 'incele', workflow: { runId, agentIndex: 1 } } as any),
    ajanBitti: (agentId: string) => $.turn.complete({ ...turBitti(agentId, 5), agentId } as any),
  }
}

test('ultracode kartı: ajanları sayar, yeni mesajda kalır, bildirim gelince kapanır', async ($, on) => {
  const k = await canliKur($, on)
  await $.prompt.submit(istem('Tüm projeyi baştan sona denetle'))
  await adim($, 't1', 0, 'low')
  await k.yok(/Ultracode çalışıyor/)
  await k.baslat()
  await k.gorunur(/Ultracode çalışıyor/)
  await k.gorunur(/ajanlar başlıyor/)
  await k.ajan('r1')
  await k.ajan('r1')
  await k.gorunur(/2 ajan çalışıyor · 0 bitti/)
  // Ajanlar arasındaki boşlukta da iş sürüyordur.
  await k.ajanBitti('ajan-1')
  await k.ajanBitti('ajan-2')
  await k.gorunur(/0 ajan çalışıyor · 2 bitti/)
  await $.prompt.submit(istem('bu arada notları özetle'))
  await k.gorunur(/Ultracode çalışıyor/)
  // Başka bir görevin bildirimi ve kişinin mesajı kapatmaz.
  await kuyruga($, bildirim('baska', 'completed'))
  await kuyruga($, 'w1 completed')
  await k.gorunur(/Ultracode çalışıyor/)
  await kuyruga($, bildirim('w1', 'completed'))
  await k.yok(/Ultracode çalışıyor/)
  // Aynı bildirim ikinci kez gelebilir.
  await kuyruga($, bildirim('w1', 'completed'))
  await k.yok(/Ultracode çalışıyor/)
  await k.ui.unmount()
})

test('ultracode kartı: durdurulan iş, iki iş akışı ve kaçan bildirim', async ($, on) => {
  const k = await canliKur($, on)
  await $.prompt.submit(istem('Tüm projeyi baştan sona denetle'))
  await adim($, 't1', 0, 'low')
  await k.baslat()
  await k.baslat()
  await kuyruga($, bildirim('w1', 'completed'))
  await k.gorunur(/Ultracode çalışıyor/)
  await kuyruga($, bildirim('w2', 'killed'))
  await k.yok(/Ultracode çalışıyor/)
  await k.gorunur(/bitmeden durdu/)
  // Bildirim kaçarsa motorun görev listesi düzeltir; liste yoksa bilinmiyordur.
  await k.baslat()
  await k.gorunur(/Ultracode çalışıyor/)
  await $.classic.Stop({ hook_event_name: 'Stop' } as any)
  await $.classic.Stop({ hook_event_name: 'Stop', background_tasks: [{ id: 'w3', type: 'workflow', status: 'running' }] } as any)
  await k.gorunur(/Ultracode çalışıyor/)
  await $.classic.Stop({ hook_event_name: 'Stop', background_tasks: [] } as any)
  await k.yok(/Ultracode çalışıyor/)
  await k.ui.unmount()
})

test('ultracode etiketi seçicinin yanında yalnız iş akışı sürerken görünür', async ($, on) => {
  const k = await canliKur($, on)
  const alt = await $.ui.mount({ ...ETIKET, surface: 'desktop' } as any)
  expect(await alt.find({ type: 'Text', text: /Ultracode/ })).toBeUndefined()
  await k.baslat()
  await k.ajan('r1')
  await bekle(async () => (await alt.find({ type: 'Text', text: /● Ultracode 0\/1/ })) !== undefined)
  await kuyruga($, bildirim('w1', 'completed'))
  await bekle(async () => (await alt.find({ type: 'Text', text: /Ultracode/ })) === undefined)
  await alt.unmount()
  await k.ui.unmount()
})

test('uygulamanın Ultracode anahtarı açıksa efor High altına inmez ve seçiciye dokunulmaz', async ($, on) => {
  on('settings.read', (_: unknown, e: any) => ({ value: e.source === 'flag' ? { ultracode: true } : {} }) as any)
  const k = kur(on, [DUSUK], { mod: 'oto' }, { izin: 'allow' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as any)
  await $.prompt.submit(istem('Bu notları kısaca özetle'))
  await adim($, 't1', 0, 'medium')
  expect(k.eforlar).toEqual(['high'])
  expect(k.secici).toEqual([])
})

test('iş akışının ajanı kendi turu bitince panelde bitti olur; sıradan ajan raporunu bekler', async ($, on) => {
  await ultraKur($, on, undefined)
  const baslat = (workflow?: object) =>
    $.agent.spawn({ description: workflow ? 'akış ajanı' : 'tek ajan', subagentType: 'x', prompt: 'incele', ...(workflow ? { workflow } : {}) } as any)
  await baslat({ runId: 'wf_1' })
  await baslat()
  await $.turn.complete({ ...turBitti('u1', 5), agentId: 'ajan-1' } as any)
  await $.turn.complete({ ...turBitti('u2', 5), agentId: 'ajan-2' } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Text', text: /bitti/ })) !== undefined)
  expect(await ui.find({ type: 'Text', text: /çalışıyor/ })).toBeDefined()
  await ui.unmount()
})

test('panelde ultracode düğmeleri: Oto, Sor, Kapalı', async ($, on) => {
  await ultraKur($, on, undefined)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const secili = async (u: string) => (await ui.find({ type: 'Button', key: `ayar-ultra-${u}` }))?.props.variant
  expect(await secili('sor')).toBe('primary')
  await ui.press({ key: 'ayar-ultra-oto' })
  await bekle(async () => (await secili('oto')) === 'primary')
  await ui.press({ key: 'ayar-ultra-kapali' })
  await bekle(async () => (await secili('kapali')) === 'primary')
  expect(await secili('oto')).toBe('secondary')
  await ui.unmount()
})

test('izin modu düğmesi yalnızca uygulamanın menüsünü açar, mod değiştirmez', async ($, on) => {
  const k = kur(on, [DUSUK])
  const calisan: string[][] = []
  let kod = 0
  on('process.run', (_: unknown, e: any) => {
    calisan.push([...e.argv])
    return { value: { exitCode: kod, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.session.start({ source: 'startup', cwd: 'C:/x' } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'ayar-izin' })
  await bekle(async () => calisan.length === 1)
  expect(calisan[0]?.[0]).toBe('powershell.exe')
  // Öndeki pencere Claude değilse tuşlardan önce çıkılır.
  const betik = calisan[0]?.at(-1) ?? ''
  expect(betik.indexOf('exit 3') > 0 && betik.indexOf('exit 3') < betik.indexOf('::keybd_event(')).toBe(true)
  expect(k.uyarilar).toEqual([])
  // Açılamazsa kısayol söylenir.
  kod = 3
  await ui.press({ key: 'ayar-izin' })
  await bekle(async () => k.uyarilar.length === 1)
  expect(k.uyarilar[0]).toContain('Ctrl+Shift+M')
  // Efor menüsünün düğmesi kendi kısayoluna basar.
  kod = 0
  await ui.press({ key: 'ayar-efor-menu' })
  await bekle(async () => calisan.length === 3)
  expect(calisan[2]?.at(-1)).toContain('0x45')
  expect(calisan[0]?.at(-1)).toContain('0x4D')
  expect(k.araclar).toEqual([])
  await ui.unmount()
})

test('izin modu satırı terminalde görünmez', async ($, on) => {
  kur(on, [DUSUK])
  await $.session.start({ source: 'startup', cwd: 'C:/x' } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', key: 'ayar-izin' })).toBeUndefined()
  await ui.unmount()
})

// ---------------------------------------------------------------- 6. model önerisi ve oto model

const tav = (o: Partial<Tavsiye> & { b?: Partial<Boyutlar> }): Tavsiye => ({
  seviye: 'medium',
  gerekce: '',
  kaynak: 'model',
  yeniIs: true,
  ...o,
  boyut: { risk: 0, kapsam: 1, dogrulama: 0, sure: 0, belirsizlik: 0, enIyisi: false, ...o.b },
})

test('model kararı: yanlış modele atamayı önleyen kurallar', () => {
  const opus = 'claude-opus-5-5'
  const sonnet = 'claude-sonnet-5-5'
  // Opus'ta risksiz yeni orta iş: Sonnet önerilir ve oto uygular.
  expect(modelKarari(tav({}), opus)).toEqual({ oneri: 'sonnet', oto: 'sonnet' })
  // Basit iş: Haiku önerilir ama oto en fazla Sonnet'e düşürür.
  expect(modelKarari(tav({ seviye: 'low', b: { kapsam: 0 } }), opus)).toEqual({ oneri: 'haiku', oto: 'sonnet' })
  // Sonnet'te basit iş: Haiku önerilir, oto dokunmaz.
  expect(modelKarari(tav({ seviye: 'low', b: { kapsam: 0 } }), sonnet)).toEqual({ oneri: 'haiku' })
  // İşin devamı: model değişmez.
  expect(modelKarari(tav({ yeniIs: false }), opus)).toEqual({})
  // Yerel tahmin yetmez.
  expect(modelKarari(tav({ kaynak: 'yerel' }), opus)).toEqual({})
  // Biraz belirsizlik ya da risk varsa düşürülmez.
  expect(modelKarari(tav({ b: { belirsizlik: 1 } }), opus)).toEqual({})
  expect(modelKarari(tav({ b: { risk: 1 } }), opus)).toEqual({})
  // Hata affetmeyen iş: her zaman yükseltilir.
  expect(modelKarari(tav({ seviye: 'high', b: { risk: 2 } }), sonnet)).toEqual({ oneri: 'opus', oto: 'opus' })
  expect(modelKarari(tav({ seviye: 'high' }), 'claude-haiku-5-5')).toEqual({ oneri: 'opus', oto: 'opus' })
  // Tanınmayan modele dokunulmaz.
  expect(modelKarari(tav({ seviye: 'high' }), 'claude-fable-5-2')).toEqual({})
})

test('oto model: yeni risksiz işte Sonnet seçer, işin devamında aynı modelde kalır', async ($, on) => {
  const k = kur(on, [boyutlu({ why: 'Günlük iş' }), boyutlu({ scope: 0, new_task: false }), YUKSEK], {
    mod: 'oneri',
    modelOto: true,
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('LinkedIn için bu videodan bir post yaz'))
  await adim($, 't1', 0, 'medium')
  await adim($, 't1', 1, 'medium')
  expect(k.modeller).toEqual(['sonnet', 'sonnet'])

  await $.prompt.submit(istem('biraz daha kısalt'))
  await adim($, 't2', 0, 'medium')
  expect(k.modeller[2]).toBe('sonnet')

  await $.prompt.submit(istem('Bu ayın bordro hesaplarını baştan sona kontrol et'))
  await adim($, 't3', 0, 'medium')
  expect(k.modeller[3]).toBe('claude-opus-5-5')
})

test('oto model kapalıyken model yalnız önerilir, şeritte buton çıkar', async ($, on) => {
  const k = kur(on, [boyutlu({ why: 'Günlük iş' })], { mod: 'oneri' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('LinkedIn için bu videodan bir post yaz'))
  await adim($, 't1', 0, 'medium')
  expect(k.modeller).toEqual(['claude-opus-5-5'])
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Button', key: 'model' })) !== undefined)
  expect((await ui.find({ type: 'Button', key: 'model' }))?.text).toBe("Sonnet'e geç")
  await ui.press({ key: 'model' })
  expect(k.komutlar).toContain('model sonnet')
  await ui.unmount()
})

test('panel: çalışan seviyeyi ve seçili modun açıklamasını gösterir, seçili düğme öne çıkar', async ($, on) => {
  kur(on, [DUSUK], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'xhigh')
  await $.turn.complete(turBitti('t1', 500))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Low$/ }))?.text).toBe('Low')
  expect(await ui.find({ type: 'Text', text: /her mesajda kendisi seçer/ })).toBeDefined()
  expect((await ui.find({ type: 'Button', key: 'ayar-oto' }))?.props.variant).toBe('primary')
  expect((await ui.find({ type: 'Button', key: 'ayar-sor' }))?.props.variant).toBe('secondary')
  await ui.press({ key: 'ayar-sor' })
  await bekle(async () => (await ui.find({ type: 'Text', text: /önce sana sorar/ })) !== undefined)
  await ui.unmount()
})

// ---------------------------------------------------------------- 7. ajan paneli

test('panel: ana sohbetin ve alt ajanların eforunu, durumunu ve token grafiğini gösterir', async ($, on) => {
  kur(on, [DUSUK], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(efor('panel'))).text).toContain('panel')

  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  await $.turn.complete(turBitti('t1', 500))

  await $.agent.spawn({ prompt: 'Depoda login kodunu bul', description: 'Login kodunu ara', subagentType: 'Explore' } as any)
  const ajanAdimi = $.turn.step({
    turnId: 'a1',
    index: 0,
    model: 'claude-sonnet-5-5',
    effort: 'medium',
    messageCount: 1,
    agentId: 'ajan-1',
  })
  for await (const _ of ajanAdimi) {
    // tüket
  }

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Login kodunu ara/ }))?.text).toContain('Login kodunu ara')
    expect((await ui.find({ type: 'Text', text: /çalışıyor/ }))?.text).toContain('Medium')
    if (surface === 'desktop') {
      expect(await ui.find({ type: 'Svg' })).toBeDefined()
    } else {
      expect((await ui.find({ type: 'Text', text: /█/ }))?.text).toContain('Low')
    }
    await ui.unmount()
  }

  await $.agent.report({
    agentId: 'ajan-1',
    subagentType: 'Explore',
    provider: { plugin: 'engine', tier: 'core' },
    status: 'completed',
    text: 'bulundu',
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Text', text: /bitti/ })) !== undefined)
  expect((await ui.find({ type: 'Text', text: /bitti/ }))?.text).toContain('bitti')
  await ui.unmount()
})

// ---------------------------------------------------------------- 8. İngilizce arayüz

test('/efor dil en: şerit ve komutlar İngilizce olur', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: 'oneri' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(efor('dil en'))).text).toBe('Interface language: English.')
  await $.prompt.submit(istem('Summarize these meeting notes briefly'))
  await adim($, 't1', 0, 'max')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Button', key: 'gec' })) !== undefined)
  expect((await ui.find({ type: 'Button', key: 'gec' }))?.text).toBe('Switch to Low')
  expect((await ui.find({ type: 'Button', key: 'model' }))?.text).toBe('Switch to Haiku')
  await ui.unmount()
  expect((await $.command.run(efor('help'))).text).toContain('Effort mode ON')
  expect(k.sorular.length).toBe(1)
})

// ---------------------------------------------------------------- 9. gözden geçirmede bulunan durumlar

test('model düşürme: süre, "en iyisi", yüksek kilit ve yerel devam tahmini engeller', () => {
  const opus = 'claude-opus-5-5'
  expect(modelKarari(tav({ b: { sure: 2 } }), opus)).toEqual({})
  expect(modelKarari(tav({ b: { enIyisi: true } }), opus)).toEqual({})
  expect(modelKarari(tav({}), opus, { kilitSeviyesi: 'high' })).toEqual({})
  expect(modelKarari(tav({}), opus, { yerelYeniIs: false })).toEqual({})
  expect(modelKarari(tav({}), opus, { kilitSeviyesi: 'medium', yerelYeniIs: true })).toEqual({
    oneri: 'sonnet',
    oto: 'sonnet',
  })
})

test('işin devamı: kilit modeli zayıfsa güçlüsü seçilir, kişinin elle seçtiği model korunur', () => {
  const riskli = tav({ seviye: 'high', yeniIs: false, b: { risk: 3 } })
  const kolay = tav({ yeniIs: false })
  // Kilit Sonnet, devam riskli: Opus.
  expect(devamModeli(riskli, 'claude-opus-5-5', 'sonnet', 'opus')).toBe('opus')
  // Kilit Sonnet, devam kolay: Sonnet'te kalır.
  expect(devamModeli(kolay, 'claude-opus-5-5', 'sonnet', 'opus')).toBe('sonnet')
  // Kişi işin ortasında modeli değiştirdi: kilit modeli uygulanmaz.
  expect(devamModeli(kolay, 'claude-sonnet-5-5', 'sonnet', 'opus')).toBeUndefined()
  expect(devamModeli(kolay, 'claude-fable-5-2', 'sonnet', 'opus')).toBeUndefined()
})

test('oto model: riskli devam mesajı kilitteki düşük modeli Opus\'a çıkarır', async ($, on) => {
  const k = kur(
    on,
    [boyutlu({ why: 'Günlük iş' }), boyutlu({ risk: 3, scope: 1, new_task: false, why: 'Canlı sistem' })],
    { mod: 'oneri', modelOto: true },
  )
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('LinkedIn için bu videodan bir post yaz'))
  await adim($, 't1', 0, 'medium')
  expect(k.modeller[0]).toBe('sonnet')
  await $.prompt.submit(istem('şimdi de bunu canlı sisteme yükle'))
  await adim($, 't2', 0, 'medium')
  expect(k.modeller[1]).toBe('claude-opus-5-5')
})

test('öneriler bir istek için bir kez sayılır; "bir daha sorma" aynı istekte şerit açmaz', async ($, on) => {
  kur(on, [DUSUK], {}, { secim: 2 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
  await adim($, 't1', 0, 'max')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'gec' })).toBeUndefined()
  await ui.unmount()
  expect((await $.command.run(efor('istatistik'))).text).toContain('Öneriler: 1')
})

test('kısa iş istekleri onay sayılmaz: kilit varken "fix" gibi bir istek sınıflandırılır', async ($, on) => {
  const k = kur(on, [YUKSEK, DUSUK], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu ayın bordro hesaplarını baştan sona kontrol et'))
  await adim($, 't1', 0, 'medium')
  await $.prompt.submit(istem('fix'))
  await bekle(() => k.sorular.length === 2)
  expect(k.sorular.length).toBe(2)
})

test('arayüz varsayılan olarak İngilizcedir, /efor dil tr Türkçeye çevirir', async ($, on) => {
  mock.store(on, {})
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(efor(''))).text).toContain('Effort mode ON')
  expect((await $.command.run(efor('lang tr'))).text).toBe('Arayüz dili: Türkçe.')
  expect((await $.command.run(efor(''))).text).toContain('Efor modu AÇIK')
})

// ---------------------------------------------------------------- 10. bağlam ayarı ve tekrar tespiti

const GECMIS = [
  { role: 'user', text: 'eski istek bir' },
  { role: 'assistant', text: 'eski cevap bir' },
  { role: 'user', text: 'Login formundaki hata mesajını düzelt' },
  { role: 'assistant', text: 'Hata mesajını düzelttim, form artık doğru uyarıyı gösteriyor.' },
  { role: 'user', text: 'kaydet butonunu da mavi yap' },
  { role: 'assistant', text: 'Butonu mavi yaptım.' },
]

test('bağlam ayarı: son N tur okunur, 0 bağlamı kapatır, sınır dışı değer reddedilir', async ($, on) => {
  const k = kur(on, [boyutlu({})], { baglam: 2 }, { mesajlar: GECMIS })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Profil sayfasına bir avatar alanı ekle'))
  await bekle(() => k.sorular.length === 1)
  expect(k.sorular[0]).toContain('[user]: Login formundaki hata mesajını düzelt')
  expect(k.sorular[0]).toContain('[assistant]: Butonu mavi yaptım.')
  expect(k.sorular[0]).not.toContain('eski istek bir')

  expect((await $.command.run(efor('baglam 0'))).text).toContain('Bağlam kapalı')
  await $.prompt.submit(istem('Profil sayfasına bir avatar alanı daha ekle'))
  await bekle(() => k.sorular.length === 2)
  expect(k.sorular[1]).not.toContain('<context>')

  expect((await $.command.run(efor('baglam 11'))).text).toContain('0 ile 10')
  expect((await $.command.run(efor('baglam'))).text).toContain('son 0 tur')
  expect((await $.command.run(efor('baglam 5'))).text).toContain('son 5 tur')
})

test('bağlam metni her mesajın sonunu tutar ve rolleri yazar', () => {
  const uzun = 'a'.repeat(700) + 'SON'
  const metin = baglamYaz([{ rol: 'user', metin: 'kısa' }, { rol: 'assistant', metin: uzun }])
  expect(metin).toContain('[user]: kısa')
  expect(metin).toContain('[assistant]: …')
  expect(metin.endsWith('SON')).toBe(true)
  expect(metin.length).toBeLessThan(650)
})

test('tekrar tespiti: tekrar sözleri ve önceki isteğe benzeyen istek', () => {
  expect(tekrarMi('hâlâ olmadı', [])).toBe(true)
  expect(tekrarMi('Yine aynı hata çıkıyor', [])).toBe(true)
  expect(tekrarMi('It still does not work', [])).toBe(true)
  expect(tekrarMi('same error again', [])).toBe(true)
  expect(tekrarMi('Login formundaki hata mesajını düzelt lütfen', ['Login formundaki hata mesajını düzelt'])).toBe(true)
  expect(tekrarMi('Profil sayfasına avatar ekle', ['Login formundaki hata mesajını düzelt'])).toBe(false)
  expect(tekrarMi('teşekkürler, güzel oldu', [])).toBe(false)
  expect(tekrarMi('yine aynı şekilde diğer sayfaya da uygula', [])).toBe(false)
  expect(tekrarMi('aynı sonuç çıktı, süper olmuş', [])).toBe(false)
  expect(tekrarMi('tekrar bak bakalım başka eksik var mı', [])).toBe(false)
  expect(benzerlik('a b c', '')).toBe(0)
  expect(tekrarSeviyesi('low', undefined)).toBe('high')
  expect(tekrarSeviyesi('medium', 'high')).toBe('xhigh')
  expect(tekrarSeviyesi('low', 'xhigh')).toBe('xhigh')
  expect(tekrarSeviyesi('max', 'medium')).toBe('xhigh')
})

test('düzelmeyen iş tekrar istenince efor her seferinde bir kademe yükselir (en fazla Extra)', async ($, on) => {
  const k = kur(on, [boyutlu({ why: 'Hata düzeltme' }), DUSUK, DUSUK, DUSUK], { mod: 'oto' }, { mesajlar: GECMIS })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Kayıt formuna e-posta doğrulaması ekle'))
  await adim($, 't1', 0, 'low')
  expect(k.eforlar[0]).toBe('medium')

  await $.prompt.submit(istem('hâlâ olmadı, yine aynı hata'))
  await adim($, 't2', 0, 'low')
  expect(k.eforlar[1]).toBe('high')

  await $.prompt.submit(istem('yine olmadı'))
  await adim($, 't3', 0, 'low')
  expect(k.eforlar[2]).toBe('xhigh')

  await $.prompt.submit(istem('hâlâ aynı sorun'))
  await adim($, 't4', 0, 'low')
  expect(k.eforlar[3]).toBe('xhigh')
})

test('Haiku önceki mesajlara bakıp "tekrar değil" derse benzer istek yükseltilmez', async ($, on) => {
  const degil = JSON.stringify({ risk: 0, scope: 1, verify: 0, duration: 0, ambiguity: 0, new_task: true, retry: false, why: 'x' })
  const k = kur(on, [degil], { mod: 'oto' }, { mesajlar: GECMIS })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Login formundaki hata mesajını düzelt'))
  await adim($, 't1', 0, 'low')
  expect(k.eforlar).toEqual(['medium'])
})

test('kişinin "en fazla" kuralı tekrar yükseltmesinden de üstündür', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: 'oto' }, { mesajlar: GECMIS, cwd: 'C:/Isler/Katalog' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run(efor('kural ekle klasör Katalog en-fazla medium'))
  await $.prompt.submit(istem('hâlâ olmadı, yine aynı hata'))
  await adim($, 't1', 0, 'low')
  expect(k.eforlar).toEqual(['medium'])
})

test('Haiku hata verirse tur yerel kuralların seviyesiyle çalışır; kısa mesaj Low sayılmaz', async ($, on) => {
  const k = kur(on, ['anlaşılmaz'], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('yeni sürümü canlıya al'))
  await adim($, 't1', 0, 'low')
  await $.prompt.submit(istem('Yeni konu: stok kartına barkod alanı ekle'))
  await adim($, 't2', 0, 'low')
  expect(k.eforlar).toEqual(['high', 'medium'])
})

test('Haiku 6 saniyede yetişmezse tur beklemeyi bırakır, yerel seviyeyle çalışır', async ($, on) => {
  const k = kur(on, [DUSUK], { mod: 'oto' }, { haikuSusar: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('yeni sürümü canlıya al'))
  let bitti = false
  const tur = adim($, 't1', 0, 'low').then(() => {
    bitti = true
  })
  for (let i = 0; i < 200 && !bitti; i++) {
    await k.saat.advance(100)
    await Promise.resolve()
  }
  await tur
  expect(k.eforlar).toEqual(['high'])
})

test('Haiku "retry" derse tekrar sözü olmasa da yükseltilir', async ($, on) => {
  const tekrar = JSON.stringify({ risk: 0, scope: 1, verify: 0, duration: 0, ambiguity: 0, new_task: true, retry: true, why: 'x' })
  const k = kur(on, [tekrar], { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Şu raporu bir daha hazırla bakalım'))
  await adim($, 't1', 0, 'low')
  expect(k.eforlar[0]).toBe('high')
  expect(cevabiCoz(tekrar)?.tekrar).toBe(true)
})
