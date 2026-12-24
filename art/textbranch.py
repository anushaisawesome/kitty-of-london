"""The weeping branch again, for terminals that can't show the picture: the same 3D scene and wood,
read off in whole terminal characters. Writes what the blossom-branch mod draws from:
python3 art/textbranch.py mods/blossom-branch/hooks/trees.ts"""
import json, sys
import wood as WD, symbols as SY
from branch import weep
from symbols import *
PAPER=np.array([250,226,235.])
def tone_of(R): R=np.array(R,float); return lambda l:(lambda v:R[int(v)]+(R[int(v)+1]-R[int(v)])*(v-int(v)))(min(max(l,0),.999)*(len(R)-1))
NIGHT=tone_of([[40,16,34],[84,30,64],[140,50,102],[200,82,146],[240,140,188],[255,214,232]])
DAY=tone_of([[250,222,234],[244,196,218],[236,160,196],[222,118,168],[202,74,134],[168,36,98]])
SCENE={d:weep(day=d) for d in(False,True)}
LIMBS,CLUMPS=WD.LIMBS,WD.CLUMPS
def lum(c): v=np.asarray(c)/255; v=np.where(v<=.03928,v/12.92,((v+.055)/1.055)**2.4); return float(v@[.2126,.7152,.0722])
def bake(cols,day):
    kx=cols/117; ky=kx*11/12                                   # a terminal cell is 1:2, the picture's symbols 6:11
    rgb,al=SCENE[day]; w=cols*CW; h=int(round(rgb.shape[0]*ky/CH))*CH
    def fit(a): return np.asarray(Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((w,h),Image.LANCZOS)).astype(float)
    rgb,al=fit(rgb),fit(al*255)/255
    WD.LIMBS=[([(x*kx,y*ky) for x,y in p],max(a*kx,15),max(b*kx,5)) for p,a,b in LIMBS]; WD.CLUMPS=[(x*kx,y*ky,r*kx*.9) for x,y,r in CLUMPS]
    crown=WD.wood(symbols_day(rgb,al) if day else symbols(rgb,al,0),day); tone=DAY if day else NIGHT
    ch0,cw0=len(crown),len(crown[0]); NY=int(round(80*ky)); r=np.random.default_rng(12)
    cells=[[(' ',None)]*cw0 for _ in range(NY)]
    for y in range(min(ch0,NY)): cells[y][:]=[(c[0],c[1]) for c in crown[y]]
    solid=[[c[0]!=' ' for c in row] for row in cells]; x=1
    while x<cw0-1:
        ys=[y for y in range(NY) if solid[y][x]]
        if ys:
            y0=max(0,max(ys)-1); L=min(int((14+36*r.random()**1.2)*ky)+2,NY-1-y0); base=.34+.46*r.random()
            for k in range(L):
                t=k/L; Y=y0+k
                if solid[Y][x] and k>2: continue
                if r.random()<.04+.30*t*t: continue
                if not solid[Y][x]: cells[Y][x]=("&%#*+;:'"[min(7,int(t*6.4+r.random()*1.7))],np.clip(tone((base+.08*r.normal())*(1-.70*t)),0,255))
        x+=int(1+r.integers(0,3))
    out=[]
    for row in cells:
        o=[]
        for ch,c in row:
            if ch==' ' or c is None: o.append((' ',None)); continue
            c=np.asarray(c,float)
            if day:
                c=c*PAPER/np.array([255,246,250.])
                while (lum(PAPER)+.05)/(lum(c)+.05)<1.28: c=c*.97
            o.append((ch,c))
        out.append(o)
    return out
def view(cells,bg,fs=22):
    F=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',fs,index=0); cw=F.getlength('M'); chh=int(cw*2)
    I=Image.new('RGB',(int(cw*len(cells[0])),chh*len(cells)),bg); d=ImageDraw.Draw(I)
    for y,row in enumerate(cells):
        for x,(ch,c) in enumerate(row):
            if ch!=' ': d.text((x*cw,y*chh),ch,font=F,fill=tuple(int(v) for v in c))
    return I
LETTERS='abcdefghijklmnopqrstuvwxyzABCDEFGHIJ'
def packed(cells,n=30):
    """symbols and colours as rows of text, the colours as letters into a short list"""
    C=np.array([c for r in cells for _,c in r if c is not None]); r=np.random.default_rng(1); K=C[r.choice(len(C),n,replace=False)]
    for _ in range(30):
        near=((C[:,None]-K[None])**2).sum(2).argmin(1); K=np.array([C[near==j].mean(0) if (near==j).any() else K[j] for j in range(n)])
    K=K[np.argsort(K.sum(1))]; pick=lambda c:LETTERS[int(((K-c)**2).sum(1).argmin())]
    while not any(ch!=' ' for ch,_ in cells[-1]): cells=cells[:-1]
    return dict(art=[''.join(ch for ch,_ in row).rstrip() for row in cells],ink=[''.join(' ' if c is None else pick(c) for _,c in row).rstrip() for row in cells],colors=['#'+''.join(f'{int(round(v)):02x}' for v in np.clip(k,0,255)) for k in K])
if __name__=='__main__':
    trees=[dict(cols=c,dark=packed(bake(c,False)),light=packed(bake(c,True))) for c in(30,37,44,51,58,72)]
    j=json.dumps(trees,ensure_ascii=False,indent=1)
    open(sys.argv[1],'w').write("// Made by art/textbranch.py: the weeping branch at six widths, each as rows of\n// symbols, and rows of letters that say which of `colors` each symbol takes.\nexport type Look = { art: string[]; ink: string[]; colors: string[] }\nexport type Tree = { cols: number; dark: Look; light: Look }\nexport const TREES: readonly Tree[] = "+j+"\n"); print(len(j)//1024,'KB')
