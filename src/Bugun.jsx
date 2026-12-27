// Ana ekran: günün fotoğrafı ve olayı, altında o günün bütün kayıtları.
import { useEffect, useRef, useState } from 'react';
import { fotoYukle, useGun } from './gunler.js';
import { useFavoriler } from './favoriRafi.jsx';
import { OlaySatiri, Portre } from './Satir.jsx';
import { Simge, SimgeDugme, Yildiz } from './Simge.jsx';
import { Tavan } from './Tavan.jsx';
import { fotografinRengi, odayiBoya, ustPerdesi } from './renk.js';
import { anahtar, ayniGun, gecenSure, haftaGunu, komsu, ozelGun, uzun, yilYaz } from './tarih.js';

const BOLUMLER = [['olaylar', 'Olaylar'], ['dogumlar', 'Doğumlar'], ['olumler', 'Ölümler']];

export function Bugun({ gun, bugun, gunSec, olayAc, takvimAc, zilAc, bildirimAcik, davet, davetiKapat }) {
  const { veri, hata, yeniden } = useGun(gun);
  const [bolum, setBolum] = useState('olaylar');
  const [fotosuz, setFotosuz] = useState(null); // fotoğrafı açılamayan gün: kapak boş durmasın, kısalsın
  const { favoriMi, cevir } = useFavoriler();
  const kayan = useRef(null);
  const kapakSonu = useRef(null);
  const g = anahtar(gun);

  useEffect(() => { kayan.current?.scrollTo({ top: 0 }); }, [g]);
  // Komşu günler önceden gelsin, geçiş beklemesin.
  const kaydir = useYanaKaydirma((yon) => gunSec(komsu(gun, yon)));

  const ana = veri?.ana;
  const altYazi = [haftaGunu(gun, new Date().getFullYear()) ?? 'Artık gün', ozelGun(gun)].filter(Boolean).join(', ');

  return (
    <div className="kayan bugun" ref={kayan}>
      <Tavan esik={kapakSonu} />
      <header className={`kapak ${fotosuz === g || hata ? 'fotosuz' : ''}`} {...kaydir}>
        <KapakFotosu resim={ana?.resim} g={g} olmadi={setFotosuz} />
        <div className="kapak-ust">
          <button type="button" className="kapak-tarih" onClick={takvimAc} aria-label={`${uzun(gun)}, ${altYazi}. Başka bir gün seç`}>
            <strong>{uzun(gun)}</strong>
            <span>{altYazi}</span>
          </button>
          <SimgeDugme ad="bugun" etiket="Tarih seç" bas={takvimAc} sinif="cam" />
          <SimgeDugme ad={bildirimAcik ? 'zil-dolu' : 'zil'} etiket="Günlük bildirim" bas={zilAc} sinif="cam" />
        </div>
        <i ref={kapakSonu} />
        {ana && (
          <div className="kapak-olay" key={ana.id}>
            <button type="button" onClick={() => olayAc(ana)}>
              <span className="yil">{yilYaz(ana.yil)}</span>
              <span className="kapak-metin">{ana.metin}</span>
              <span className="soluk">{gecenSure(ana.yil, gun)}</span>
            </button>
            <Yildiz secili={favoriMi(ana.id)} bas={() => cevir(ana)} boy={26} />
          </div>
        )}
      </header>

      <nav className="gun-gecis" aria-label="Gün değiştir">
        <button type="button" onClick={() => gunSec(komsu(gun, -1))}><Simge ad="geri" boy={18} />{uzun(komsu(gun, -1))}</button>
        {!ayniGun(gun, bugun) && <button type="button" className="hap" onClick={() => gunSec(bugun)}>Bugüne dön</button>}
        <button type="button" onClick={() => gunSec(komsu(gun, 1))}>{uzun(komsu(gun, 1))}<Simge ad="ileri" boy={18} /></button>
      </nav>

      <div className="bolumler" role="tablist" aria-label="Kayıt türü">
        {BOLUMLER.map(([ad, baslik]) => (
          <button key={ad} type="button" role="tab" aria-selected={bolum === ad} onClick={() => { setBolum(ad); ustteKal(kayan.current); }}>
            {baslik}<small>{veri ? veri[ad].length : ''}</small>
          </button>
        ))}
      </div>

      <div className="liste" role="tabpanel">
        {davet && bolum === 'olaylar' && (
          <div className="davet">
            <button type="button" onClick={zilAc}><Simge ad="zil" boy={22} /><span><b>Her gün bildirim al</b><span className="soluk">Günün olayı seçtiğin saatte gelsin</span></span></button>
            <SimgeDugme ad="kapat" etiket="Bu öneriyi gizle" bas={davetiKapat} boy={18} />
          </div>
        )}
        {!veri && !hata && <Bekleme />}
        {hata && (
          <div className="bos">
            <h2>Bu gün açılamadı</h2>
            <p>İnternet bağlantını kontrol edip yeniden dene. Daha önce açtığın günler internetsiz de çalışır.</p>
            <button type="button" className="ana-dugme" onClick={yeniden}>Yeniden dene</button>
          </div>
        )}
        {veri && <Kayitlar key={g + bolum} veri={veri} bolum={bolum} ac={olayAc} />}
        {veri && bolum === 'olaylar' && veri.ozel.length > 0 && (
          <section className="ozel-gunler"><h2>Özel günler</h2><ul>{veri.ozel.map((o) => <li key={o}>{o}</li>)}</ul></section>
        )}
        <Kaynak />
      </div>
    </div>
  );
}

