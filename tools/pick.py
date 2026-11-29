"""Puts each monster's chosen painting in place as assets/mon/<id>.png: the take named in art/picks.json (a or b,
'a' when none is named); a monster not painted yet gets a stand-in (a soft ball of its element's colour), so the game
always runs.   python tools/pick.py
"""
import json, os, shutil, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from roster import M
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'mon')
COL = {'fire': (255, 122, 60), 'water': (74, 168, 255), 'grass': (92, 208, 106), 'bolt': (255, 210, 60), 'ice': (138, 230, 255), 'earth': (200, 149, 90), 'light': (255, 242, 160), 'dark': (176, 124, 255)}
picks = {}
pf = os.path.join(ROOT, 'art', 'picks.json')
if os.path.exists(pf):
    picks = json.load(open(pf, encoding='utf-8'))
real = stand = 0
for mid, zh, en, el, ra, tags in M:
    take = picks.get(mid, 'a'); src = os.path.join(OUT, f'{mid}_{take}.png')
    if not os.path.exists(src):
        src = os.path.join(OUT, f'{mid}_a.png')
    dst = os.path.join(OUT, f'{mid}.png')
    if os.path.exists(src):
        shutil.copyfile(src, dst); real += 1
    else:
        im = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = COL[el]
        d.ellipse((40, 60, 216, 236), fill=c + (255,)); d.ellipse((90, 120, 112, 146), fill=(30, 20, 40, 255)); d.ellipse((144, 120, 166, 146), fill=(30, 20, 40, 255))
        im.save(dst); stand += 1
print('pictures', real, 'stand-ins', stand)
