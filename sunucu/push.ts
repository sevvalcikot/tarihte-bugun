// Web Push: bir telefona şifreli bildirim göndermek. Dış kütüphane yok, yalnızca tarayıcı ve Deno'da hazır olan WebCrypto.
// RFC 8291 (mesajın şifrelenmesi), RFC 8188 (aes128gcm) ve RFC 8292 (VAPID, gönderenin imzası).

const metin = new TextEncoder();
const P256 = { name: 'ECDH', namedCurve: 'P-256' };

export const b64 = (bayt: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bayt as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const b64coz = (yazi: string) => Uint8Array.from(atob(yazi.replace(/-/g, '+').replace(/_/g, '/')), (k) => k.charCodeAt(0));

const birlestir = (...parcalar: Uint8Array[]) => {
  const hepsi = new Uint8Array(parcalar.reduce((t, p) => t + p.length, 0));
  let i = 0;
  for (const p of parcalar) { hepsi.set(p, i); i += p.length; }
  return hepsi;
};

async function hkdf(tuz: Uint8Array, girdi: Uint8Array, bilgi: Uint8Array, uzunluk: number) {
  const anahtar = await crypto.subtle.importKey('raw', girdi, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: tuz, info: bilgi }, anahtar, uzunluk * 8));
}

/** Mesajı yalnızca o telefonun açabileceği biçimde şifreler. Son iki değer yalnızca testte verilir. */
export async function sifrele(mesaj: string, p256dh: string, auth: string, gecici?: CryptoKeyPair, tuz = crypto.getRandomValues(new Uint8Array(16))) {
  const cift = gecici ?? ((await crypto.subtle.generateKey(P256, true, ['deriveBits'])) as CryptoKeyPair);
  const telefon = b64coz(p256dh);
  const benim = new Uint8Array(await crypto.subtle.exportKey('raw', cift.publicKey));
  const telefonAnahtari = await crypto.subtle.importKey('raw', telefon, P256, false, []);
  const ortak = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: telefonAnahtari }, cift.privateKey, 256));

  const girdi = await hkdf(b64coz(auth), ortak, birlestir(metin.encode('WebPush: info\0'), telefon, benim), 32);
  const sifreAnahtari = await hkdf(tuz, girdi, metin.encode('Content-Encoding: aes128gcm\0'), 16);
  const sayac = await hkdf(tuz, girdi, metin.encode('Content-Encoding: nonce\0'), 12);

  const aes = await crypto.subtle.importKey('raw', sifreAnahtari, 'AES-GCM', false, ['encrypt']);
  const acik = birlestir(metin.encode(mesaj), new Uint8Array([2])); // 2: son parça işareti
  const kapali = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: sayac }, aes, acik));
  const bas = birlestir(tuz, new Uint8Array([0, 0, 16, 0]), new Uint8Array([benim.length]), benim); // tuz, parça boyu 4096, anahtar
  return birlestir(bas, kapali);
}

export type Vapid = { acik: string; gizli: JsonWebKey };

export async function vapidUret(): Promise<Vapid> {
  const cift = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  return { acik: b64(await crypto.subtle.exportKey('raw', cift.publicKey)), gizli: await crypto.subtle.exportKey('jwk', cift.privateKey) };
}

const imzalar = new Map<string, { baslik: string; biter: number }>();

/** Bildirim servisine "bunu gönderen gerçekten bu site" diyen imzalı başlık. 12 saat geçerli, o sürede yeniden kullanılır. */
async function vapidBasligi(adres: string, vapid: Vapid, kim: string) {
  const servis = new URL(adres).origin;
  const simdi = Math.floor(Date.now() / 1000);
  const hazir = imzalar.get(servis + vapid.acik);
  if (hazir && hazir.biter > simdi + 3600) return hazir.baslik;
  const biter = simdi + 12 * 3600;
  const parca = (n: unknown) => b64(metin.encode(JSON.stringify(n)));
  const govde = `${parca({ typ: 'JWT', alg: 'ES256' })}.${parca({ aud: servis, exp: biter, sub: kim })}`;
  const anahtar = await crypto.subtle.importKey('jwk', vapid.gizli, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const imza = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, anahtar, metin.encode(govde));
  const baslik = `vapid t=${govde}.${b64(imza)}, k=${vapid.acik}`;
  imzalar.set(servis + vapid.acik, { baslik, biter });
  return baslik;
}

export type Abone = { adres: string; p256dh: string; auth: string };

/** 'tamam' | 'yok' (abonelik artık geçersiz, silinmeli) | 'hata' */
export async function gonder(abone: Abone, mesaj: object, vapid: Vapid, kim: string, konu: string): Promise<'tamam' | 'yok' | 'hata'> {
  const govde = await sifrele(JSON.stringify(mesaj), abone.p256dh, abone.auth);
  for (let deneme = 0; deneme < 3; deneme++) {
    if (deneme > 0) await new Promise((r) => setTimeout(r, 800 * 3 ** deneme));
    try {
      const yanit = await fetch(abone.adres, {
        method: 'POST',
        headers: {
          Authorization: await vapidBasligi(abone.adres, vapid, kim),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String(12 * 3600), // telefon kapalıysa 12 saat beklesin
          Urgency: 'normal',
          Topic: konu, // telefon uzun süre kapalı kaldıysa yalnızca sonuncusu gelsin
        },
        body: govde,
        signal: AbortSignal.timeout(10_000),
      });
      const aciklama = yanit.ok ? '' : (await yanit.text()).slice(0, 200);
      if (yanit.ok) return 'tamam';
      if (yanit.status === 404 || yanit.status === 410) return 'yok';
      console.warn(`${new URL(abone.adres).host} ${yanit.status} ${aciklama}`);
      if (yanit.status !== 429 && yanit.status < 500) return 'hata';
    } catch (hata) {
      console.warn(`${new URL(abone.adres).host} ulaşılamadı: ${hata}`);
    }
  }
  return 'hata';
}
