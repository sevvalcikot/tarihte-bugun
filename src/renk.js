// Her günün kendi rengi var: kapak fotoğrafının baskın tonu, odanın ışığı gibi bütün ekrana yayılır.
// Parlaklıklar sabittir, yalnızca ton değişir; bu yüzden yazılar her günde aynı rahatlıkla okunur.
const TONLAR = {
  // [parlaklık, renk gücü]
  zemin: [0.168, 0.026],
  yuzey: [0.232, 0.032],
  cizgi: [0.33, 0.034],
  soluk: [0.77, 0.03],
  yazi: [0.97, 0.008],
  vurgu: [0.86, 0.095],
};

/** sRGB (0-255) -> OKLab. Göze göre düzenli bir renk uzayı; tonu ölçmek için RGB'den daha doğru. */
function oklab(k, y, m) {
  const [r, g, b] = [k, y, m].map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b);
  const o = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * o - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * o + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * o - 0.808675766 * s];
}

/** Fotoğrafın baskın tonu: { ton: 0-360, guc: 0-1 } */
export function fotografinRengi(img, g) {
  const yedek = { ton: (Number(g.slice(0, 2)) * 30 + 10) % 360, guc: 0.55 }; // siyah beyaz fotoğrafta ayın rengi
  try {
    const N = 48;
    const t = Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('2d', { willReadFrequently: true });
    t.drawImage(img, 0, 0, N, N);
    const { data } = t.getImageData(0, 0, N, N);
    const dilim = new Float32Array(36);
    let toplam = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [L, a, b] = oklab(data[i], data[i + 1], data[i + 2]);
      const renk = Math.hypot(a, b);
      if (renk < 0.025 || L < 0.12 || L > 0.95) continue;
      const ton = (Math.atan2(b, a) * 180) / Math.PI;
      // Ten rengi ve sepya çoğu fotoğrafta var; ağırlığını azalt ki başka renkler de öne çıkabilsin.
      const agirlik = renk * (ton > 35 && ton < 85 ? 0.55 : 1);
      dilim[Math.floor(((ton + 360) % 360) / 10)] += agirlik;
      toplam += agirlik;
    }
    if (toplam < 4) return yedek;
    const yumusak = dilim.map((_, i) => dilim[(i + 35) % 36] * 0.6 + dilim[i] + dilim[(i + 1) % 36] * 0.6);
    const en = yumusak.indexOf(Math.max(...yumusak));
    return { ton: en * 10 + 5, guc: Math.min(1, 0.55 + toplam / 160) };
  } catch {
    return yedek;
  }
}

/** Tarih fotoğrafın üstüne beyaz yazılır. Üst kısmı ne kadar aydınlıksa arkasına o kadar koyu perde gerekir (0-1). */
export function ustPerdesi(img) {
  try {
    const t = Object.assign(document.createElement('canvas'), { width: 24, height: 10 }).getContext('2d', { willReadFrequently: true });
    t.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * 0.3, 0, 0, 24, 10);
    const { data } = t.getImageData(0, 0, 24, 10);
    const isik = [];
    for (let i = 0; i < data.length; i += 4) isik.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    const aydinlik = isik.sort((a, b) => a - b)[Math.floor(isik.length * 0.85)];
    return Math.min(0.66, Math.max(0.3, 1 - 100 / Math.max(aydinlik, 1))).toFixed(2);
  } catch {
    return 0.5;
  }
}

export function odayiBoya({ ton, guc }) {
  const kok = document.documentElement.style;
  for (const [ad, [parlaklik, renk]] of Object.entries(TONLAR)) kok.setProperty(`--${ad}`, `oklch(${parlaklik} ${(renk * guc).toFixed(4)} ${ton})`);
}
