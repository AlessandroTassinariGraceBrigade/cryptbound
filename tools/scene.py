"""Paint a layered pixel landscape and card backdrops for Cryptbound."""
from PIL import Image, ImageDraw, ImageChops, ImageFilter
import math,random
from functools import lru_cache
from pathlib import Path
out=Path('art/')
R=random.randint
pick=random.choice
random.seed(90)
@lru_cache(None)
def c(s):
    if type(s)==str:return tuple(bytes.fromhex(s))
    return s
def mix(u,v,t):
    t=min(1,max(0,t))
    return tuple(int(a*(1-t)+b*t) for a,b in zip(c(u),c(v)))
def line(cl,*v,w=1):d.line(v,c(cl),width=w)
def p(cl,*v):d.polygon(v,c(cl))
def r(cl,*v):d.rectangle(v,c(cl))
def e(cl,*v):d.ellipse(v,c(cl))
def dot(cl,x,y):d.point((x,y),c(cl))
def bg(w,h):
    global im,d,W,H
    W,H=w,h
    im=Image.new('RGB',(w,h))
    d=ImageDraw.Draw(im)
def gradient(stops):
    for (a,clr),(b,next) in zip(stops,stops[1:]):
        for i in range(a,b):line(mix(clr,next,(i-a)/(b-a)),0,i,W,i)
def glow(x,y,w,h,tint,strength=1):
    for i in range(max(0,x-w),min(W,x+w)):
        for j in range(max(0,y-h),min(H,y+h)):
            a=max(0,1-math.hypot((x-i)/w,(y-j)/h))**2.5
            px=im.getpixel((i,j))
            dot(tuple(min(255,int(o+u*a*strength)) for o,u in zip(px,c(tint))),i,j)
def stars(count,top,bottom,pal):
    for i in range(count):
        x,y=R(0,W-1),R(top,bottom)
        a=pick(pal)
        dot(a,x,y)
        if R(1,10)==4:
            line(a,x-1,y,x+1,y)
            line(a,x,y-1,x,y+1)
            dot('ffe6df',x,y)
def clouds(num,y1,y2,clr,alpha):
    for j in range(num):
        x,y=R(-50,W+10),R(y1,y2)
        a=mix(im.getpixel((min(W-1,max(0,x)),y)),clr,alpha)
        h=R(2,8)
        for i in range(R(2,7)):
            w=R(4,19)
            u=R(1,h)
            e(a,x-w,y-u,x+w,y+u)
            x+=w
        line(a,x-20,y+h,x+34,y+h)
        if R(0,1):line(a,x+5,y+h+2,x+19,y+h+2)
def hills(y,height,cl,step,noise):
    v=R(0,height)
    for x in range(-step,W,step):
        u=R(0,height)
        s=0
        for dx in range(step):
            s=max(-noise,min(noise,s+R(-2,2)))
            t=y+int((u-v)*dx/step)+v+s
            line(cl,x+dx,t,x+dx,H)
        v=u
