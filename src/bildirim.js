// Günlük bildirim: tarayıcının bildirim aboneliğini açar ve seçilen saati sunucuya yazar.
// Sunucu her saat başı, o saati seçenlere günün olayını gönderir (bkz. sunucu/).
import { oku, yaz } from './depo.js';

export const SUNUCU = 'https://ncjisnkgqdhjefdgghwy.supabase.co/functions/v1/tarihte-bugun';

const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Instagram, X gibi uygulamaların içindeki tarayıcıda ana ekrana ekleme yoktur, önce Safari'de açmak gerekir. */
export const uygulamaIcinde = iOS && /Instagram|FBAN|FBAV|Twitter|Snapchat|BytedanceWebview|musical_ly|LinkedInApp|Line\//i.test(navigator.userAgent);
const anaEkrandan = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const destek = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** 'ana-ekran' | 'yok' | 'engelli' | 'kapali' | 'acik' */
export async function durum() {
  if (iOS && !anaEkrandan()) return 'ana-ekran'; // iPhone bildirime yalnızca ana ekrandaki uygulamada izin verir
  if (!destek()) return 'yok';
  if (Notification.permission === 'denied') return 'engelli';
  if (Notification.permission !== 'granted') return 'kapali';
  return (await aboneligiAl()) && oku('bildirim') ? 'acik' : 'kapali';
}
export const kayitliSaat = () => oku('bildirim')?.saat ?? 9;

async function aboneligiAl() {
  const kayit = await navigator.serviceWorker.getRegistration();
  return (await kayit?.pushManager.getSubscription()) ?? null;
}

async function sor(yol, govde) {
  const yanit = await fetch(`${SUNUCU}/${yol}`, govde && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
  if (!yanit.ok) throw Object.assign(new Error(`sunucu ${yanit.status}`), { kod: yanit.status });
  return yanit.json();
}

const baytlar = (metin) => Uint8Array.from(atob(metin.replace(/-/g, '+').replace(/_/g, '/')), (k) => k.charCodeAt(0));

/** Kullanıcı düğmeye bastığında çağrılır. Dönen: 'acik' | 'engelli' | 'hata' */
export async function ac(saat) {
  // iPhone izin penceresini yalnızca dokunuşun hemen ardından açar, bu yüzden önce izin, sonra internet.
  if ((await Notification.requestPermission()) !== 'granted') return Notification.permission === 'denied' ? 'engelli' : 'kapali';
  try {
    const { anahtar } = await sor('anahtar');
    const kayit = await navigator.serviceWorker.ready;
    let abonelik = await kayit.pushManager.getSubscription();
    if (abonelik && oku('bildirim')?.anahtar !== anahtar) { await abonelik.unsubscribe(); abonelik = null; }
    abonelik ??= await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: baytlar(anahtar) });
    await sor('abone', { abonelik: abonelik.toJSON(), saat, dilim: Intl.DateTimeFormat().resolvedOptions().timeZone });
    yaz('bildirim', { saat, anahtar, tazelendi: new Date().toDateString() });
    return 'acik';
  } catch (hata) {
    console.warn('Bildirim açılamadı:', hata);
    return 'hata';
  }
}

export async function saatiDegistir(saat) {
  const abonelik = await aboneligiAl();
  await sor('abone', { abonelik: abonelik.toJSON(), saat, dilim: Intl.DateTimeFormat().resolvedOptions().timeZone });
  yaz('bildirim', { ...oku('bildirim'), saat, tazelendi: new Date().toDateString() });
}

/** Uygulama her gün ilk açıldığında aboneliği yeniden bildirir: telefon adresini değiştirdiyse ya da başka şehre gidildiyse bozulmasın. */
export async function tazele() {
  const kayit = oku('bildirim');
  if (kayit && kayit.tazelendi !== new Date().toDateString() && (await durum()) === 'acik') await saatiDegistir(kayit.saat);
}

export async function kapat() {
  const abonelik = await aboneligiAl();
  yaz('bildirim', null);
  if (!abonelik) return;
  await sor('cik', { adres: abonelik.endpoint }).catch(() => {}); // sunucu ulaşılamazsa da telefonda kapansın
  await abonelik.unsubscribe();
}

export async function dene() {
  const { endpoint } = await aboneligiAl();
  try {
    await sor('dene', { adres: endpoint });
  } catch (hata) {
    if (hata.kod !== 404) throw hata;
    await saatiDegistir(kayitliSaat()); // sunucu bu telefonu unutmuş, yeniden yaz
    await sor('dene', { adres: endpoint });
  }
}
