#!/usr/bin/env python3
"""Genera src/assets/nullcity-props.png: 4 cuadros de 32x32.
0 caja cerrada, 1 caja abierta con cosas, 2 caja abierta vacía, 3 terminal del café."""
from PIL import Image, ImageDraw
O=(24,15,36,255); W1=(150,98,62,255); W2=(116,72,48,255); W3=(82,50,40,255); HI=(190,134,86,255)
IN=(30,20,34,255); CY=(111,243,234,255); CM=(60,196,189,255); MG=(224,69,127,255); AM=(255,192,103,255)
P1=(91,64,112,255); P2=(58,40,74,255); PH=(131,99,152,255)
def box(d,top):
    d.rectangle((3,top,28,29),fill=O); d.rectangle((4,top+1,27,28),fill=W2)
    for y in range(top+1,28,5):
        d.line((4,y,27,y),fill=W1); d.line((4,y+4,27,y+4),fill=W3)
    d.rectangle((4,top+1,6,28),fill=W1); d.rectangle((25,top+1,27,28),fill=W3); d.line((4,top+1,4,28),fill=HI)
    d.rectangle((11,19,20,25),fill=O); d.rectangle((12,20,19,24),fill=(236,224,200,255)); d.line((13,22,18,22),fill=W3)
def frame(k):
    im=Image.new('RGBA',(32,32)); d=ImageDraw.Draw(im)
    if k<3:
        if k==0:
            box(d,11); d.rectangle((2,7,29,12),fill=O); d.rectangle((3,8,28,11),fill=W1); d.line((3,8,28,8),fill=HI); d.line((3,11,28,11),fill=W3)
        else:
            d.polygon([(3,13),(8,7),(23,7),(28,13)],fill=O); d.polygon([(6,13),(9,8),(22,8),(25,13)],fill=IN)
            if k==1:
                d.rectangle((9,6,13,12),fill=O); d.rectangle((10,7,12,12),fill=CM); d.point((10,7),fill=CY)
                d.ellipse((14,5,19,12),fill=O); d.ellipse((15,6,18,11),fill=MG); d.rectangle((20,8,22,12),fill=AM)
            box(d,13)
    else:
        d.rectangle((6,2,25,18),fill=O); d.rectangle((7,3,24,17),fill=P1); d.line((7,3,24,3),fill=PH); d.line((7,3,7,17),fill=PH)
        d.rectangle((9,5,22,14),fill=(12,30,38,255)); d.line((10,7,16,7),fill=CY); d.line((10,9,19,9),fill=CM); d.line((10,11,13,11),fill=CY); d.point((15,11),fill=AM)
        d.rectangle((12,18,19,21),fill=O); d.rectangle((13,18,18,20),fill=P2); d.polygon([(4,29),(6,21),(25,21),(27,29)],fill=O); d.polygon([(6,28),(7,22),(24,22),(25,28)],fill=P2)
        for y in (23,25): 
            for x in range(9,23,2): d.point((x,y),fill=PH)
        d.point((22,27),fill=MG)
    return im
s=Image.new('RGBA',(128,32))
for k in range(4): s.paste(frame(k),(k*32,0))
s.save('src/assets/nullcity-props.png')
