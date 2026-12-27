import { useEffect, useState } from 'react';
import { useFavoriler } from './favoriRafi.jsx';
import { OlaySatiri } from './Satir.jsx';
import { Simge, Yildiz } from './Simge.jsx';
import { Tavan } from './Tavan.jsx';

export function Favoriler({ olayAc, bugunuAc }) {
  const { liste, cevir, geriKoy } = useFavoriler();
  const [cikan, setCikan] = useState(null); // { olay, sira }
  useEffect(() => {
    if (!cikan) return;
    const sayac = setTimeout(() => setCikan(null), 5000);
    return () => clearTimeout(sayac);
  }, [cikan]);

  return (
    <div className="kayan favoriler">
      <Tavan />
      <h1>Favoriler</h1>
      {liste.length === 0 && (
        <div className="bos">
          <Simge ad="yildiz" boy={44} />
          <h2>Henüz favorin yok</h2>
          <p>Bir olayı açıp yıldızına dokun, burada birikir. İnternet olmadan da okuyabilirsin.</p>
          <button type="button" className="ana-dugme" onClick={bugunuAc}>Bugüne bak</button>
        </div>
      )}
      <div className="liste">
        {liste.map((o, sira) => (
          <div key={o.id} className="favori">
            <OlaySatiri olay={o} ac={olayAc} tarihli />
            <Yildiz secili bas={() => { setCikan({ olay: o, sira }); cevir(o); }} boy={22} />
          </div>
        ))}
      </div>
      {cikan && (
        <div className="geri-al" role="status">
          <span>Favorilerden çıkarıldı</span>
          <button type="button" onClick={() => { geriKoy(cikan.olay, cikan.sira); setCikan(null); }}>Geri al</button>
        </div>
      )}
    </div>
  );
}
