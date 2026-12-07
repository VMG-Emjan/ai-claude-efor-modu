# Efor Modu

> 🇹🇷 **Türkçe sürüm:** Bu projenin Türkçe belgeli hâli [Releases → Türkçe sürüm](https://github.com/VMG-Emjan/ai-claude-efor-modu/releases/tag/v0.3.0-tr) altında. *(A Turkish-language edition is available under Releases.)*

**Claude Code için efor danışmanı.** Her isteğini yazdığında işin neye ihtiyaç
duyduğunu ölçer, uygun düşünme eforunu (Low, Medium, High, Extra, Max) seçer;
mevcut ayarın uymuyorsa söyler, sorar ya da kendisi uygular. İstersen aynısını model
için de yapar.

Basit bir işe fazla efor token yakar ve fazla düşünür; hata affetmeyen bir işe az efor
kontrolleri atlar. Efor Modu ikisini eşler, bir iş sürerken eforu sabit tutar ve ne
kazandırdığını gösterir.

> ⚡ Efor modu · Bu iş Low'luk — sen Max'ta kalmışsın.
> Kısa bir özet işi. Düşük efor daha hızlı biter ve daha az token harcar.
> [ Low'a geç ]  [ Gizle ]

Her turdan sonra durum satırı sonucu söyler, örneğin
`⚡ Low ile ~3.6k token kazandın (Max'ta ~4.0k olurdu)` ya da
`⚡ Medium uygundu · 2.1k token; High'da ~3.6k olurdu`.

Arayüz varsayılan olarak İngilizcedir; `/efor dil tr` Türkçeye çevirir. Sınıflandırıcı
iki dildeki istekleri de anlar.

## Nasıl karar verir

Sınıflandırıcı seviyeyi doğrudan tahmin etmez. **İşi beş boyutta ölçer**, sabit bir
kural da puanları seviyeye çevirir; böylece aynı iş her zaman aynı cevabı alır:

| Boyut | Ölçek |
| --- | --- |
| risk | 0 zararsız · 1 hatanın küçük bedeli · 2 para, hukuk, güvenlik, kesin veri · 3 geri dönüşsüz ya da canlı sistem |
| kapsam | 0 tek küçük şey · 1 tek normal iş · 2 birbirine bağlı birkaç parça · 3 bütün uygulama, sistem ya da kod tabanı |
| doğrulama | 0 kontrol gerekmez · 1 normal özen · 2 baştan sona kontrol, denetim, kök neden |
| süre | 0 dakikalar · 1 bir saate kadar · 2 saatlerce başında durulmadan |
| belirsizlik | 0 açık · 1 biraz yorum gerekir · 2 açık tasarım kararları |

| Seviye | Kural (ilk uyan kazanır) |
| --- | --- |
| Extra | kapsam 3 **ve** (süre 2 **ya da** risk ≥ 2) |
| Max | Extra gibi, **ve** kişi açıkça "maliyet önemli değil, tek seferde en iyisi" diyor |
| High | risk ≥ 2, **ya da** doğrulama 2, **ya da** kapsam ≥ 2 ve belirsizlik ≥ 1 |
| Low | kapsam 0, risk 0, doğrulama 0 |
| Medium | geri kalan her şey (önerilen varsayılan) |

Puanları arka planda küçük bir Haiku çağrısı verir (düşük efor, birkaç yüz token).
Haiku cevap vermezse ücretsiz yerel anahtar kelime kuralları aynı boyutları anında
üretir. Anahtar kelimeler kelime başından eşleşir: `vergi` *vergiyi* yakalar ama başka
bir kelimenin ortasındaki eşleşmeleri yakalamaz.

It also reads **the last few turns of the conversation** (3 by default: your last 3
messages and Claude's last 3 replies, each cut to its last 600 characters), so a short
follow-up like "yes, do it" is rated by the work it starts, and a repeated request is
recognised. `/efor context <0-10>` sets how many turns it reads; `0` turns context off.
More context costs a few hundred extra Haiku input tokens per request and adds no
noticeable delay. Slash commands, background notifications and empty prompts are
ignored.

### Retries

When you ask again for something that did not work ("still broken", "same error",
"hâlâ olmadı", or a request very close to one of your recent messages), the task is
treated as a **retry**: it needs root-cause work, not the same quick answer. Each retry
raises the effort one level above the task lock, at least High and at most Extra. Haiku
flags retries too (`retry` in its answer); the keyword check works even without Haiku.

### İş kilidi

Haiku isteğin **yeni bir iş** mi yoksa süren işin **devamı** mı olduğunu da söyler. İş
sürdükçe eforu düşmez: High bir işin ortasında "şu satırı da düzelt" High'da kalır
(yukarı çıkabilir). Yeni bir iş kilidi açar. "Evet", "devam" gibi düz onaylarda Haiku
hiç çağrılmaz, iş kilidin seviyesinde sürer.

### Kurallar

Bir klasör ya da bir kelime için eforu sabitle:

```
/efor kural ekle klasör "Tekla MCP" en-az high
/efor kural ekle kelime sözleşme en-az high
/efor kural ekle klasör Katalog en-fazla medium
/efor kural liste · /efor kural sil <no>
```

Klasör kuralı oturumun çalıştığı klasörün yolunda, kelime kuralı isteğin metninde
arar. "En az" ile "en fazla" çelişirse "en az" kazanır (güvenli taraf).

## Modlar

| Mod | Davranış |
| --- | --- |
| **sor** (varsayılan) | Efor uymazsa tur başlamadan sorar: "Low ile yap (önerilen) / Max ile devam et / Bu oturumda bir daha sorma". Seçim yalnız o tura uygulanır; üçüncü seçenek oturumun geri kalanında şeride geçer |
| **öneri** | Hiç sormaz; yalnız istem kutusunun üstünde öneri şeridi gösterir |
| **oto** | Önerilen eforu her tura kendisi uygular. Kayıtlı efor ayarına dokunmaz; Max yerine en fazla Extra seçer |

## Model önerisi ve oto model

Şerit *"Sonnet bu iş için yeterli"* ya da *"Bu iş daha güçlü bir model ister: Opus"*
da diyebilir; yanında `/model` çalıştıran bir buton olur. `/efor oto-model aç` ile
eklenti modeli her tur kendisi seçer. Yanlış model, boşa giden tokendan daha kötü
olduğu için oto model varsayılan olarak kapalıdır ve sıkı kurallarla çalışır:

1. **Yükseltmeye her zaman izin var.** Risk ≥ 2 ya da seviye ≥ High ise Opus'a çıkar.
2. **Düşürme için hepsi gerekir:** isteği Haiku sınıflandırdı (anahtar kelime tahmini
   yetmez); hem Haiku hem yerel kurallar **yeni** bir iş başladığını söylüyor; süren
   işin kilidi High'ın altında; risk, doğrulama, belirsizlik ve süre sıfır, kapsam en
   fazla 1; kişi "maliyet önemli değil, en iyisi olsun" demedi. Düşürme *önerisi* de
   aynı kurallara bağlıdır; şerit her işte ısrar etmez.
3. **Sonnet'in altına inmez.** Haiku yalnız önerilir, kararı sen verirsin.
4. **İşin ortasında değişmez.** Bir işe seçilen model yeni iş başlayana kadar kalır;
   bu, istem önbelleğini de korur. Devam mesajı riskli hâle gelirse güçlü model
   kazanır; işin ortasında modeli kendin değiştirirsen senin seçimin kalır.
5. **Tanınmayan model ailelerine ve alt ajanlara dokunulmaz.**

## Efor paneli

`/efor panel` yan paneli açar (sonraki oturumlarda da açılır; `/efor panel kapat` kapatır):

- **Ana sohbet** — şu anki efor, model ve iş kilidi
- **Ajanlar** — oturumdaki her alt ajan: türü, eforu, modeli, çıktı token'ı ve durumu
  (çalışıyor, bitti, hata, durdu); görevinin önerdiği efor farklıysa o da
- **Token** — son turların çubuk grafiği: *efor modu olmasa (tahmini)* gri, *gerçek*
  turuncu, oturum toplamıyla; terminalde düz metin grafik

`/efor istatistik` aynı sayıları sohbette, tüm oturumların toplamıyla birlikte verir.

Kazançlar **tahmindir**: çıktı (düşünme dahil) token'ı seviyeye göre kaba çarpanlarla
ölçeklenir (Low 0.45 · Medium 1 · High 1.7 · Extra 2.5 · Max 4). Girdi token'ı eforla
değişmediği için sayılmaz.

## Komutlar

| Komut | Ne yapar |
| --- | --- |
| `/efor` | Status and commands |
| `/efor on` · `/efor off` | Turns the mode on / off (remembered across sessions) |
| `/efor ask` · `/efor suggest` · `/efor auto` | Picks the mode (`ask` also re-enables asking for this session) |
| `/efor local` · `/efor model` | Classify with free keyword rules / with Haiku (default) |
| `/efor auto-model on` · `off` | Auto model on / off |
| `/efor rule …` | Folder and keyword rules |
| `/efor stats` | Token savings and level distribution |
| `/efor pane` · `/efor pane off` | Opens / closes the effort pane |
| `/efor context <0-10>` | How many previous turns the classifier reads (default 3, 0 off) |
| `/efor lang en` · `/efor lang tr` | Interface language (English by default) |
| `/efor <task description>` | Which effort fits that task, e.g. `/efor review the lease contract` |

Every command also has a Turkish form: `aç`, `kapat`, `sor`, `öneri`, `oto`, `yerel`,
`oto-model aç`, `kural`, `istatistik`, `panel`, `dil`, `baglam`.

Şeritteki geçiş butonu Claude Code'un kendi `/effort <seviye>` komutunu çalıştırır; bu
komut terminalde seviyeyi o modelin varsayılanı olarak da kaydeder (Max hariç).
`/effort` o oturumda çalışmazsa eklenti seviyeyi yalnız o oturum için kendisi uygular.

## Kurulum

```
/plugin install efor-modu --marketplace VMG-Emjan/ai-claude-efor-modu
```

Ya da indirip kurmadan dene:

```
git clone https://github.com/VMG-Emjan/ai-claude-efor-modu.git efor-modu
claude --plugin-dir efor-modu
```

Eklenti klasöründen okunur: bir dosyayı düzenleyip açık oturumda `/reload-plugins`
demek yeter. Geçici kapatmak için `/efor kapat`.

## Proje yapısı

```
.claude-plugin/plugin.json      eklenti bildirimi
.claude-plugin/marketplace.json bu depodan tek satırla kurulum
hooks/hooks.json                kanca modülünü kaydeder
hooks/register.tsx              kancalar: sınıflandırma akışı, soru penceresi, şerit, /efor komutu
hooks/durum.ts                  ayarlar, kural ve panel komutları
hooks/siniflandir.ts            boyutlar, seviye kuralı, Haiku istemi, anahtar kelime kuralları
hooks/kurallar.ts               klasör ve kelime kuralları
hooks/model.ts                  model önerisi ve oto modelin güvenlik kuralları
hooks/istatistik.ts             token tahminleri, SVG ve metin grafikleri
hooks/metin.ts                  Türkçe ve İngilizce arayüz metinleri
hooks/panel.tsx                 efor paneli
hooks/*.test.tsx                testler
types/index.d.ts                ortak tipler ve eklenti durumu bildirimi
```

## Geliştirme

- `claude plugin validate .` bildirimi, kancaları ve tipleri denetler
- `claude plugin test .` testleri çalıştırır

## Tasarım notları

- **Turu hiç durdurmaz.** Her hata (Haiku zaman aşımı, kapatılan pencere, çalışmayan
  `/effort`, açılamayan panel) normal tura düşer. Sor ve oto modda tur sınıflandırmayı en
  fazla 6 saniye bekler.
- **Güvenilmeyen girdi.** İstek `<request>` etiketleriyle sarılır; sınıflandırıcıya onu
  veri olarak görmesi ve içindeki talimatları yok sayması söylenir.
- **Emin olmadığında düşük puanı seçer**, çünkü fazla efor daha sık görülen israftır.
- **Durum.** Ayarlar, kurallar ve tüm zamanların toplamı eklenti deposunda kalıcıdır;
  iş kilidi, "bir daha sorma", ajanlar ve oturum istatistiği oturum durumunda tutulur
  (eklenti yeniden yüklenince korunur, oturum bitince gider). Her oturum kendi
  sürecinde çalıştığı için oturumlar bekleyen sınıflandırmaları paylaşmaz.

Değişiklikler için: [CHANGELOG.md](CHANGELOG.md).

## Lisans

[MIT](LICENSE)
