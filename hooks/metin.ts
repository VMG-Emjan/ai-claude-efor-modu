import type { Dil, ModelAile, Seviye, TurKaydi, UltraDurum } from '../types'
import { kisa } from './istatistik'
import type { Kural } from './kurallar'

/** Seviyelerin Türkçe ekleriyle yazımı ("Low'a geç", "Max'ta kalmışsın", "High'lık iş"). */
export const AD: Record<Seviye, { ad: string; a: string; da: string; lik: string }> = {
  low: { ad: 'Low', a: "Low'a", da: "Low'da", lik: "Low'luk" },
  medium: { ad: 'Medium', a: "Medium'a", da: "Medium'da", lik: "Medium'luk" },
  high: { ad: 'High', a: "High'a", da: "High'da", lik: "High'lık" },
  xhigh: { ad: 'Extra', a: "Extra'ya", da: "Extra'da", lik: "Extra'lık" },
  max: { ad: 'Max', a: "Max'a", da: "Max'ta", lik: "Max'lık" },
}

const MODEL: Record<ModelAile, { ad: string; a: string }> = {
  haiku: { ad: 'Haiku', a: "Haiku'ya" },
  sonnet: { ad: 'Sonnet', a: "Sonnet'e" },
  opus: { ad: 'Opus', a: "Opus'a" },
}

export type Mod = 'sor' | 'oneri' | 'oto'
/** Büyük, parçalara bölünebilen işlerde çok ajanlı çalışma: kendisi başlatır, sorar ya da karışmaz. */
export type UltracodeModu = 'oto' | 'sor' | 'kapali'
export type Ayar = {
  acik: boolean
  mod: Mod
  yontem: 'model' | 'yerel'
  dil: Dil
  modelOto: boolean
  panel: boolean
  /** Oto modda uygulamanın efor seçicisi de seçilen seviyeye getirilsin mi (yalnız kişi araca izin verdiyse). */
  secici: boolean
  ultracode: UltracodeModu
  /** Bağlam olarak okunan önceki tur sayısı (0 kapalı). */
  baglam: number
}

export type OturumOzeti = {
  tur: number
  cikti: number
  tasarruf: number
  oneriler: number
  kabul: number
  haiku: number
}

const MOD_ADI: Record<Dil, Record<Mod, string>> = {
  tr: { sor: 'sor', oneri: 'öneri', oto: 'oto' },
  en: { sor: 'ask', oneri: 'suggest', oto: 'auto' },
}

const kuralYazi: Record<Dil, (k: Kural) => string> = {
  tr: k =>
    `${k.tur === 'klasor' ? 'klasör' : 'kelime'} "${k.yazilan}" → ${k.sinir === 'min' ? 'en az' : 'en fazla'} ${AD[k.seviye].ad}`,
  en: k =>
    `${k.tur === 'klasor' ? 'folder' : 'word'} "${k.yazilan}" → ${k.sinir === 'min' ? 'at least' : 'at most'} ${AD[k.seviye].ad}`,
}

export const kuralSatiri = (dil: Dil, k: Kural): string => `${k.id}. ${kuralYazi[dil](k)}`

const yardimSatirlari = (ust: string[], komutlar: string[]): string =>
  [...ust.filter(Boolean), '', ...komutlar].join('\n')

