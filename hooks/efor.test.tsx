import { expect, mock, test } from 'claude-code/testing'

import { atlanirMi, cevabiCoz, yerelSiniflandir } from './siniflandir'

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

const USAGE = { input_tokens: 10, output_tokens: 5 }

const ADIM_SONU = (e: { turnId: string; index: number }) => ({
  turnId: e.turnId,
  index: e.index,
  answer: '',
  toolUses: [],
  stopReason: 'end_turn' as const,
  usage: null,
})

/** Motorun yerine geçen ortak kancalar; Haiku'nun cevabını ve görülen eforları kaydeder. */
const kur = (on: any, cevap: string, depo: Record<string, unknown> = { mod: 'oneri' }) => {
  mock.store(on, { dil: 'tr', ...depo })
  mock.clock(on)
  const kayit = { sorular: [] as string[], komutlar: [] as string[], eforlar: [] as unknown[] }
  on('model.complete', (_: unknown, e: { prompt: string }) => {
    kayit.sorular.push(e.prompt)
    return { value: { isAnswered: true, text: cevap, usage: USAGE } }
  })
  on('command.run', (_: unknown, e: { command: string; args: string }) => {
    kayit.komutlar.push(`${e.command} ${e.args}`.trim())
    return { text: '' }
  })
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.messages', () => ({
    value: [{ role: 'assistant', text: 'İstersen login formunu React ile baştan kodlayabilirim.', toolUses: [] }],
  }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('prompt.submit', (_: unknown, e: { text: string }) => ({ text: e.text }))
  on('turn.step', async function* (_: unknown, e: { turnId: string; index: number; effort?: unknown }) {
    kayit.eforlar.push(e.effort)
    return ADIM_SONU(e)
  })
  return kayit
}

const bekle = async (kosul: () => Promise<boolean>) => {
  for (let i = 0; i < 50000; i++) {
    if (await kosul()) return
    await Promise.resolve()
  }
}

/** Kişinin yazdığı bir /efor komutu, motorun damgaladığı alanlarla. */
const efor = (args: string) =>
  ({
    command: 'efor',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 100 },
  }) as const

const istem = (text: string, kind: 'sdk' | 'composer' | 'task-notification' = 'sdk') =>
  ({ text, wait: false, origin: { kind } }) as const

const adim = async ($: any, turnId: string, index: number, effort: string) => {
  const akis = $.turn.step({ turnId, index, model: 'opus', effort, messageCount: 1 })
  for await (const _ of akis) {
    // parçaları tüket
  }
}

