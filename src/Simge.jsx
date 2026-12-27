// Bütün simgeler tek elden, aynı kalınlıkta çizildi.
const YILDIZ = 'M12 3.7l2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.72 6.9 19.4l.97-5.68L3.75 9.7l5.7-.83z';
const CIZIM = {
  bugun: <><rect x="4" y="5" width="16" height="15.5" rx="2.5" /><path d="M4 9.8h16M8.3 3v4M15.7 3v4" /></>,
  'bugun-dolu': <path fill="currentColor" d="M8.3 2.2c.5 0 .9.4.9.9v1h5.6v-1a.9.9 0 1 1 1.8 0v1h.9A3.4 3.4 0 0 1 20.9 7.5v1.4H3.1V7.5a3.4 3.4 0 0 1 3.4-3.4h.9v-1c0-.5.4-.9.9-.9zM3.1 10.7h17.8V18a3.4 3.4 0 0 1-3.4 3.4h-11A3.4 3.4 0 0 1 3.1 18z" stroke="none" />,
  ara: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="M15.5 15.5l4.7 4.7" /></>,
  'ara-dolu': <g strokeWidth="2.6"><circle cx="10.8" cy="10.8" r="6.1" /><path d="M15.4 15.4l4.6 4.6" /></g>,
  yildiz: <path d={YILDIZ} />,
  'yildiz-dolu': <path d={YILDIZ} fill="currentColor" />,
  geri: <path d="M14.6 5l-7 7 7 7" />,
  ileri: <path d="M9.4 5l7 7-7 7" />,
  kapat: <path d="M6.2 6.2l11.6 11.6M17.8 6.2L6.2 17.8" />,
  paylas: <path d="M12 15V3.6M8.2 7.2L12 3.4l3.8 3.8M8 10.6H6.6A2.1 2.1 0 0 0 4.5 12.7v5.7a2.1 2.1 0 0 0 2.1 2.1h10.8a2.1 2.1 0 0 0 2.1-2.1v-5.7a2.1 2.1 0 0 0-2.1-2.1H16" />,
  disari: <path d="M7.6 16.4l8.8-8.8M9 7.4h7.6V15" />,
  zil: <path d="M6.3 10.4a5.7 5.7 0 0 1 11.4 0c0 4.7 1.9 6.1 1.9 6.1H4.4s1.9-1.4 1.9-6.1zM10 19.6a2.2 2.2 0 0 0 4 0M12 4.7V3.2" />,
  'zil-dolu': <path fill="currentColor" d="M6.3 10.4a5.7 5.7 0 0 1 11.4 0c0 4.7 1.9 6.1 1.9 6.1H4.4s1.9-1.4 1.9-6.1zM10 19.6a2.2 2.2 0 0 0 4 0M12 4.7V3.2" />,
  ekle: <><rect x="4.2" y="4.2" width="15.6" height="15.6" rx="3.4" /><path d="M12 8.4v7.2M8.4 12h7.2" /></>,
  onay: <path d="M5 12.6l4.6 4.6L19 7.4" />,
  temizle: <><circle cx="12" cy="12" r="8.4" fill="currentColor" stroke="none" opacity=".28" /><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" /></>,
};

export function Simge({ ad, boy = 24 }) {
  return (
    <svg viewBox="0 0 24 24" width={boy} height={boy} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {CIZIM[ad]}
    </svg>
  );
}

export function SimgeDugme({ ad, etiket, bas, boy, sinif = '', ...ek }) {
  return (
    <button type="button" className={`simge-dugme ${sinif}`} aria-label={etiket} onClick={bas} {...ek}>
      <Simge ad={ad} boy={boy} />
    </button>
  );
}

export function Yildiz({ secili, bas, boy = 24, sinif = '' }) {
  return (
    <button type="button" className={`simge-dugme yildiz ${secili ? 'secili' : ''} ${sinif}`} aria-pressed={secili} aria-label={secili ? 'Favorilerden çıkar' : 'Favorilere ekle'} onClick={bas}>
      <Simge ad={secili ? 'yildiz-dolu' : 'yildiz'} boy={boy} />
    </button>
  );
}
