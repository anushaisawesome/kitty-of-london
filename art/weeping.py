"""The weeping branch: picture (dark and light) plus the shader that sends light down its strands."""
from branch import *
OUT='out3'; import os; os.makedirs(OUT,exist_ok=True)
def tone_of(R): R=np.array(R,float); return lambda l:(lambda v:R[int(v)]+(R[int(v)+1]-R[int(v)])*(v-int(v)))(min(max(l,0),.999)*(len(R)-1))
NIGHT=tone_of([[40,16,34],[84,30,64],[140,50,102],[200,82,146],[240,140,188],[255,214,232]])
DAY=tone_of([[250,222,234],[244,196,218],[236,160,196],[222,118,168],[202,74,134],[168,36,98]])
NC=117; PHASE=np.zeros(NC); LONG=np.zeros(NC)
def draw(day):
    crown=wood(symbols_day(*weep(day=True)) if day else symbols(*weep(),.34),day); tone=DAY if day else NIGHT
    ch0,cw0=len(crown),len(crown[0]); NY=80; r=np.random.default_rng(12); assert cw0==NC,cw0
    cells=[[(' ',None,np.zeros(3))]*cw0 for _ in range(NY)]
    for y in range(ch0): cells[y][:]=crown[y]
    solid=[[c[0]!=' ' for c in row] for row in cells]
    PHASE[:]=(np.cumsum(r.normal(0,.05,NC))*1.5)%1; x=3
    while x<cw0-1:
        ys=[y for y in range(ch0) if solid[y][x]]
        if ys:
            y0=max(ys)-2; L=min(int(16+34*r.random()**1.2),NY-2-y0); base=.26+.5*r.random(); ph=r.random(); PHASE[x:x+2]=ph; LONG[x:x+2]=1
            for k in range(L):
                t=k/L; Y=y0+k
                if solid[Y][x] and k>5: continue
                if r.random()<.05+.38*t*t: continue
                for dx in ((0,1) if t<.35 and r.random()<.75 else (0,)):
                    if not solid[Y][x+dx]: cells[Y][x+dx]=("&%#*+;:'"[min(7,int(t*6.4+r.random()*1.7))],np.clip(tone((base+.08*r.normal())*(1-.72*t)),0,255),np.zeros(3) if day else np.array([34,9,24])*(1-t)*base)
        x+=int(2+r.integers(0,5))
    return clear(cells)
n=draw(False); n.save(f'{OUT}/weeping-dark.png'); d=draw(True); d.save(f'{OUT}/weeping-light.png'); print(n.size)
fl=lambda a:', '.join(f'{v:.2f}' for v in a)
SH='''// Light running down the strands of the weeping cherry branch, and small petals
// falling from it. For Ghostty and terminals built on it (cmux). It goes with the
// background picture weeping-%(way)s.png, which hangs from the top-right corner at
// its own size: %(w)d x %(h)d pixels, in symbols %(cw)d x %(chh)d pixels each.
//
// Nothing on screen is moved. A pixel can only change in the branch's corner, and
// only if it is pink (the light) or empty (the petals), so text stays as it was.

const float CW = %(cw)d., CH = %(chh)d.;
const float LONG_FALL = 22.;      // symbols between one pulse and the next
const float SECONDS = 6.;         // time for a pulse to travel that far
const float DEPTH = %(depth)s;     // how strong a pulse is
const vec3 LIT = vec3(%(lit)s);
const vec3 PETAL = vec3(%(petal)s);
// When each column's pulse starts, so neighbouring strands are out of step.
const float PHASE[%(nc)d] = float[%(nc)d](%(ph)s);

float star(vec2 p, float r) {     // a small asterisk
  float d = 1e3;
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 1.0472 + 1.5708;
    vec2 u = vec2(cos(a), sin(a));
    d = min(d, length(p - u * clamp(dot(p, u), -r, r)));
  }
  return 1. - smoothstep(.7, 1.6, d);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec4 here = texture(iChannel0, fragCoord / iResolution.xy);
  fragColor = here;
  vec2 p = vec2(iResolution.x - fragCoord.x, fragCoord.y);     // from the top-right corner
  if (p.x > %(w)d. + 90. || p.y > 960.) return;

  vec3 c = here.rgb;
  float pink = c.r - c.g;
  // the light: a soft band moving down each column of symbols
  if (p.x < %(w)d.) {
    int col = %(nc)d - 1 - int(p.x / CW);
    float s = fract(floor(p.y / CH) / LONG_FALL - iTime / SECONDS + PHASE[clamp(col, 0, %(nc)d - 1)]);
    float q = exp(-pow((s - .5) / .085, 2.));
    q *= smoothstep(9., 24., p.y / CH) * .65 + .35 * smoothstep(20., 34., p.y / CH);
    c = mix(c, LIT, q * DEPTH * smoothstep(.09, .26, pink));
  }
  // the petals
  float empty = %(empty)s;
  if (empty > 0.) for (int i = 0; i < 9; i++) {
    float f = float(i), k = fract(sin(f * 12.99 + 4.1) * 43758.5);
    float u = fract(iTime / (11. + 5. * k) + f / 9. + k * .07);
    vec2 at = vec2(40. + 600. * fract(k * 7.3 + f * .31) + u * 90. + 16. * sin(u * 11. + f), 260. + 110. * k + u * 560.);
    float seen = min(1., u * 8.) * pow(1. - u, .8);
    c = mix(c, PETAL, star(p - at, 3. + 2. * k) * seen * empty);
  }
  fragColor = vec4(c, here.a);
}
'''
for way,lit,petal,depth,empty in (('dark','1., .84, .92','.96, .55, .75','.62','1. - smoothstep(.10, .22, max(c.r, max(c.g, c.b)))'),('light','.62, .10, .36','.86, .42, .64','.60','smoothstep(.86, .94, min(c.r, min(c.g, c.b)))')):
    open(f'{OUT}/weeping-{way}.glsl','w').write(SH%dict(way=way,w=n.width,h=n.height,cw=CW,chh=CH,nc=NC,ph=fl(PHASE),lit=lit,petal=petal,depth=depth,empty=empty))
print(os.listdir(OUT))