for (const surface of ['terminal', 'desktop'] as const) {
  test(`Max'ta basit iş: Low önerir, butona basınca /effort low çalışır (${surface})`, async ($, on) => {
    const kayit = kur(on, '{"level":"low","why":"Kısa bir özet işi"}')
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    await $.prompt.submit(istem('Bu toplantı notlarını kısaca özetle'))
    await adim($, 't1', 0, 'max')

    const ui = await $.ui.mount({ ...BAND, surface })
    await bekle(async () => (await ui.find({ type: 'Text', text: /Low'luk/ })) !== undefined)

    expect(kayit.sorular.length).toBe(1)
    expect((await ui.find({ type: 'Text', text: /Low'luk/ }))?.text).toContain("Max'ta kalmışsın")
    await ui.press({ key: 'gec' })
    expect(kayit.komutlar).toContain('effort low')
    expect((await ui.find({ type: 'Text', text: /alındı/ }))?.text).toContain("Low'a alındı")
    await ui.unmount()
  })
}

test('efor uygunsa şerit çıkmaz', async ($, on) => {
  const kayit = kur(on, '{"level":"medium","why":"Günlük iş"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('LinkedIn için bu videodan bir post yaz'))
  await adim($, 't1', 0, 'medium')
  await bekle(async () => kayit.sorular.length === 1)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'gec' })).toBeUndefined()
  await ui.unmount()
})

test('Low\'da kritik iş: yükseltmeyi önerir', async ($, on) => {
  kur(on, '{"level":"high","why":"Finansal, hata affetmez"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu ayın bordro hesaplarını kontrol et'))
  await adim($, 't1', 0, 'low')

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Button', key: 'gec' })) !== undefined)
  expect((await ui.find({ type: 'Button', key: 'gec' }))?.text).toBe("High'a çık")
  await ui.unmount()
})

test('/efor kapat sonrası Haiku çağrılmaz, /efor aç ile geri gelir', async ($, on) => {
  const kayit = kur(on, '{"level":"low","why":"x"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const kapat = await $.command.run(efor('kapat'))
  expect(kapat.text).toContain('kapatıldı')
  await $.prompt.submit(istem('Bu dosyaları tarihe göre sırala'))
  await adim($, 't1', 0, 'max')
  expect(kayit.sorular.length).toBe(0)

  const ac = await $.command.run(efor('Aç'))
  expect(ac.text).toContain('açıldı')
  await $.prompt.submit(istem('Bu dosyaları tarihe göre sırala'))
  expect(kayit.sorular.length).toBe(1)
})

test('kısa onaylar önceki cevapla birlikte değerlendirilir, bildirimler değerlendirilmez', async ($, on) => {
  const kayit = kur(on, '{"level":"medium","why":"Kodlama işi"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('evet yap'))
  await bekle(async () => kayit.sorular.length === 1)
  expect(kayit.sorular[0]).toContain('<context>')
  expect(kayit.sorular[0]).toContain('login formunu React')
  await $.prompt.submit(istem('Arka plan işi bitti, sonucu özetle', 'task-notification'))
  await $.prompt.submit(istem('k'))
  expect(kayit.sorular.length).toBe(1)
})

test('oto mod: turu önerilen eforla çalıştırır, Max yerine en fazla Extra seçer', async ($, on) => {
  const kayit = kur(on, '{"level":"low","why":"Basit yeniden yazım"}', { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Bu paragrafı daha kısa yeniden yaz'))
  await adim($, 't1', 0, 'max')
  await adim($, 't1', 1, 'max')
  expect(kayit.eforlar).toEqual(['low', 'low'])

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await bekle(async () => (await ui.find({ type: 'Text', text: /çalışıyor/ })) !== undefined)
  expect((await ui.find({ type: 'Text', text: /çalışıyor/ }))?.text).toContain("Bu mesaj Low'da çalışıyor")
  // Kişinin kendi ayarı (Max) oto modda anılmaz.
  expect(await ui.find({ type: 'Text', text: /Max/ })).toBeUndefined()
  await ui.unmount()
})

test('oto mod Max önerisini Extra olarak uygular', async ($, on) => {
  const kayit = kur(on, '{"level":"max","why":"Çok büyük iş"}', { mod: 'oto' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit(istem('Sıfırdan komple bir mobil uygulama yap, en iyisi olsun'))
  await adim($, 't1', 0, 'medium')
  expect(kayit.eforlar).toEqual(['xhigh'])
})

test('/efor <iş tarifi> bir öneri döner', async ($, on) => {
  kur(on, '{"level":"high","why":"Sözleşme incelemesi kritik"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(efor('kira sözleşmesini maddeler halinde incele'))
  expect(r.text).toContain('Önerilen efor: High')
  expect(r.text).toContain('/effort high')
})

test('Haiku cevabı bozuksa yerel kurallara düşer', async ($, on) => {
  kur(on, 'bilmiyorum')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(efor('sıfırdan uçtan uca bir web uygulaması geliştir'))
  expect(r.text).toContain('Önerilen efor: Extra')
})

test('yerel sınıflandırıcı ve cevap çözücü', () => {
  expect(yerelSiniflandir('Bana 10 tane YouTube başlık fikri ver').seviye).toBe('low')
  expect(yerelSiniflandir('Şu sözleşmeyi hukuki açıdan kontrol et').seviye).toBe('high')
  expect(yerelSiniflandir('Sıfırdan bir mobil uygulama yap').seviye).toBe('xhigh')
  expect(
    yerelSiniflandir(
      'Müşteri listesini okuyup her biri için kişiselleştirilmiş bir e-posta taslağı hazırlayan bir script yaz ve sonuçları tabloya dök',
    ).seviye,
  ).toBe('medium')
  expect(cevabiCoz('```json\n{"level":"xhigh","why":"Uzun iş"}\n```')).toEqual({
    seviye: 'xhigh',
    gerekce: 'Uzun iş',
    kaynak: 'model',
  })
  expect(cevabiCoz('{"level":"low","why":"Basit üretim görevi."}')?.gerekce).toBe('Basit üretim görevi')
  expect(cevabiCoz('{"level":"ultra"}')).toBeUndefined()
  expect(atlanirMi('Tamam!')).toBe(true)
  expect(atlanirMi('Raporu düzelt')).toBe(false)
})
