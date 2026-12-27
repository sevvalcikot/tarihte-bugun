// Arama ekranı: kişi, olay, yıl ya da tarih. Bütün takvimin dizini ilk açılışta bir kez iner.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ara, dizinHazir, diziniYukle, gecenYerler, kayitSayisi, tarihMi } from './arama.js';
import { oku, yaz } from './depo.js';
import { Simge, SimgeDugme } from './Simge.jsx';
import { AYLAR, uzun, yilYaz } from './tarih.js';
import { Tavan } from './Tavan.jsx';

const ONERILER = ['1923', 'Atatürk', 'Barış Manço', 'uzay', 'deprem', 'Nobel', 'Osmanlı', 'futbol'];
const SUZGECLER = [['hepsi', 'Hepsi'], ['olay', 'Olaylar'], ['dogum', 'Doğumlar'], ['olum', 'Ölümler']];
const OLAY = { dogum: 'doğdu', olum: 'öldü' };

export function Ara({ soru, setSoru, olayAc, gunSec }) {
  const [hazir, setHazir] = useState(dizinHazir);
  const [hata, setHata] = useState(false);
  const [suzgec, setSuzgec] = useState('hepsi');
  const [sinir, setSinir] = useState(40);
  const [sonAramalar, setSonAramalar] = useState(() => oku('aramalar', []));
  const kutu = useRef(null);
  const kayan = useRef(null);
  const son = useRef(null);
  const gec = useDeferredValue(soru);

  const yukle = () => { setHata(false); diziniYukle().then(() => setHazir(true), () => setHata(true)); };
  useEffect(yukle, []);
  useEffect(() => { setSinir(40); kayan.current?.scrollTo({ top: 0 }); }, [gec, suzgec]);

  const bulunan = useMemo(() => (hazir && gec.trim() ? ara(gec) : null), [hazir, gec]);
  const sayi = bulunan && { olay: bulunan.olay.length, dogum: bulunan.dogum.length, olum: bulunan.olum.length };
  const toplam = sayi ? sayi.olay + sayi.dogum + sayi.olum : 0;
  const liste = useMemo(() => {
    if (!bulunan) return [];
    if (suzgec !== 'hepsi') return bulunan[suzgec];
    // Karışık listede tanınan kişiler öne gelsin, sonra olaylar, sonra kalan kişiler.
    const kisiler = [...bulunan.dogum, ...bulunan.olum].sort((a, b) => b.onem - a.onem);
    if (bulunan.yilMi) return [...bulunan.olay, ...kisiler];
    const one = kisiler.filter((k) => k.onem >= 6).slice(0, 6);
    return [...one, ...bulunan.olay, ...kisiler.filter((k) => !one.includes(k))];
  }, [bulunan, suzgec]);
  const yilMi = bulunan?.yilMi;
  const kayit = useMemo(() => (hazir ? kayitSayisi().toLocaleString('tr') : ''), [hazir]);
  const tarih = tarihMi(gec);

  useEffect(() => {
    if (sinir >= liste.length || !son.current) return;
    const goz = new IntersectionObserver(([k]) => k.isIntersecting && setSinir((s) => s + 60), { rootMargin: '800px' });
    goz.observe(son.current);
    return () => goz.disconnect();
  }, [sinir, liste.length]);

  const kaydet = () => {
    const s = soru.trim();
    if (s.length < 2) return;
    const yeni = [s, ...sonAramalar.filter((x) => x.toLocaleLowerCase('tr') !== s.toLocaleLowerCase('tr'))].slice(0, 8);
    setSonAramalar(yeni);
    yaz('aramalar', yeni);
  };
  const sec = (s) => { setSoru(s); setSuzgec('hepsi'); };

  return (
    <div className="kayan ara" ref={kayan}>
      <Tavan />
      <h1>Ara</h1>
      <div className="ara-ust">
        <form role="search" onSubmit={(o) => { o.preventDefault(); kaydet(); kutu.current?.blur(); }}>
          <Simge ad="ara" boy={20} />
          <input ref={kutu} type="search" value={soru} onChange={(o) => setSoru(o.target.value)} placeholder="Kişi, olay ya da yıl" aria-label="Kişi, olay ya da yıl ara" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck="false" />
          {soru && <SimgeDugme ad="temizle" etiket="Aramayı temizle" boy={22} bas={() => { sec(''); kutu.current?.focus(); }} />}
        </form>
        {bulunan && toplam > 0 && (
          <div className="suzgecler" role="group" aria-label="Sonuçları süz">
            {SUZGECLER.map(([ad, baslik]) => {
              const n = ad === 'hepsi' ? toplam : sayi[ad];
              return <button key={ad} type="button" aria-pressed={suzgec === ad} disabled={n === 0} onClick={() => setSuzgec(ad)}>{baslik}<small>{n}</small></button>;
            })}
          </div>
        )}
      </div>

      {hata && <div className="bos"><h2>Arama açılamadı</h2><p>Arama ilk seferde internet ister. Bağlantını kontrol edip yeniden dene.</p><button type="button" className="ana-dugme" onClick={yukle}>Yeniden dene</button></div>}
      {!hata && !gec.trim() && (
        <div className="oneriler">
          {sonAramalar.length > 0 && (
            <section>
              <h2>Son aramaların</h2>
              <div className="haplar">{sonAramalar.map((s) => <button key={s} type="button" className="hap" onClick={() => sec(s)}>{s}</button>)}</div>
              <button type="button" className="yazi-dugme" onClick={() => { setSonAramalar([]); yaz('aramalar', []); }}>Temizle</button>
            </section>
          )}
          <section>
            <p className="soluk">{kayit && `Bütün yılın ${kayit} kaydında ara. Bir yıl yazarsan o yılın takvimi gelir.`}</p>
          </section>
          <section>
            <h2>Şunları dene</h2>
            <div className="haplar">{ONERILER.map((s) => <button key={s} type="button" className="hap" onClick={() => sec(s)}>{s}</button>)}</div>
          </section>
        </div>
      )}
      {!hata && gec.trim() && !hazir && <p className="ara-bilgi" role="status">Bütün yılın kayıtları hazırlanıyor…</p>}
      {tarih && <button type="button" className="tarihe-git" onClick={() => { kaydet(); gunSec(tarih); }}><Simge ad="bugun" boy={22} /><b>{uzun(tarih)}</b> gününe git<Simge ad="ileri" boy={18} /></button>}
      {bulunan && toplam === 0 && !tarih && <div className="bos"><h2>Bir şey bulunamadı</h2><p>Daha kısa yazmayı ya da yalnızca soyadını denemeyi düşün.</p></div>}

      <div className="liste sonuclar" aria-live="polite" aria-busy={gec !== soru}>
        {liste.slice(0, sinir).map((k) => (
          <button key={`${k.tur}${k.gun.ay}-${k.gun.gun}-${k.sira}`} type="button" className="satir" onClick={() => { kaydet(); olayAc(k); }}>
            {yilMi ? <span className="yil">{k.gun.gun}<small>{AYLAR[k.gun.ay - 1]}</small></span> : <span className="yil">{yilYaz(k.yil)}</span>}
            <span className="satir-yazi">
              {yilMi ? k.metin : <Vurgulu metin={k.metin} soru={gec} />}
              {!yilMi && <span className="satir-tarih">{uzun(k.gun)}{k.tur !== 'olay' && `, ${OLAY[k.tur]}`}</span>}
              {yilMi && k.tur !== 'olay' && <span className="satir-tarih">{OLAY[k.tur]}</span>}
            </span>
          </button>
        ))}
        <div ref={son} />
      </div>
    </div>
  );
}

function Vurgulu({ metin, soru }) {
  const parcalar = [];
  let i = 0;
  for (const [bas, son] of gecenYerler(metin, soru)) {
    parcalar.push(metin.slice(i, bas), <mark key={bas}>{metin.slice(bas, son)}</mark>);
    i = son;
  }
  return <>{parcalar}{metin.slice(i)}</>;
}
