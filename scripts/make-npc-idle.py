#!/usr/bin/env python3
"""Genera las hojas de espera de Nova y Tía Pixel a partir de sus ilustraciones.
16 cuadros en una fila: los pies no se mueven; el pecho respira, el peso cambia de lado y parpadean.
Los cuadros quedan a la misma densidad que los protagonistas (se dibujan con AVATAR_SCALE)."""
import math
from PIL import Image, ImageDraw
N, CW, CH = 16, 150, 270
NPCS = {
    # alto del cuerpo; columna de los pies; línea de hombros y cadera; ojos: (x0, y0, x1, y1, línea del párpado)
    'nova': dict(src='nova-technician', h=262, foot=112, chest=95, hip=170, eyes=[((114, 33, 125, 37), (115, 36, 124, 37)), ((131, 33, 139, 37), (132, 36, 138, 36))]),
    'tia': dict(src='tia-pixel', h=246, foot=128, chest=110, hip=200, eyes=[((104, 41, 117, 48), (104, 47, 117, 43)), ((126, 36, 137, 42), (127, 41, 136, 37))]),
}
def smooth(t):
    t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def blink(im, eyes):
    im = im.copy(); d = ImageDraw.Draw(im)
    for (x0, y0, x1, y1), (a, b, c, e) in eyes:
        for x in range(x0, x1 + 1):
            line = b + (e - b) * (x - a) / max(1, c - a)
            skin = im.getpixel((x, min(y1 + 3, round(line) + 4)))
            for y in range(round(line) - 5, round(line) + 2):
                if y0 <= y <= y1: im.putpixel((x, y), skin)
        d.line((a, b, c, e), fill=(48, 24, 28, 255), width=2)
    return im
for name, n in NPCS.items():
    base = Image.open(f"src/assets/{n['src']}.webp").convert('RGBA')
    base.putalpha(base.getchannel('A').point(lambda v: 255 if v > 110 else 0))
    shut, H = blink(base, n['eyes']), base.getbbox()[3]
    sheet = Image.new('RGBA', (CW * N, CH))
    for f in range(N):
        src = shut if f == 11 else base
        t = 2 * math.pi * f / N
        breath, sway = (1 - math.cos(t)) / 2, math.sin(t)
        out = Image.new('RGBA', base.size)
        for y in range(H):
            up = smooth((n['hip'] - y) / (n['hip'] - n['chest']))       # 0 en la cadera, 1 del pecho a la cabeza
            lean = smooth((H - 25 - y) / (H - 60))                        # 0 en los pies
            sy = min(H - 1, round(y + 4.5 * breath * up))
            out.paste(src.crop((0, sy, base.width, sy + 1)), (round(3.2 * sway * lean), y))
        k = n['h'] / H
        small = out.resize((round(base.width * k), round(base.height * k)), Image.LANCZOS)
        small.putalpha(small.getchannel('A').point(lambda v: 255 if v > 120 else 0))
        cell = Image.new('RGBA', (CW, CH)); cell.paste(small, (round(CW / 2 - n['foot'] * k), CH - n['h']))
        sheet.paste(cell, (f * CW, 0))
    sheet.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(f'src/assets/nullcity-{name}-idle.png', optimize=True)
