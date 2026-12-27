# Tarihte Bugün

Bugün tarihte ne oldu? Her günün olayları, doğumları ve ölümleri, bütün yılda arama, favoriler ve günlük bildirim. Metinler ve fotoğraflar Türkçe Vikipedi'den.

**Uygulama:** https://sevvalcikot.github.io/tarihte-bugun/

Telefonda uygulama gibi kullanmak için: iPhone'da Safari ile açıp Paylaş, sonra Ana Ekrana Ekle. Android'de Chrome menüsünden Ana ekrana ekle. Mağazadan bir şey indirmek gerekmez.

## Nasıl çalışıyor?

- **Ekran:** React ile yazıldı, `src/` içinde. Her ekran kendi dosyasında: `Bugun.jsx`, `Ara.jsx`, `Favoriler.jsx`, `Ayrinti.jsx`, `Bildirim.jsx`. Bütün görünüm `src/stil.css` içinde.
- **Günün rengi:** `src/renk.js` kapak fotoğrafının baskın tonunu ölçer, sayfanın zemini ve yazıları o tona döner. Parlaklık sabit olduğu için yazılar her gün aynı rahatlıkla okunur.
- **Veri:** 366 günün kayıtları hazır dosyalar olarak `public/veri/` içinde durur (`12-25.json` gibi). Vikipedi'den açılış anında yalnızca fotoğraflar ve ayrıntı sayfasındaki yazı gelir.
- **Arama:** `src/arama.js`, `public/veri/ara-*.txt` dosyalarını tarar. "sule" yazınca "Şule" de bulunur, yalnız yıl yazınca o yılın takvimi gelir.
- **İnternetsiz kullanım ve bildirimin gösterilmesi:** `public/sw.js`.
- **Bildirimin gönderilmesi:** `sunucu/`. Bir Supabase fonksiyonu her saat başı çalışır, o saati seçenlere günün olayını yollar. Kişisel bilgi tutulmaz, yalnızca telefonun bildirim adresi, seçilen saat ve saat dilimi saklanır.

## Değiştirmek istersen

`main` dalına gönderilen her değişiklik birkaç dakika içinde kendiliğinden yayına girer (`.github/workflows/yayinla.yml`).

| Ne değişecek? | Nerede? |
| --- | --- |
| Bir günün kapağı | `veri/hazirla.mjs` içindeki `ELLE` listesi, sonra `npm run veri` |
| Tarihin altında yazan özel günler | `src/tarih.js` |
| Renkler, yazı boyları, boşluklar | `src/stil.css` ve `src/renk.js` |
| Bildirimin metni | `sunucu/index.ts`, `gununMesaji` |

Bilgisayarda denemek için [Node.js](https://nodejs.org) kurulu olmalı:

```bash
npm install
npm run calistir   # http://localhost:3000
```

## Verileri yenilemek

```bash
npm run veri
```

Vikipedi'den bütün yılı yeniden toplar (`veri/topla.mjs`, birkaç dakika sürer), ayıklar ve `public/veri/` içine yazar (`veri/hazirla.mjs`).

## Lisanslar

Metinler Vikipedi yazarlarının, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.tr) lisansıyla. Fotoğrafların her birinin kendi lisansı vardır, Wikimedia Commons'taki sayfasında yazar. Başlıklardaki yazı tipi Federo'nun değiştirilmiş hâlidir, SIL Open Font License ile kullanılıyor (`public/yil-LISANS.txt`).
