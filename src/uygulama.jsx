// Uygulamanın çatısı: üç sekme (Bugün, Ara, Favoriler) ve üstlerine açılan pencereler.
import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Ara } from './Ara.jsx';
import { diziniYukle } from './arama.js';
import { Ayrinti } from './Ayrinti.jsx';
import { Bildirim } from './Bildirim.jsx';
import { durum as bildirimDurumu, tazele } from './bildirim.js';
import { Bugun } from './Bugun.jsx';
import { oku, yaz } from './depo.js';
import { FavorilerRafi } from './favoriRafi.jsx';
import { Favoriler } from './Favoriler.jsx';
import { useGeri } from './gecmis.js';
import { fotoYukle, gunuGetir } from './gunler.js';
import { Simge } from './Simge.jsx';
import { TarihSecici } from './TarihSecici.jsx';
import { anahtar, ayniGun, bugunku, coz, komsu } from './tarih.js';

const SEKMELER = [['bugun', 'Bugün', 'bugun'], ['ara', 'Ara', 'ara'], ['favoriler', 'Favoriler', 'yildiz']];
const BOLUM = { olay: 'olaylar', dogum: 'dogumlar', olum: 'olumler' };

function Uygulama() {
  const bugun = useBugun();
  const [sekme, setSekme] = useState('bugun');
  const [secilenGun, setSecilenGun] = useState(null); // null: bugün
  const [olay, setOlay] = useState(null);
  const [takvim, setTakvim] = useState(false);
  const [zil, setZil] = useState(false);
  const [soru, setSoru] = useState('');
  const [bildirim, setBildirim] = useState('');
  const [davet, setDavet] = useState(() => !oku('davet-gizli', false));
  const gun = secilenGun ?? bugun;

  const gunSec = useCallback((g) => { setTakvim(false); setSekme('bugun'); setSecilenGun(ayniGun(g, bugun) ? null : g); }, [bugun]);

  // Aramadan gelen kayıtta fotoğraf ve maddeler yoktur: sayfa hemen açılır, eksikleri günün dosyasından tamamlanır.
  const olayAc = useCallback((o) => {
    if (o.maddeler) return setOlay(o);
    const eksik = { ...o, maddeler: [], eksik: true };
    setOlay(eksik);
    gunuGetir(o.gun).then((veri) => setOlay((simdiki) => (simdiki === eksik ? veri[BOLUM[o.tur]][o.sira] : simdiki)), () => {});
  }, []);

  const bildirimdenAc = useCallback((adres) => {
    const soru_ = new URL(adres, location.href).searchParams;
    const g = coz(soru_.get('gun'));
    if (!g) return;
    setSekme('bugun');
    setSecilenGun(ayniGun(g, bugunku()) ? null : g);
    gunuGetir(g).then((veri) => veri.ana && setOlay(veri.ana), () => {});
  }, []);

  useEffect(() => {
    if (location.search) { bildirimdenAc(location.href); history.replaceState(null, '', location.pathname); }
    const dinle = (m) => m.data?.tur === 'ac' && bildirimdenAc(m.data.adres);
    navigator.serviceWorker?.addEventListener('message', dinle);
    return () => navigator.serviceWorker?.removeEventListener('message', dinle);
  }, [bildirimdenAc]);
  useEffect(() => { bildirimDurumu().then(setBildirim, () => {}); tazele().catch(() => {}); }, []);

  // Ekran açıldıktan sonra, boş zamanda komşu günleri hazırla ki geçiş beklemesin.
  useEffect(() => {
    const sayac = setTimeout(() => {
      for (const y of [1, -1]) gunuGetir(komsu(gun, y)).then((v) => v.ana?.resim && fotoYukle(v.ana.resim, 330)).catch(() => {});
    }, 900);
    return () => clearTimeout(sayac);
  }, [gun]);
  // Önümüzdeki bir hafta internetsiz de açılsın (sw.js bunları telefonda saklar). Ana ekrana eklendiyse arama da.
  useEffect(() => {
    if (navigator.connection?.saveData) return;
    const sayac = setTimeout(async () => {
      if (!(await navigator.serviceWorker?.ready)) return;
      for (let i = 0, g = bugun; i < 7; i++, g = komsu(g, 1)) await fetch(`veri/${anahtar(g)}.json`).catch(() => {});
      if (matchMedia('(display-mode: standalone)').matches) diziniYukle().catch(() => {});
    }, 3500);
    return () => clearTimeout(sayac);
  }, [bugun]);

  useGeri(sekme !== 'bugun', () => setSekme('bugun'));
  const sekmeSec = (ad) => {
    if (ad === sekme) document.querySelector(`.${ad}.kayan`)?.scrollTo({ top: 0, behavior: 'smooth' });
    if (ad === 'bugun' && sekme === 'bugun') setSecilenGun(null);
    setSekme(ad);
  };

  return (
    <>
      <div id="govde">
        <main>
          <div hidden={sekme !== 'bugun'}>
            <Bugun gun={gun} bugun={bugun} gunSec={gunSec} olayAc={olayAc} takvimAc={() => setTakvim(true)} zilAc={() => setZil(true)} bildirimAcik={bildirim === 'acik'} davet={davet && bildirim !== '' && bildirim !== 'acik' && bildirim !== 'yok'} davetiKapat={() => { setDavet(false); yaz('davet-gizli', true); }} />
          </div>
          <div hidden={sekme !== 'ara'}>{(sekme === 'ara' || soru) && <Ara soru={soru} setSoru={setSoru} olayAc={olayAc} gunSec={gunSec} />}</div>
          <div hidden={sekme !== 'favoriler'}><Favoriler olayAc={olayAc} bugunuAc={() => setSekme('bugun')} /></div>
        </main>
        <nav className="alt-cubuk" aria-label="Bölümler">
          {SEKMELER.map(([ad, baslik, simge]) => (
            <button key={ad} type="button" aria-current={sekme === ad ? 'page' : undefined} onClick={() => sekmeSec(ad)}>
              <Simge ad={sekme === ad ? `${simge}-dolu` : simge} boy={25} />{baslik}
            </button>
          ))}
        </nav>
      </div>
      <Ayrinti olay={olay} kapat={() => setOlay(null)} yiliAra={(yil) => { setOlay(null); setSoru(yil); setTimeout(() => setSekme('ara'), 280); }} />
      <TarihSecici acik={takvim} kapat={() => setTakvim(false)} gun={gun} bugun={bugun} sec={gunSec} />
      <Bildirim acik={zil} kapat={() => setZil(false)} durum={bildirim} setDurum={setBildirim} />
    </>
  );
}

/** Uygulama gece yarısını açık geçirirse ya da ertesi gün geri dönülürse gün yenilensin. */
function useBugun() {
  const [bugun, setBugun] = useState(() => bugunku());
  useEffect(() => {
    const bak = () => document.visibilityState === 'visible' && setBugun((b) => (ayniGun(b, bugunku()) ? b : bugunku()));
    document.addEventListener('visibilitychange', bak);
    const sayac = setInterval(bak, 60_000);
    return () => { document.removeEventListener('visibilitychange', bak); clearInterval(sayac); };
  }, []);
  return bugun;
}

createRoot(document.getElementById('kok')).render(<FavorilerRafi><Uygulama /></FavorilerRafi>);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
