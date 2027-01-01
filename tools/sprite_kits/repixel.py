"""Put the natural art (not modelled) on the kits' pixel grid and palette. SRC assets dir, OUT dir."""
import sys,json,colorsys
from PIL import Image,ImageFilter
src,out,style=sys.argv[1:4]
R=json.load(open(style))['ramps']; hx=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))
def ramp(*names):
    p=[]
    for n in names:
        c=[hx(s) for s in R[n].split()]
        for a,b in zip(c,c[1:]): p+= [a,tuple((u+v)//2 for u,v in zip(a,b))]
        p.append(c[-1])
    return p
PT=44/32; S=4
def fit(im,pal,hard=True,keep=1.0):
    im=im.convert('RGBA'); px=im.load(); memo={}
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]
            if hard: a=255 if a>110 else 0
            if not a: px[x,y]=(0,0,0,0); continue
            k=(r>>2,g>>2,b>>2)
            if k not in memo: memo[k]=min(pal,key=lambda c:2*(c[0]-r)**2+4*(c[1]-g)**2+3*(c[2]-b)**2)
            px[x,y]=memo[k]+(a,)
    return im
def go(name,to,wpt,hpt,pal,hard=True,sharp=90,scale=S):
    im=Image.open(src+'/'+name).convert('RGBA')
    w,h=max(1,round(wpt/PT)),max(1,round(hpt/PT))
    pre=im.convert('RGBa').resize((w,h),Image.BOX if im.width>=w else Image.BICUBIC).convert('RGBA')
    a=pre.getchannel('A'); rgb=pre.convert('RGB').filter(ImageFilter.UnsharpMask(1,sharp,0)); rgb.putalpha(a)
    r=fit(rgb,pal,hard); r.resize((w*scale,h*scale),0).save(out+'/'+to+'.png'); return w*PT,h*PT
soil=ramp('mud','deck','steel'); green=ramp('moss','olive')
for i in range(3): go(f'tiles/ground_dry_{i}.jpg',f'ground{i}',385,385,soil,sharp=60)
for i,(w,h) in enumerate([(98,70),(112,53),(103,50),(93,47)]): go(f'tiles/puddle_{i}.png',f'puddle{i}',w*.7,h*.7,soil+ramp('wool'))
for i,t in enumerate((6.9,1.9,5.3)): go(f'tiles/dirt_bank_{i}.png',f'dirt{i}',t*44,t*22+76,soil+ramp('moss'))
go('tiles/skid_trench.png','trench',484,242,soil)
for i in(0,1): go(f'aged/silt_{i}.png',f'silt{i}',88,44,soil)
go('aged/vines_overlay.png','vines',168,156,green); go('aged/vines_overlay.png','vines-small',55,52.25,green); go('aged/vines_overlay.png','vines-lamp',44,44,green)
skin=[hx(s) for s in '2a1a14 4a2c20 6e4430 946046 b98362 d9a983 1a1210 2e211b'.split()]
def sheet(name,to,cols,rows):
    im=Image.open(src+'/'+name).convert('RGBA'); cw,ch=im.width//cols,im.height//rows; w,h=50,57
    full=Image.new('RGBA',(w*cols,h*rows))
    # one palette for both sheets, taken from the art itself
    for r in range(rows):
        for c in range(cols):
            f=im.crop((c*cw,r*ch,(c+1)*cw,(r+1)*ch)).convert('RGBa').resize((w,h),Image.BOX).convert('RGBA')
            a=f.getchannel('A'); g=f.convert('RGB').filter(ImageFilter.UnsharpMask(1,80,0)); g.putalpha(a); full.paste(g,(c*w,r*h))
    return full
I,W=sheet('sprites/player_sheet.png','',4,1),sheet('sprites/player_walk.png','',4,4)
both=Image.new('RGB',(200,57*5),(0,0,0)); both.paste(I.convert('RGB'),(0,0),I.getchannel('A')); both.paste(W.convert('RGB'),(0,57),W.getchannel('A'))
q=both.quantize(28,method=Image.MEDIANCUT,dither=Image.Dither.NONE); pp=q.getpalette()[:84]; pal=[tuple(pp[i:i+3]) for i in range(0,len(pp),3)]
for im,n in((I,'player-idle'),(W,'player-walk')): fit(im,pal).resize((im.width*S,im.height*S),0).save(out+'/'+n+'.png')
