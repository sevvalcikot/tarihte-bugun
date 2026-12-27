// Vikipedi'nin hazır günlük listesi milattan önceki yılları vermiyor. Bu kayıtlar günün sayfasındaki metinden okunur:
//   * [[MÖ 44]] - [[Jül Sezar]], Romalı asker ve politik lider (d. [[MÖ 100]])
const BOLUM = { Olaylar: 'e', Doğumlar: 'b', Ölümler: 'd' };
const TARIH_BAGI = /^(MÖ|M\.Ö|Milattan önce|\d)/;

/** Bir sayfanın metni -> [['e' | 'b' | 'd', -44, 'metin', ['Bağlantı', ...]], ...] */
export function milattanOnce(sayfaMetni) {
  const kayitlar = [];
  let bolum = '';
  for (const satir of sayfaMetni.split('\n')) {
    const baslik = /^==+\s*(.*?)\s*==+/.exec(satir);
    if (baslik) { bolum = BOLUM[baslik[1]] ?? ''; continue; }
    if (!bolum || !satir.startsWith('*')) continue;
    const temiz = satir.replace(/<ref[^>]*\/>|<ref[\s\S]*?(<\/ref>|$)/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/'{2,}/g, '');
    const duz = temiz.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
    const [, yil, metin] = /^\*+\s*(?:MÖ|M\.\s?Ö)\.?\s*(\d+)\s*[-–—]\s*(.+)$/.exec(duz) ?? [];
    if (yil) kayitlar.push([bolum, -yil, metin.trim(), [...temiz.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()).filter((b) => !TARIH_BAGI.test(b))]);
  }
  return kayitlar;
}
