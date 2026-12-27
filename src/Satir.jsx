// Listelerdeki satırlar ve kişi portreleri.
import { Foto } from './Foto.jsx';
import { uzun, yilYaz } from './tarih.js';

const fotografMi = (resim) => resim && !resim.cizim; // bayrak ve logo çizimleri listede yer kaplamasın

export function OlaySatiri({ olay, ac, genis, tarihli }) {
  const foto = fotografMi(olay.resim) ? olay.resim : null;
  const kisi = olay.tur !== 'olay';
  return (
    <button type="button" className={`satir ${kisi ? 'kisi' : genis && foto ? 'genis' : 'olay'}`} onClick={() => ac(olay)}>
      {genis && foto && <Foto resim={foto} boy={960} />}
      <span className="yil">{yilYaz(olay.yil)}</span>
      <span className="satir-yazi">
        {kisi ? <><b>{olay.metin}</b>{olay.aciklama && <span className="soluk"> {olay.aciklama}</span>}</> : olay.metin}
        {tarihli && <span className="satir-tarih">{uzun(olay.gun)}{kisi && (olay.tur === 'dogum' ? ', doğum' : ', ölüm')}</span>}
      </span>
      {!genis && foto && <Foto resim={foto} />}
    </button>
  );
}

export function Portre({ olay, ac }) {
  return (
    <button type="button" className="portre" onClick={() => ac(olay)}>
      <Foto resim={olay.resim} boy={500} />
      <b>{olay.metin}</b>
      <span className="soluk">{yilYaz(olay.yil)}</span>
    </button>
  );
}