const tr = {
  ad: (s: Seviye) => AD[s].ad,
  modelAd: (m: ModelAile) => MODEL[m].ad,
  baslik: (a: Ayar) =>
    `⚡ Efor modu açık${a.mod === 'sor' ? '' : ` · ${MOD_ADI.tr[a.mod]}`}${a.yontem === 'yerel' ? ' · yerel' : ''}${a.modelOto ? ' · oto model' : ''}`,
  uyumsuz: (t: Seviye, m: Seviye) => `Bu iş ${AD[t].lik} — sen ${AD[m].da} kalmışsın.`,
  faydaAsagi: 'Düşük efor daha hızlı biter ve daha az token harcar.',
  faydaYukari: 'Yüksek efor işi birkaç kez kontrol ederek yapar.',
  gecButon: (t: Seviye, asagi: boolean) => `${AD[t].a} ${asagi ? 'geç' : 'çık'}`,
  gizle: 'Gizle',
  otoBanner: (t: Seviye) => `Bu mesaj ${AD[t].da} çalışıyor.`,
  gecildi: (t: Seviye) => `Efor ${AD[t].a} alındı. Sonraki mesajlarda geçerli.`,
  modelOneri: (hedef: ModelAile, yukari: boolean) =>
    yukari
      ? `Bu iş daha güçlü bir model ister: ${MODEL[hedef].ad}.`
      : `${MODEL[hedef].ad} bu iş için yeterli.`,
  modelButon: (hedef: ModelAile) => `${MODEL[hedef].a} geç`,
  modelUygulandi: (hedef: ModelAile) => `Bu iş ${MODEL[hedef].ad} ile çalışıyor (oto model).`,
  soru: (t: Seviye, gerekce: string) =>
    `Bu iş ${AD[t].lik}${gerekce ? ` (${gerekce})` : ''}. Hangi eforla yapayım?`,
  evet: (t: Seviye) => `${AD[t].ad} ile yap (önerilen)`,
  hayir: (m: Seviye) => `${AD[m].ad} ile devam et`,
  sorma: 'Bu oturumda bir daha sorma',
  soruBasligi: 'Efor',
  ultraSoru: 'Bu iş büyük ve parçalara bölünebiliyor. Ultracode ile yapayım mı? Birçok ajan çalışır, daha çok token harcar. Yalnız bu iş için geçerlidir; uygulamanın Ultracode ayarını değiştirmez.',
  ultraEvet: 'Evet, yalnız bu iş için',
  ultraHayir: 'Hayır, normal yap',
  ultraDurum: {
    istendi: 'Ultracode yalnız bu iş için istendi.',
    basladi: 'Ultracode bu iş için başladı.',
    bitti: 'Ultracode bu iş için bitti.',
    durdu: 'Ultracode bitmeden durdu.',
    baslamadi: 'Ultracode bu işte başlayamadı.',
    kullanilmadi: 'Claude bu işte ultracode kullanmadı.',
  } as Record<UltraDurum, string>,
  ultraAyarlandi: (u: UltracodeModu) =>
    ({
      oto: 'Ultracode oto: büyük ve parçalara bölünebilen işlerde sormadan istenir. Daha çok token harcar.',
      sor: 'Ultracode sor: büyük ve parçalara bölünebilen işlerde başlamadan sorarım.',
      kapali: 'Ultracode kapalı: önermem. Mesajına kendin yazarsan yine çalışır.',
    })[u],
  durumTur: (t: Seviye) => `⚡ Efor modu: bu tur ${AD[t].ad}`,
  durumMevcut: (m: Seviye) => `⚡ Efor modu: ${AD[m].ad}`,
  durumOto: (t: Seviye) => `⚡ Efor modu · oto: bu tur ${AD[t].ad}`,
  durumUyumsuz: (t: Seviye, m: Seviye) => `⚡ Efor modu: bu iş ${AD[t].lik}, sen ${AD[m].da}sın`,
  durumUygun: (m: Seviye) => `⚡ Efor modu: ${AD[m].ad} bu iş için uygun`,
  turUygun: (k: TurKaydi, alt: { seviye: Seviye; token: number }) =>
    `⚡ ${AD[k.kullanilan].ad} uygundu · ${kisa(k.cikti)} token; ${AD[alt.seviye].da} ~${kisa(alt.token)} olurdu`,
  turKazanc: (k: TurKaydi) =>
    `⚡ ${AD[k.kullanilan].ad} ile ~${kisa(k.fark)} token kazandın (${AD[k.baz].da} ~${kisa(k.cikti + k.fark)} olurdu)`,
  turFazla: (k: TurKaydi) =>
    `⚡ ${AD[k.kullanilan].ad} bu işe ~${kisa(-k.fark)} fazla token harcadı; işin gereği`,
  effortCalismadi: (t: Seviye) =>
    `/effort çalıştırılamadı; ${AD[t].ad} bu oturumda efor modu üzerinden uygulanacak.`,
  modelCalismadi: (m: ModelAile) => `/model çalıştırılamadı; ${MODEL[m].a} elle geçebilirsin.`,
  yardim: (a: Ayar, mevcut: Seviye | undefined, kilit: Seviye | undefined, sorma: boolean) =>
    yardimSatirlari(
      [
        `⚡ Efor modu ${a.acik ? 'AÇIK' : 'KAPALI'} · ${MOD_ADI.tr[a.mod]}${sorma && a.mod === 'sor' ? ' (bu oturumda sormuyor)' : ''} · sınıflandırma: ${a.yontem === 'yerel' ? 'yerel kurallar' : 'Haiku'} · oto model: ${a.modelOto ? 'açık' : 'kapalı'} · bağlam: ${a.baglam} tur`,
        mevcut ? `Şu anki efor: ${AD[mevcut].ad}` : 'Şu anki efor: ilk mesajdan sonra görünür',
        kilit ? `Süren iş kilidi: en az ${AD[kilit].ad}` : '',
      ],
      [
        '/efor aç · /efor kapat',
        '/efor sor: efor uymazsa iş başlamadan sorar',
        '/efor öneri: yalnızca öneri şeridi gösterir, sormaz',
        '/efor oto: önerilen eforu her tura kendisi uygular, Max yerine en fazla Extra (varsayılan)',
        '/efor yerel · /efor model: sınıflandırmayı yerel kurallarla ya da Haiku ile yapar',
        '/efor oto-model aç · kapat: modeli de güvenli durumlarda kendisi seçer',
        '/efor baglam <0-10>: kaç önceki mesaj turunu okusun (varsayılan 3, 0 kapalı)',
        '/efor kural: klasör ve kelime kuralları',
        '/efor istatistik: token kazancı ve dağılım',
        '/efor panel: ayar düğmelerini, ajanları ve eforlarını gösteren paneli açar',
        '/efor seçici aç · kapat: oto modda uygulamanın efor seçicisini de değiştirir (araca izin verdiysen)',
        `/efor ultracode oto · sor · kapat: büyük işlerde çok ajanlı çalışma (şu an: ${{ oto: 'oto', sor: 'sor', kapali: 'kapalı' }[a.ultracode]})`,
        '/efor dil en · /efor dil tr: arayüz dili',
        '/efor <iş tarifi>: o iş için hangi eforun uygun olduğunu söyler',
      ],
    ),
  acildi: 'Efor modu açıldı. Her isteğinde eforun uygun mu diye bakacağım.',
  kapandi: 'Efor modu kapatıldı. Tekrar açmak için: /efor aç',
  otoAcik:
    'Oto mod açık: önerilen efor her tura kendiliğinden uygulanır (en fazla Extra). Kayıtlı efor ayarın değişmez.',
  sorAcik: 'Sor modu açık: efor işe uymazsa iş başlamadan hangi eforla yapacağımı sorarım.',
  oneriAcik: 'Öneri modu açık: uygun olmayan eforda istem kutusunun üstünde öneri çıkar.',
  yerelAcik: 'Sınıflandırma artık ücretsiz yerel kurallarla yapılıyor (Haiku çağrılmaz).',
  modelAcik: 'Sınıflandırma artık Haiku ile yapılıyor (her istekte küçük bir çağrı).',
  modelOtoAcik:
    "Oto model açık. Güçlü model gereken işlerde yükseltir; yalnız Haiku emin olduğunda, yeni ve risksiz işlerde en fazla Sonnet'e düşürür. Bir işin ortasında model değiştirmez, alt ajanlara dokunmaz.",
  modelOtoKapali: 'Oto model kapalı. Model önerileri yalnız gösterilir.',
  dilAyarlandi: 'Arayüz dili: Türkçe.',
  baglamAyarlandi: (n: number) =>
    n === 0
      ? 'Bağlam kapalı: yalnız yeni mesaj okunur (tekrar tespiti de yalnız mesajın sözlerine bakar).'
      : `Bağlam: son ${n} tur okunur (${n} kullanıcı mesajı ve ${n} Claude cevabı, her biri 600 karaktere kırpılır).`,
  baglamDurum: (n: number) => `Bağlam: son ${n} tur. Değiştirmek için: /efor baglam <0-10>`,
  baglamHata: (ust: number) => `Bağlam 0 ile ${ust} arasında bir tam sayı olmalı. Örnek: /efor baglam 3`,
  panelAcildi: 'Efor paneli açıldı. Sonraki oturumlarda da açılır; kapatmak için: /efor panel kapat',
  panelBekliyor: (neden: string) => `Panel şimdilik açılamadı (${neden}); yer açılınca görünür.`,
  panelKapandi: 'Efor paneli kapatıldı.',
  oneriSonucu: (t: Seviye, gerekce: string, mevcut: Seviye | undefined, kural?: Kural) =>
    [
      `Önerilen efor: ${AD[t].ad}${gerekce ? ` (${gerekce})` : ''}`,
      kural ? `Kural uygulandı: ${kuralYazi.tr(kural)}` : '',
      mevcut ? `Şu anki efor: ${AD[mevcut].ad}${mevcut === t ? ', uygun.' : ''}` : '',
      mevcut === t ? '' : `Geçmek için: /effort ${t}`,
    ]
      .filter(Boolean)
      .join('\n'),
  kuralYardim: [
    'Kurallar:',
    '/efor kural ekle klasör "Tekla MCP" en-az high',
    '/efor kural ekle kelime sözleşme en-az high',
    '/efor kural ekle klasör Katalog en-fazla medium',
    '/efor kural liste · /efor kural sil <no>',
    'Klasör kuralı oturumun çalıştığı klasörün yolunda, kelime kuralı isteğin metninde arar. Seviyeler: low, medium, high, extra, max.',
  ].join('\n'),
  kuralEklendi: (k: Kural) => `Kural ${k.id} eklendi: ${kuralYazi.tr(k)}`,
  kuralBicim: 'Kural anlaşılmadı. Örnek: /efor kural ekle klasör "Tekla MCP" en-az high',
  kuralSeviye: (liste: string) => `Seviye tanınmadı. Kullanılabilenler: ${liste}`,
  kuralDolu: (n: number) => `En fazla ${n} kural tutulur. Önce birini silin: /efor kural sil <no>`,
  kuralYok: 'Henüz kural yok. Eklemek için: /efor kural ekle klasör "<klasör>" en-az high',
  kuralListeBasligi: 'Kurallar:',
  kuralSilindi: (id: number) => `Kural ${id} silindi.`,
  kuralBulunamadi: (id: string) => `Kural ${id} bulunamadı.`,
  istatistik: (o: OturumOzeti, toplam: { tur: number; tasarruf: number }, grafik: string[]) =>
    [
      `⚡ Bu oturum: ${o.tur} tur · ${kisa(o.cikti)} çıktı token'ı · tahmini ${o.tasarruf >= 0 ? 'kazanç' : 'fazladan'} ~${kisa(Math.abs(o.tasarruf))}`,
      `Öneriler: ${o.oneriler} · kabul edilen: ${o.kabul} · Haiku çağrısı: ${o.haiku}`,
      `Tüm oturumlar: ${toplam.tur} tur · tahmini ${toplam.tasarruf >= 0 ? 'kazanç' : 'fazladan'} ~${kisa(Math.abs(toplam.tasarruf))}`,
      '',
      'Turların eforu:',
      ...grafik,
      '',
      "Tahmin, eforun çıktı token'ına kaba etkisine dayanır (Max ≈ 4×Medium). Grafik için: /efor panel",
    ].join('\n'),
  seciciAcik: 'Seçici eşitleme açık: izin verdiysen uygulamanın efor seçicisi de oto modun seçtiği seviyeye gelir.',
  seciciKapali: 'Seçici eşitleme kapalı: uygulamanın efor seçicisine dokunmam.',
  ayarlar: 'Ayarlar',
  ayarEfor: 'Efor modu',
  ayarMod: 'Mod',
  ayarSecici: 'Seçiciyi eşitle',
  ayarUltracode: 'Ultracode',
  ultraAdi: { oto: 'Oto', sor: 'Sor', kapali: 'Kapalı' } as Record<UltracodeModu, string>,
  ultraAciklama: {
    oto: 'Büyük işi sormadan çok ajanla yapar; çok token harcar.',
    sor: 'Büyük işlerde başlamadan sana sorar.',
    kapali: 'Önermez; mesajına kendin yazabilirsin.',
  } as Record<UltracodeModu, string>,
  ayarDil: 'Dil',
  ayarAcik: 'Açık',
  ayarKapali: 'Kapalı',
  modAdi: { oto: 'Oto', sor: 'Sor', oneri: 'Öneri' } as Record<Mod, string>,
  modAciklama: {
    oto: 'Seviyeyi her mesajda kendisi seçer.',
    sor: 'Seviye uymuyorsa önce sana sorar.',
    oneri: 'Yalnızca önerir, kendisi değiştirmez.',
  } as Record<Mod, string>,
  kapaliAciklama: 'Kapalıyken efor seviyesine karışmaz.',
  seciciAciklama: 'İzin verdiysen uygulamadaki efor yazısı da değişir.',
  ultraCalisiyor: 'Ultracode çalışıyor',
  ultraSayac: (calisan: number, biten: number) =>
    calisan + biten === 0 ? 'ajanlar başlıyor' : `${calisan} ajan çalışıyor · ${biten} bitti`,
  ayarUltraAnahtar: 'Bütün sohbette ultracode',
  ultraAnahtarAciklama: 'Uygulamanın efor menüsündeki anahtarı sen açarsın; çok daha fazla token harcar.',
  eforMenusuAcilamadi: "Menü açılamadı. Ctrl+Shift+E'ye bas (Mac'te Cmd+Shift+E).",
  ayarIzin: 'İzin modu',
  izinAciklama: 'Uygulamanın mod menüsünü açar; modu sen seçersin.',
  izinAc: 'Menüyü aç',
  izinAcilamadi: "Menü açılamadı. Ctrl+Shift+M'ye bas (Mac'te Cmd+Shift+M).",
  panelSeviye: 'Efor seviyesi',
  panelOzet: (tur: number, token: string) => `${tur} mesajda ${token} token`,
  panelAjanlar: 'Ajanlar',
  panelAjanYok: 'Bu oturumda alt ajan çalışmadı.',
  panelTasarruf: 'Token',
  panelKilit: (s: Seviye) => `İş kilidi: en az ${AD[s].ad}`,
  panelOneri: (s: Seviye) => `öneri ${AD[s].ad}`,
  panelGrafikAlt: 'Son turlar: gri efor modu olmasa (tahmini), turuncu gerçek harcama.',
  durumAdi: { calisiyor: 'çalışıyor', bitti: 'bitti', hata: 'hata', durdu: 'durdu' } as Record<
    'calisiyor' | 'bitti' | 'hata' | 'durdu',
    string
  >,
}

