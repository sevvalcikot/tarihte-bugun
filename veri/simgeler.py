# Uygulama simgelerini ve paylaşım kartını çizer (bir kez çalıştırıldı, çıktılar public/ içinde).
# Gerekenler: python3, playwright, Pillow. Çalıştırma: python3 veri/simgeler.py
import io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

KOK = Path(__file__).resolve().parent.parent
YAZI_TIPI = (KOK / 'public/yil.woff2').as_uri()
BAS = f'<meta charset=utf-8><style>@font-face{{font-family:Yil;src:url({YAZI_TIPI})}}*{{margin:0;box-sizing:border-box}}body{{background:transparent}}</style>'

def yaprak(olcek=1.0):
    """Takvimden koparılmış bir yaprak, köşesi kıvrık. Üstündeki 1: her gün bir olay."""
    return f'''<g transform="translate(256 256) scale({olcek}) translate(-256 -256)">
      <path d="M102 82H410V338L316 432H102Z" fill="#f8f4f2"/><path d="M410 338H316V432Z" fill="#e3a578"/>
      <text x="246" y="362" font-family="Yil" font-size="336" text-anchor="middle" fill="#17110e">1</text></g>'''

def simge(olcek):
    return f'{BAS}<svg width=512 height=512 viewBox="0 0 512 512"><rect width=512 height=512 fill="#17110e"/>{yaprak(olcek)}</svg>'

ROZET = f'''{BAS}<svg width=384 height=384 viewBox="0 0 512 512"><mask id=m><rect width=512 height=512 fill=#000 /><path d="M92 52H420V344L304 460H92Z" fill=#fff /><path d="M420 344H304V460" fill=none stroke=#000 stroke-width=22 />
  <text x=250 y=356 font-family=Yil font-size=370 text-anchor=middle fill=#000 stroke=#000 stroke-width=8>1</text></mask><rect width=512 height=512 fill=#fff mask=url(#m) /></svg>'''

KART = f'''{BAS}<style>body{{width:1200px;height:630px;background:#17110e;color:#f8f4f2;overflow:hidden;position:relative;font-family:"Segoe UI",Roboto,Inter,sans-serif}}
  .y{{position:absolute;right:56px;top:-160px;font:400 214px/190px Yil;letter-spacing:-.02em;text-align:right;-webkit-mask:linear-gradient(transparent 17%,#000 41%,#000 59%,transparent 83%)}}
  .y div{{opacity:.34}}.y .o{{opacity:1;color:#f0b98f}}
  .s{{position:absolute;left:70px;top:84px;width:108px;height:122px}} h1{{position:absolute;left:70px;top:252px;font:400 112px/1 Yil;letter-spacing:-.015em;white-space:pre-line}} p{{position:absolute;left:72px;top:506px;font-size:29px;line-height:41px;color:#c3b7b1;white-space:pre-line}}</style>
  <svg class=s viewBox="96 76 320 362">{yaprak()}</svg><h1>Tarihte\nBugün</h1><p>Her günün olayları, doğumları ve ölümleri</p>
  <div class=y><div>1299</div><div>1453</div><div class=o>1923</div><div>1969</div><div>2021</div></div>'''

with sync_playwright() as p:
    t = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    s = t.new_page(viewport={'width': 1200, 'height': 630})
    def cek(html, en, boy, saydam=False):
        s.set_viewport_size({'width': en, 'height': boy}); gecici = KOK / 'ham/simge/g.html'; gecici.parent.mkdir(parents=True, exist_ok=True); gecici.write_text(html); s.goto(gecici.as_uri()); s.evaluate('document.fonts.ready'); s.wait_for_timeout(150)
        return Image.open(io.BytesIO(s.screenshot(omit_background=saydam)))
    tam, maske, rozet = cek(simge(1.0), 512, 512), cek(simge(0.8), 512, 512), cek(ROZET, 384, 384, True)
    for ad, r, boy in [('simge-512', tam, 512), ('simge-192', tam, 192), ('simge-180', tam, 180), ('simge-maske-512', maske, 512)]:
        r.convert('RGB').resize((boy, boy), Image.LANCZOS).save(KOK / f'public/{ad}.png')
    rozet.convert('RGBA').resize((96, 96), Image.LANCZOS).save(KOK / 'public/rozet-96.png')
    cek(KART, 1200, 630).convert('RGB').save(KOK / 'public/paylasim.png')
    t.close()
