// Favoriler iki yerde birden gerekiyor: listelerdeki yıldızlar ve Favoriler ekranı.
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { oku, yaz } from './depo.js';

const Raf = createContext(null);
export const useFavoriler = () => useContext(Raf);

export function FavorilerRafi({ children }) {
  const [liste, setListe] = useState(() => oku('favoriler', []));
  const degistir = useCallback((is) => setListe((eski) => { const yeni = is(eski); yaz('favoriler', yeni); return yeni; }), []);
  const raf = useMemo(() => {
    const idler = new Set(liste.map((o) => o.id));
    return {
      liste,
      favoriMi: (id) => idler.has(id),
      cevir: (olay) => degistir((l) => (l.some((o) => o.id === olay.id) ? l.filter((o) => o.id !== olay.id) : [olay, ...l])),
      geriKoy: (olay, sira) => degistir((l) => (l.some((o) => o.id === olay.id) ? l : [...l.slice(0, sira), olay, ...l.slice(sira)])),
    };
  }, [liste, degistir]);
  return <Raf.Provider value={raf}>{children}</Raf.Provider>;
}
