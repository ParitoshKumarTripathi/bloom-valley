// Time of day → light colours. t in hours. Pure function (portable).
import { clamp, lerp, mix3, norm, sstep } from '../core/math.js';
const K = [ // hour, sunColour×intensity, skyTop, skyHorizon, ambientSky, ambientGround, fog, fogDensity, exposure, night
  [0, [.20, .28, .55], [.012, .025, .085], [.045, .08, .19], [.13, .18, .36], [.05, .06, .10], [.05, .08, .18], .0011, .82, 1],
  [5, [.24, .30, .55], [.02, .04, .13], [.14, .14, .28], [.16, .20, .38], [.06, .06, .10], [.10, .11, .22], .0014, 1.3, .9],
  [6.6, [2.6, 1.35, .72], [.12, .24, .52], [.95, .60, .46], [.42, .40, .56], [.26, .19, .17], [.80, .58, .55], .0015, .6, .25],
  [8.5, [4.3, 3.68, 2.86], [.26, .50, .90], [.86, 1.0, 1.12], [.50, .60, .80], [.31, .28, .21], [.56, .68, .86], .0009, .50, 0],
  [15, [4.5, 4.05, 3.34], [.24, .49, .92], [.84, 1.0, 1.14], [.50, .62, .84], [.31, .29, .22], [.53, .67, .88], .0008, .50, 0],
  [18, [4.4, 2.45, 1.15], [.13, .21, .46], [.95, .60, .40], [.42, .42, .60], [.28, .21, .17], [.78, .58, .50], .0011, .60, .12],
  [19.4, [1.5, .62, .42], [.06, .09, .28], [.62, .30, .32], [.30, .28, .48], [.14, .11, .14], [.38, .25, .36], .0015, .8, .7],
  [20.6, [.24, .30, .55], [.018, .035, .12], [.09, .11, .26], [.16, .20, .40], [.06, .06, .11], [.07, .09, .21], .0012, .82, 1],
  [24, [.20, .28, .55], [.012, .025, .085], [.045, .08, .19], [.13, .18, .36], [.05, .06, .10], [.05, .08, .18], .0011, .82, 1]];
export function atmosphere(t) {
  t = ((t % 24) + 24) % 24; let i = 0; while (K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], f = sstep(a[0], b[0], t), m = k => typeof a[k] === 'number' ? lerp(a[k], b[k], f) : mix3(a[k], b[k], f);
  // The sun is pinned to the picture's flattering front-left angle by day and dips toward the horizon at dawn and dusk
  const day = clamp((t - 6) / 13), h = Math.sin(day * Math.PI), moon = m(9) > .8; const dir = moon ? norm([.45, .62, -.5]) : norm([lerp(-.95, -.42, day), Math.max(.16, .16 + .62 * Math.pow(h, .7)), lerp(.35, .62, h)]);
  return { sunDir: dir, sunCol: m(1), skyTop: m(2), skyHor: m(3), ambSky: m(4), ambGnd: m(5), fog: m(6), fogDensity: m(7), exposure: m(8), night: m(9) };
}
