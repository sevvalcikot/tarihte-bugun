// Bütün takvimde arama. Dizin üç metin dosyasıdır; her satır bir kayıttır:
//   1225 <sekme> sıra <sekme> yıl <sekme> metin <sekme> önem (yalnızca kişilerde)
// Yazının iki kopyası tutulur: aslı ekranda gösterilir, sadeleştirilmişi aranır. İkisinin harfleri aynı sıradadır,
// bu yüzden sade kopyada bulunan yer asıl yazıda da aynı yerdir.
import { AYLAR, coz } from './tarih.js';

const DOSYALAR = { olay: 'veri/ara-olaylar.txt', dogum: 'veri/ara-dogumlar.txt', olum: 'veri/ara-olumler.txt' };
const dizin = {};
let yukleniyor = null;

export function diziniYukle() {
  yukleniyor ??= Promise.all(
    Object.entries(DOSYALAR).map(async ([tur, adres]) => {
      const yanit = await fetch(adres);
      if (!yanit.ok) throw new Error(`${adres} alınamadı`);
      const asil = await yanit.text();
      dizin[tur] = { asil, sade: sadelestir(asil) };
    }),
  ).catch((hata) => { yukleniyor = null; throw hata; });
  return yukleniyor;
}
export const dizinHazir = () => Object.keys(DOSYALAR).every((tur) => dizin[tur]);
export const kayitSayisi = () => Object.values(dizin).reduce((t, d) => t + d.asil.trim().split('\n').length, 0);

// "sule" yazınca "Şule" de bulunsun: harfler küçültülür, şapkaları ve noktaları atılır. Harf sayısı değişmez.
const OZEL = new Map(Object.entries({ ı: 'i', ø: 'o', ł: 'l', đ: 'd', ð: 'd', ß: 's', æ: 'a', œ: 'o', ə: 'e', þ: 't' }));
const sadeHarf = (k) => {
  if (!OZEL.has(k)) OZEL.set(k, k.normalize('NFD')[0]);
  return OZEL.get(k);
};
export const sadelestir = (yazi) => yazi.replace(/İ/g, 'i').toLowerCase().replace(/[^\x00-\x7f]/g, sadeHarf);

const kelimeler = (soru) => sadelestir(soru).trim().split(/[\s,;]+/).filter((k) => k.length > 1 || /\d/.test(k)).slice(0, 6);
const kelimeBasi = (sade, i) => i === 0 || !/[\p{L}\d]/u.test(sade[i - 1]);

/** Kelimenin (kelime başında) geçtiği yer, yoksa -1. */
function yeri(sade, kelime, bas) {
  let i = sade.indexOf(kelime, bas);
  while (i !== -1 && !kelimeBasi(sade, i)) i = sade.indexOf(kelime, i + 1);
  return i;
}

/** Aranan kelimelerin metindeki yerleri: [[başlangıç, bitiş], ...]. Sonuçlarda renkli göstermek için. */
export function gecenYerler(metin, soru) {
  const sade = sadelestir(metin);
  const yerler = [];
  for (const k of kelimeler(soru)) for (let i = yeri(sade, k, 0); i !== -1; i = yeri(sade, k, i + k.length)) yerler.push([i, i + k.length]);
  return yerler.sort((a, b) => a[0] - b[0]).filter(([bas], i, l) => i === 0 || bas >= l[i - 1][1]);
}

/** "25 aralık", "25 ara" gibi bir yazıysa o gün, değilse null. */
export function tarihMi(soru) {
  const [, gun, ay] = /^(\d{1,2})\s+([^\d\s]{3,})$/u.exec(soru.trim()) ?? [];
  if (!gun) return null;
  const sira = AYLAR.findIndex((a) => sadelestir(a).startsWith(sadelestir(ay)));
  return sira < 0 ? null : coz(`${String(sira + 1).padStart(2, '0')}-${gun.padStart(2, '0')}`);
}

export function ara(soru) {
  const yilArama = /^(mö\s*)?(\d{1,4})$/iu.exec(soru.trim());
  const sonuc = { olay: [], dogum: [], olum: [], yilMi: Boolean(yilArama) };
  const yil = yilArama && Number(yilArama[2]) * (yilArama[1] ? -1 : 1);
  // En uzun kelimeyle satırlar bulunur, ötekiler o satırda var mı diye bakılır.
  const [ilk, ...oteki] = yilArama ? [`\t${yil}\t`] : kelimeler(soru).sort((a, b) => b.length - a.length);
  if (!ilk || (!yilArama && ilk.length < 2)) return sonuc;

  for (const tur of Object.keys(DOSYALAR)) {
    const { asil, sade } = dizin[tur];
    for (let i = yilArama ? sade.indexOf(ilk) : yeri(sade, ilk, 0); i !== -1; ) {
      const bas = sade.lastIndexOf('\n', i) + 1;
      const son = sade.indexOf('\n', i) === -1 ? sade.length : sade.indexOf('\n', i);
      const satir = sade.slice(bas, son);
      if (oteki.every((k) => yeri(satir, k, 0) !== -1)) {
        const [g, sira, y, metin, onem] = asil.slice(bas, son).split('\t');
        if (!yilArama || Number(y) === yil) sonuc[tur].push({ tur, gun: { ay: +g.slice(0, 2), gun: +g.slice(2) }, sira: +sira, yil: +y, metin, onem: +(onem ?? 0) });
      }
      i = yilArama ? sade.indexOf(ilk, son) : yeri(sade, ilk, son); // her satır bir kez
    }
  }
  // Yıl aramasında olaylar o yılın takvimi gibi ocaktan aralığa dizilir, ötekilerde en yenisi üsttedir.
  if (!yilArama) sonuc.olay.sort((a, b) => b.yil - a.yil);
  for (const tur of ['dogum', 'olum']) sonuc[tur].sort((a, b) => b.onem - a.onem || b.yil - a.yil);
  return sonuc;
}
