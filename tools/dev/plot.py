import json,colorsys
from PIL import Image,ImageDraw
D=json.load(open('.cache/tracks.json'));W=380
im=Image.new('RGB',(W*5,W*2),'#111');g=ImageDraw.Draw(im)
for k,t in enumerate(D):
    P=[t['pos'][i:i+3] for i in range(0,len(t['pos']),3)]
    x0=min(p[0] for p in P);x1=max(p[0] for p in P);z0=min(p[2] for p in P);z1=max(p[2] for p in P)
    s=(W-60)/max(x1-x0,z1-z0);ox=(k%5)*W+30;oy=(k//5)*W+30
    for i,p in sorted(enumerate(P),key=lambda q:q[1][1]):
        c=tuple(int(255*v) for v in colorsys.hsv_to_rgb(max(0,.66-p[1]/90),1,.25 if t['flags'][i]&1 else 1))
        x=ox+(x1-p[0])*s;y=oy+(z1-p[2])*s;r=max(2,8*s);g.ellipse([x-r,y-r,x+r,y+r],fill=c)
        if i%100==0:g.text((x+r+2,y-5),str(int(i*t['ds'])),fill='white')
    g.text((ox-20,oy-25),f"{t['id']} {x1-x0:.0f}x{z1-z0:.0f}",fill='yellow')
im.save('.cache/tracks.png')
