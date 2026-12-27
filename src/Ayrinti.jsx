// Bir olayın ya da kişinin tam sayfası: renkli fotoğraf, tarih, Vikipedi'nin anlatımı ve aynı yıla geçiş.
import { useEffect, useRef, useState } from 'react';
import { Foto } from './Foto.jsx';
import { useFavoriler } from './favoriRafi.jsx';
import { resimSayfasi } from './gunler.js';
import { maddeAdresi, useMadde } from './madde.js';
import { paylas } from './paylas.js';
import { Pencere } from './Pencere.jsx';
import { Simge, SimgeDugme, Yildiz } from './Simge.jsx';
import { Tavan } from './Tavan.jsx';
import { gecenSure, haftaGunu, uzun, yilYaz } from './tarih.js';

export function Ayrinti({ olay, kapat, yiliAra }) {
  // Kapanış hareketi sürerken içerik kaybolmasın diye son olayı tut.
  const [son, setSon] = useState(olay);
  if (olay && olay !== son) setSon(olay);
  return (
    <Pencere acik={olay !== null} kapat={kapat} etiket={son ? `${yilYaz(son.yil)}, ${son.metin}` : ''} sinif="ayrinti">
      {son && <Icerik key={`${son.tur}${son.gun.ay}-${son.gun.gun}-${son.sira}`} olay={son} kapat={kapat} yiliAra={yiliAra} />}
    </Pencere>
  );
}

const EYLEM = { dogum: 'doğdu', olum: 'öldü' };

function Icerik({ olay, kapat, yiliAra }) {
  const { favoriMi, cevir } = useFavoriler();
  const [bildiri, setBildiri] = useState('');
  const [secili, setSecili] = useState(0);
  const yilRef = useRef(null);
  const maddeler = olay.maddeler ?? [];
  const madde = maddeler[secili];
  const yazi = useMadde(madde?.baslik);
  const [tamami, setTamami] = useState(false);
  useEffect(() => setTamami(false), [secili]);
  useEffect(() => {
    if (!bildiri) return;
    const sayac = setTimeout(() => setBildiri(''), 2400);
    return () => clearTimeout(sayac);
  }, [bildiri]);

  const resim = olay.resim;
  const hafta = olay.yil >= 1900 && haftaGunu(olay.gun, olay.yil); // eski takvimlerde gün adı yanıltıcı olur
  const tarih = `${uzun(olay.gun)} ${yilYaz(olay.yil)}${hafta ? `, ${hafta}` : ''}`;
  const gosterilen = yazi && (tamami ? yazi : yazi.slice(0, 2));

  return (
    <>
      <div className="ayrinti-ust">
        <SimgeDugme ad="kapat" etiket="Kapat" bas={kapat} sinif="cam" />
        <span role="status">{bildiri}</span>
        {!olay.eksik && <Yildiz secili={favoriMi(olay.id)} bas={() => cevir(olay)} sinif="cam" />}
        <SimgeDugme ad="paylas" etiket="Paylaş" sinif="cam" bas={async () => { if ((await paylas(olay)) === 'kopyalandi') setBildiri('Kopyalandı'); }} />
      </div>
      <div className="kayan">
        <Tavan esik={yilRef} />
        <Foto resim={resim} boy={960} hemen sinif={`ayrinti-foto ${resim?.cizim ? 'cizim' : ''} ${resim?.boy > resim?.en ? 'dik' : ''}`} yerine={<div className="ayrinti-bosluk" />} />
        <article>
          <p className="yil" ref={yilRef}>{yilYaz(olay.yil)}</p>
          {olay.tur === 'olay' ? <p className="ayrinti-metin">{olay.metin}</p> : (
            <p className="ayrinti-metin"><b>{olay.metin}</b> {EYLEM[olay.tur]}.{olay.aciklama && <span className="soluk"> {olay.aciklama}</span>}</p>
          )}
          <p className="soluk">{tarih}<br />{gecenSure(olay.yil, olay.gun)}</p>

          {maddeler.length > 0 && (
            <section className="okuma">
              {maddeler.length > 1 && (
                <div className="madde-sec" role="tablist" aria-label="Vikipedi maddeleri">
                  {maddeler.map((m, i) => <button key={m.baslik} type="button" role="tab" aria-selected={i === secili} onClick={() => setSecili(i)}>{m.baslik}</button>)}
                </div>
              )}
              <div role={maddeler.length > 1 ? 'tabpanel' : undefined}>
                <h2>{madde.baslik}</h2>
                {madde.aciklama && <p className="soluk madde-aciklama">{madde.aciklama}</p>}
                {yazi === null && <div className="yazi-bekleme" role="status" aria-label="Yazı geliyor"><i /><i /><i /></div>}
                {gosterilen?.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
                {yazi?.length > 2 && !tamami && <button type="button" className="yazi-dugme" onClick={() => setTamami(true)}>Devamını göster</button>}
                <a className="disari" href={maddeAdresi(madde.baslik)} target="_blank" rel="noreferrer">Vikipedi'de oku<Simge ad="disari" boy={18} /></a>
              </div>
            </section>
          )}
          <button type="button" className="yil-dugme" onClick={() => yiliAra(yilYaz(olay.yil))}>
            <span><b>{yilYaz(olay.yil)}</b> yılında başka neler oldu?</span><Simge ad="ileri" boy={20} />
          </button>
          {resim && <p className="foto-kaynagi"><a href={resimSayfasi(resim)} target="_blank" rel="noreferrer">Fotoğrafı kim çekti, lisansı ne?</a></p>}
        </article>
      </div>
    </>
  );
}
