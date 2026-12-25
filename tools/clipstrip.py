# side view (top) and front view (bottom) of each clip: python tools/clipstrip.py in.json out.jpg
import json, sys
from PIL import Image, ImageDraw
D = json.load(open(sys.argv[1])); L = [(0,1),(1,2),(1,3),(3,4),(4,5),(1,6),(6,7),(7,8),(0,9),(9,10),(10,11),(0,12),(12,13),(13,14)]; W = 132; H = 110; S = Image.new('RGB', (W*14, H*2*len(D)), 'white'); d = ImageDraw.Draw(S)
for r, (k, c) in enumerate(D.items()):
    for i, f in enumerate(c['F']):
        z0 = c['F'][0]['p'][0][2]
        for v in (0, 1):
            ox = i*W+W/2; oy = (r*2+v+1)*H-14; d.line((i*W, oy, i*W+W, oy), fill='#bbb')
            q = [(ox+(p[2]-f['p'][0][2] if v == 0 else p[0]-f['p'][0][0])*42, oy-p[1]*42) for p in f['p']]
            for a, b in L: d.line((*q[a], *q[b]), fill='#c33' if a in (3,4) or b == 3 else '#33c' if a in (6,7) or b == 6 else 'black', width=2)
            x, y = q[2]; d.ellipse((x-5, y-5, x+5, y+5), fill='black')
        d.text((i*W+3, r*2*H+2), f"{k} {f['t']}", fill='green')
S.save(sys.argv[2], quality=88)
