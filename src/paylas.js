import { uzun, yilYaz } from './tarih.js';
import { maddeAdresi } from './madde.js';

const EYLEM = { olay: '', dogum: ' doğdu', olum: ' öldü' };

/** Telefonun paylaşma penceresini açar; pencere yoksa metni kopyalar. */
export async function paylas(olay) {
  const metin = olay.tur === 'olay' ? olay.metin : `${olay.metin}${olay.aciklama ? ` (${olay.aciklama})` : ''}${EYLEM[olay.tur]}.`;
  const madde = olay.maddeler[0]?.baslik;
  const yazi = `${uzun(olay.gun)} ${yilYaz(olay.yil)}: ${metin}${madde ? `\n\n${maddeAdresi(madde)}` : ''}`;
  if (navigator.share) {
    try { await navigator.share({ text: yazi }); return 'acildi'; } catch (hata) { if (hata.name === 'AbortError') return 'vazgecti'; }
  }
  try { await navigator.clipboard.writeText(yazi); return 'kopyalandi'; } catch { return 'olmadi'; }
}
