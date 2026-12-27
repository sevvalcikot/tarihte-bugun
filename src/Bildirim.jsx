// Günlük bildirim penceresi. iPhone'da önce ana ekrana eklemek gerekir, o adımları da burası anlatır.
import { useEffect, useState } from 'react';
import * as bildirim from './bildirim.js';
import { Pencere } from './Pencere.jsx';
import { Simge, SimgeDugme } from './Simge.jsx';

const SAATLER = Array.from({ length: 24 }, (_, s) => s);
const saatYaz = (s) => `${String(s).padStart(2, '0')}:00`;

export function Bildirim({ acik, kapat, durum, setDurum }) {
  const [saat, setSaat] = useState(bildirim.kayitliSaat);
  const [is, setIs] = useState(''); // '' | 'bekle' | 'hata' | 'sik' | 'denendi'
  useEffect(() => { if (acik) { setIs(''); bildirim.durum().then(setDurum); } }, [acik]);

  const yap = async (is_) => { setIs('bekle'); try { setIs((await is_()) ?? ''); } catch (hata) { setIs(hata.kod === 429 ? 'sik' : 'hata'); } };
  const ac = () => yap(async () => { const d = await bildirim.ac(saat); if (d === 'hata') return 'hata'; setDurum(d); });
  const saatSec = (yeni) => { setSaat(yeni); if (durum === 'acik') yap(() => bildirim.saatiDegistir(yeni)); };

  const saatSecimi = (
    <label className="saat">
      <span>Saat</span>
      <select value={saat} onChange={(o) => saatSec(Number(o.target.value))}>{SAATLER.map((s) => <option key={s} value={s}>{saatYaz(s)}</option>)}</select>
    </label>
  );

  const haber = (
    <>
      {is === 'hata' && <p className="uyari" role="alert">Bildirim sunucusuna ulaşılamadı. İnternetini kontrol edip yeniden dene.</p>}
      {is === 'sik' && <p className="uyari" role="status">Az önce gönderildi. Yenisi için birkaç saniye bekle.</p>}
      {is === 'denendi' && <p className="uyari iyi" role="status"><Simge ad="onay" boy={20} />Gönderildi, birkaç saniye içinde gelir.</p>}
    </>
  );

  return (
    <Pencere acik={acik} kapat={kapat} etiket="Günlük bildirim" sinif="alttan">
      <div className="pencere-ust">
        <h2>{durum === 'acik' ? 'Bildirimler açık' : 'Her gün bir olay'}</h2>
        <SimgeDugme ad="kapat" etiket="Kapat" bas={kapat} />
      </div>
      <div className="bildirim">
        {durum === 'ana-ekran' && (
          <>
            <p>iPhone bildirimlere yalnızca ana ekrandaki uygulamalarda izin veriyor. Bir kez eklemen yeterli:</p>
            <ol>
              {bildirim.uygulamaIcinde && <li><Simge ad="disari" boy={26} /><span>Üç noktaya basıp bu sayfayı <b>Safari</b>'de aç.</span></li>}
              <li><Simge ad="paylas" boy={26} /><span><b>Paylaş</b> simgesine dokun.<span className="soluk"> Göremezsen önce üç noktaya bas.</span></span></li>
              <li><Simge ad="ekle" boy={26} /><span>Listeyi aşağı kaydırıp <b>Ana Ekrana Ekle</b>'yi seç.</span></li>
              <li><Simge ad="zil" boy={26} /><span>Ana ekrandaki <b>Tarihte Bugün</b>'ü aç, yine bu zile dokun.</span></li>
            </ol>
          </>
        )}
        {durum === 'kapali' && (
          <>
            <p>Seçtiğin saatte o günün öne çıkan olayı telefonuna gelir. İstediğin zaman kapatabilirsin.</p>
            {saatSecimi}
            <button type="button" className="ana-dugme" onClick={ac} disabled={is === 'bekle'}>{is === 'bekle' ? 'Açılıyor…' : 'Bildirimleri aç'}</button>
            {haber}
          </>
        )}
        {durum === 'acik' && (
          <>
            <p>Günün öne çıkan olayı her gün seçtiğin saatte telefonuna gelecek.</p>
            {saatSecimi}
            <button type="button" className="ana-dugme" disabled={is === 'bekle'} onClick={() => yap(async () => { await bildirim.dene(); return 'denendi'; })}>Deneme bildirimi gönder</button>
            {haber}
            <button type="button" className="yazi-dugme" onClick={() => yap(async () => { await bildirim.kapat(); setDurum('kapali'); })}>Bildirimleri kapat</button>
          </>
        )}
        {durum === 'engelli' && <p>Bildirimlere daha önce izin verilmemiş. Telefonun Ayarlar bölümünde Bildirimler'e girip Tarihte Bugün için izni açabilirsin, sonra buraya dön.</p>}
        {durum === 'yok' && <p>Bu tarayıcı bildirim göstermeyi desteklemiyor. iPhone'da iOS 16.4 ya da daha yenisi gerekir, Android'de Chrome ile açmayı dene.</p>}
      </div>
    </Pencere>
  );
}
