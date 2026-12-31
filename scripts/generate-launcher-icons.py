#!/usr/bin/env python3
"""Generate the original launcher SVG, PWA sizes and Android adaptive/legacy PNG layers.
Run from the repo root with Inkscape and Pillow, then commit the deterministic assets.
"""
from pathlib import Path
import subprocess,os
from PIL import Image, ImageDraw
header='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
defs='''
<defs>
 <radialGradient id="space" cx="48%" cy="42%" r="70%"><stop offset="0" stop-color="#1a4053"/><stop offset=".52" stop-color="#0c2233"/><stop offset="1" stop-color="#050e1b"/></radialGradient>
 <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c9"/><stop offset=".54" stop-color="#edba61"/><stop offset="1" stop-color="#bb7633"/></linearGradient>
 <linearGradient id="pages" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#e7f7ff"/><stop offset=".62" stop-color="#80c5dc"/><stop offset="1" stop-color="#487e9b"/></linearGradient>
</defs>'''
bg='''
<rect width="512" height="512" fill="url(#space)"/>
<circle cx="256" cy="247" r="187" fill="none" stroke="#50788b" stroke-width="1.5" opacity=".33"/>
<g fill="#c3efff" opacity=".44"><circle cx="90" cy="145" r="3"/><circle cx="411" cy="109" r="2.5"/><circle cx="427" cy="316" r="3"/><circle cx="92" cy="369" r="2.5"/><circle cx="174" cy="69" r="2"/><circle cx="366" cy="421" r="2.5"/><circle cx="110" cy="236" r="1.6"/><circle cx="397" cy="244" r="1.8"/></g>'''
fg='''
<!-- Open chronicle, rising star and clean orbital arc; original emblem. -->
<g transform="translate(256 256) scale(.90) translate(-256 -256)">
 <ellipse cx="256" cy="258" rx="170" ry="104" transform="rotate(-23 256 258)" fill="none" stroke="#6fc9da" stroke-width="10" stroke-linecap="round" stroke-dasharray="226 78 290 230" opacity=".84"/>
 <circle cx="395" cy="171" r="9" fill="#d9f6f9"/>
 <path d="M256 79 L268 121 309 132 268 144 256 186 244 144 203 132 244 121Z" fill="url(#amber)"/>
 <!-- Broad pages are deliberately simple to survive small launchers. -->
 <path d="M101 205 Q162 186 238 224 L246 347 Q171 315 116 336 L99 319Z" fill="url(#pages)" stroke="#0b1b29" stroke-width="6" stroke-linejoin="round"/>
 <path d="M411 205 Q350 186 274 224 L266 347 Q341 315 396 336 L413 319Z" fill="url(#amber)" stroke="#0b1b29" stroke-width="6" stroke-linejoin="round"/>
 <path d="M118 232 Q170 217 224 239 M123 266 Q174 250 225 270 M394 232 Q342 217 288 239 M389 266 Q338 250 287 270" fill="none" stroke="#244b61" stroke-width="7" stroke-linecap="round" opacity=".70"/>
 <path d="M256 227 L263 357 256 377 249 357Z" fill="#f7d89c"/>
 <path d="M104 325 Q173 311 256 365 Q339 311 408 325" fill="none" stroke="#f1d496" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
</g>'''
p=Path('public/icon.svg');p.write_text(header+'<title>Galactic Chronicle — open chronicle, rising star</title>'+defs+bg+fg+'</svg>\n')
tmp=Path('/tmp/gc105-icon');tmp.mkdir(exist_ok=True);(tmp/'foreground.svg').write_text(header+defs+fg+'</svg>');(tmp/'background.svg').write_text(header+defs+bg+'</svg>')
env={**os.environ,'HOME':'/tmp','INKSCAPE_PROFILE_DIR':'/tmp/gc105-inkscape-profile'}
def render(infile,out):
 subprocess.run(['inkscape',str(infile),'--export-type=png','--export-filename='+str(out),'--export-width=1024','--export-height=1024'],check=True,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
render(p,tmp/'full.png');render(tmp/'foreground.svg',tmp/'foreground.png');render(tmp/'background.svg',tmp/'background.png')
full=Image.open(tmp/'full.png').convert('RGBA')
for name,size in [('apple-touch-icon.png',180),('pwa-192x192.png',192),('pwa-512x512.png',512),('pwa-maskable-512x512.png',512)]:
 img=full.resize((size,size),Image.Resampling.LANCZOS)
 # The unrestricted web icon has rounded transparent corners; the maskable
 # version must remain fully opaque with safe-area artwork.
 if name in ('pwa-192x192.png','pwa-512x512.png'):
  shape=Image.new('L',(1024,1024),0);ImageDraw.Draw(shape).rounded_rectangle((0,0,1023,1023),radius=224,fill=255)
  img.putalpha(shape.resize((size,size),Image.Resampling.LANCZOS))
 img.save(Path('public')/name,optimize=True)
 dest=Path('resources/android-icons')
for name in ['foreground','background']:
 Image.open(tmp/(name+'.png')).convert('RGBA').resize((512,512),Image.Resampling.LANCZOS).save(dest/('galactic_launcher_'+name+'.png'),optimize=True)
for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
 img=full.resize((size,size),Image.Resampling.LANCZOS);img.save(dest/('ic_launcher_'+density+'.png'),optimize=True)
 mask=Image.new('L',(1024,1024),0);ImageDraw.Draw(mask).ellipse((0,0,1023,1023),fill=255);mask=mask.resize((size,size),Image.Resampling.LANCZOS);round=img.copy();round.putalpha(mask);round.save(dest/('ic_launcher_round_'+density+'.png'),optimize=True)
print('Created original launcher artwork and adaptive layers.')
