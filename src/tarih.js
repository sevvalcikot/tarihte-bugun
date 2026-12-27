// Tarih hesapları. Bir gün, yılsız olarak { ay, gun } biçiminde tutulur: { ay: 12, gun: 25 }
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const HAFTA = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AY_UZUNLUGU = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const RESMI_TATIL = {
  '01-01': 'Yılbaşı',
  '04-23': 'Ulusal Egemenlik ve Çocuk Bayramı',
  '05-01': 'Emek ve Dayanışma Günü',
  '05-19': "Atatürk'ü Anma, Gençlik ve Spor Bayramı",
  '07-15': 'Demokrasi ve Millî Birlik Günü',
  '08-30': 'Zafer Bayramı',
  '10-29': 'Cumhuriyet Bayramı',
};
/** Çoğu kişinin bildiği günler: tarihin altında yazar. O günün bütün özel günleri listenin sonundadır. */
const BILINEN = {
  '01-10': 'Çalışan Gazeteciler Günü',
  '02-14': 'Sevgililer Günü',
  '02-21': 'Uluslararası Ana Dili Günü',
  '03-08': 'Dünya Kadınlar Günü',
  '03-14': 'Tıp Bayramı',
  '03-18': 'Çanakkale Zaferi ve Şehitleri Anma Günü',
  '03-21': 'Nevruz',
  '03-22': 'Dünya Su Günü',
  '03-27': 'Dünya Tiyatro Günü',
  '04-02': 'Dünya Otizm Farkındalık Günü',
  '04-07': 'Dünya Sağlık Günü',
  '04-15': 'Dünya Sanat Günü',
  '04-22': 'Dünya Günü',
  '04-29': 'Dünya Dans Günü',
  '04-30': 'Uluslararası Caz Günü',
  '05-20': 'Dünya Arı Günü',
  '05-21': 'Uluslararası Çay Günü',
  '06-03': 'Dünya Bisiklet Günü',
  '06-05': 'Dünya Çevre Günü',
  '06-08': 'Dünya Okyanus Günü',
  '06-14': 'Dünya Gönüllü Kan Bağışçıları Günü',
  '07-11': 'Dünya Nüfus Günü',
  '07-17': 'Dünya Emoji Günü',
  '07-24': 'Gazeteciler ve Basın Bayramı',
  '07-30': 'Dünya Dostluk Günü',
  '08-08': 'Dünya Kediler Günü',
  '08-13': 'Uluslararası Solaklar Günü',
  '09-09': "İzmir'in kurtuluşu",
  '09-19': 'Gaziler Günü',
  '09-21': 'Dünya Barış Günü',
  '09-26': 'Türk Dil Bayramı',
  '09-27': 'Dünya Turizm Günü',
  '09-29': 'Dünya Kalp Günü',
  '10-01': 'Dünya Yaşlılar Günü',
  '10-06': "İstanbul'un kurtuluşu",
  '10-10': 'Dünya Ruh Sağlığı Günü',
  '10-11': 'Dünya Kız Çocukları Günü',
  '10-13': "Ankara'nın başkent oluşu",
  '10-24': 'Birleşmiş Milletler Günü',
  '10-31': 'Cadılar Bayramı',
  '11-10': "Atatürk'ü Anma Günü",
  '11-13': 'Dünya İyilik Günü',
  '11-14': 'Dünya Diyabet Günü',
  '11-20': 'Dünya Çocuk Hakları Günü',
  '11-24': 'Öğretmenler Günü',
  '11-25': 'Kadına Yönelik Şiddete Karşı Mücadele Günü',
  '12-03': 'Dünya Engelliler Günü',
  '12-10': 'İnsan Hakları Günü',
  '12-24': 'Noel arifesi',
  '12-25': 'Noel',
  '12-31': 'Yılbaşı gecesi',
};

const iki = (sayi) => String(sayi).padStart(2, '0');
const artikYil = (yil) => (yil % 4 === 0 && yil % 100 !== 0) || yil % 400 === 0;

export const gunSayisi = (ay) => AY_UZUNLUGU[ay - 1];
export const anahtar = ({ ay, gun }) => `${iki(ay)}-${iki(gun)}`;
export const uzun = ({ ay, gun }) => `${gun} ${AYLAR[ay - 1]}`;
export const ayniGun = (a, b) => a.ay === b.ay && a.gun === b.gun;
export const bugunku = (simdi = new Date()) => ({ ay: simdi.getMonth() + 1, gun: simdi.getDate() });
export const resmiTatil = (gun) => RESMI_TATIL[anahtar(gun)] ?? null;
export const ozelGun = (gun) => resmiTatil(gun) ?? BILINEN[anahtar(gun)] ?? null;

/** "12-25" metnini { ay: 12, gun: 25 } yapar, olmayan bir günse null. */
export function coz(metin) {
  const [, ay, gun] = /^(\d\d)-(\d\d)$/.exec(metin ?? '')?.map(Number) ?? [];
  return ay >= 1 && ay <= 12 && gun >= 1 && gun <= gunSayisi(ay) ? { ay, gun } : null;
}

export function komsu({ ay, gun }, yon) {
  if (gun + yon < 1) return ay === 1 ? { ay: 12, gun: 31 } : { ay: ay - 1, gun: gunSayisi(ay - 1) };
  if (gun + yon > gunSayisi(ay)) return { ay: (ay % 12) + 1, gun: 1 };
  return { ay, gun: gun + yon };
}

/** O yılda bu gün haftanın hangi günü? 29 Şubat olmayan yıllarda null. */
export function haftaGunu({ ay, gun }, yil) {
  if (ay === 2 && gun === 29 && !artikYil(yil)) return null;
  return HAFTA[new Date(yil, ay - 1, gun).getDay()];
}

export const yilYaz = (yil) => (yil < 0 ? `MÖ ${-yil}` : String(yil));

/** "35 yıl önce" */
export function gecenSure(yil, { ay, gun }, simdi = new Date()) {
  const bu = bugunku(simdi);
  const gelmedi = ay > bu.ay || (ay === bu.ay && gun > bu.gun);
  const fark = simdi.getFullYear() - yil - (gelmedi ? 1 : 0) - (yil < 0 ? 1 : 0); // MÖ 1'den sonra MS 1 gelir, 0 yılı yok
  return fark > 0 ? `${fark} yıl önce` : 'Bir yıldan az süre önce';
}