type Metin = typeof tr

const en: Metin = {
  ad: (s: Seviye) => AD[s].ad,
  modelAd: (m: ModelAile) => MODEL[m].ad,
  baslik: (a: Ayar) =>
    `⚡ Effort mode on${a.mod === 'sor' ? '' : ` · ${MOD_ADI.en[a.mod]}`}${a.yontem === 'yerel' ? ' · local' : ''}${a.modelOto ? ' · auto model' : ''}`,
  uyumsuz: (t: Seviye, m: Seviye) => `This is a ${AD[t].ad} task — you're on ${AD[m].ad}.`,
  faydaAsagi: 'Lower effort finishes faster and spends fewer tokens.',
  faydaYukari: 'Higher effort checks the work several times.',
  gecButon: (t: Seviye) => `Switch to ${AD[t].ad}`,
  gizle: 'Hide',
  otoBanner: (t: Seviye) => `This message runs on ${AD[t].ad}.`,
  gecildi: (t: Seviye) => `Effort set to ${AD[t].ad}. Applies from your next message.`,
  modelOneri: (hedef: ModelAile, yukari: boolean) =>
    yukari
      ? `This task needs a stronger model: ${MODEL[hedef].ad}.`
      : `${MODEL[hedef].ad} is enough for this task.`,
  modelButon: (hedef: ModelAile) => `Switch to ${MODEL[hedef].ad}`,
  modelUygulandi: (hedef: ModelAile) => `This task runs on ${MODEL[hedef].ad} (auto model).`,
  soru: (t: Seviye, gerekce: string) =>
    `This is a ${AD[t].ad} task${gerekce ? ` (${gerekce})` : ''}. Which effort should I use?`,
  evet: (t: Seviye) => `Use ${AD[t].ad} (recommended)`,
  hayir: (m: Seviye) => `Keep ${AD[m].ad}`,
  sorma: "Don't ask again this session",
  soruBasligi: 'Effort',
  ultraSoru: 'This is a large task that splits into parts. Run it with ultracode? Many agents work on it and it uses more tokens. This covers only this task; it does not change the app\'s Ultracode setting.',
  ultraEvet: 'Yes, for this task only',
  ultraHayir: 'No, run it normally',
  ultraDurum: {
    istendi: 'Ultracode requested for this task only.',
    basladi: 'Ultracode started for this task.',
    bitti: 'Ultracode finished for this task.',
    durdu: 'Ultracode stopped before it finished.',
    baslamadi: 'Ultracode could not start for this task.',
    kullanilmadi: 'Claude did not use ultracode for this task.',
  } as Record<UltraDurum, string>,
  ultraAyarlandi: (u: UltracodeModu) =>
    ({
      oto: 'Ultracode auto: large tasks that split into parts ask for it without a question. Uses more tokens.',
      sor: 'Ultracode ask: I ask before a large task that splits into parts.',
      kapali: 'Ultracode off: I do not suggest it. Typing the word yourself still works.',
    })[u],
  durumTur: (t: Seviye) => `⚡ Effort mode: this turn ${AD[t].ad}`,
  durumMevcut: (m: Seviye) => `⚡ Effort mode: ${AD[m].ad}`,
  durumOto: (t: Seviye) => `⚡ Effort mode · auto: this turn ${AD[t].ad}`,
  durumUyumsuz: (t: Seviye, m: Seviye) => `⚡ Effort mode: ${AD[t].ad} task, you're on ${AD[m].ad}`,
  durumUygun: (m: Seviye) => `⚡ Effort mode: ${AD[m].ad} fits this task`,
  turUygun: (k: TurKaydi, alt: { seviye: Seviye; token: number }) =>
    `⚡ ${AD[k.kullanilan].ad} fit · ${kisa(k.cikti)} tokens; ${AD[alt.seviye].ad} would be ~${kisa(alt.token)}`,
  turKazanc: (k: TurKaydi) =>
    `⚡ ${AD[k.kullanilan].ad} saved ~${kisa(k.fark)} tokens (${AD[k.baz].ad} would be ~${kisa(k.cikti + k.fark)})`,
  turFazla: (k: TurKaydi) =>
    `⚡ ${AD[k.kullanilan].ad} used ~${kisa(-k.fark)} extra tokens; the task needed it`,
  effortCalismadi: (t: Seviye) =>
    `/effort could not run; effort mode will apply ${AD[t].ad} for this session.`,
  modelCalismadi: (m: ModelAile) => `/model could not run; switch to ${MODEL[m].ad} yourself.`,
  yardim: (a: Ayar, mevcut: Seviye | undefined, kilit: Seviye | undefined, sorma: boolean) =>
    yardimSatirlari(
      [
        `⚡ Effort mode ${a.acik ? 'ON' : 'OFF'} · ${MOD_ADI.en[a.mod]}${sorma && a.mod === 'sor' ? ' (not asking this session)' : ''} · classifier: ${a.yontem === 'yerel' ? 'local rules' : 'Haiku'} · auto model: ${a.modelOto ? 'on' : 'off'} · context: ${a.baglam} turns`,
        mevcut ? `Current effort: ${AD[mevcut].ad}` : 'Current effort: shown after your first message',
        kilit ? `Task lock: at least ${AD[kilit].ad}` : '',
      ],
      [
        '/efor on · /efor off',
        '/efor ask: asks before the turn when the effort does not fit',
        '/efor suggest: only shows the suggestion banner',
        '/efor auto: applies the recommended effort to each turn, at most Extra (default)',
        '/efor local · /efor model: classify with local rules or with Haiku',
        '/efor auto-model on · off: also picks the model when it is safe',
        '/efor context <0-10>: how many previous turns to read (default 3, 0 off)',
        '/efor rule: folder and keyword rules',
        '/efor stats: token savings and distribution',
        '/efor pane: opens the pane with agents and their effort',
        `/efor ultracode auto · ask · off: many agents for large tasks (now: ${{ oto: 'auto', sor: 'ask', kapali: 'off' }[a.ultracode]})`,
        '/efor picker on · off: in auto mode also moves the app\'s effort picker (if you allowed the tool)',
        '/efor lang en · /efor lang tr: interface language',
        '/efor <task description>: tells you which effort fits that task',
      ],
    ),
  acildi: 'Effort mode on. I will check your effort on every request.',
  kapandi: 'Effort mode off. Turn it back on with: /efor on',
  otoAcik:
    'Auto mode on: the recommended effort is applied to each turn (at most Extra). Your saved effort setting does not change.',
  sorAcik: 'Ask mode on: if the effort does not fit, I ask before the turn starts.',
  oneriAcik: 'Suggest mode on: a banner above the prompt shows when the effort does not fit.',
  yerelAcik: 'Classification now uses free local rules (no Haiku call).',
  modelAcik: 'Classification now uses Haiku (one small call per request).',
  modelOtoAcik:
    'Auto model on. It upgrades for tasks that need a stronger model; it only downgrades, to Sonnet at most, for new low-risk tasks Haiku is sure about. It never switches mid-task and never touches subagents.',
  modelOtoKapali: 'Auto model off. Model suggestions are only shown.',
  dilAyarlandi: 'Interface language: English.',
  baglamAyarlandi: (n: number) =>
    n === 0
      ? 'Context off: only the new message is read (retry detection then looks only at its words).'
      : `Context: the last ${n} turns are read (${n} of your messages and ${n} Claude replies, each cut to 600 characters).`,
  baglamDurum: (n: number) => `Context: last ${n} turns. To change: /efor context <0-10>`,
  baglamHata: (ust: number) => `Context must be a whole number from 0 to ${ust}. Example: /efor context 3`,
  panelAcildi: 'Effort pane opened. It reopens in later sessions; close it with: /efor pane off',
  panelBekliyor: (neden: string) => `The pane could not open yet (${neden}); it shows once there is room.`,
  panelKapandi: 'Effort pane closed.',
  oneriSonucu: (t: Seviye, gerekce: string, mevcut: Seviye | undefined, kural?: Kural) =>
    [
      `Recommended effort: ${AD[t].ad}${gerekce ? ` (${gerekce})` : ''}`,
      kural ? `Rule applied: ${kuralYazi.en(kural)}` : '',
      mevcut ? `Current effort: ${AD[mevcut].ad}${mevcut === t ? ', fits.' : ''}` : '',
      mevcut === t ? '' : `To switch: /effort ${t}`,
    ]
      .filter(Boolean)
      .join('\n'),
  kuralYardim: [
    'Rules:',
    '/efor rule add folder "Tekla MCP" at-least high',
    '/efor rule add word contract at-least high',
    '/efor rule add folder Catalog at-most medium',
    '/efor rule list · /efor rule remove <no>',
    "A folder rule matches the session's working folder path, a word rule the request text. Levels: low, medium, high, extra, max.",
  ].join('\n'),
  kuralEklendi: (k: Kural) => `Rule ${k.id} added: ${kuralYazi.en(k)}`,
  kuralBicim: 'Rule not understood. Example: /efor rule add folder "Tekla MCP" at-least high',
  kuralSeviye: (liste: string) => `Unknown level. Available: ${liste}`,
  kuralDolu: (n: number) => `At most ${n} rules are kept. Remove one first: /efor rule remove <no>`,
  kuralYok: 'No rules yet. Add one with: /efor rule add folder "<folder>" at-least high',
  kuralListeBasligi: 'Rules:',
  kuralSilindi: (id: number) => `Rule ${id} removed.`,
  kuralBulunamadi: (id: string) => `Rule ${id} not found.`,
  istatistik: (o: OturumOzeti, toplam: { tur: number; tasarruf: number }, grafik: string[]) =>
    [
      `⚡ This session: ${o.tur} turns · ${kisa(o.cikti)} output tokens · est. ${o.tasarruf >= 0 ? 'saved' : 'extra'} ~${kisa(Math.abs(o.tasarruf))}`,
      `Suggestions: ${o.oneriler} · accepted: ${o.kabul} · Haiku calls: ${o.haiku}`,
      `All sessions: ${toplam.tur} turns · est. ${toplam.tasarruf >= 0 ? 'saved' : 'extra'} ~${kisa(Math.abs(toplam.tasarruf))}`,
      '',
      'Effort of each turn:',
      ...grafik,
      '',
      'Estimates use the rough effect of effort on output tokens (Max ≈ 4×Medium). For the chart: /efor pane',
    ].join('\n'),
  seciciAcik: "Picker sync on: if you allowed it, the app's effort picker also moves to the level auto mode picks.",
  seciciKapali: "Picker sync off: I leave the app's effort picker alone.",
  ayarlar: 'Settings',
  ayarEfor: 'Effort mode',
  ayarMod: 'Mode',
  ayarSecici: 'Sync the picker',
  ayarUltracode: 'Ultracode',
  ultraAdi: { oto: 'Auto', sor: 'Ask', kapali: 'Off' } as Record<UltracodeModu, string>,
  ultraAciklama: {
    oto: 'Runs large tasks with many agents, no question; uses many tokens.',
    sor: 'Asks you before a large task.',
    kapali: 'Never suggests it; you can still type it.',
  } as Record<UltracodeModu, string>,
  ayarDil: 'Language',
  ayarAcik: 'On',
  ayarKapali: 'Off',
  modAdi: { oto: 'Auto', sor: 'Ask', oneri: 'Suggest' } as Record<Mod, string>,
  modAciklama: {
    oto: 'Picks the level itself for each message.',
    sor: 'Asks you first when the level does not fit.',
    oneri: 'Only suggests, never changes the level.',
  } as Record<Mod, string>,
  kapaliAciklama: 'While off, it leaves the effort level alone.',
  seciciAciklama: "If you allowed it, the app's effort picker follows too.",
  ultraCalisiyor: 'Ultracode is running',
  ultraSayac: (calisan: number, biten: number) =>
    calisan + biten === 0 ? 'agents are starting' : `${calisan} ${calisan === 1 ? 'agent' : 'agents'} working · ${biten} done`,
  ayarUltraAnahtar: 'Ultracode for the whole chat',
  ultraAnahtarAciklama: "You turn it on in the app's effort menu; it uses many more tokens.",
  eforMenusuAcilamadi: 'The menu could not open. Press Ctrl+Shift+E (Cmd+Shift+E on Mac).',
  ayarIzin: 'Permission mode',
  izinAciklama: "Opens the app's mode menu; you pick the mode.",
  izinAc: 'Open menu',
  izinAcilamadi: 'The menu could not open. Press Ctrl+Shift+M (Cmd+Shift+M on Mac).',
  panelSeviye: 'Effort level',
  panelOzet: (tur: number, token: string) => `${token} tokens in ${tur} messages`,
  panelAjanlar: 'Agents',
  panelAjanYok: 'No subagents ran in this session.',
  panelTasarruf: 'Tokens',
  panelKilit: (s: Seviye) => `Task lock: at least ${AD[s].ad}`,
  panelOneri: (s: Seviye) => `suggested ${AD[s].ad}`,
  panelGrafikAlt: 'Recent turns: grey without effort mode (est.), orange actual.',
  durumAdi: { calisiyor: 'running', bitti: 'done', hata: 'failed', durdu: 'stopped' },
}

export const METIN: Record<Dil, Metin> = { tr, en }