def pine(x,y,h,cl):
    line(cl,x,y-h,x,y)
    for i in range(1,h,h//10+1):
        a=y-h+i
        w=i//5+R(0,1)
        p(cl,x,a-h//6,x-w,a,x+w,a)
        line(cl,x-w,a+1,x,a-h//10,x+w,a+R(0,2))
def castle(x,y,s,cl):
    def tower(dx,dy,n,roof):
        u=x+int(dx*s)
        a=y+int(dy*s)
        w=int(n*s)
        h=int(roof*s)
        r(cl,u-w,a,u+w,245)
        if h:
            p(cl,u-w-2,a,u,a-h,u+w+2,a)
            r(cl,u-w-1,a+2,u+w+1,a+3)
            line(cl,u,a-h-7,u,a-h)
            if roof>19:
                p(cl,u,a-h-6,u+6,a-h-4,u,a-h-3)
        else:
            for i in range(-w,w+1,4):r(cl,u+i,a-3,u+i+1,a)
        for j in range(a+7,min(a+52,215),8):
            for i in range(u-w+2,u+w,4):
                if R(0,5)==0:
                    line(pick(['cf6f69','ffaf64','74416b']),i,j,i,j+2)
    for a in [(-32,50,5,16),(-20,25,4,16),(-11,44,10,0),(0,0,6,25),(11,18,5,21),(20,38,5,13),(29,38,3,11),(3,39,9,0),(41,57,4,15)]:
        tower(*a)
def scene():
    bg(640,360)
    gradient([(0,'0b0b20'),(42,'1a1637'),(85,'342058'),(129,'774382'),(161,'b0688e'),(219,'65508f'),(360,'141329')])
    glow(217,37,194,88,'49266e')
    glow(483,140,130,104,'a84c5c')
    stars(470,0,126,['c0a3ef','605d99','524378','ebaecf','77659b'])
    # waxing moon
    glow(217,29,60,45,'785e89')
    before=im.copy()
    e('ffd6b5',205,17,229,41)
    e('fff6ca',206,18,229,40)
    mask=Image.new('L',im.size)
    ImageDraw.Draw(mask).ellipse((212,13,233,35),255)
    im.paste(before,(0,0),mask)
    clouds(42,50,116,'9971af',.24)
    clouds(42,99,160,'efa0ae',.24)
    for i in range(25):
        x,y=R(0,639),R(66,148)
        line('2a1c4a',x-3,y-1,x-1,y,x,y+1,x+1,y-1,x+3,y-2)
    hills(118,53,'593772',36,4)
    for a in [(171,117,.66),(356,115,.6),(441,105,.65)]:
        castle(*a,'493069')
    hills(142,46,'452c62',32,6)
    clouds(40,154,177,'be70ac',.26)
    castle(496,72,1,'291f50')
    castle(95,124,.83,'332356')
    hills(168,42,'322156',35,6)
    for i in range(94):
        x=R(0,640)
        pine(x,218,R(18,50),'312254')
    for y in range(156,228):
        for x in range(640):
            dot(mix(im.getpixel((x,y)),'775090',(y-156)/130),x,y)
    for i in range(85):
        x=R(0,640)
        pine(x,251,R(35,90),'211943')
    for i in range(61):
        x=R(0,640)
        pine(x,269,R(32,85),'15132f')
    # floor
    r('100e21',0,251,640,360)
    y=251
    for i in range(12):
        h=2+i*2
        w=34+i*10
        x=-R(0,w+10)
        while x<640:
            t=R(w//2,w*4//3)
            v=int((x-320)*h/139)
            cl=mix(pick(['272037','241f39','1c1931','211c34','161429']),'0e0b1c',min(1,(y-245)/125))
            p(cl,x,y,x+t-2,y,x+t+v-2,y+h-2,x+v,y+h-2)
            line(mix(cl,'856690',max(0,(324-y)/240)),x+3,y,x+t-5,y)
            for _ in range(5):
                u=R(x,x+t-5)
                j=R(y,y+h-2)
                line(mix(cl,'090815',.28),u,j,u+R(1,7),j)
            x+=t
        y+=h
    # foreground pillars and voussoirs
    def brick(x,y,w,h,base):
        cl=mix(base,'0d0a20',R(0,40)/100)
        r('09071b',x,y,x+w-1,y+h-1)
        r(cl,x+1,y+1,x+w-2,y+h-2)
        edge=mix(cl,'605683',.3)
        line(edge,x+1,y+2,x+w-3,y+2,x+w-3,y+h-3)
        line(mix(cl,'130e27',.8),x+2,y+h-3,x+w-4,y+h-3)
        for j in range(w//2):
            a=R(x+1,x+w-4)
            b=R(y+2,y+h-2)
            line(mix(cl,'15102b' if j%3 else '695081',.21),a,b,a+R(0,2),b)
        if R(0,4)==0:
            b=R(x+4,x+w-5)
            line('110e23',b,y,b-4,y+4,b-2,y+5,b-3,y+7)
    for j in range(23):
        for i in range(-1,2):brick(32*i+(j%2)*16-14,12*j,32,12,'231d39')
    for j in range(13):
        y=j*17+44
        brick(17,y,14,17,'25203c')
        brick(31,y,21,17,'33294b')
        brick(52,y,9,17,'251f3d')
    for x,y,w,h in [(11,227,54,10),(8,236,60,17),(3,251,72,14),(-2,264,83,12),(7,60,64,10),(12,68,54,12)]:
        brick(x,y,w,h,'2c2542')
    for i in range(3):
        for j in range(9):
            a=j*math.pi/21
            b=(j+1)*math.pi/21
            u=88+i*18
            def q(a,s):
                return (153-int(s*math.cos(a)),109-int(s*math.sin(a)))
            pts=[q(a,u),q(a,u+18),q(b,u+18),q(b,u)]
            d.polygon(pts,pick(['#141328','#211938','#241e39','#1c1932']),'#0c0b1f')
            line('443258',*q(a,u+1),*q(b,u+1))
    # The stone arch continues beyond the top of the scene
    p('121023',94,0,168,0,156,3,150,3,150,6,144,6,144,9,136,9,136,13,131,13,131,17,125,17,125,25,109,33)
    line('332342',111,32,125,24,125,17,131,17,131,13,136,13,136,10,144,10)
    line('211930',112,4,121,2,127,11,112,14,106,5)
    # chains
    def chain(x,y,v,n):
        for i in range(n):
            u=x+int(v*i)
            a=y+i*5
            if i%2==0:
                e('0a081a',u-2,a,u+2,a+7)
                r('392747',u-1,a+1,u+1,a+5)
                r('130e26',u,a+1,u,a+5)
            else:line('0c091d',u-1,a-1,u+int(v),a+6,w=2)
    chain(70,-7,0,22)
    chain(92,0,0,12)
    chain(54,0,-1.7,23)
    # ivy
    for _ in range(85):
        x=R(0,120)
        y=int(105-math.sqrt(max(0,90**2-(153-x)**2))) if x>64 else R(43,83)
        if x>70:y-=12
        if R(0,1)==1 and x<65:y=R(198,281)
        for j in range(R(2,10)):
            x+=R(-2,2)
            y+=R(1,3)
            u=R(-3,3)
            cl=pick(['100e20','171532','282043','121226','271d40'])
            p(cl,x-1,y-2,x+u,y-2,x+u,y+2,x,y+4)
    # repeat arch at right
    im.paste(im.crop((0,0,122,360)).transpose(Image.Transpose.FLIP_LEFT_RIGHT),(518,0),
        mask_right())
    for x in [40,599]:
        # torch on stone
        glow(x,143,58,79,'a53621')
        glow(x,136,35,39,'ff6f1c')
        r('130d20',x-5,152,x+5,178)
        r('663339',x-4,153,x+4,174)
        r('2e1b31',x-2,153,x+3,178)
        lcol='b45833'
        line(lcol,x,173,x,146,w=3)
        p('100a1d',x-11,145,x+11,145,x+7,155,x,159,x-8,155)
        r('703035',x-10,146,x+10,149)
        r('ed7737',x-10,146,x+10,146)
        for j in [-7,-2,3,7]:
            line('8d4130',x+j,151,x+j//2,155,w=2)
        r('150b1b',x-4,168,x+4,170)
        r('ca5c36',x-4,168,x+4,168)
        for _ in range(14):dot(pick(['ff9144','aa3332','ffbd59']),R(x-13,x+13),R(100,134))
    for j in range(240):
        x=pick([R(0,84),R(556,640)])
        y=R(264,296)
        p('0d0c20',x,y,x+R(-3,3),y-R(3,10),x+2,y)
    im.save(out/'dungeon.png')
def mask_right():
    m=Image.new('L',(122,360))
    md=ImageDraw.Draw(m)
    md.polygon([(0,0),(122,0),(122,262),(115,299),(37,299),(42,246),(49,204),(56,202),(55,107),(40,109),(44,75),(27,51),(0,32)],255)
    return m
def fire():
    bg(24,28)
    for i in range(3):
        t=i
        im.paste((0,0,0),(0,0,24,28))
        p('e22917',6,27,2,22,4,16,6,19,6,11,12,4,11+t,0,16,8+t,15,14,20,9+t,19,16,22,21,18,27)
        p('ff6917',6,27,3,21,6,22,9,12+t,13,6,15,17,19,14+t,20,22,18,26)
        p('ffbb22',7,27,6,21,10,18,12,11+t,14,17,14,21,18,18,18,24,16,27)
        p('fff8a0',9,27,9,22,13,18+t,14,22,16,25,15,27)
        im.save(out/f'fire{i}.png',transparency=(0,0,0))
scene()
fire()
# Each illustrated card is set in a stepped, bevelled enamel frame.
def frame(kind,palette):
    lo,md,hi,lt,white=palette.split()
    bg(96,136)
    gradient([(0,lo),(36,mix(lo,md,.6)),(78,mix(md,hi,.57)),(105,lo),(136,lo)])
    glow(48,57,38,38,mix('000000',lt,.42))
    if kind=='monster' or kind=='curse':
        hills(65,13,mix(md,hi,.37),15,3)
        for i in range(26):
            x=R(0,95)
            pine(x,92,R(15,35)+max(0,17-min(x,95-x)),md)
        for i in range(16):
            x=R(0,95)
            pine(x,95,R(10,21)+max(0,28-min(x,95-x)),mix(lo,md,.4))
    else:
        for i in range(14):
            a=math.pi*2*i/14
            u,v=int(60*math.cos(a)),int(60*math.sin(a))
            t,s=int(65*math.cos(a+.13)),int(65*math.sin(a+.13))
            mask=Image.new('L',im.size)
            ImageDraw.Draw(mask).polygon((48,52,48+u,52+v,48+t,52+s),14)
            im.paste(c(hi),(0,0,W,H),mask)
        hills(75,12,md,20,2)
        hills(80,10,mix(lo,md,.5),13,2)
    stars(51,26,85,[hi,lt,mix(md,hi,.8)])
    for i in range(46):
        x,y=R(6,89),R(84,98)
        line(mix(lo,hi,R(1,4)/10),x,y,x+R(1,6),y)
    e(mix(lo,'04020d',.56),20,85,76,91)
    for y in range(85,101):
        for x in range(W):dot(mix(im.getpixel((x,y)),lo,(y-85)/14),x,y)
    for y in range(99,136):
        line(mix(lo,md,.42-(y-99)/124),0,y,95,y)
    # ornament between image & name
    for x in range(9,43):
        dot(mix(md,lt,(x-8)/42),x,96)
        dot(mix(md,lt,(x-8)/42),95-x,96)
    for x in [41,54]:
        r(hi,x,96,x+1,97)
    p(hi,44,96,47,93,51,96,48,99)
    p(lt,45,96,47,94,50,96)
    r(white,47,95,48,96)
    # outline
    def border(a,col):
        w,h=W-1-a,H-1-a
        u=a+max(2,6-a)
        v=95-u
        t=135-u
        pts=[(u,a),(v,a),(v,a+2),(w-2,a+2),(w-2,u),(w,u),(w,t),(w-2,t),(w-2,h-2),(v,h-2),(v,h),(u,h),(u,h-2),(a+2,h-2),(a+2,t),(a,t),(a,u),(a+2,u),(a+2,a+2),(u,a+2)]
        d.line(pts+[pts[0]],c(col))
        return pts
    border(5,mix(lo,lt,.36))
    border(4,lo)
    border(3,md)
    border(2,hi)
    border(1,lt)
    pts=border(0,'0b0818')
    mask=Image.new('L',im.size)
    ImageDraw.Draw(mask).polygon(pts,255)
    for i in [1,2]:
        line(hi,i,76,i,127)
        line(hi,95-i,76,95-i,127)
        line(mix(hi,lo,.34),7,135-i,88,135-i)
    for x,dx in [(0,1),(95,-1)]:
        for y,dy in [(0,1),(135,-1)]:
            def at(u,v):return x+dx*u,y+dy*v
            line(lt,*at(1,18),*at(1,5),*at(3,5),*at(3,3),*at(5,3),*at(5,1),*at(16,1))
            p(hi,*at(5,5),*at(14,5),*at(10,6),*at(6,10),*at(5,15))
            line(lt,*at(6,10),*at(10,6))
            line(white,*at(3,5),*at(5,3))
            dot(white,*at(6,6))
            dot(lt,*at(7,7))
            dot(lt,*at(5,17))
            dot(lt,*at(17,5))
    im.putalpha(mask)
    im.save(out/f'frame-{kind}.png')
frame('monster','1d112f 442363 9957d6 c28aff f3cbff')
frame('weapon','0f1d36 163b67 3582cb 70d3ff d9ffff')
frame('potion','301022 6b1d3d c0405b ff7480 ffd0a9')
frame('relic','26172a 59312d b57433 ecbc50 fff1af')
frame('shrine','0e2938 105060 16838b 64f3da baffee')
frame('curse','2f102e 5e1c4d b8337d ef70af ffc9d2')
