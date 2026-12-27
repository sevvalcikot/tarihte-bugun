// Ayrıntı sayfasındaki uzun yazı: Vikipedi maddesinin giriş bölümü, açıldığı anda alınır.
import { useEffect, useState } from 'react';
import { oku, yaz } from './depo.js';

const API = 'https://tr.wikipedia.org/w/api.php';
const EN_FAZLA = 40;

export const maddeAdresi = (baslik) => `https://tr.wikipedia.org/wiki/${encodeURIComponent(baslik.replace(/ /g, '_'))}`;

async function getir(baslik) {
  const kayitli = oku('maddeler', []);
  const var_ = kayitli.find(([b]) => b === baslik);
  if (var_) return var_[1];
  const soru = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', prop: 'extracts', exintro: '1', explaintext: '1', redirects: '1', titles: baslik });
  const yanit = await fetch(`${API}?${soru}`);
  if (!yanit.ok) throw new Error('madde alınamadı');
  const metin = (await yanit.json()).query?.pages?.[0]?.extract ?? '';
  const paragraflar = metin.split(/\n+/).map((p) => p.replace(/\s+/g, ' ').replace(/ ([,.;:)])/g, '$1').replace(/\( /g, '(').trim()).filter((p) => p.length > 30).slice(0, 5);
  yaz('maddeler', [[baslik, paragraflar], ...oku('maddeler', []).filter(([b]) => b !== baslik)].slice(0, EN_FAZLA));
  return paragraflar;
}

/** null: geliyor, []: yok ya da alınamadı */
export function useMadde(baslik) {
  const [yazi, setYazi] = useState(null);
  useEffect(() => {
    let vazgecildi = false;
    setYazi(null);
    if (!baslik) return setYazi([]);
    getir(baslik).then((p) => !vazgecildi && setYazi(p), () => !vazgecildi && setYazi([]));
    return () => { vazgecildi = true; };
  }, [baslik]);
  return yazi;
}
