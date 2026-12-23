from symbols import *
from wood import wood,CLUMPS
def weep(day=False,seed=3,W=44,H=30,dy=3.3):
    """blossom and hanging shoots; the wood goes over it in wood()"""
    g=np.random.default_rng(seed); main=[(46,1+dy,0),(38,3.4+dy,0),(30,3.2+dy,.4),(22,5+dy,.6),(14,5.2+dy,.3),(8,7.4+dy,.5)]; P=path(main,200); sh=[]; pf=[]
    for i in range(46):
        z=-5.4+i*.15; t=g.integers(8,198); x,y,_=P[t]; L=(7+13*g.random()**1.4)*(1 if z>-2 else 1.15); sh.append((x+g.normal()*.8,y+.2+(z<-2)*-1.2,z,L,1.2+1.6*g.random(),.5+.26*g.random()))
    for i in range(24):
        t=g.integers(4,196); x,y,z=P[t]; pf.append((x+g.normal()*.8,y-.2-g.random()*(1.3 if i%4 else 3.6),z+g.normal()*1.1,1.0+g.random()*.8,34))
    for a,b,c in CLUMPS: pf.append((a/U,b/U,1.5,c/U*.62,26))
    return scene(W,H,[],sh,pf,seed,size=11.5,day=day)
def close(seed=5,W=44,H=20):
    g=np.random.default_rng(seed); main=[(42,-.5,0),(34,3,0),(26,4.4,.3),(18,4.2,.6),(11,6.2,.4),(5,6.6,.4)]
    limbs=[(main,2.6,.5),([(30,3.8,0),(24,1.2,-1),(17,.6,-2)],1.1,.3),([(27,4.4,0),(22,7.5,1),(19,10,1.4)],1,.25)]
    P=path(main,200); pf=[]; sh=[]
    for i in range(26):
        t=int(16+i*7); x,y,z=P[t]; s=-1 if g.random()<.65 else 1; pf.append((x+g.normal()*.5,y+s*(1.1+g.random()*1.2),z+g.normal()*1.6,1.05+g.random()*.75,42))
    for x,y,z in ((19,10,1.4),(17,.8,-2),(5,6.8,.4),(23,6.5,1)): pf.append((x,y,z,1.5,70))
    for i in range(9): t=g.integers(40,195); x,y,_=P[t]; sh.append((x,y,-3.5+i*.5,4.5+4*g.random(),1.2,.6))
    return scene(W,H,limbs,sh,pf,seed,size=15)
def sparse(seed=11,W=44,H=26):
    g=np.random.default_rng(seed); main=[(46,-1,0),(39,2.6,0),(31,3.4,.3),(24,2.8,.5),(16,4.4,.6),(9,5,.4),(4,8,.4)]
    limbs=[(main,2.6,.4),([(34,3.2,0),(29,6.4,.8),(26,10,1.2),(25,14,1.3)],1,.2),([(26,3,.4),(20,.8,-1.4),(12,1.6,-2.4)],.9,.2),([(17,4.2,.6),(14,8,1),(13.4,12,1.2)],.8,.2)]
    P=path(main,200); sh=[]; pf=[]
    for i in range(20):
        z=-5.4+i*.34; t=g.integers(15,199); x,y,_=P[t]; sh.append((x+g.normal(),y,z,6+13*g.random(),1.2+1.4*g.random(),.36+.2*g.random()))
    for i in range(22): t=g.integers(10,198); x,y,z=P[t]; pf.append((x+g.normal()*.6,y+g.choice([-1,1],p=[.7,.3])*(.7+g.random()*.6),z+g.normal()*.8,.7+g.random()*.6,20))
    for x,y in ((26,9.6),(25,13.6),(13.6,11.6),(28.4,6.6),(14.4,7)): pf.append((x,y,1.3,.95,30))
    return scene(W,H,limbs,sh,pf,seed,size=13)
if __name__=='__main__':
    import sys
    R={'weep':weep(),'close':close(),'sparse':sparse()}
    A=[panel(picture(symbols(*R['weep'],.34)),'1  full weeping'),panel(picture(symbols(*[R['weep'][0]*.62,R['weep'][1]],.3)),'2  same, darker'),panel(picture(symbols(*R['sparse'],.34)),'3  more branch, fewer strands'),panel(picture(symbols(*R['close'],.34)),'4  closer up')]
    w,h=A[0].size; o=Image.new('RGB',(w*2+90,h*2+90),'#5c1a49')
    for i,a in enumerate(A): o.paste(a,(30+i%2*(w+30),30+i//2*(h+30)))
    o.save('sym.png'); A[0].save('s1.png'); A[2].save('s3.png'); print(o.size)
