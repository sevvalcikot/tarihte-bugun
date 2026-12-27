// Telefonun geri hareketi, açık olan en üstteki pencereyi kapatsın; site kapanmasın.
import { useEffect, useRef } from 'react';

const acikOlanlar = [];
let beklenenGeri = 0;

addEventListener('popstate', () => {
  if (beklenenGeri > 0) beklenenGeri--;
  else acikOlanlar.pop()?.();
});

export function useGeri(acik, kapat) {
  const sonKapat = useRef(kapat);
  sonKapat.current = kapat;
  useEffect(() => {
    if (!acik) return;
    const kayit = () => sonKapat.current();
    acikOlanlar.push(kayit);
    history.pushState({ tarihteBugun: true }, '');
    return () => {
      const sira = acikOlanlar.indexOf(kayit);
      if (sira === -1) return; // zaten geri tuşuyla kapandı
      acikOlanlar.splice(sira, 1);
      beklenenGeri++;
      history.back();
    };
  }, [acik]);
}
