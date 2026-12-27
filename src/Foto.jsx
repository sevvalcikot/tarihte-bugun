// Vikipedi fotoğrafı. Yüklenene kadar günün renginde boş bir alan görünür, açılamazsa yer kaplamaz (ya da "yerine" verilen görünür).
import { useState } from 'react';
import { resimAdresi } from './gunler.js';

export function Foto({ resim, boy = 250, sinif = '', hemen = false, yerine = null }) {
  const [durum, setDurum] = useState('geliyor');
  if (!resim || durum === 'olmadi') return yerine;
  return (
    <span className={`foto ${sinif} ${durum}`}>
      <img src={resimAdresi(resim, boy)} alt="" crossOrigin="anonymous" loading={hemen ? 'eager' : 'lazy'} decoding="async" fetchPriority={hemen ? 'high' : undefined} onLoad={() => setDurum('geldi')} onError={() => setDurum('olmadi')} />
    </span>
  );
}
