import { useEffect, useState } from 'react';
import { Pencere } from './Pencere.jsx';
import { SimgeDugme } from './Simge.jsx';
import { AYLAR, ayniGun, gunSayisi, resmiTatil, uzun } from './tarih.js';

export function TarihSecici({ acik, kapat, gun, bugun, sec }) {
  const [ay, setAy] = useState(gun.ay);
  useEffect(() => { if (acik) setAy(gun.ay); }, [acik]);
  return (
    <Pencere acik={acik} kapat={kapat} etiket="Bir gün seç" sinif="alttan">
      <div className="pencere-ust">
        <h2>Bir gün seç</h2>
        {!ayniGun(gun, bugun) && <button type="button" className="hap" onClick={() => sec(bugun)}>Bugün</button>}
        <SimgeDugme ad="kapat" etiket="Kapat" bas={kapat} />
      </div>
      <div className="aylar" role="group" aria-label="Ay">
        {AYLAR.map((ad, i) => <button key={ad} type="button" aria-label={ad} aria-pressed={i + 1 === ay} onClick={() => setAy(i + 1)}>{ad.slice(0, 3)}</button>)}
      </div>
      <div className="gunler" role="group" aria-label={`${AYLAR[ay - 1]} günleri`}>
        {Array.from({ length: gunSayisi(ay) }, (_, i) => ({ ay, gun: i + 1 })).map((g) => {
          const sinif = [ayniGun(g, bugun) && 'bugunku', resmiTatil(g) && 'tatil'].filter(Boolean).join(' ');
          return <button key={g.gun} type="button" className={sinif} aria-label={uzun(g) + (ayniGun(g, bugun) ? ', bugün' : '')} aria-pressed={ayniGun(g, gun)} onClick={() => sec(g)}>{g.gun}</button>;
        })}
      </div>
    </Pencere>
  );
}
