// Light running down the strands of the weeping cherry branch, and small petals
// falling from it. For Ghostty and terminals built on it (cmux). It goes with the
// background picture weeping-dark.png, which hangs from the top-right corner at
// its own size: 702 x 880 pixels, in symbols 6 x 11 pixels each.
//
// Nothing on screen is moved. A pixel can only change in the branch's corner, and
// only if it is pink (the light) or empty (the petals), so text stays as it was.

const float CW = 6., CH = 11.;
const float LONG_FALL = 22.;      // symbols between one pulse and the next
const float SECONDS = 6.;         // time for a pulse to travel that far
const float DEPTH = .62;     // how strong a pulse is
const vec3 LIT = vec3(1., .84, .92);
const vec3 PETAL = vec3(.96, .55, .75);
// When each column's pulse starts, so neighbouring strands are out of step.
const float PHASE[117] = float[117](1.00, 0.08, 0.13, 0.19, 0.31, 0.22, 0.17, 0.07, 0.06, 0.14, 0.14, 0.18, 0.03, 0.04, 0.97, 0.11, 0.93, 0.93, 0.24, 0.29, 0.34, 0.18, 0.18, 0.26, 0.83, 0.83, 0.15, 0.10, 0.16, 0.04, 0.39, 0.39, 0.01, 0.91, 0.90, 0.88, 0.40, 0.40, 1.00, 1.00, 0.03, 0.99, 0.06, 0.36, 0.36, 0.14, 0.89, 0.89, 0.94, 0.98, 0.95, 0.98, 0.89, 0.89, 0.11, 0.23, 0.31, 0.40, 0.71, 0.71, 0.66, 0.66, 0.71, 0.64, 0.75, 0.75, 0.49, 0.24, 0.24, 0.77, 0.77, 0.74, 0.74, 0.27, 0.73, 0.73, 0.43, 0.35, 0.26, 0.28, 0.03, 0.03, 0.43, 0.48, 0.46, 0.46, 0.22, 0.22, 0.44, 0.44, 0.41, 0.20, 0.20, 0.38, 0.44, 0.33, 0.95, 0.95, 0.35, 0.33, 0.36, 0.36, 0.94, 0.94, 0.06, 0.05, 0.05, 0.62, 0.62, 0.67, 0.67, 0.21, 0.21, 0.31, 0.19, 0.30, 0.34);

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
  if (p.x > 702. + 90. || p.y > 960.) return;

  vec3 c = here.rgb;
  float pink = c.r - c.g;
  // the light: a soft band moving down each column of symbols
  if (p.x < 702.) {
    int col = 117 - 1 - int(p.x / CW);
    float s = fract(floor(p.y / CH) / LONG_FALL - iTime / SECONDS + PHASE[clamp(col, 0, 117 - 1)]);
    float q = exp(-pow((s - .5) / .085, 2.));
    q *= smoothstep(9., 24., p.y / CH) * .65 + .35 * smoothstep(20., 34., p.y / CH);
    c = mix(c, LIT, q * DEPTH * smoothstep(.09, .26, pink));
  }
  // the petals
  float empty = 1. - smoothstep(.10, .22, max(c.r, max(c.g, c.b)));
  if (empty > 0.) for (int i = 0; i < 9; i++) {
    float f = float(i), k = fract(sin(f * 12.99 + 4.1) * 43758.5);
    float u = fract(iTime / (11. + 5. * k) + f / 9. + k * .07);
    vec2 at = vec2(40. + 600. * fract(k * 7.3 + f * .31) + u * 90. + 16. * sin(u * 11. + f), 260. + 110. * k + u * 560.);
    float seen = min(1., u * 8.) * pow(1. - u, .8);
    c = mix(c, PETAL, star(p - at, 3. + 2. * k) * seen * empty);
  }
  fragColor = vec4(c, here.a);
}
