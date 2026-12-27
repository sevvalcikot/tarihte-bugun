// Çentikli telefonlarda saat ve pil göstergesinin arkası. Kaydırınca yazılar saatin üstüne binmesin diye sayfanın rengine döner.
import { useEffect, useState } from 'react';

/** esik: bu öge yukarı çıkınca görünür (ref). Verilmezse hep görünür. */
export function Tavan({ esik }) {
  const [gorunur, setGorunur] = useState(!esik);
  useEffect(() => {
    if (!esik?.current) return;
    const goz = new IntersectionObserver(([k]) => setGorunur(k.intersectionRatio < 1 && k.boundingClientRect.top < 64), { rootMargin: '-64px 0px 0px', threshold: [0, 1] });
    goz.observe(esik.current);
    return () => goz.disconnect();
  }, []);
  return <div className={`tavan ${gorunur ? 'gorunur' : ''}`} aria-hidden="true" />;
}
