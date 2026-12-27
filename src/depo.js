// Telefonun kendi hafızasına yazma ve okuma. Site kapansa da silinmez, internet gerektirmez.
const ONEK = 'tarihte-bugun:'; // aynı adreste başka projeler de olabilir, karışmasın

export function oku(ad, yoksa = null) {
  try {
    return JSON.parse(localStorage.getItem(ONEK + ad)) ?? yoksa;
  } catch {
    return yoksa;
  }
}

export function yaz(ad, deger) {
  try {
    localStorage.setItem(ONEK + ad, JSON.stringify(deger));
  } catch {
    // Hafıza dolu ya da kapalı: uygulama çalışmaya devam eder, yalnızca bu bilgi saklanmaz.
  }
}
