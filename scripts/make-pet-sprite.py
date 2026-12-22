#!/usr/bin/env python3
"""Genera src/assets/nullcity-pet.png: gato-robot en pixel art, 8 cuadros de 32x32 (2 estilos x 4 poses).
Fila 0 = cian, fila 1 = rosa. Cuadros: 0 ojos abiertos, 1 cola alterna, 2 parpadeo, 3 feliz (^ ^)."""
from PIL import Image, ImageDraw
import sys

W = 32
OUT = (24, 15, 36, 255)
STYLES = {
    'cyan': dict(glow=(111, 243, 234, 255), core=(220, 255, 252, 255), mid=(60, 196, 189, 255)),
    'rose': dict(glow=(255, 127, 176, 255), core=(255, 226, 238, 255), mid=(224, 69, 127, 255)),
}
BODY_D = (58, 40, 74, 255)
BODY = (91, 64, 112, 255)
BODY_L = (131, 99, 152, 255)
BODY_H = (170, 138, 190, 255)
VISOR = (20, 16, 32, 255)
VISOR_L = (36, 30, 54, 255)
AMBER = (255, 192, 103, 255)
AMBER_D = (214, 132, 58, 255)


def mask_from(draw_fn):
    im = Image.new('L', (W, W), 0)
    draw_fn(ImageDraw.Draw(im))
    return im


def frame(style, pose):
    s = STYLES[style]
    # --- máscaras de forma ---
    tail_up = pose == 1

    def tail(d):
        pts = [(21, 27), (26, 26), (28, 22), (27, 18)] if not tail_up else [(21, 27), (26, 27), (29, 25), (30, 21)]
        d.line(pts, fill=255, width=3)

    def body(d):
        d.ellipse((9, 17, 23, 30), fill=255)
        d.ellipse((9, 26, 15, 31), fill=255)
        d.ellipse((17, 26, 23, 31), fill=255)

    def head(d):
        d.ellipse((4, 6, 27, 23), fill=255)
        d.polygon([(5, 11), (6, 1), (13, 6)], fill=255)
        d.polygon([(26, 11), (25, 1), (18, 6)], fill=255)

    m_tail, m_body, m_head = mask_from(tail), mask_from(body), mask_from(head)
    full = Image.new('L', (W, W), 0)
    for m in (m_tail, m_body, m_head):
        full.paste(255, mask=m)

    img = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    px = img.load()
    fp, tp, bp, hp = full.load(), m_tail.load(), m_body.load(), m_head.load()

    def inside(p, x, y):
        return 0 <= x < W and 0 <= y < W and p[x, y] > 0

    # contorno
    for y in range(W):
        for x in range(W):
            if not inside(fp, x, y) and any(inside(fp, x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = OUT
    # relleno con luz desde arriba-izquierda
    for y in range(W):
        for x in range(W):
            if not inside(fp, x, y):
                continue
            c = BODY
            up_left = not inside(fp, x - 1, y) or not inside(fp, x, y - 1) or not inside(fp, x - 1, y - 1)
            down_right = not inside(fp, x + 1, y) or not inside(fp, x, y + 1)
            if up_left:
                c = BODY_L
            elif down_right:
                c = BODY_D
            elif y > 20 and inside(bp, x, y) and not inside(hp, x, y):
                c = BODY_D if y > 27 else BODY
            if inside(tp, x, y) and not inside(bp, x, y) and not inside(hp, x, y):
                c = BODY_D if (x + y) % 5 == 0 else BODY  # anillos de la cola
            px[x, y] = c
    # brillo superior de la cabeza
    for x in range(10, 22):
        if inside(hp, x, 7):
            px[x, 7] = BODY_H if 11 <= x <= 14 else BODY_L
    # orejas: interior con brillo
    for pts in ([(6, 4), (7, 8), (10, 7)], [(25, 4), (24, 8), (21, 7)]):
        ImageDraw.Draw(img).polygon(pts, fill=s['mid'])
    px[7, 6] = s['glow']
    px[24, 6] = s['glow']
    # visor
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((7, 10, 24, 20), radius=3, fill=VISOR)
    d.line([(9, 11), (22, 11)], fill=VISOR_L)
    # ojos
    g, core, mid = s['glow'], s['core'], s['mid']
    if pose == 2:  # parpadeo
        d.line([(10, 14), (13, 14)], fill=g)
        d.line([(18, 14), (21, 14)], fill=g)
    elif pose == 3:  # feliz ^ ^
        for ox in (10, 18):  # ojos felices en arco
            for ax, ay in ((0, 16), (0, 15), (1, 14), (2, 14), (3, 15), (3, 16)):
                px[ox + ax, ay] = g
    else:
        for ox in (10, 18):
            d.rectangle((ox, 12, ox + 3, 16), fill=g)
            d.rectangle((ox + 1, 13, ox + 2, 14), fill=core)
            for cx, cy in ((ox, 12), (ox + 3, 12), (ox, 16), (ox + 3, 16)):
                px[cx, cy] = VISOR
            px[ox + 1, 16] = mid; px[ox + 2, 16] = mid
    # boquita
    px[15, 18] = g; px[16, 18] = g
    px[14, 18] = mid; px[17, 18] = mid
    # mejillas (leds)
    px[6, 17] = mid; px[25, 17] = mid
    # collar + cascabel
    d.line([(10, 23), (21, 23)], fill=OUT)
    d.line([(11, 22), (20, 22)], fill=s['mid'])
    d.rectangle((15, 24, 17, 26), fill=AMBER)
    px[15, 24] = (255, 232, 170, 255)
    px[17, 26] = AMBER_D
    px[16, 27] = OUT
    # punta de la cola con luz
    tip = (27, 17) if not tail_up else (30, 20)
    for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)):
        x, y = tip[0] + dx, tip[1] + dy
        if 0 <= x < W and 0 <= y < W:
            px[x, y] = g if (dx, dy) != (0, 0) else core
    # patitas: separación
    px[16, 29] = OUT; px[16, 30] = OUT
    return img


def main(out):
    sheet = Image.new('RGBA', (W * 4, W * 2), (0, 0, 0, 0))
    for r, style in enumerate(('cyan', 'rose')):
        for pose in range(4):
            sheet.paste(frame(style, pose), (pose * W, r * W))
    sheet.save(out)
    print('ok', out, sheet.size)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'src/assets/nullcity-pet.png')
