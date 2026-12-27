// Uygulamayı derler: src/ içindeki kod tek dosyada toplanır, public/ olduğu gibi kopyalanır, sonuç dist/ klasörüne yazılır.
//   npm run derle      yayımlamak için
//   npm run calistir   bilgisayarda denemek için (http://localhost:3000)
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build, context } from 'esbuild';

rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });

const ayar = {
  entryPoints: { uygulama: 'src/uygulama.jsx', stil: 'src/stil.css' },
  outdir: 'dist/kod',
  bundle: true,
  minify: true,
  jsx: 'automatic',
  charset: 'utf8',
  legalComments: 'none',
  target: ['safari16.4', 'chrome111', 'firefox114'],
  external: ['*.woff2'],
  define: { 'process.env.NODE_ENV': '"production"' },
};

if (process.argv.includes('--calistir')) {
  sayfayiYaz('uygulama.js', 'stil.css', 'deneme');
  const izleyen = await context({ ...ayar, minify: false });
  await izleyen.watch();
  const { port } = await izleyen.serve({ servedir: 'dist', port: 3000 });
  console.log(`Uygulama burada: http://localhost:${port}`);
} else {
  await build({ ...ayar, entryNames: '[name]-[hash]' });
  const dosyalar = readdirSync('dist/kod');
  const bul = (ad) => dosyalar.find((d) => d.startsWith(ad));
  // Sürüm, içerik değişince değişir; telefonlardaki eski kopya böyle yenilenir.
  const ozet = createHash('sha256');
  for (const d of ['dist/index.html', 'dist/sw.js', 'dist/veri/ara-olaylar.txt']) ozet.update(readFileSync(d));
  for (const d of dosyalar) ozet.update(d);
  sayfayiYaz(bul('uygulama'), bul('stil'), ozet.digest('hex').slice(0, 10));
  console.log('Derlendi:', dosyalar.join(', '));
}

function sayfayiYaz(js, css, surum) {
  for (const d of ['dist/index.html', 'dist/sw.js']) {
    writeFileSync(d, readFileSync(d, 'utf8').replaceAll('{{JS}}', js).replaceAll('{{CSS}}', css).replaceAll('{{SURUM}}', surum));
  }
}
