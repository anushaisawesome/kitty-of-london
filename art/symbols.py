import numpy as np, math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
U=16; CW,CH=6,11
FONT=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',10,index=1)
SYM=" .'`,:;~-=+*^\"!%#&@$"
def masks():
    M=[]
    for ch in SYM:
        im=Image.new('L',(CW,CH)); ImageDraw.Draw(im).text((0,0),ch,font=FONT,fill=255); M.append(np.asarray(im.filter(ImageFilter.GaussianBlur(.8))).astype(float)/255)
    return np.array(M)
MASK=masks(); INK=MASK.mean((1,2)); 
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ------------ a lit 3D branch -------------
def path(pts,n=60):
    p=np.array(pts,float); t=np.linspace(0,len(p)-1,n); i=np.minimum(t.astype(int),len(p)-2); f=(t-i)[:,None]
    P=lambda k:p[np.clip(k,0,len(p)-1)]; a,b,c,d=P(i-1),P(i),P(i+1),P(i+2)
    return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f**2+(3*b-a-3*c+d)*f**3)
def scene(W,H,limbs,shoots,puffs,seed=1,ss=2,size=8.5,mood=1.,day=False):
    g=np.random.default_rng(seed); sc=U*ss; w,h=W*sc,H*sc; items=[]
    for pts,t0,t1 in limbs:
        P=path(pts,120)
        for i,(x,y,z) in enumerate(P): items.append((z-.01,'w',x*sc,y*sc,max(1.5,(t0+(t1-t0)*i/119)*sc/2),i))
    B=[]; 
    def cluster(x,y,z,r,n):
        for _ in range(n):
            v=g.normal(size=3); v/=np.linalg.norm(v); q=r*(.55+.45*g.random()**.5); B.append((x+v[0]*q,y+v[1]*q*.8,z+v[2]*q,v[0],v[1],v[2],1.))
    for x,y,z,r,n in puffs: cluster(x,y,z,r,n)
    for x,y,z,L,lean,full in shoots:
        a=np.linspace(0,1,40); X=x-lean*(1-np.exp(-a*4))-.5*np.sin(a*3+x)*a; Y=y-1.1*np.sin(np.minimum(a*6,np.pi))*.5+L*a**1.25; Z=z+0*a
        for i in range(39): items.append((z-.02,'t',X[i]*sc,Y[i]*sc,X[i+1]*sc,Y[i+1]*sc))
        s=.03
        while s<1:
            i=min(39,int(s*39)); r=full*(1.05-.75*s)*(.7+.6*g.random()); cluster(X[i]+g.normal()*.18,Y[i],z+g.normal()*.3,r,int(4+13*r)); s+=(.42+.7*r+.5*s)/L*(1.05)
    B=np.array(B); 
    # light from up-left-front, and shade under whatever hangs above
    Ldir=np.array([-.45,-.75,.5]); Ldir/=np.linalg.norm(Ldir)
    lam=np.clip(B[:,3:6]@Ldir*.6+.42,0,1)
    dx=B[:,None,0]-B[None,:,0]; dy=B[:,None,1]-B[None,:,1]; dz=B[:,None,2]-B[None,:,2]
    occ=((np.abs(dx-.45*dy*0)<.75)&(dy>.25)&(dy<3)&(np.abs(dz)<1.1)).sum(1); occ=np.exp(-occ/26)
    fog=smooth(-5.2,1.6,B[:,2])**1.25; 
    li=(.07+1.05*lam*(.28+.72*occ))*(.16+.84*fog)*(.88+.24*g.random(len(B)))
    if day: li=np.clip(lam*(.25+.75*occ)*1.1,0,1)+10*np.round(fog*50)     # tone, with distance packed in
    for b,l in zip(B,li): items.append((b[2],'b',b[0]*sc,b[1]*sc,l,g.random()*6.28,.55+.45*g.random()))
    items.sort(key=lambda q:q[0])
    im=Image.new('RGB',(w,h),(255,246,250) if day else (0,0,0)); al=Image.new('L',(w,h),0); d=ImageDraw.Draw(im); da=ImageDraw.Draw(al)
    ramp=np.array([[22,8,24],[62,20,52],[118,38,86],[182,66,124],[228,112,164],[250,170,204],[255,222,236]],float)
    def col(l):
        if day:
            f=(l//10)/50 if l>=10 else 0; t=(l%10); deep=np.array([150,34,96.]); lit=np.array([240,128,178.]); c=deep+(lit-deep)*min(1,t); pap=np.array([255,246,250.]); return tuple(int(q) for q in pap+(c-pap)*(.22+.78*f))
        v=min(max(l*mood,0),.999)*6; i=int(v); return tuple(int(q) for q in ramp[i]+(ramp[i+1]-ramp[i])*(v-i))
    for it in items:
        z=it[0]; f=float(.2+.8*smooth(-5.5,1.5,z))
        if it[1]=='w':
            _,_,x,y,r,i=it
            for k,c in ((1,(50,30,36)),(.78,(92,58,58)),(.42,(150,104,92))):
                n=(1+.25*math.sin(i*1.7+k*9)); d.ellipse((x-r*k-r*.25*(1-k),y-r*k-r*.62*(1-k),x+r*k-r*.25*(1-k),y+r*k*n-r*.62*(1-k)),fill=tuple(int(q*f+(1-f)*250*day) for q in c))
            da.ellipse((x-r,y-r,x+r,y+r),fill=255)
        elif it[1]=='t': d.line(it[2:6],fill=tuple(int(q*f+(1-f)*250*day) for q in (88,52,58)),width=ss*2); da.line(it[2:6],fill=255,width=ss*2)
        else:
            _,_,x,y,l,rot,tilt=it; R=size*ss*(.72+.28*f)*.62; c=col(l); c2=col(l*.72 if not day else l)
            for k in range(5):
                a=rot+k*1.2566; px=x+math.cos(a)*R*.62; py=y+math.sin(a)*R*.62*tilt; r=R*.5
                box=(px-r,py-r*tilt,px+r,py+r*tilt); d.ellipse(box,fill=c if k%2 else col(l*.9 if not day else l)); da.ellipse(box,fill=255)
            d.ellipse((x-R*.2,y-R*.2,x+R*.2,y+R*.2),fill=c2)
    return np.asarray(im.resize((w//ss,h//ss),Image.LANCZOS)).astype(float),np.asarray(al.resize((w//ss,h//ss),Image.LANCZOS)).astype(float)/255
def symbols(rgb,al,glow=.0,gain=1.):
    """cells of (symbol, colour, ground)"""
    H,W=rgb.shape[0]//CH,rgb.shape[1]//CW; out=[]
    L=(rgb@np.array([.35,.5,.15]))/255; bl=np.asarray(Image.fromarray(rgb.astype('uint8')).filter(ImageFilter.GaussianBlur(13))).astype(float)
    for y in range(H):
        row=[]
        for x in range(W):
            s=np.s_[y*CH:y*CH+CH,x*CW:x*CW+CW]; l=L[s]; a=al[s]; cov=a.mean(); g=bl[s].mean((0,1))*glow
            if cov<.05: row.append((' ',None,g)); continue
            hi=np.percentile(l[a>.3],88) if (a>.3).any() else l.max(); lo=np.percentile(l,8); t=np.clip((l-lo*.75)/max(hi-lo*.75,.05),0,1)
            want=t*(.30+.62*min(1,hi*1.25))                     # bright parts take heavy symbols, shade takes light ones
            tt=want-want.mean(); mm=MASK-INK[:,None,None]; 
            shape=((mm*tt).sum((1,2)))/(np.sqrt((mm**2).sum((1,2))*(tt**2).sum())+1e-6)
            tone=np.abs(INK/INK.max()-np.clip(want.mean()*1.75,0,1)); sc=shape*.55-tone*1.5; sc[0]=-9
            m=l>=np.percentile(l,60); c=rgb[s][m&(a>.2)].mean(0) if (m&(a>.2)).any() else rgb[s].mean((0,1)); c=np.clip(c*1.32*gain+4,0,255)
            row.append((SYM[int(np.argmax(sc))],c,g))
        out.append(row)
    return out
def symbols_day(rgb,al):
    H,W=rgb.shape[0]//CH,rgb.shape[1]//CW; out=[]; L=1-(rgb@np.array([.2,.65,.15]))/248
    for y in range(H):
        row=[]
        for x in range(W):
            s=np.s_[y*CH:y*CH+CH,x*CW:x*CW+CW]; l=np.clip(L[s],0,1); a=al[s]
            if a.mean()<.05: row.append((' ',None,np.zeros(3))); continue
            hi=np.percentile(l[a>.3],85) if (a>.3).any() else l.max(); lo=np.percentile(l,8); t=np.clip((l-lo*.75)/max(hi-lo*.75,.05),0,1); want=t*(.25+.75*min(1,hi*1.5))
            tt=want-want.mean(); mm=MASK-INK[:,None,None]; shape=((mm*tt).sum((1,2)))/(np.sqrt((mm**2).sum((1,2))*(tt**2).sum())+1e-6)
            sc=shape*.55-np.abs(INK/INK.max()-np.clip(want.mean()*1.9,0,1))*1.5; sc[0]=-9
            m=(l>=np.percentile(l,55))&(a>.2); c=rgb[s][m].mean(0) if m.any() else rgb[s].mean((0,1)); c=np.clip(255-(255-c)*1.12,0,255); row.append((SYM[int(np.argmax(sc))],c,np.zeros(3)))
        out.append(row)
    return out
def clear(cells):
    """the same picture on nothing at all, for the terminal to lay over its own colour"""
    H,W=len(cells),len(cells[0]); size=(W*CW,H*CH); G=np.array([[c[2] for c in r] for r in cells]); I=Image.new('RGBA',size,(0,0,0,0))
    if G.max()>1:
        gl=np.asarray(Image.fromarray(np.clip(G,0,255).astype('uint8')).resize(size,Image.BICUBIC)).astype(float); a=gl.max(-1); c=gl/np.maximum(a,1)[...,None]*255
        I=Image.fromarray(np.dstack([c,a]).astype('uint8'),'RGBA')
    T=Image.new('L',size); K=Image.new('RGB',size)
    for y in range(H):
        for x in range(W):
            ch,c,_=cells[y][x]
            if ch!=' ':
                t=Image.new('L',(CW+4,CH+4)); ImageDraw.Draw(t).text((0,0),ch,font=FONT,fill=255); T.paste(255,(x*CW,y*CH-1),t); K.paste(tuple(int(v) for v in c),(x*CW,y*CH,x*CW+CW,y*CH+CH))
    I.alpha_composite(Image.merge('RGBA',(*K.split(),T))); return I
TXT=["> how do I check channel 3?","","● Unplug the USB first, then measure from R13 to","  GND on the 20V DC setting.","","  1. Around 1.1 V means the channel is fine.","  2. 0 V means we check pins K20 and N21 next.","","  Tell me the number and I'll take it from there."]
TF=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',26)
def picture(cells,bg=(19,19,19)):
    H,W=len(cells),len(cells[0]); I=Image.new('RGB',(W*CW,H*CH),bg); G=np.zeros((H,W,3)); 
    for y in range(H):
        for x in range(W): G[y,x]=cells[y][x][2]
    if G.max()>1:
        gl=np.asarray(Image.fromarray(np.clip(G,0,255).astype('uint8')).resize(I.size,Image.BICUBIC)).astype(float); I=Image.fromarray(np.clip(np.asarray(I)+gl,0,255).astype('uint8'))
    d=ImageDraw.Draw(I)
    for y in range(H):
        for x in range(W):
            ch,c,_=cells[y][x]
            if ch!=' ': d.text((x*CW,y*CH-1),ch,font=FONT,fill=tuple(int(v) for v in c))
    return I
def panel(pic,title,ink='#f3d9e6',C=92,R=26):
    bg=pic.getpixel((0,pic.size[1]-1)); I=Image.new('RGB',(C*16,R*32),bg); I.paste(pic,(C*16-pic.size[0],0)); d=ImageDraw.Draw(I)
    for j,t in enumerate(TXT): d.text((28,32+j*32),t,font=TF,fill=ink)
    d.text((30,R*32-70),title,font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',44),fill='#ff9ecb'); return I
