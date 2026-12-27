// Hizmet işçisi: site kapalıyken de çalışan küçük yardımcı.
// 1) Uygulamanın dosyalarını telefonda saklar, internetsiz açılmasını sağlar.
// 2) Günlük bildirim geldiğinde onu gösterir.
const SURUM = '{{SURUM}}';
const CEKIRDEK = `tarihte-bugun-${SURUM}`;
const VERI = 'tarihte-bugun-veri'; // açılan günler ve arama dizini
const FOTO = 'tarihte-bugun-foto';
const EN_FAZLA_FOTO = 160;
const ANA_SAYFA = new URL('./', self.location).href;

self.addEventListener('install', (olay) => {
  olay.waitUntil(
    caches
      .open(CEKIRDEK)
      .then((depo) => depo.addAll(['./', 'kod/{{JS}}', 'kod/{{CSS}}', 'yil.woff2', 'simge-192.png', 'manifest.json']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (olay) => {
  olay.waitUntil(
    caches
      .keys()
      // github.io'daki başka projelerin depolarına dokunma, yalnızca bu uygulamanın eski sürümlerini sil.
      .then((adlar) => adlar.filter((ad) => ad.startsWith('tarihte-bugun-') && ![CEKIRDEK, VERI, FOTO].includes(ad)))
      .then((eskiler) => Promise.all(eskiler.map((ad) => caches.delete(ad))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (olay) => {
  const { request } = olay;
  if (request.method !== 'GET') return;
  const adres = new URL(request.url);
  if (/^(thumb|upload)\.wikimedia\.org$/.test(adres.host) && request.destination === 'image') return olay.respondWith(foto(request));
  if (!adres.href.startsWith(ANA_SAYFA)) return;
  if (request.mode === 'navigate') return olay.respondWith(sayfa(request));
  if (adres.pathname.includes('/veri/')) return olay.respondWith(once_kayitli(olay, VERI));
  olay.respondWith(caches.match(request, { ignoreSearch: true }).then((k) => k ?? fetch(request)));
});

/** Sayfa: önce internet (güncelleme hemen gelsin), 2,5 saniyede gelmezse kayıtlı kopya. */
async function sayfa(request) {
  const kayitli = await caches.match('./', { cacheName: CEKIRDEK });
  if (!kayitli) return fetch(request);
  return Promise.race([
    fetch(request).then((y) => (y.ok ? y : kayitli), () => kayitli),
    new Promise((r) => setTimeout(() => r(kayitli), 2500)),
  ]);
}

/** Veri: kayıtlıysa hemen onu ver, arkada yenisini al. */
async function once_kayitli(olay, ad) {
  const depo = await caches.open(ad);
  const kayitli = await depo.match(olay.request);
  const yeni = fetch(olay.request).then((y) => { if (y.ok) depo.put(olay.request, y.clone()); return y; });
  if (!kayitli) return yeni;
  olay.waitUntil(yeni.catch(() => {}));
  return kayitli;
}

async function foto(request) {
  const depo = await caches.open(FOTO);
  const kayitli = await depo.match(request.url);
  if (kayitli) return kayitli;
  const yanit = await fetch(request);
  if (yanit.ok && yanit.type === 'cors') {
    await depo.put(request.url, yanit.clone());
    const hepsi = await depo.keys();
    if (hepsi.length > EN_FAZLA_FOTO) await Promise.all(hepsi.slice(0, hepsi.length - EN_FAZLA_FOTO).map((k) => depo.delete(k)));
  }
  return yanit;
}

// ---------- Bildirim ----------
self.addEventListener('push', (olay) => {
  let b = {};
  try { b = olay.data.json(); } catch { /* boş bildirim: aşağıdaki genel yazı gösterilir */ }
  olay.waitUntil(
    self.registration.showNotification(b.baslik ?? 'Tarihte Bugün', {
      body: b.metin ?? 'Bugün tarihte ne oldu? Görmek için dokun.',
      icon: 'simge-192.png',
      badge: 'rozet-96.png',
      lang: 'tr',
      tag: 'gunun-olayi', // yeni gelen eskisinin yerine geçsin, birikmesin
      data: { adres: b.adres ?? './' },
    }),
  );
});

self.addEventListener('notificationclick', (olay) => {
  olay.notification.close();
  const adres = new URL(olay.notification.data?.adres ?? './', ANA_SAYFA).href;
  if (!adres.startsWith(ANA_SAYFA)) return;
  olay.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (acik) => {
      const pencere = acik.find((p) => p.url.startsWith(ANA_SAYFA));
      if (!pencere) return self.clients.openWindow(adres);
      await pencere.focus().catch(() => {});
      pencere.postMessage({ tur: 'ac', adres });
    }),
  );
});
