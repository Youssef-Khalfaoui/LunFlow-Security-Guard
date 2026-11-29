#!/usr/bin/env python3
"""Deterministic, editable 30-second Lunflow promo. No running database required."""
from pathlib import Path
from functools import lru_cache
import argparse
import math
import subprocess
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
W, H, S = 1920, 1080, 1.5
FPS, DURATION = 30, 30
INK, MUTED, BLUE, MINT = '#f1f5ff', '#a1adc7', '#6689ff', '#a4f1d0'
SCENES = [
    (0, 4.7, 'Your data powers your business.'),
    (4.7, 8, 'Meet Lunflow SecureData.'),
    (8, 11.5, 'Two layers. One clear view.'),
    (11.5, 16.5, 'The access your team needs.'),
    (16.5, 19, 'Encrypted in transit.'),
    (19, 23, 'Activity. With accountability.'),
    (23, 25.5, 'Built on a familiar stack.'),
    (25.5, 30, 'The right data. The right people.'),
]


def xy(v):
    return round(v*S)


@lru_cache(maxsize=60)
def font(size, bold=False):
    name = 'DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'
    return ImageFont.truetype(str(HERE/'assets'/name), xy(size))


def text(im, content, x, y, size=24, color=INK, bold=False):
    ImageDraw.Draw(im).text((xy(x), xy(y)), content, font=font(size, bold), fill=color)


def box(im, bounds, fill, outline=None, radius=18, width=1):
    ImageDraw.Draw(im).rounded_rectangle(tuple(xy(v) for v in bounds), radius=xy(radius), fill=fill, outline=outline, width=xy(width))


def line(im, points, fill, width=1):
    ImageDraw.Draw(im).line([(xy(x),xy(y)) for x,y in points], fill=fill, width=xy(width))


def ease(t):
    t = max(0, min(1, t))
    return 1 - (1-t)**3


@lru_cache(maxsize=2)
def background(light=False):
    im = Image.new('RGB', (W,H))
    # Render once: a subtle, non-banding radial blue wash.
    p = im.load()
    for y in range(H):
        for x in range(W):
            g = max(0,1-math.hypot((x-W*.78)/W,(y-H*.35)/H))**3
            p[x,y] = (int(10+12*g),int(15+20*g),int(29+51*g))
    d = ImageDraw.Draw(im)
    for x in range(0,W,xy(64)):
        d.line((x,0,x,H),fill='#192237')
    for y in range(0,H,xy(64)):
        d.line((0,y,W,y),fill='#192237')
    return im


def badge(im, label, x, y, color=MINT):
    width = ImageDraw.Draw(im).textlength(label,font=font(12,True))/S+26
    box(im,(x,y,x+width,y+30),'#182838',radius=15)
    text(im,label,x+13,y+6,12,color,True)


def shield(im,x,y,size=60):
    pts=[(x,y),(x+size*.5,y-size*.16),(x+size,y),(x+size*.92,y+size*.65),(x+size*.5,y+size),(x+size*.08,y+size*.65)]
    ImageDraw.Draw(im).polygon([(xy(a),xy(b)) for a,b in pts],fill=MINT)
    line(im,[(x+size*.28,y+size*.4),(x+size*.45,y+size*.57),(x+size*.74,y+size*.22)],'#0b2026',max(2,size*.06))


@lru_cache(maxsize=6)
def screenshot(name):
    im=Image.open(ROOT/'docs/evidence/screenshots'/name).convert('RGB')
    # Use a focused top viewport from the authentic, synthetic-data screenshots.
    return im.crop((0,0,im.width,min(im.height,810)))


def window(im,name,x,y,width,progress=1):
    src=screenshot(name)
    height=width*src.height/src.width
    box(im,(x-8,y-34,x+width+8,y+height+8),'#090e1b','#35425d',18)
    for i,c in enumerate(['#ff7f8a','#f7cb77','#91dfbb']):
        ImageDraw.Draw(im).ellipse((xy(x+9+i*15),xy(y-21),xy(x+16+i*15),xy(y-14)),fill=c)
    text(im,'LUNFLOW / SECURE WORKSPACE',x+77,y-24,9,MUTED)
    # Scale-in motion, never a simulated live backend.
    img=src.resize((xy(width),xy(height)),Image.Resampling.LANCZOS)
    im.paste(img,(xy(x),xy(y)))


