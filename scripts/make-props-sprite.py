#!/usr/bin/env python3
"""Genera la utilería con la paleta de madera y luz cálida de los fondos, un píxel del dibujo por unidad del mundo.
nullcity-props.png: 5 cuadros de 48x48 — 0 caja cerrada, 1 abierta con cosas, 2 abierta vacía, 3 pantalla del café, 4 radio de Nova.
nullcity-tarp.png: lona de entrega sobre la que Tía Pixel dejó las cajas."""
import random
from PIL import Image, ImageDraw
O=(22,12,20,255); W=[(62,32,28,255),(88,46,32,255),(114,62,40,255),(142,82,50,255),(178,110,64,255)]
IN=(20,12,18,255); CY=(104,214,208,255); CM=(48,140,142,255); MG=(178,58,104,255); AM=(232,160,84,255); PA=(206,184,150,255); ME=(96,84,92,255); MH=(150,136,140,255)
def plank(d,x0,y0,x1,y1,seed):
    r=random.Random(seed)
    for y in range(y0,y1+1):
        k=(y-y0)%7
        for x in range(x0,x1+1):
            c=3 if k==0 else 0 if k==6 else 2 if k<4 else 1
            if 0<k<6 and r.random()<.13: c=max(0,c-1)
            if x>x1-5: c=max(0,c-1)
            d.point((x,y),fill=W[c])
def box(d,top,seed):
    d.rectangle((3,top,44,46),fill=O); plank(d,4,top+1,43,45,seed)
    for x in (4,39): d.rectangle((x,top+1,x+4,45),fill=W[3 if x==4 else 1]); d.line((x,top+1,x,45),fill=W[4 if x==4 else 2]); d.line((x+4,top+1,x+4,45),fill=W[0])
    for x in (6,41):
        for y in (top+4,42): d.point((x,y),fill=MH)
    d.rectangle((16,top+9,31,top+19),fill=O); d.rectangle((17,top+10,30,top+18),fill=PA); d.line((19,top+13,28,top+13),fill=W[1]); d.line((19,top+15,25,top+15),fill=W[2])
    d.line((4,45,43,45),fill=W[0])
def frame(k):
    im=Image.new('RGBA',(48,48)); d=ImageDraw.Draw(im)
    if k==0:
        box(d,16,1); d.polygon([(2,17),(6,9),(41,9),(45,17)],fill=O)
        d.polygon([(4,16),(7,10),(40,10),(43,16)],fill=W[3]); d.line((7,10,40,10),fill=W[4]); d.line((5,13,42,13),fill=W[1]); d.line((3,16,44,16),fill=W[0]); d.rectangle((21,9,26,18),fill=ME); d.line((21,9,21,18),fill=MH)
    elif k<3:
        d.polygon([(2,18),(6,9),(41,9),(45,18)],fill=O); d.polygon([(5,18),(8,11),(39,11),(42,18)],fill=IN); d.line((7,10,40,10),fill=W[3])
        if k==1:
            d.rectangle((10,5,16,18),fill=O); d.rectangle((11,6,15,18),fill=CM); d.line((11,6,11,17),fill=CY); d.line((12,9,15,9),fill=CY)
            d.ellipse((18,5,28,16),fill=O); d.ellipse((19,6,27,15),fill=MG); d.ellipse((21,8,25,13),fill=O); d.point((20,8),fill=(228,120,158,255))
            d.rectangle((30,7,37,18),fill=O); d.rectangle((31,8,36,18),fill=AM); d.line((31,8,31,17),fill=(250,204,140,255)); d.line((33,11,35,11),fill=W[1])
        box(d,18,1)
    elif k==3:
        d.rounded_rectangle((6,6,41,36),3,fill=O); d.rounded_rectangle((7,7,40,35),3,fill=W[1]); d.line((9,7,38,7),fill=W[4]); d.line((7,9,7,33),fill=W[3]); d.line((40,9,40,33),fill=W[0])
        d.rounded_rectangle((10,10,33,31),2,fill=O); d.rounded_rectangle((11,11,32,30),2,fill=(10,34,38,255))
        for y,w,c in ((14,10,CY),(17,15,CM),(20,7,CY),(23,12,CM)): d.line((13,y,13+w,y),fill=c)
        d.rectangle((13,26,15,28),fill=AM); d.line((12,12,17,12),fill=(40,88,90,255))
        for y in (13,18): d.ellipse((35,y,38,y+3),fill=AM)
        for y in (25,27,29): d.line((35,y,38,y),fill=O)
        d.polygon([(5,46),(8,37),(39,37),(42,46)],fill=O); d.polygon([(7,45),(9,38),(38,38),(40,45)],fill=W[1]); d.line((9,38,38,38),fill=W[3])
        for y in (40,42): 
            for x in range(11+(y//2)%2,36,3): d.rectangle((x,y,x+1,y),fill=PA)
        d.rectangle((17,44,30,44),fill=PA)
    else:
        d.line((38,18,42,2),fill=O,width=3); d.line((38,18,42,2),fill=MH); d.point((42,2),fill=MG)
        d.arc((12,8,32,24),180,360,fill=O,width=3); d.arc((13,9,31,23),180,360,fill=ME)
        d.rounded_rectangle((4,16,43,46),2,fill=O); d.rounded_rectangle((5,17,42,45),2,fill=(62,68,66,255)); d.line((6,17,41,17),fill=(112,120,112,255)); d.line((5,19,5,43),fill=(92,100,94,255)); d.rectangle((6,42,41,44),fill=(42,46,48,255))
        d.ellipse((8,21,24,38),fill=O); d.ellipse((9,22,23,37),fill=(46,42,50,255))
        for y in range(24,37,3): d.line((12,y,20,y),fill=ME)
        d.rectangle((27,21,39,27),fill=O); d.rectangle((28,22,38,26),fill=(12,40,42,255)); d.line((29,24,34,24),fill=CY); d.line((36,22,36,26),fill=MG)
        for x,c in ((28,AM),(35,ME)): d.ellipse((x,31,x+4,35),fill=O); d.ellipse((x+1,32,x+3,34),fill=c)
        d.line((28,39,38,39),fill=ME)
    return im
s=Image.new('RGBA',(240,48))
for k in range(5): s.paste(frame(k),(k*48,0))
s.save('src/assets/nullcity-props.png')

TW,TH=330,126; t=Image.new('RGBA',(TW,TH)); d=ImageDraw.Draw(t); r=random.Random(4); B=[(48,33,38),(76,56,54),(88,66,61),(112,86,74)]
for y in range(TH):
    a=round(5+2*((y*7//11)%3==0)+(TH-y)*.06); b=TW-1-round(5+2*((y*5//9)%3==1)+(TH-y)*.06)
    for x in range(a,b+1):
        c=1 if r.random()<.84 else 2
        if (x-a)%82 in (0,1): c=3 if (x-a)%82==0 else 0      # dobleces
        if y in (62,63): c=3 if y==62 else 0
        if x in (a,b) or y in (0,TH-1): c=0
        elif y==1 or x==a+1: c=3
        t.putpixel((x,y),(*B[c],235))
for x,y in ((14,6),(TW-15,6),(9,TH-8),(TW-10,TH-8)): d.ellipse((x-3,y-3,x+3,y+3),fill=(150,112,70,255)); d.ellipse((x-1,y-1,x+1,y+1),fill=O)
t.save('src/assets/nullcity-tarp.png')
