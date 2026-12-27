// Tarihte Bugün: günlük bildirim sunucusu (Supabase Edge Function).
//   GET  /anahtar  bildirim aboneliği için açık anahtar
//   POST /abone    { abonelik, saat, dilim }  aboneliği yazar ya da saatini değiştirir
//   POST /cik      { adres }                  aboneliği siler
//   POST /dene     { adres }                  o telefona hemen bir deneme bildirimi yollar
//   POST /gonder   her saat başı zamanlayıcı çağırır (tablolar.sql), saati gelenlere günün olayını yollar
import { type Abone, b64coz, gonder, type Vapid, vapidUret } from './push.ts';

const SITE = 'https://sevvalcikot.github.io/tarihte-bugun/';
const IZINLI_KAYNAK = Deno.env.get('TB_KAYNAK') ?? new URL(SITE).origin;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// Abonelik adresi yalnızca gerçek bildirim servislerinden olabilir; yoksa biri bu sunucuya başka sitelere istek attırabilirdi.
const SERVIS = /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)\//;

// ---------- Veritabanı ----------
const gizliAnahtar = () => {
  const yeni = Deno.env.get('SUPABASE_SECRET_KEYS');
  return (yeni && JSON.parse(yeni).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
};
async function vt(yol: string, method = 'GET', govde?: unknown, tercih = '') {
  const a = gizliAnahtar();
  const yanit = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/${yol}`, {
    method,
    headers: { apikey: a, ...(a.startsWith('sb_') ? {} : { Authorization: `Bearer ${a}` }), 'Content-Type': 'application/json', ...(tercih && { Prefer: tercih }) },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const metin = await yanit.text();
  if (!yanit.ok) throw new Error(`veritabanı ${yanit.status}: ${metin.slice(0, 200)}`);
  return metin ? JSON.parse(metin) : null;
}
const ayar = async (ad: string): Promise<string | null> => (await vt(`tb_ayar?ad=eq.${ad}&select=deger`))[0]?.deger ?? null;
const sil = (adres: string) => vt(`tb_aboneler?adres=eq.${encodeURIComponent(adres)}`, 'DELETE');

let vapid: Vapid | null = null;
/** İmza anahtarı ilk istekte burada üretilir ve tabloda durur; hiçbir dosyada ya da sohbette görünmez. */
async function vapidAl(): Promise<Vapid> {
  if (vapid) return vapid;
  let kayit = await ayar('vapid');
  if (!kayit) {
    await vt('tb_ayar', 'POST', { ad: 'vapid', deger: JSON.stringify(await vapidUret()) }, 'resolution=ignore-duplicates');
    kayit = await ayar('vapid'); // aynı anda iki istek geldiyse ikisi de ilk yazılanı kullansın
  }
  return (vapid = JSON.parse(kayit!));
}

// ---------- Günün olayı ----------
const gunler = new Map<string, Promise<object>>();
function gununMesaji(g: string): Promise<object> {
  if (!gunler.has(g)) {
    const is = fetch(`${SITE}veri/${g}.json`).then(async (y) => {
      if (!y.ok) throw new Error(`${g} verisi alınamadı (${y.status})`);
      const veri = await y.json();
      const [yil, olay] = veri.olaylar[veri.ana];
      const [ay, gun] = g.split('-').map(Number);
      return { baslik: `${gun} ${AYLAR[ay - 1]} ${yil < 0 ? `MÖ ${-yil}` : yil}`, metin: kisalt(olay, 200), adres: `./?gun=${g}` };
    });
    is.catch(() => gunler.delete(g));
    gunler.set(g, is);
  }
  return gunler.get(g)!;
}
const kisalt = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[.,;:]$/, '')}…`);

// ---------- İstekler ----------
class Red extends Error {
  kod: number;
  constructor(kod: number, mesaj: string) { super(mesaj); this.kod = kod; }
}

function abonelikOku(a: any): Abone {
  const adres = a?.endpoint, p256dh = a?.keys?.p256dh, auth = a?.keys?.auth;
  if (typeof adres !== 'string' || adres.length > 1000 || !SERVIS.test(adres)) throw new Red(400, 'adres geçersiz');
  try {
    if (b64coz(p256dh).length !== 65 || b64coz(auth).length !== 16) throw 0;
  } catch { throw new Red(400, 'anahtar geçersiz'); }
  return { adres, p256dh, auth };
}

const YOLLAR: Record<string, (govde: any, istek: Request) => Promise<object>> = {
  'GET anahtar': async () => ({ anahtar: (await vapidAl()).acik }),

  'POST abone': async ({ abonelik, saat, dilim }) => {
    const a = abonelikOku(abonelik);
    if (!Number.isInteger(saat) || saat < 0 || saat > 23) throw new Red(400, 'saat geçersiz');
    const sonuc = await vt('rpc/tb_abone_yaz', 'POST', { p_adres: a.adres, p_p256dh: a.p256dh, p_auth: a.auth, p_saat: saat, p_dilim: String(dilim ?? '').slice(0, 60) });
    if (sonuc !== 'tamam') throw new Red(503, 'şu an yeni abone alınamıyor');
    return { tamam: true };
  },

  'POST cik': async ({ adres }) => { await sil(String(adres)); return { tamam: true }; },

  'POST dene': async ({ adres }) => {
    // Yalnızca kayıtlı bir aboneye ve 15 saniyede bir: dışarıdan biri bildirim yağdıramasın.
    const [abone] = await vt('rpc/tb_deneme_hakki', 'POST', { p_adres: String(adres) });
    if (!abone) {
      const [kayitli] = await vt(`tb_aboneler?adres=eq.${encodeURIComponent(String(adres))}&select=saat`);
      throw kayitli ? new Red(429, 'az önce denendi') : new Red(404, 'abonelik yok');
    }
    const sonuc = await gonder(abone, await gununMesaji(abone.gun), await vapidAl(), SITE, 'deneme');
    if (sonuc === 'yok') await sil(abone.adres);
    if (sonuc !== 'tamam') throw new Red(502, 'bildirim servisi kabul etmedi');
    return { tamam: true };
  },

  'POST gonder': async (_, istek) => {
    const gizli = await ayar('gonder-gizli');
    if (!gizli || istek.headers.get('x-gizli') !== gizli) throw new Red(403, 'yetki yok');
    const toplam = { tamam: 0, yok: 0, hata: 0 };
    const v = await vapidAl();
    for (let tur = 0; tur < 5; tur++) {
      const sira: (Abone & { gun: string })[] = await vt('rpc/tb_sirasi_gelenler', 'POST', { en_fazla: 200 });
      const kuyruk = [...sira];
      const isci = async () => {
        for (let a = kuyruk.pop(); a; a = kuyruk.pop()) {
          const sonuc = await gununMesaji(a.gun).then((m) => gonder(a!, m, v, SITE, 'gunun-olayi')).catch((h) => { console.error(String(h)); return 'hata' as const; });
          toplam[sonuc]++;
          if (sonuc === 'yok') await sil(a.adres).catch(() => {});
        }
      };
      await Promise.all(Array.from({ length: 20 }, isci));
      if (sira.length < 200) break;
    }
    console.log('gönderim', JSON.stringify(toplam));
    return toplam;
  },
};

Deno.serve(async (istek: Request) => {
  const basliklar: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin' };
  if (istek.headers.get('origin') === IZINLI_KAYNAK) {
    Object.assign(basliklar, { 'Access-Control-Allow-Origin': IZINLI_KAYNAK, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' });
  }
  const cevap = (govde: object, status = 200) => new Response(JSON.stringify(govde), { status, headers: basliklar });
  if (istek.method === 'OPTIONS') return new Response(null, { status: 204, headers: basliklar });
  try {
    const yol = new URL(istek.url).pathname.split('/').filter(Boolean).pop();
    const is = YOLLAR[`${istek.method} ${yol}`];
    if (!is) throw new Red(404, 'böyle bir yol yok');
    let govde = {};
    if (istek.method === 'POST') {
      const metin = await istek.text();
      if (metin.length > 4000) throw new Red(413, 'istek çok büyük');
      try { govde = JSON.parse(metin || '{}') ?? {}; } catch { throw new Red(400, 'istek okunamadı'); }
    }
    return cevap(await is(govde, istek));
  } catch (hata) {
    if (hata instanceof Red) return cevap({ hata: hata.message }, hata.kod);
    console.error(hata);
    return cevap({ hata: 'sunucu hatası' }, 500);
  }
});