def header(im,t,n):
    shield(im,46,36,21)
    text(im,'lunflow',79,29,22,INK,True)
    text(im,'SecureData',175,36,12,MUTED)
    text(im,'PRODUCT SHOWCASE   /   2026',976,39,11,MUTED)
    line(im,[(46,78),(1234,78)],'#2a344a')
    text(im,'ACADEMIC SECURITY DEMO  /  SYNTHETIC DATA',46,681,10,MUTED)
    text(im,f'{n+1:02d} / 08',1177,679,12,MUTED)
    box(im,(46,707,1234,710),'#263049',radius=1)
    box(im,(46,707,46+1188*t/DURATION,710),MINT,radius=1)


def frame(t):
    n=max(i for i,(a,b,_) in enumerate(SCENES) if t>=a)
    start,end,_=SCENES[n]
    u=t-start
    e=ease(u/.65)
    dy=28*(1-e)
    im=background().copy()
    header(im,t,n)
    if n==0:
        badge(im,'YOUR BUSINESS. YOUR DATA.',76,132+dy)
        text(im,'Not everyone',76,198+dy,72,INK,True)
        text(im,'needs everything.',76,282+dy,72,MINT,True)
        text(im,'Make access intentional.',80,397+dy,25,MUTED)
        # A card fan collapses from scattered permissions to controlled access.
        for i,(label,state,c) in enumerate([('HR records','ROLE-BASED',BLUE),('Salary data','RESTRICTED',MINT),('Audit trail','APPEND-ONLY',BLUE)]):
            x=90+i*370; y=489+22*math.sin(u*1.4+i)
            box(im,(x,y,x+340,y+119),'#172135','#354460')
            text(im,label,x+23,y+20,24,INK,True)
            text(im,state,x+24,y+69,12,c,True)
    elif n==1:
        badge(im,'MEET YOUR ACCESS-CONTROL LAYER',76,130+dy)
        text(im,'Lunflow',76,193+dy,78,INK,True)
        text(im,'SecureData.',76,286+dy,78,MINT,True)
        text(im,'Control access.',80,410+dy,25,MUTED)
        text(im,'Keep the bigger picture.',80,450+dy,25,MUTED)
        window(im,'13-admin-security-monitoring.png',690+(1-e)*150,178,775)
        badge(im,'NATIVE RBAC + API RBAC',80,554)
    elif n==2:
        text(im,'Two layers. One clear view.',76,124+dy,51,INK,True)
        text(im,'Defense in depth, from request to database.',80,202+dy,23,MUTED)
        cards=[('01','Express API','JWT + CSRF','Role & ownership checks'),('02','MongoDB native RBAC','Least-privilege users','TLS-required connections')]
        for i,(num,title,a,b) in enumerate(cards):
            x=80+i*590; yy=295+35*(1-ease((u-i*.2)/.65))
            box(im,(x,yy,x+540,yy+268),'#172135','#425273',24)
            text(im,num,x+27,yy+23,39,MINT,True)
            text(im,title,x+28,yy+90,29,INK,True)
            text(im,a,x+29,yy+153,21,MUTED)
            text(im,b,x+29,yy+191,21,MUTED)
        badge(im,'TWO INDEPENDENT ENFORCEMENT LAYERS',80,599)
    elif n==3:
        badge(im,'LEAST PRIVILEGE IN PRACTICE',76,124+dy)
        text(im,'Right role.',76,187+dy,59,INK,True)
        text(im,'Right visibility.',76,260+dy,59,MINT,True)
        text(im,'HR can work.',80,374+dy,25,INK)
        text(im,'Salaries stay private.',80,416+dy,25,MUTED)
        badge(im,'HR AGENT / SENSITIVE FIELDS OMITTED',80,520)
        window(im,'02-hr-agent-employees-masked.png',612+(1-e)*160,170,950)
        # Magnified editorial callout; underlying screenshot is the real HR-agent view.
        if u>.8:
            box(im,(654,538,1200,621),'#c2f7df',radius=15)
            text(im,'SALARY + PRIVATE DETAILS',675,553,14,'#153c34',True)
            text(im,'Filtered on the server.',675,578,24,'#102d28',True)
    elif n==4:
        badge(im,'TRANSPORT SECURITY',76,130+dy)
        text(im,'Encrypted',76,205+dy,76,INK,True)
        text(im,'in transit.',76,295+dy,76,MINT,True)
        text(im,'TLS-required MongoDB connections.',80,417+dy,25,MUTED)
        # A moving packet diagram communicates TLS without claiming at-rest encryption.
        for i,label in enumerate(['API','TLS','DATABASE']):
            x=83+i*398
            box(im,(x,522,x+290,608),'#19283c','#405879',20)
            text(im,label,x+27,548,23,MINT if i==1 else INK,True)
            if i<2:
                line(im,[(x+300,565),(x+388,565)],BLUE,3)
                xx=x+300+88*((u*.8)%1)
                ImageDraw.Draw(im).ellipse((xy(xx-5),xy(560),xy(xx+5),xy(570)),fill=MINT)
        shield(im,1045,251,100)
    elif n==5:
        text(im,'Leave an audit trail.',76,124+dy,53,INK,True)
        text(im,'Append-only logging. Clearer accountability.',80,204+dy,23,MUTED)
        window(im,'13-admin-security-monitoring.png',80,304+22*(1-e),902)
        box(im,(1010,310,1205,562),'#c2f7df',radius=22)
        shield(im,1072,343,60)
        text(im,'TRACE',1037,443,26,'#173a33',True)
        text(im,'ACTIVITY',1037,483,23,'#173a33',True)
    elif n==6:
        badge(im,'FAMILIAR TOOLS. LAYERED CONTROLS.',76,135+dy)
        text(im,'Built for clarity.',76,207+dy,68,INK,True)
        for i,(a,b) in enumerate([('React','INTERFACE'),('Express','API'),('MongoDB','DATABASE')]):
            x=80+i*398
            yy=370+36*(1-ease((u-i*.14)/.5))
            box(im,(x,yy,x+360,yy+186),'#19243a','#425273',24)
            text(im,a,x+28,yy+37,37,MINT,True)
            text(im,b,x+30,yy+115,13,MUTED,True)
    else:
        shield(im,81,148+dy,53)
        text(im,'Lunflow SecureData',155,148+dy,43,INK,True)
        text(im,'The right data.',76,265+dy,71,INK,True)
        text(im,'The right people.',76,350+dy,71,MINT,True)
        box(im,(80,485,437,548),MINT,radius=32)
        text(im,'Explore on GitHub  >',105,502,23,'#112c29',True)
        text(im,'github.com/Youssef-Khalfaoui/',82,575,21,MUTED)
        text(im,'LunFlow-Security-Guard',82,609,21,INK,True)
        text(im,'BY YOUSSEF KHALFAOUI',920,623,12,MUTED)
    # Brief dip between chapters, plus clean beginning/end fades.
    fade=min(1,t/.3,(DURATION-t)/.35)
    if n>0:
        fade=min(fade,.35+.65*min(1,u/.16))
    if fade<1:
        im=Image.blend(Image.new('RGB',(W,H),'#0a0f1d'),im,max(0,fade))
    return im


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--still',type=float,help='Export one frame at this timestamp.')
    parser.add_argument('--output',type=Path,default=HERE/'lunflow-securedata-promo.mp4')
    args=parser.parse_args()
    args.output.parent.mkdir(parents=True,exist_ok=True)
    if args.still is not None:
        out=args.output.with_suffix('.png')
        frame(max(0,min(29.99,args.still))).save(out)
        print(out)
        return
    ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
    cmd=[ffmpeg,'-y','-loglevel','warning','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
         '-i',str(HERE/'assets/voiceover.mp3'),'-filter_complex','[1:a]atempo=1.17,apad,atrim=duration=30,afade=t=out:st=29.5:d=0.5[a]',
         '-map','0:v','-map','[a]','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-ar','48000','-b:a','160k','-t','30','-movflags','+faststart',str(args.output)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        for i in range(FPS*DURATION):
            proc.stdin.write(frame(i/FPS).tobytes())
            if i%90==0:
                print(f'Rendering {i//FPS:02d}/30 seconds',flush=True)
    finally:
        proc.stdin.close()
    if proc.wait():
        raise SystemExit('FFmpeg render failed')
    frame(27).save(args.output.parent/'poster.jpg',quality=93)
    print(f'Exported {args.output}',flush=True)


if __name__=='__main__':
    main()
