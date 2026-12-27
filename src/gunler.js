// Bir günün verisini getirir. Veriler uygulamanın içindeki veri/ klasöründe hazır durur (366 dosya),
// bu yüzden Vikipedi yavaş ya da kapalıyken de uygulama çalışır.
import { useEffect, useState } from 'react';
import { anahtar } from './tarih.js';

const hazir = new Map();
const TUR = { olaylar: 'olay', dogumlar: 'dogum', olumler: 'olum' };
/** Resim kaydı: [yol, en, boy, çizim mi]. "@" ile başlayan resimlerin her boyu Wikimedia'dan istenebilir. */
function resimAc(kayit) {
  if (!kayit) return null;
  const [yol, en, boy, cizim] = kayit;
  return { yol, en, boy, cizim: Boolean(cizim) };
}

/** Resmin istenen genişlikteki adresi. Wikimedia yalnızca belli genişlikleri hazır tutar. */
export function resimAdresi({ yol }, istenen = 330) {
  if (yol[0] !== '@') return `https://upload.wikimedia.org/wikipedia/commons/${yol}`;
  const [dosya, on = '', arka = ''] = yol.slice(1).split('|');
  const ad = dosya.slice(dosya.lastIndexOf('/') + 1);
  const en = [120, 250, 330, 500, 960, 1280].find((e) => e >= istenen) ?? 1280;
  return `https://thumb.wikimedia.org/wikipedia/commons/thumb/${dosya}/${on}${en}px-${arka[0] === '+' ? ad + arka.slice(1) : arka || ad}`;
}

/** Fotoğrafın Wikimedia Commons sayfası: kimin çektiği ve lisansı orada yazar. */
export const resimSayfasi = ({ yol }) => `https://commons.wikimedia.org/wiki/File:${yol.split('|')[0].split('/').pop()}`;

export const fotoYukle = (resim, en) => new Promise((tamam, olmadi) => {
  const img = new Image();
  img.crossOrigin = 'anonymous'; // rengi okunabilsin ve telefonda saklanabilsin
  img.onload = () => tamam(img);
  img.onerror = olmadi;
  img.src = resimAdresi(resim, en);
});

function maddeAc([baslik, aciklama, resim]) {
  return { baslik, aciklama, resim: resimAc(resim) };
}

function ac(ham, gun) {
  const g = anahtar(gun);
  const cevir = (bolum) =>
    ham[bolum].map((k, sira) => {
      const kisi = bolum !== 'olaylar';
      const [yil, metin, maddeler, aciklama] = k;
      return {
        id: `${TUR[bolum]}|${g}|${yil}|${kisi ? metin : (maddeler?.[0]?.[0] ?? metin.slice(0, 40))}|${kisi ? '' : metin.length}`,
        tur: TUR[bolum],
        gun,
        yil,
        sira,
        metin,
        aciklama: aciklama ?? '',
        maddeler: (maddeler ?? []).map(maddeAc),
        resim: resimAc(maddeler?.[0]?.[2]),
      };
    });
  const veri = { gun, ozel: ham.ozel, olaylar: cevir('olaylar'), dogumlar: cevir('dogumlar'), olumler: cevir('olumler') };
  veri.ana = veri.olaylar[ham.ana] ?? null;
  veri.secme = new Set(ham.secme.map((i) => veri.olaylar[i].id));
  veri.unluler = { dogumlar: ham.unlu[0].map((i) => veri.dogumlar[i]), olumler: ham.unlu[1].map((i) => veri.olumler[i]) };
  return veri;
}

export async function gunuGetir(gun) {
  const g = anahtar(gun);
  if (!hazir.has(g)) {
    const yanit = await fetch(`veri/${g}.json`);
    if (!yanit.ok) throw new Error(`${g} verisi alınamadı (${yanit.status})`);
    hazir.set(g, ac(await yanit.json(), gun));
  }
  return hazir.get(g);
}

/** Ekranın kullandığı kanca: { veri, hata, yeniden } */
export function useGun(gun) {
  const g = anahtar(gun);
  const [durum, setDurum] = useState({ g, veri: hazir.get(g) ?? null, hata: false });
  const [deneme, setDeneme] = useState(0);
  useEffect(() => {
    let vazgecildi = false;
    setDurum({ g, veri: hazir.get(g) ?? null, hata: false });
    gunuGetir(gun).then(
      (veri) => !vazgecildi && setDurum({ g, veri, hata: false }),
      () => !vazgecildi && setDurum({ g, veri: null, hata: true }),
    );
    return () => { vazgecildi = true; };
  }, [g, deneme]);
  const guncel = durum.g === g ? durum : { veri: hazir.get(g) ?? null, hata: false };
  return { veri: guncel.veri, hata: guncel.hata, yeniden: () => setDeneme((d) => d + 1) };
}
