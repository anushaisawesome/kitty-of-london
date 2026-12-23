"""The wood of the weeping branch, laid into the finished cells so it stays readable behind the blossom."""
from symbols import *
#        points along it, in pixels from the top left        width at the start, at the end
LIMBS=[([(730,30),(650,58),(570,78),(480,76),(390,84),(300,110),(210,116),(130,146),(92,188)],68,13),
       ([(520,66),(450,36),(372,26),(296,36),(246,24)],24,7),
       ([(612,70),(566,112),(544,160),(512,200)],26,7),
       ([(340,92),(304,140),(286,190)],22,7),
       ([(180,116),(140,96),(96,100)],17,6)]
CLUMPS=[(676,16,24),(590,112,20),(498,112,22),(424,50,18),(372,24,24),(246,24,26),(262,122,24),(170,140,26),(100,184,30),(96,100,20),(512,200,26),(286,190,26)]   # blossom in front: x, y, size
NIGHT=np.array([[88,52,54],[128,82,76],[164,112,96],[212,160,134],[250,212,184]],float); DAY=np.array([[112,62,66],[136,82,80],[164,108,100],[190,136,124],[206,156,142]],float)
def wood(cells,day=False,seed=4):
    r=np.random.default_rng(seed); H,W=len(cells),len(cells[0]); ss=2; w,h=W*CW*ss,H*CH*ss; V=np.full((h,w),np.nan); yy,xx=np.mgrid[:h,:w]
    for pts,a,b in LIMBS[::-1]:
        P=path([(x,y,0) for x,y in pts],260)[:,:2]
        for i,(x,y) in enumerate(P):
            t=i/259; R=(a+(b-a)*t**.8)/2*(1+.13*np.sin(i*.11+a)+.08*np.sin(i*.31))*ss; x0,x1,y0,y1=[int(v) for v in(x*ss-R,x*ss+R+1,y*ss-R,y*ss+R+1)]
            s=np.s_[max(y0,0):max(y1,0),max(x0,0):max(min(x1,w),0)]; q=(yy[s]-y*ss)/R; m=np.hypot(q,(xx[s]-x*ss)/R)<1; V[s]=np.where(m,q,V[s])
    out=[list(c) for c in cells]
    for y in range(H):
        for x in range(W):
            v=V[y*CH*ss:(y+1)*CH*ss,x*CW*ss:(x+1)*CW*ss]; cov=np.isfinite(v).mean()
            if cov<.34: continue
            px,py=(x+.5)*CW,(y+.5)*CH; was=cells[y][x]
            if was[0]!=' ' and any(np.hypot(px-a,(py-b)*1.25)<c*(.72+.5*r.random()) for a,b,c in CLUMPS): continue     # blossom in front of the wood
            q=np.nanmean(v); l=np.clip(.62-.52*q+.10*np.sin(x*.55+y*2.1)+.07*r.normal(),0,1)                 # lit from above, with a grain along it
            ch=('@#%&','%#&%','#%&#','#%*%','*=+*')[int(np.clip((1-l)*5,0,4))][r.integers(0,4)]
            if cov<.62: ch="_.,~"[r.integers(0,4)] if q<0 else "\"'^*"[r.integers(0,4)]
            R_=DAY if day else NIGHT; k=l*3.999; i=int(k); c=R_[i]+(R_[i+1]-R_[i])*(k-i); out[y][x]=(ch,c,np.zeros(3) if day else np.array([30,17,18])*l)
    return out
