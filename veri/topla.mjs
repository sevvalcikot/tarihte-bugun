// Vikipedi'nin 366 gününü ve geçen maddelerin temel bilgilerini ham/ klasörüne toplar. Birkaç dakika sürer.
// Kullanım: node veri/topla.mjs   (ardından node veri/hazirla.mjs)
import { mkdirSync, writeFileSync } from 'node:fs';
import { milattanOnce } from './milattan-once.mjs';
const KIMLIK = { 'User-Agent': 'TarihteBugun/2.0 (https://github.com/sevvalcikot; Tarihte Bugun uygulamasi)' };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function al(adres, secenek = {}) {
  for (let i = 0; ; i++) {
    try {
      const y = await fetch(adres, { ...secenek, headers: KIMLIK, signal: AbortSignal.timeout(40000) });
      if (y.ok) return await y.json();
      if (y.status === 404 || i >= 6) throw Object.assign(new Error(`${y.status} ${adres}`), { son: true });
      await bekle((Number(y.headers.get('retry-after')) || 2 ** i) * 1000);
    } catch (hata) { if (hata.son || i >= 6) throw hata; await bekle(1000 * 2 ** i); }
  }
}
async function havuz(liste, kacar, is) { let i = 0; await Promise.all(Array.from({ length: kacar }, async () => { while (i < liste.length) await is(liste[i++]); })); }
const iki = (n) => String(n).padStart(2, '0');
const gunler = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].flatMap((n, a) => Array.from({ length: n }, (_, g) => `${iki(a + 1)}-${iki(g + 1)}`));
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const sayfalar = new Map(), ham = {}, metinler = {};
// [açıklama, küçük resim, en, boy, asıl en, tür, ad alanı, madde uzunluğu, dil sayısı]
function sayfa(p) {
  const ad = p.titles?.normalized ?? p.title; if (!ad) return null;
  if (!sayfalar.has(ad)) { const k = p.thumbnail; sayfalar.set(ad, [p.description ?? '', (k?.source ?? '').replace('https://upload.wikimedia.org/wikipedia/', ''), k?.width ?? 0, k?.height ?? 0, p.originalimage?.width ?? 0, p.type ?? '', p.namespace?.id ?? 0, 0, 0]); }
  return ad;
}
const kisalt = (l) => (l ?? []).map((o) => [o.year ?? null, o.text ?? '', (o.pages ?? []).map(sayfa).filter(Boolean)]);
const API = 'https://tr.wikipedia.org/w/api.php';
await havuz(gunler, 6, async (g) => {
  const v = await al(`https://tr.wikipedia.org/api/rest_v1/feed/onthisday/all/${g.replace('-', '/')}`);
  ham[g] = { e: kisalt(v.events), b: kisalt(v.births), d: kisalt(v.deaths), s: kisalt(v.selected), h: (v.holidays ?? []).map((o) => o.text) };
});
console.log('gün', Object.keys(ham).length, 'madde', sayfalar.size);

// Günlerin sayfa metinleri: servisin vermediği milattan önceki kayıtlar ve başlığı bozuk günler için.
const sorgu = (p) => al(API, { method: 'POST', body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...p }) });
const gunAdi = (g) => `${Number(g.slice(3))} ${AYLAR[Number(g.slice(0, 2)) - 1]}`;
const gunKodu = new Map(gunler.map((g) => [gunAdi(g), g]));
const baglar = new Map(), eklenecek = [];
for (let i = 0; i < gunler.length; i += 25) {
  const v = await sorgu({ prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: gunler.slice(i, i + 25).map(gunAdi).join('|') });
  for (const p of v.query.pages) {
    const g = gunKodu.get(p.title), metin = p.revisions?.[0]?.slots.main.content ?? '';
    if (ham[g].b.length === 0) metinler[g] = metin; // bölümleri karışmış gün, hazirla.mjs ayıracak
    for (const k of milattanOnce(metin)) { eklenecek.push([g, ...k]); for (const b of k[3]) baglar.set(b, null); }
  }
}
await havuz([...baglar.keys()], 4, async (b) => {
  try { baglar.set(b, sayfa(await al(`https://tr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(b.replace(/ /g, '_'))}`))); } catch { /* maddesi yok */ }
});
for (const [g, bolum, yil, metin, l] of eklenecek) ham[g][bolum].push([yil, metin, l.map((b) => baglar.get(b)).filter(Boolean)]);
console.log('milattan önce', eklenecek.length, 'bozuk gün', Object.keys(metinler).join(' ') || 'yok');

const adlar = [...sayfalar.keys()], paket = []; for (let i = 0; i < adlar.length; i += 50) paket.push(adlar.slice(i, i + 50));
let uyari = '';
await havuz(paket, 4, async (t) => {
  const v = await al(API, { method: 'POST', body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', maxlag: '5', prop: 'info|langlinkscount', titles: t.join('|') }) });
  if (v.warnings) uyari = JSON.stringify(v.warnings).slice(0, 300);
  const asil = new Map((v.query?.normalized ?? []).map((n) => [n.to, n.from]));
  for (const p of v.query?.pages ?? []) { const s = sayfalar.get(asil.get(p.title) ?? p.title) ?? sayfalar.get(p.title); if (s) { s[7] = p.length ?? 0; s[8] = p.langlinkscount ?? 0; } }
});
if (uyari) console.log('uyarı', uyari);
mkdirSync('ham', { recursive: true });
const yaz = (ad, v) => { const m = JSON.stringify(v); writeFileSync(`ham/${ad}.json`, m); console.log(ad, Math.round(m.length / 1024), 'KB'); };
yaz('gunler', ham);
yaz('sayfalar', Object.fromEntries(sayfalar));
yaz('metin', metinler);
