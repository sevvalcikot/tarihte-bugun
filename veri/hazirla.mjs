// Ham Vikipedi verisini uygulamanın okuduğu dosyalara çevirir:
//   public/veri/MM-DD.json      her gün için bir dosya
//   public/veri/ara-*.txt       arama dizini
// Kullanım: node veri/hazirla.mjs   (önce veri/topla.mjs çalışmış olmalı)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const HAM = process.env.HAM ?? 'ham';
const CIKTI = process.env.CIKTI ?? 'public/veri';
const oku = (ad) => JSON.parse(readFileSync(`${HAM}/${ad}.json`, 'utf8'));
const gunler = oku('gunler'), sayfalar = oku('sayfalar'), metinler = oku('metin');
const kucuk = (s) => s.toLocaleLowerCase('tr');
const duz = (s) => s.replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/ ?\[[a-z]{2,3}\]/g, '').replace(/\s+/g, ' ').replace(/ ([,.;:)])/g, '$1').trim();

// ---------- Maddeler ----------
const sayfa = (ad) => {
  const s = sayfalar[ad];
  if (!s) return null;
  const [aciklama, resim, en, boy, asilEn, tur, alan, uzunluk, dil] = s;
  return { ad, aciklama: duz(aciklama), resim: resimKisalt(resim, en, boy), asilEn, tur, alan, uzunluk, dil };
};
function resimKisalt(adres, en, boy) {
  if (!adres || !en || !boy) return null;
  // Yalnızca Wikimedia Commons'taki, serbest lisanslı fotoğraflar. Vikipedi'nin kendi sunucusundakiler ("tr/...")
  // çoğunlukla telifli görsellerdir, yalnız ansiklopedi maddesinde kullanılabilir.
  const yol = adres.replace(/\?utm_.*$/, '').replace(/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\//, '');
  if (!yol.startsWith('commons/')) return null;
  // @a/ab/Ad.jpg: her boyu istenebilen resim. Küçük resminin adı farklıysa önü ve arkası da yazılır: @a/ab/Ad.svg|langtr-|+.png
  const m = /^commons\/thumb\/(\w)\/(\w\w)\/([^/]+)\/(.*?)\d+px-([^/]+)$/.exec(yol);
  const r = [m ? `@${m[1]}/${m[2]}/${m[3]}${m[4] || m[5] !== m[3] ? `|${m[4]}|${m[5].startsWith(m[3]) ? `+${m[5].slice(m[3].length)}` : m[5]}` : ''}` : yol.replace(/^commons\//, ''), en, boy];
  if (cizimMi(r)) r.push(1); // 1: fotoğraf değil, bayrak, harita ya da logo
  return r;
}
const cizimMi = (r) => /\.svg|\.png$|\.gif$/i.test(r[0]) && (/\.svg/i.test(r[0]) || r[1] === r[2] || /logo|flag|map|coat|harita|bayra|arma[^gn]|locat|emblem|seal|crest|diagram|symbol|icon/i.test(r[0]));
const fotografMi = (r) => Boolean(r) && !r[3];

const TAKVIM = /^(MÖ )?\d{1,4}('?[a-zçğıöşü]*)?$|^\d{1,2} (Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)$|yüzyıl$/;
const uygun = (s) => s && s.alan === 0 && s.tur !== 'no-extract' && s.tur !== 'disambiguation' && !TAKVIM.test(s.ad) && !/anlam ayrımı/i.test(s.aciklama);

const MILLI = /Atatürk|Mustafa Kemal|Türkiye Cumhuriyeti|Büyük Millet Meclisi|TBMM|Kurtuluş Savaşı|Çanakkale|Başkomutanlık|Cumhuriyet'in|İstanbul'un [Ff]ethi|Lozan/;

// Genel konular (ülke, şehir, meslek) olayın kendisini anlatmaz, geride kalsın.
const YER = /(^|[^a-zçğıöşü])(ülke|ülkesi|şehir|şehri|kent|kenti|başkent|başkenti|il|ili|ilçe|ilçesi|eyalet|eyaleti|ada|adası|kıta|kıtası|imparatorluk|imparatorluğu|federasyon|bölge|bölgesi|belediye|devlet|devleti|ilinin|kasaba|yarımada|yarımadası|deniz|denizi|okyanus|nehir|nehri|dağ|semt|semti|mahalle|mahallesi)([^a-zçğıöşü]|$)/;
const ilkKucuk = (s) => s[0].toLocaleLowerCase('tr') + s.slice(1);
function ilgi(s, metin) {
  let puan = 0;
  if (fotografMi(s.resim)) puan += 2;
  if (s.resim) puan += 0.5;
  if (YER.test(kucuk(s.aciklama))) puan -= 2.5;
  const ad = s.ad.replace(/ \(.*\)$/, ''); // "Ceres (cüce gezegen)" -> "Ceres"
  if (!metin.includes(ad) && metin.includes(ilkKucuk(ad))) puan -= 3; // cümlede küçük harfle geçiyorsa genel kavramdır
  if (/ /.test(ad) && !/\d/.test(ad) && !/ [\p{Lu}]/u.test(ad)) puan -= 2; // "Cüce gezegen", "Genel seçim": özel ad değil
  if (metin.includes(ad)) puan += 1;
  if (metin.startsWith(ad)) puan += 0.7;
  if (/Atatürk$/.test(ad) && MILLI.test(metin)) puan += 3;
  if (s.dil > 150) puan -= 1.5; // 150'den çok dilde olan maddeler neredeyse hep genel konulardır
  if (/\d{4}/.test(s.ad)) puan += 1.5; // "2004 Hint Okyanusu depremi" gibi: olayın kendi maddesi
  return puan;
}

// ---------- Kişiler ----------
const sadeAd = (s) => kucuk(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').split(/[^a-zа-я]+/).filter((k) => k.length > 2).map((k) => k.slice(0, 4));
function ayniKisi(ad, baslik) {
  if (ad === baslik) return true;
  const a = new Set(sadeAd(ad));
  return sadeAd(baslik.replace(/\(.*?\)/, '')).some((k) => a.has(k));
}
function kisi([yil, ham, adlar]) {
  const metin = duz(ham);
  // "Ad Soyad, mesleği (ö. 1990)". Virgül yoksa parantezden önceki kısım addır.
  const v = metin.search(/, | \(|; /);
  const ad = (v > 0 ? metin.slice(0, v) : metin).replace(/[.,;]$/, '');
  let aciklama = v > 0 ? metin.slice(v).replace(/^[,;] /, '').trim() : '';
  if (ad.length < 2 || ad.length > 90 || /porno|yetişkin film|erotik/i.test(metin + adlar.map((a) => sayfalar[a]?.[0]).join(' '))) return null;
  const adaylar = adlar.map(sayfa).filter(uygun);
  const kendi = adaylar.find((s) => ayniKisi(ad, s.ad)) ?? null;
  if (!aciklama && kendi) aciklama = kendi.aciklama;
  return { yil, ad, aciklama, kendi, onem: onem(kendi) };
}
/** 0-9 arası: kaç dilde maddesi var ve Türkçe maddesi ne kadar uzun? */
function onem(s) {
  if (!s) return 0;
  const p = Math.log2(1 + s.dil) * 1.25 + Math.min(2.5, Math.max(0, Math.log2((s.uzunluk || 1) / 2000) * 0.6)) - 1.5 + (/Türk(?!men|ist)|Osmanlı/.test(s.aciklama) ? 0.9 : 0);
  return Math.max(0, Math.min(9.9, p));
}

// ---------- Olaylar ----------
function olay([yil, ham, adlar]) {
  const metin = duz(ham);
  if (metin.length < 8) return null;
  const maddeler = [...new Map(adlar.map(sayfa).filter(uygun).map((s) => [s.ad, s])).values()].map((s) => [ilgi(s, metin), s]).sort((a, b) => b[0] - a[0]).map(([, s]) => s).slice(0, 5);
  return { yil, metin: metin[0].toLocaleUpperCase('tr') + metin.slice(1), maddeler };
}

// Bir günün sayfasında başlık bozulduysa Vikipedi'nin servisi bölümleri karıştırır. Sayfanın kendi metninden ayır.
function bozukGunuAyir(g) {
  const metin = metinler[g];
  if (!metin || gunler[g].b.some(([yil]) => yil > 0)) return;
  const bolum = metin.split(/=+ ?Doğumlar ?=+/)[1]?.split(/\n=+/)[0] ?? '';
  const adlar = new Set([...bolum.matchAll(/^\*\s*\[?\[?(?:MÖ )?(\d+)\]?\]?\s*[-–—]\s*\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/gm)].map((m) => `${m[1]}|${m[2]}`));
  const dogumMu = ([yil, t]) => adlar.has(`${yil}|${duz(t).split(/,| \(/)[0]}`);
  gunler[g].b = gunler[g].e.filter(dogumMu);
  gunler[g].e = gunler[g].e.filter((o) => !dogumMu(o));
  console.log(`${g}: ${gunler[g].b.length} doğum olaylardan ayrıldı, ${gunler[g].e.length} olay kaldı`);
}

const TURK = /Türk|Osmanlı|İstanbul|Ankara|İzmir|Galatasaray|Fenerbahçe|Beşiktaş|Trabzonspor|Anadolu/;
const ACI = /öldü|ölüm|saldır|katliam|suikast|idam|deprem|düştü|bombal|battı|yangın|patla|çarpış|kaza|cinayet|intihar|soykırım|yaralan|bıçakl|rehin/i;
const SIRADAN = /partisi|fırka|maç|ligi|şampiyon|kupa|gol|albüm|yayın hayatına|yayınlan|gösterime|vizyona|kuruldu$/i;

// Kapağı elle seçilen günler: [yıl, olayın metninde geçen, fotoğrafı alınacak madde].
// Otomatik seçimi beğenmediğin bir gün olursa buraya bir satır ekle.
const ELLE = {
  '01-05': [1933, /Golden Gate/, 'Golden Gate Köprüsü'], '01-17': [1875, /Tünel/, 'Tünel (İstanbul)'], '01-24': [1986, /Voyager 2/, 'Voyager 2'],
  '02-06': [2023, /Kahramanmaraş/, '2023 Kahramanmaraş depremleri'], '02-17': [1895, /Kuğu Gölü/, 'Kuğu Gölü'], '02-28': [1940, /basketbol/, 'Basketbol'],
  '03-08': [1917, /Kadınlar Günü/, 'Şubat Devrimi'], '03-13': [1781, /Uranüs/, 'Uranüs'], '03-14': [1827, /Tıbbiye/, 'II. Mahmud'], '03-15': [1493, /Kristof/, 'Kristof Kolomb'],
  '03-18': [1915, /Çanakkale Deniz/, 'Çanakkale Savaşı deniz harekâtları'],
  '04-18': [1977, /Veli Ballı/, 'Boston Maratonu'], '04-20': [1902, /Curie/, 'Marie Curie'], '04-21': [1956, /Elvis/, 'Elvis Presley'], '04-23': [1920, /Büyük Millet Meclisi/, '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı'], '04-26': [1912, /Fesa/, 'Fesa Evrensev'],
  '05-02': [1896, /Budapeşte/, 'Budapeşte'], '05-04': [1953, /Hemingway/, 'Ernest Hemingway'], '05-12': [1947, /Bedri Rahmi/, 'Bedri Rahmi Eyüboğlu'], '05-17': [1995, /Mahruki/, 'Everest Dağı'], '05-19': [1919, /Samsun/, 'Mustafa Kemal Atatürk'], '05-21': [1927, /Lindbergh/, 'Charles Lindbergh'],
  '05-22': [1972, /Nixon/, 'Richard Nixon'], '05-23': [1992, /Galata Köprüsü/, 'Galata Köprüsü'], '05-25': [2005, /Şampiyonlar Ligi/, 'Atatürk Olimpiyat Stadyumu'], '05-26': [1894, /Nikola/, 'II. Nikolay'], '05-30': [2020, /Crew Dragon/, 'Crew Dragon Demo-2'],
  '06-09': [1617, /Ahmet/, 'Sultanahmet Camii'], '06-16': [1961, /Devrim Otomobili/, 'Devrim (otomobil)'], '06-26': [1964, /Beatles/, 'The Beatles'], '06-29': [1956, /Marilyn/, 'Marilyn Monroe'],
  '07-16': [1969, /Apollo 11/, 'Neil Armstrong'], '07-20': [1969, /Apollo 11/, 'Apollo 11'], '07-08': [1522, /Kanuni/, 'Rodos'], '07-09': [1922, /Weissm/, 'Johnny Weissmuller'], '07-11': [1975, /Şian/, 'Toprak Askerler'], '07-12': [1962, /Rolling Stones/, 'The Rolling Stones'], '07-19': [1954, /Elvis/, 'Elvis Presley'],
  '07-26': [1923, /Baird/, 'John Logie Baird'], '07-29': [1981, /Diana/, 'Diana (Galler prensesi)'], '07-30': [1932, /Olimpiyat/, 'Los Angeles'],
  '08-02': [1875, /buz pateni/, 'Buz pateni'], '08-04': [1578, /Vadi/, 'Vadisseyl Muharebesi'], '08-05': [1921, /Başkomutan/, 'Mustafa Kemal Atatürk'], '08-07': [1976, /Viking 2/, 'Viking 2'], '08-15': [2010, /Sümela/, 'Sümela Manastırı'], '08-17': [1999, /Gölcük/, '1999 Gölcük depremi'], '08-18': [1877, /Phobos/, 'Phobos (uydu)'], '08-19': [1960, /köpek/, 'Ay'],
  '08-26': [1071, /Alp Arslan/, 'Romen Diyojen'], '08-30': [1922, /Başkomutan/, 'Dumlupınar'],
  '09-05': [1669, /Girit/, 'Girit'], '09-09': [1922, /İzmir'in Kurtuluşu/, "İzmir'in Kurtuluşu"], '09-12': [1940, /Lascaux/, 'Lascaux'], '09-16': [1935, /Sümerbank/, 'Sümerbank'], '09-22': [1993, /Karun/, 'Karun Hazinesi'], '09-23': [1846, /Galle/, 'Neptün'], '09-26': [1364, /Osmanlı/, 'Sırpsındığı Muharebesi'],
  '10-02': [1187, /Selahaddin/, 'Selahaddin Eyyûbî'], '10-07': [1571, /İnebahtı/, 'İnebahtı Deniz Muharebesi'], '10-08': [1906, /Tolstoy/, 'Lev Tolstoy'], '10-14': [1964, /Martin Luther/, 'Martin Luther King Jr.'], '10-15': [1927, /Nutuk/, 'Nutuk (Mustafa Kemal Atatürk)'],
  '10-20': [1827, /Navarin/, 'Navarin Deniz Muharebesi'], '10-28': [1886, /Özgürlük/, 'Özgürlük Heykeli'], '10-29': [1923, /cumhuriyet/i, "Türkiye'de cumhuriyetin ilanı"], '10-30': [1973, /Boğaziçi Köprüsü/, '15 Temmuz Şehitler Köprüsü'],
  '11-05': [1895, /Selden/, 'George B. Selden'], '11-10': [1938, /Atatürk/, 'Mustafa Kemal Atatürk'], '11-18': [1928, /Disney/, 'Walt Disney'], '11-24': [1928, /Başöğretmen/, 'Millet mektebi'], '11-25': [1922, /Edirne/, 'Edirne'], '11-30': [1872, /futbol/, 'Futbol'],
  '12-01': [1906, /sinema/, 'Sinema'], '12-03': [1973, /Pioneer 10/, 'Pioneer 10'], '12-05': [1934, /kadınlara/, "Türkiye'de kadınlara seçme ve seçilme hakkının tanınması"], '12-06': [1877, /ses kaydı/, 'Thomas Edison'], '12-08': [1868, /trafik/, 'Londra'], '12-16': [1990, /Kaplumbağa/, 'Kaplumbağa Terbiyecisi'], '12-25': [2021, /James Webb/, 'James Webb Uzay Teleskobu'], '12-26': [1898, /Curie/, 'Marie Curie'], '12-30': [1924, /Hubble/, 'Samanyolu'], '12-31': [1879, /Edison/, 'Thomas Edison'],
};
const elleKullanilan = new Set();
const ISTENMEZ = /^(Adolf Hitler|Benito Mussolini|Josef Stalin|Saddam Hüseyin|Muammer Kaddafi|Abdullah Öcalan|Usame bin Ladin|Heinrich Himmler|Francisco Franco|Pol Pot|Ratko Mladiç|Radovan Karadžić|Slobodan Milošević|Josef Mengele|Hermann Göring|Joseph Goebbels|Adolf Eichmann|Ted Bundy|İdi Amin)$/; // kapak ve bildirim için uygun değil
const YAKIN_SIYASET = /seçim|seçildi|Başbakan|[Cc]umhurbaşkan|Devlet Başkan|Başkanı|parti|milletvekil|mahkeme|dava|hapis|tutuk|hakaret|istifa|göreve/;
const CEZA = /hapis|tutuk|hakaret|mahkûm|mahkeme|dava|sürgün/;
const YILDIZ_OLAY = /ilk (kez|defa|kadın|insan|uçuş|Türk|modern)|dünyanın ilk|keşfe|icat|patent|uzay|Nobel|ziyaret(e|çilere) aç|açıldı|fetih|fethe|bağımsızlı|kurtuluş/i;

/** Cümlede özel ad olarak geçmeyen madde: "otomobil", "uzay istasyonu" gibi. Fotoğrafı olayı anlatmaz. */
function genelMi(m, metin) {
  const ad = m.ad.replace(/ \(.*\)$/, '');
  if (!metin.includes(ad) && metin.includes(ilkKucuk(ad))) return true;
  if (/ /.test(ad)) return !/\d/.test(ad) && !/ \p{Lu}/u.test(ad);
  return m.dil > 105 && !/\b(17|18|19|20)\d\d\b|kişi|gezegen/.test(m.aciklama) && !metin.startsWith(`${ad} `) && !/^(Ayasofya|Venüs|Mars|Ay|Satürn|Jüpiter|Uranüs|Neptün|Plüton|Apple|Google|Facebook|Wikipedia|Vikipedi|YouTube|Titanik)$/.test(ad);
}

const sonKullanim = new Map(); // aynı fotoğraf yakın günlerde kapak olmasın
function kapakSec(olaylar, secilenler, g, sira) {
  const anahtar = (o) => new Set(kucuk(o.metin).split(/[^\p{L}\d]+/u).filter((k) => k.length > 3));
  const secme = new Set();
  for (const [yil, t] of secilenler) {
    const k = anahtar({ metin: duz(t) });
    let en = null, enCok = 1;
    for (const o of olaylar) if (o.yil === yil) { const n = [...anahtar(o)].filter((x) => k.has(x)).length; if (n > enCok) [en, enCok] = [o, n]; }
    if (en) secme.add(en);
  }
  const elle = ELLE[g];
  const puanli = olaylar.map((o) => {
    if (elle && o.yil === elle[0] && elle[1].test(o.metin) && sayfa(elle[2])?.resim) { elleKullanilan.add(g); return [99, o, sayfa(elle[2])]; }
    const fotolu = o.maddeler.filter((x) => fotografMi(x.resim) && !ISTENMEZ.test(x.ad));
    if (!fotolu.length || o.maddeler.some((x) => ISTENMEZ.test(x.ad))) return [-99, o];
    const iyi = fotolu.filter((x) => !YER.test(kucuk(x.aciklama)) && !genelMi(x, o.metin));
    const m = iyi.find((x) => x.asilEn >= 420) ?? iyi[0] ?? fotolu[0];
    let p = secme.has(o) ? 2.5 : 0;
    if (!iyi.length) p -= 3.5;
    if (MILLI.test(o.metin)) p += 2.5; else if (TURK.test(o.metin)) p += 1.5;
    if (YILDIZ_OLAY.test(o.metin)) p += 2;
    if (CEZA.test(o.metin)) p -= 3;
    if (ACI.test(o.metin) && !/kurtuluş|zafer/i.test(o.metin)) p -= 4;
    if (SIRADAN.test(o.metin)) p -= 1.5;
    if (o.yil > 1985 && YAKIN_SIYASET.test(o.metin)) p -= 3;
    if (m.asilEn >= 900) p += 1; else if (m.asilEn < 420) p -= 2;
    if (/kolaj|collage|montage|map|harita/i.test(m.resim[0])) p -= 3;
    if (o.metin.length > 230) p -= 1.5; else if (o.metin.length < 32) p -= 1;
    p += Math.min(1.3, m.dil / 80) + Math.min(1, Math.max(0, Math.log2((m.uzunluk || 1) / 6000) * 0.3));
    if (o.yil > 2015) p -= 1;
    const once = sira - (sonKullanim.get(m.resim[0]) ?? -400);
    if (once < 25) p -= 4; else if (once < 90) p -= 1.5;
    return [p, o, m];
  }).sort((a, b) => b[0] - a[0]);
  const [p, ana, foto] = puanli[0] ?? [];
  if (!(p > -90)) return { ana: null, puanli };
  sonKullanim.set(foto.resim[0], sira);
  ana.maddeler = [foto, ...ana.maddeler.filter((m) => m.ad !== foto.ad)].slice(0, 5); // kapaktaki fotoğrafın maddesi başta dursun
  return { ana, puanli };
}

// ---------- Yazma ----------
const kisalt = (s, n) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n))}…`);
const maddeYaz = (s) => (s.resim ? [s.ad, s.aciklama, s.resim] : [s.ad, s.aciklama]);
mkdirSync(CIKTI, { recursive: true });
const dizin = { olaylar: [], dogumlar: [], olumler: [] };
const kapaklar = {};
let gunSirasi = 0;
const say = { olay: 0, dogum: 0, olum: 0, foto: 0, kb: 0, kapaksiz: [] };

for (const g of Object.keys(gunler).sort()) {
  bozukGunuAyir(g);
  const ham = gunler[g];
  const tekil = (l, ad) => [...new Map(l.filter(Boolean).map((o) => [ad(o), o])).values()];
  const yilli = (l) => l.filter(([y]) => Number.isInteger(y) && y !== 0 && y <= new Date().getFullYear());
  const olaylar = tekil(yilli(ham.e).map(olay), (o) => o.yil + o.metin).sort((a, b) => b.yil - a.yil);
  const dogumlar = tekil(yilli(ham.b).map(kisi), (k) => k.yil + (k.kendi?.ad ?? k.ad)).sort((a, b) => b.yil - a.yil);
  const olumler = tekil(yilli(ham.d).map(kisi), (k) => k.yil + (k.kendi?.ad ?? k.ad)).sort((a, b) => b.yil - a.yil);
  const { ana, puanli } = kapakSec(olaylar, ham.s, g, gunSirasi++);
  if (!ana) say.kapaksiz.push(g);

  // Listede büyük fotoğrafla gösterilecekler: seçme olaylar ve iyi fotoğrafı olan birkaç olay daha, araları açık.
  const genis = [];
  for (const [p, o] of puanli) {
    if (genis.length >= 6 || p < 1) break;
    const r = o.maddeler[0]?.resim, i = olaylar.indexOf(o);
    if (o === ana || !fotografMi(r) || o.maddeler[0].asilEn < 640 || r[2] > r[1] * 1.35) continue;
    if (genis.every((j) => Math.abs(j - i) > 3)) genis.push(i);
  }
  const unlu = (l) => l.map((k, i) => [k.onem, i]).filter(([o, i]) => o >= 4 && fotografMi(l[i].kendi?.resim) && !ISTENMEZ.test(l[i].kendi.ad) && !/seri katil|savaş suç/i.test(l[i].kendi.aciklama)).sort((a, b) => b[0] - a[0]).slice(0, 12).map(([, i]) => i);

  const TATIL_ONEK = /^(Türkiye|Türk) ?[-–:] ?/;
  const ozel = [...new Set(ham.h.map((t) => duz(t).replace(TATIL_ONEK, '')).filter((t) => t.length > 2 && !/^\d+ \p{L}+$/u.test(t)).map((t) => t[0].toLocaleUpperCase('tr') + t.slice(1)))].map((t) => kisalt(t, 120)).slice(0, 12);

  const veri = {
    ozel,
    ana: olaylar.indexOf(ana),
    secme: genis.sort((a, b) => a - b),
    unlu: [unlu(dogumlar), unlu(olumler)],
    olaylar: olaylar.map((o) => [o.yil, o.metin, o.maddeler.map(maddeYaz)]),
    dogumlar: dogumlar.map((k) => [k.yil, k.ad, k.kendi ? [maddeYaz(k.kendi)] : [], k.aciklama]),
    olumler: olumler.map((k) => [k.yil, k.ad, k.kendi ? [maddeYaz(k.kendi)] : [], k.aciklama]),
  };
  const yazi = JSON.stringify(veri);
  writeFileSync(`${CIKTI}/${g}.json`, yazi);
  say.kb += yazi.length / 1024;
  if (ana) kapaklar[g] = [ana.yil, ana.metin, ana.maddeler[0].ad, ana.maddeler[0].resim, ana.maddeler[0].asilEn];

  const gg = g.replace('-', '');
  olaylar.forEach((o, i) => dizin.olaylar.push(`${gg}\t${i}\t${o.yil}\t${o.metin}`));
  dogumlar.forEach((k, i) => dizin.dogumlar.push(`${gg}\t${i}\t${k.yil}\t${k.ad}${k.aciklama ? `, ${k.aciklama}` : ''}\t${k.onem.toFixed(1)}`));
  olumler.forEach((k, i) => dizin.olumler.push(`${gg}\t${i}\t${k.yil}\t${k.ad}${k.aciklama ? `, ${k.aciklama}` : ''}\t${k.onem.toFixed(1)}`));
  say.olay += olaylar.length; say.dogum += dogumlar.length; say.olum += olumler.length;
}
for (const [ad, satirlar] of Object.entries(dizin)) { writeFileSync(`${CIKTI}/ara-${ad}.txt`, satirlar.join('\n')); console.log(`ara-${ad}.txt`, satirlar.length, 'satır', Math.round(satirlar.join('\n').length / 1024), 'KB'); }
writeFileSync(`${HAM}/kapaklar.json`, JSON.stringify(kapaklar));
console.log(say.olay, 'olay', say.dogum, 'doğum', say.olum, 'ölüm;', Math.round(say.kb), 'KB,', 'gün başına', Math.round(say.kb / 366), 'KB; kapaksız:', say.kapaksiz.join(' ') || 'yok');
const bosta = Object.keys(ELLE).filter((g) => !elleKullanilan.has(g));
if (bosta.length) console.warn('Elle seçim olayla eşleşmedi:', bosta.join(' '));
