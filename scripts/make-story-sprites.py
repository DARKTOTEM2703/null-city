#!/usr/bin/env python3
"""Arte de las dos últimas paradas y del final. Un píxel del dibujo por unidad del mundo, como las puertas.
nullcity-eco.png: 4 cuadros de 56x72 — 0 y 1 espera, 2 parpadeo, 3 avisa.
nullcity-drones.png: 6 cuadros de 48x40 — sobre cerrado, carta abierta y carta en rojo, con dos posiciones de hélice.
nullcity-traces.png: 3 cuadros de 48x28 — pisadas cian, rojas y apagadas.
nullcity-sign.png: letrero de la calle, 132x40."""
from PIL import Image, ImageDraw
O=(22,12,20,255); ME=(96,84,92,255); MH=(150,136,140,255); DK=(38,32,46,255); CY=(104,214,208,255); CH=(214,255,250,255)
AM=(250,196,104,255); AH=(255,240,196,255); AD=(196,122,62,255); RE=(244,82,92,255); RD=(142,30,56,255); PA=(236,224,206,255); PD=(190,172,150,255)
TE=(44,92,104,255); TL=(70,136,144,255); TD=(28,58,72,255)

def eco(f):
    """La alarma vieja de la ciudad: dos campanas, un foco y cara de pantalla."""
    im=Image.new('RGBA',(56,72)); d=ImageDraw.Draw(im); up=1 if f==1 else 0; ring=f==3
    for x in (17,33): d.rectangle((x,62,x+5,70),fill=O); d.rectangle((x+1,62,x+4,69),fill=ME)          # patas
    for x in (14,32): d.rectangle((x,68,x+10,71),fill=O); d.rectangle((x+1,69,x+9,70),fill=MH)
    b=lambda box:tuple(v-(up if i%2 else 0) for i,v in enumerate(box))
    d.line(b((9,46,4,54)),fill=O,width=4); d.line(b((46,46,51,54)),fill=O,width=4)                       # brazos
    d.line(b((9,46,4,54)),fill=MH,width=2); d.line(b((46,46,51,54)),fill=MH,width=2)
    for x0,x1 in ((4,24),(31,51)):                                                                        # campanas
        d.pieslice(b((x0,8+(ring and x0>20)*-2,x1,30)),180,360,fill=O); d.pieslice(b((x0+1,9,x1-1,29)),180,360,fill=AD)
        d.arc(b((x0+2,10,x1-2,28)),190,300,fill=AH,width=2)
    d.rectangle(b((26,8,29,20)),fill=O); d.rectangle(b((24,4,31,10)),fill=O); d.rectangle(b((25,5,30,9)),fill=RE if ring else CY); d.point(b((26,6))[:2],fill=CH)
    d.ellipse(b((7,18,48,64)),fill=O); d.ellipse(b((8,19,47,63)),fill=TE)                                 # cuerpo
    d.arc(b((9,20,46,62)),185,275,fill=TL,width=3); d.arc(b((9,20,46,62)),10,110,fill=TD,width=3)
    d.rounded_rectangle(b((13,28,42,46)),4,fill=O); d.rounded_rectangle(b((14,29,41,45)),3,fill=DK)       # pantalla
    e=RE if ring else CY
    if f==2:
        for x in (19,32): d.line(b((x,37,x+4,37)),fill=e)
    else:
        for x in (19,32): d.rectangle(b((x,33,x+4,38)),fill=e); d.point(b((x+1,34))[:2],fill=CH)
    d.line(b((25,42,30,42)),fill=e)
    for y in (51,54,57): d.line(b((20,y,35,y)),fill=O)                                                    # bocina
    d.rectangle(b((38,50,42,52)),fill=AM)
    return im

def drone(kind,t):
    im=Image.new('RGBA',(48,40)); d=ImageDraw.Draw(im)
    for x in (7,40):
        w=6 if t else 3; d.line((x-w,3,x+w,3),fill=MH); d.rectangle((x-1,3,x+1,8),fill=O)
    d.rectangle((5,7,42,10),fill=O); d.line((6,8,41,8),fill=MH); d.rectangle((17,6,30,15),fill=O); d.rectangle((18,7,29,14),fill=ME); d.rectangle((22,9,25,12),fill=RE if kind==2 else CY)
    d.line((19,15,16,20),fill=O); d.line((28,15,31,20),fill=O)
    if kind==0:
        d.rectangle((11,19,36,36),fill=O); d.rectangle((12,20,35,35),fill=PA); d.line((12,20,23,29),fill=PD,width=2); d.line((35,20,24,29),fill=PD,width=2)
        d.ellipse((20,25,27,32),fill=O); d.ellipse((21,26,26,31),fill=CY)
    else:
        ink=RD if kind==2 else AD; d.rectangle((13,18,34,38),fill=O); d.rectangle((14,19,33,37),fill=(255,206,196,255) if kind==2 else AH)
        for i,y in enumerate((22,25,28,31,34)): d.line((17,y,(30,27,30,24,28)[i],y),fill=ink)
    return im

def trace(c,h):
    im=Image.new('RGBA',(48,28)); d=ImageDraw.Draw(im)
    for x,y in ((3,15),(23,3)):   # suela a la derecha, hueco del arco y tacón a la izquierda
        d.rounded_rectangle((x+8,y,x+20,y+8),4,fill=c); d.rectangle((x,y+2,x+5,y+7),fill=c)
        for k in (11,14,17): d.line((x+k,y+2,x+k,y+6),fill=h)
    return im

def sheet(name,frames):
    w,h=frames[0].size; s=Image.new('RGBA',(w*len(frames),h))
    for i,f in enumerate(frames): s.paste(f,(i*w,0))
    s.save(f'src/assets/nullcity-{name}.png',optimize=True)

sheet('eco',[eco(i) for i in range(4)])
sheet('drones',[drone(k,t) for t in (0,1) for k in range(3)])
sheet('traces',[trace((104,214,208,230),(214,255,250,255)),trace((244,82,92,235),(255,206,196,255)),trace((92,88,120,170),(130,124,160,200))])
s=Image.new('RGBA',(132,40)); d=ImageDraw.Draw(s)
for x in (18,112): d.rectangle((x,0,x+1,10),fill=MH)
d.rounded_rectangle((0,9,131,39),4,fill=O); d.rounded_rectangle((2,11,129,37),3,fill=(28,44,62,255)); d.rounded_rectangle((4,13,127,35),2,outline=AM)
s.save('src/assets/nullcity-sign.png',optimize=True)
