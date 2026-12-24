#!/usr/bin/env python3
"""Puertas de «La sesión abierta», un píxel del dibujo por unidad del mundo, con la madera y la luz de los fondos.
nullcity-doors.png: 3 cuadros de 48x76 — 0 cerrada, 1 abierta (luz ámbar), 2 abierta por el intruso (luz roja)."""
from PIL import Image, ImageDraw
O=(22,12,20,255); W=[(62,32,28,255),(88,46,32,255),(114,62,40,255),(142,82,50,255),(178,110,64,255)]
ME=(96,84,92,255); MH=(150,136,140,255); DK=(38,32,46,255); CY=(104,214,208,255)
def frame(light):
    im=Image.new('RGBA',(48,76)); d=ImageDraw.Draw(im)
    # Umbral metálico apoyado en el piso: el proyector de Bit.
    d.rectangle((3,70,44,75),fill=O); d.rectangle((4,71,43,74),fill=ME); d.line((4,71,43,71),fill=MH)
    for x in (8,38): d.rectangle((x,72,x+1,73),fill=CY)
    # Marco
    d.rectangle((6,3,41,70),fill=O); d.rectangle((7,4,40,69),fill=W[2]); d.line((7,4,40,4),fill=W[4]); d.line((7,4,7,69),fill=W[3]); d.line((40,5,40,69),fill=W[0])
    d.rectangle((11,8,36,70),fill=O)
    def leaf(x0,x1,skew):
        # Hoja: al abrirse se ve más angosta y su canto exterior baja hacia quien mira.
        pts=[(x0,9),(x1,9+skew),(x1,69+(0 if skew==0 else 1)),(x0,69)]
        d.polygon(pts,fill=W[1],outline=O)
        for k,(a,b) in enumerate(((15,36),(42,63))):
            d.rectangle((x0+3,a+skew//2,x1-3,b),fill=W[0]); d.line((x0+3,a+skew//2,x1-3,a+skew//2),fill=O); d.line((x0+3,b,x1-3,b),fill=W[3])
        d.line((x0+1,10,x0+1,68),fill=W[3])
    if light is None:
        leaf(12,35,0); d.rectangle((30,38,32,41),fill=MH); d.point((30,38),fill=(220,210,210,255))
        d.rectangle((21,28,26,32),fill=ME); d.arc((21,23,26,30),180,360,fill=MH)      # candado
        px=im.load()
        for y in range(76):
            for x in range(48):
                r,g,b,a=px[x,y]
                if a: px[x,y]=(int(r*.62),int(g*.62),int(b*.78),a)
    else:
        hi,mid,lo=light
        d.rectangle((12,9,35,69),fill=mid)
        for y in range(9,70):
            for x in range(12,36):
                r=((x-28)/9)**2+((y-52)/44)**2+(.12 if (x+y)%2 else 0)   # luz que baja, con tramado en las orillas
                c=hi if r<.55 else mid if r<1.25 else lo
                im.putpixel((x,y),c)
        leaf(12,20,4); d.rectangle((17,40,18,43),fill=MH)
        for x in range(12,40): d.point((x,72),fill=mid)
    return im
s=Image.new('RGBA',(144,76))
for k,l in enumerate((None,((255,240,196,255),(250,196,104,255),(196,122,62,255)),((255,206,196,255),(244,82,92,255),(142,30,56,255)))): s.paste(frame(l),(k*48,0))
s.save('src/assets/nullcity-doors.png')