/** Bölüm değişince liste baştan başlasın, ama kapak fotoğrafına kadar geri atlamasın. */
function ustteKal(k) {
  const ustu = k?.querySelector('.bolumler')?.previousElementSibling;
  if (!ustu) return;
  const yer = k.scrollTop + ustu.getBoundingClientRect().bottom - k.getBoundingClientRect().top + 10;
  if (k.scrollTop > yer) k.scrollTop = yer;
}

function KapakFotosu({ resim, g, olmadi }) {
  // Önce küçük fotoğraf görünür (çabuk gelir), büyüğü hazır olunca üstüne biner. Oda da o an fotoğrafın rengine döner.
  const [katlar, setKatlar] = useState([]);
  useEffect(() => {
    if (!resim) return;
    let bitti = false; // gün değişti ya da büyük fotoğraf geldi
    let boyandi = false;
    const goster = (img) => {
      if (bitti) return;
      olmadi(null);
      if (!boyandi) odayiBoya(fotografinRengi(img, g));
      const kat = { src: img.src, dik: resim.boy > resim.en, perde: ustPerdesi(img), devam: boyandi };
      boyandi = true;
      setKatlar((k) => (k.at(-1)?.src === kat.src ? k : [...k.slice(-1), kat]));
    };
    const kucuk = fotoYukle(resim, 330).then(goster);
    const buyuk = fotoYukle(resim, innerWidth > 900 ? 1280 : 960).then((img) => { goster(img); bitti = true; });
    Promise.any([kucuk, buyuk]).catch(() => { if (!bitti) { olmadi(g); setKatlar([]); } });
    return () => { bitti = true; };
  }, [resim, g]);
  return (
    <div className="kapak-foto" aria-hidden="true" style={{ '--perde': katlar.at(-1)?.perde }}>
      {katlar.map((k) => <img key={k.src} src={k.src} alt="" crossOrigin="anonymous" className={`${k.dik ? 'dik' : ''} ${k.devam ? 'devam' : ''}`} />)}
    </div>
  );
}

const yuzyil = (yil) => (yil < 0 ? 'Milattan önce' : `${Math.ceil(yil / 100)}. yüzyıl`);

function Kayitlar({ veri, bolum, ac }) {
  const [sinir, setSinir] = useState(30); // uzun listeler indikçe tamamlanır
  const son = useRef(null);
  const liste = bolum === 'olaylar' ? veri.olaylar.filter((o) => o !== veri.ana) : veri[bolum];
  useEffect(() => {
    if (sinir >= liste.length || !son.current) return;
    const goz = new IntersectionObserver(([k]) => k.isIntersecting && setSinir((s) => s + 40), { rootMargin: '900px' });
    goz.observe(son.current);
    return () => goz.disconnect();
  }, [sinir, liste.length]);

  if (liste.length === 0) return <div className="bos"><p>Vikipedi'de bu gün için bu bölümde kayıt yok.</p></div>;
  const unluler = veri.unluler[bolum];
  let onceki = null;
  return (
    <>
      {unluler?.length > 3 && (
        <div className="portreler" role="group" aria-label="En çok tanınanlar">
          {unluler.map((k) => <Portre key={k.id + k.sira} olay={k} ac={ac} />)}
        </div>
      )}
      {liste.slice(0, sinir).map((o) => {
        const y = yuzyil(o.yil);
        const yeni = y !== onceki;
        onceki = y;
        return [
          yeni && <h2 key={y} className="yuzyil">{y}</h2>,
          <OlaySatiri key={o.id + o.sira} olay={o} ac={ac} genis={veri.secme.has(o.id)} />,
        ];
      })}
      <div ref={son} />
    </>
  );
}

function Bekleme() {
  return <div className="bekleme" role="status" aria-label="Yükleniyor">{[0, 1, 2, 3].map((i) => <div key={i} style={{ '--w': `${[92, 70, 84, 60][i]}%` }}><i /><span /></div>)}</div>;
}

export const Kaynak = () => (
  <p className="kaynak">Metinler <a href="https://tr.wikipedia.org" target="_blank" rel="noreferrer">Vikipedi</a>'den, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.tr" target="_blank" rel="noreferrer">CC BY-SA 4.0</a> lisansıyla. Fotoğraflar <a href="https://commons.wikimedia.org" target="_blank" rel="noreferrer">Wikimedia Commons</a>'tan, kimin çektiği olayın sayfasındaki bağlantıda yazar.</p>
);

/** Kapak fotoğrafını sağa sola çekince gün değişir. */
function useYanaKaydirma(git) {
  const bas = useRef(null);
  return {
    onTouchStart: (o) => { bas.current = o.touches.length === 1 ? [o.touches[0].clientX, o.touches[0].clientY] : null; },
    onTouchEnd: (o) => {
      if (!bas.current) return;
      const dx = o.changedTouches[0].clientX - bas.current[0];
      const dy = o.changedTouches[0].clientY - bas.current[1];
      // Ekranın en solundan çekmek iPhone'un kendi geri hareketidir, ona karışma.
      if (bas.current[0] > 28 && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) git(dx < 0 ? 1 : -1);
      bas.current = null;
    },
  };
}
