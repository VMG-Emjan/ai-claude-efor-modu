# Efor modu

Claude Code için efor danışmanı. Her isteğini yazdığında işin hangi efor seviyesine (Low, Medium, High, Extra, Max) uygun olduğuna bakar. Eforun işe uymuyorsa istem kutusunun üstünde bir şerit çıkarır:

> ⚡ Efor modu · Bu iş Low'luk, sen Max'ta kalmışsın.
> Kısa bir özet işi. Düşük efor daha hızlı biter ve daha az token harcar.
> [ Low'a geç ]  [ Gizle ]

Tersine, Low'dayken hata affetmeyen bir iş verirsen "High'a çık" önerir. Efor uygunsa hiçbir şey göstermez, durum satırına "Medium bu iş için uygun" yazar.

## Nasıl karar verir

Anthropic'in efor rehberine göre:

| Seviye | Ne zaman |
| --- | --- |
| Low | Beyin fırtınası, fikir listesi, hızlı yeniden yazma, küçük düzeltmeler, sıralama ve düzenleme, kısa özet, çeviri, kaba taslak |
| Medium | Günlük işlerin çoğu: script, post, e-posta, toplantı özeti, sıradan kodlama (önerilen varsayılan) |
| High | Hata affetmeyen işler: finans, hukuk, sözleşme, güvenlik; bitmiş işi baştan sona kontrol; "neden" soruları; skill oluşturma |
| Extra | Uzun, zor ve önemli, saatlerce başında durmayacağın işler: sıfırdan uygulama, büyük taşıma ve refactor |
| Max | Extra'nın her şartı + "tek seferde en iyisi olsun, maliyet önemli değil". Çok nadir; 4 kat token yer, fazla düşünmeye yatkındır |

Sınıflandırmayı her istekte küçük bir Haiku çağrısıyla yapar (düşük efor, birkaç yüz token). Haiku cevap vermezse ücretsiz anahtar kelime kurallarına düşer. Çağrı arka planda çalışır, isteğini bekletmez.

Şunlara bakmaz: "evet", "devam", "tamam" gibi kısa onaylar, slash komutları, arka plan bildirimleri.

## Komutlar

| Komut | Ne yapar |
| --- | --- |
| `/efor` | Durumu ve komutları gösterir |
| `/efor aç` · `/efor kapat` | Modu açar ya da kapatır (oturumlar arası hatırlanır) |
| `/efor oto` | Öneriyi her tura kendisi uygular. Kayıtlı efor ayarına dokunmaz; Max yerine en fazla Extra seçer |
| `/efor öneri` | Yalnızca öneri gösterir (varsayılan) |
| `/efor yerel` | Haiku yerine ücretsiz anahtar kelime kurallarını kullanır |
| `/efor model` | Haiku ile sınıflandırmaya döner (varsayılan) |
| `/efor <iş tarifi>` | O iş için hangi eforun uygun olduğunu söyler, örneğin `/efor kira sözleşmesini incele` |

Şeritteki geçiş butonu Claude Code'un kendi `/effort <seviye>` komutunu çalıştırır. Bu komut terminalde seviyeyi o model için varsayılan olarak da kaydeder (Max hariç). Bir tur sürerken basarsan değişiklik tur bitince, sonraki mesajdan itibaren geçerli olur. `/effort` o oturumda çalışmazsa eklenti seviyeyi yalnızca o oturum için kendisi uygular.

## Kurulum

Bu klasör `yerel-eklentiler` adlı yerel marketplace'in içinde (`~/.claude/yerel-eklentiler`). Kurulum:

```
claude plugin marketplace add "~/.claude/yerel-eklentiler"
claude plugin install efor-modu@yerel-eklentiler
```

Eklenti kurulumdan sonra da bu klasörden okunur: dosyayı düzenleyip açık oturumda `/reload-plugins` demek yeter. Kaldırmak için `claude plugin uninstall efor-modu@yerel-eklentiler`, geçici kapatmak için `/efor kapat`.

Kurmadan denemek için: `claude --plugin-dir "<bu klasör>"`.

## Geliştirme

- `claude plugin validate <klasör>`: manifest ve kancaları denetler
- `claude plugin test <klasör>`: `hooks/efor.test.tsx` içindeki testleri çalıştırır
- `hooks/siniflandir.ts`: Haiku istemi ve yerel kurallar; `hooks/register.tsx`: kancalar, şerit ve `/efor` komutu
