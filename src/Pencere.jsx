// Alttan açılan pencere: ayrıntı sayfası, tarih seçici ve bildirim ayarı bunu kullanır.
// Geri hareketi, Esc tuşu, dışına dokunma ve aşağı çekme ile kapanır.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGeri } from './gecmis.js';

const KAPANMA_MS = 260;

export function Pencere({ acik, kapat, etiket, sinif = '', children }) {
  const [gorunen, setGorunen] = useState(acik); // kapanırken kısa süre daha ekranda kalsın
  const kutu = useRef(null);
  const onceki = useRef(null);
  useGeri(acik, kapat);

  useEffect(() => {
    if (acik) {
      onceki.current = document.activeElement;
      setGorunen(true);
      return;
    }
    if (!gorunen) return;
    const sayac = setTimeout(() => setGorunen(false), KAPANMA_MS);
    return () => clearTimeout(sayac);
  }, [acik]);

  // Pencere açıkken arkadaki sayfaya klavyeyle de girilemesin; kapanınca eski yere dönülsün.
  useEffect(() => {
    if (!acik || !gorunen) return;
    const govde = document.getElementById('govde');
    const sayi = Number(govde.dataset.pencere ?? 0) + 1;
    govde.dataset.pencere = sayi;
    govde.inert = true;
    kutu.current?.focus({ preventScroll: true });
    return () => {
      const kalan = Number(govde.dataset.pencere) - 1;
      govde.dataset.pencere = kalan;
      if (kalan === 0) govde.inert = false;
      onceki.current?.focus?.({ preventScroll: true });
    };
  }, [acik, gorunen]);

  const cek = useCekme(kutu, kapat);
  if (!acik && !gorunen) return null;
  return createPortal(
    <div className={`perde ${acik ? 'acik' : 'kapaniyor'} ${sinif}`} onClick={(o) => o.target === o.currentTarget && kapat()} onKeyDown={(o) => { if (o.key === 'Escape') { o.stopPropagation(); kapat(); } }}>
      <div ref={kutu} className="pencere" role="dialog" aria-modal="true" aria-label={etiket} tabIndex={-1} {...cek}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** En üstteyken aşağı çekince pencere parmağı izler, yeterince çekilirse kapanır. */
function useCekme(kutu, kapat) {
  const hareket = useRef(null);
  const birak = useCallback((kapansin) => {
    const k = kutu.current;
    hareket.current = null;
    if (!k) return;
    k.style.transition = '';
    k.style.transform = '';
    if (kapansin) kapat();
  }, [kapat, kutu]);
  return {
    onTouchStart: (o) => {
      const kayan = o.target.closest('.kayan');
      if (o.touches.length === 1 && (!kayan || kayan.scrollTop <= 0)) hareket.current = { y: o.touches[0].clientY, x: o.touches[0].clientX, zaman: Date.now(), fark: 0, basladi: false };
    },
    onTouchMove: (o) => {
      const h = hareket.current;
      if (!h) return;
      const dy = o.touches[0].clientY - h.y;
      if (!h.basladi) {
        if (dy < 0 || Math.abs(o.touches[0].clientX - h.x) > Math.abs(dy)) { hareket.current = null; return; }
        if (dy < 8) return;
        h.basladi = true;
      }
      h.fark = Math.max(0, dy - 8);
      kutu.current.style.transition = 'none';
      kutu.current.style.transform = `translateY(${h.fark}px)`;
    },
    onTouchEnd: () => {
      const h = hareket.current;
      if (h) birak(h.basladi && (h.fark > 130 || h.fark / (Date.now() - h.zaman) > 0.6));
    },
    onTouchCancel: () => birak(false),
  };
}
