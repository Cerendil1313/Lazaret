// LAZARET, le son. Aucun fichier audio : tout est fabriqué par le code (modes de résonance, frottements, bulles, souffle), puis mis en mémoire.
//
//   import { sons } from './sons.js';
//   sons.reveiller();                        // à appeler dans le premier geste du joueur (les navigateurs l'exigent) ; sans danger si répété
//   sons.jouer('coup', { force: 3, pan: -.4 });   sons.ambiance('duel');   sons.coeur(true);
//   sons.regler({ effets: .8, ambiance: .5, coupe: false });   sons.reglages   // mémorisé d'une visite à l'autre
//
// Noms : cloche pioche prise pose pose-rare pose-epique pose-legendaire lame coup os sang mort peste brume flamme soin revele piege mana sceau assaut coeur
//        passer lanterne refus obole cercueil retourne legendaire victoire defaite bouton onglet saignee rang meche enterre rituel goutte grincement crepite
// Lieux : accueil duel campagne collection cercueil descente fournaise marais silence

const TAU = Math.PI * 2;
// ------------------------------------------------------------------ petite boîte à outils (tableaux de nombres, pas de DOM : testable sous Node)
const hasard = g => () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function outils(sr, r) {
  const vide = s => new Float32Array(Math.ceil(s * sr));
  /** filtre biquad ; f peut être un nombre ou une fonction du temps */
  const filtre = (x, type, f, q = .707) => { const y = new Float32Array(x.length); let a1, a2, b0, b1, b2, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const calc = fr => { const w = TAU * Math.min(sr * .46, Math.max(12, fr)) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; if (type === 'bas') { b0 = b2 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; } else if (type === 'haut') { b0 = b2 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; } else { b0 = al / a0; b1 = 0; b2 = -b0; } a1 = -2 * c / a0; a2 = (1 - al) / a0; }; const dyn = typeof f === 'function'; if (!dyn) calc(f); for (let i = 0; i < x.length; i++) { if (dyn && i % 32 === 0) calc(f(i / sr)); const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const bruit = s => { const x = vide(s); for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x; };
  const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / sr); return x; };
  const mele = (a, b, t = 0, g = 1) => { const o = Math.round(t * sr); for (let i = 0; i < b.length && i + o < a.length; i++) if (i + o >= 0) a[i + o] += b[i] * g; return a; };
  /** banc de modes : [fréquence, amplitude, durée] ; le corps d'un objet qu'on frappe */
  const modes = (s, L) => { const x = vide(s); for (const [f, a, d, det = 0] of L) { const ph = r() * TAU, k = Math.exp(-1 / (d * sr)); let e = a; for (let i = 0; i < x.length; i++) { x[i] += e * Math.sin(TAU * f * i / sr + ph * .15) * (det ? .6 + .4 * Math.cos(TAU * det * i / sr) : 1); e *= k; if (e < 1e-5) break; } } return x; };
  /** peau ou masse : sinus dont la hauteur tombe */
  const masse = (s, f0, f1, chute, duree) => { const x = vide(s); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / chute)) / sr; x[i] = Math.sin(p) * Math.exp(-t / duree) * Math.min(1, t / .002); } return x; };
  /** craquement : impulsions très brèves qui font sonner un petit résonateur */
  const grains = (s, nb, quand, res) => { const x = vide(s); for (let k = 0; k < nb; k++) { const t0 = quand(k), [f, a, d] = res(k), o = Math.round(t0 * sr), l = Math.min(x.length - o, Math.ceil(d * 7 * sr)); for (let i = 0; i < l; i++) x[o + i] += a * Math.exp(-i / (d * sr)) * Math.sin(TAU * f * i / sr) * Math.min(1, i / 6); } return x; };
  /** bulle ou goutte : sinus qui monte en s'éteignant */
  const bulles = (s, nb, quand, fo) => { const x = vide(s); for (let k = 0; k < nb; k++) { const o = Math.round(quand(k) * sr), [f, a, d, m] = fo(k); let p = 0; const l = Math.min(x.length - o, Math.ceil(d * 6 * sr)); for (let i = 0; i < l; i++) { const t = i / sr; p += TAU * f * (1 + m * t / d) / sr; x[o + i] += a * Math.sin(p) * Math.exp(-t / d) * Math.min(1, i / 30); } } return x; };
  const sature = (x, k) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / Math.tanh(k); return x; };
  const souffle = (s, f, q, e) => env(filtre(filtre(bruit(s), 'bande', f, q), 'bas', 7000), e);
  return { sr, r, vide, filtre, bruit, env, mele, modes, masse, grains, bulles, sature, souffle, h: (a, b) => a + r() * (b - a) };
}
const pic = (t, a, d) => t < a ? t / a : Math.exp(-(t - a) / d);           // montée puis chute
const cloche_ = (t, c, l) => Math.exp(-(((t - c) / l) ** 2));              // bosse

// ------------------------------------------------------------------ recettes. Chaque son : [volume dans le mélange, part de réverbération, variantes, fonction]
const RECETTES = {
  // une cloche fendue : les partiels battent, le métal frise à l'attaque
  cloche: [.62, .55, 1, o => { const f = 172, L = []; for (const [k, a, d] of [[.5, .55, 2.6], [1, .9, 1.7], [1.19, .75, 1.3], [1.5, .34, .9], [2, .62, .95], [2.51, .30, .55], [2.98, .24, .42], [4.07, .18, .28], [5.35, .11, .17], [6.8, .07, .10]]) L.push([f * k, a, d, 1.3 + k * .9], [f * k * 1.0062, a * .55, d * .8]); let x = o.modes(4.4, L); const frise = o.env(o.sature(Float32Array.from(x), 5), t => .20 * Math.exp(-t / .16) * (.5 + .5 * Math.sign(Math.sin(TAU * 61 * t)))); o.mele(x, o.filtre(frise, 'haut', 900), 0, 1); o.mele(x, o.env(o.filtre(o.bruit(.05), 'bande', 2400, .8), t => Math.exp(-t / .006)), 0, .9); return x; }],
  pioche: [.40, .10, 4, o => { const x = o.env(o.filtre(o.filtre(o.bruit(.30), 'bande', t => 2300 + 5200 * t / .3, 1.1), 'haut', 900), t => .55 * cloche_(t, .11, .065) + .35 * cloche_(t, .19, .035)); return o.mele(x, o.grains(.30, 60, () => .02 + .22 * o.r(), () => [o.h(1800, 5200), .16 * o.r(), .0016])); }],
  prise: [.30, .08, 4, o => { const x = o.env(o.filtre(o.bruit(.22), 'bande', t => 900 + 1500 * t / .2, .9), t => cloche_(t, .06, .04) + .4 * cloche_(t, .13, .03)); return o.mele(x, o.grains(.22, 22, () => .02 + .14 * o.r(), () => [o.h(700, 2100), .18 * o.r(), .003])); }],
  pose: [.62, .22, 4, o => { const x = o.masse(.5, 128, 58, .022, .075); o.mele(x, o.env(o.filtre(o.bruit(.12), 'bas', 1500, .8), t => Math.exp(-t / .014)), 0, .85); return o.mele(x, o.grains(.5, 26, () => .015 + .20 * o.r() ** 2, () => [o.h(900, 3400), .10 * o.r(), .0022])); }],
  'pose-rare': [.62, .28, 2, o => { const x = o.vide(1.1); o.mele(x, RECETTES.pose[3](o)); return o.mele(x, o.modes(1.1, [[1420, .20, .22, 5], [2310, .15, .17], [3390, .10, .12], [4870, .06, .07]]), .008); }],
  'pose-epique': [.66, .28, 2, o => { const x = o.vide(.9); o.mele(x, RECETTES.pose[3](o)); return o.mele(x, RECETTES.os[3](o), .03, .7); }],
  'pose-legendaire': [.85, .5, 1, o => { const x = o.vide(3.2); o.mele(x, o.masse(1.6, 96, 34, .05, .42), 0, 1); o.mele(x, RECETTES.pose[3](o), 0, .8); o.mele(x, RECETTES.flamme[3](o), .12, .55); o.mele(x, o.modes(3, [[110, .30, 1.5, .7], [165, .22, 1.2, .9], [220.7, .16, 1, 1.3], [262, .12, .8]]), .10); return x; }],
  lame: [.42, .22, 3, o => { const b = o.h(.94, 1.07), x = o.env(o.filtre(o.bruit(.55), 'bande', t => (2600 + 9000 * t) * b, 2.2), t => pic(t, .035, .055) * .9); return o.mele(x, o.modes(.55, [[1870, .16, .10], [2790, .20, .16, 9], [4110, .17, .13], [5930, .12, .09, 13], [8050, .07, .06]].map(([f, a, d, k]) => [f * b, a, d, k])), .02); }],
  coup: [.80, .16, 4, o => { const x = o.masse(.45, 165, 52, .020, .085); o.mele(x, o.env(o.filtre(o.filtre(o.bruit(.2), 'bas', t => 1500 * Math.exp(-t / .05) + 260, .9), 'haut', 90), t => pic(t, .002, .036)), 0, 1.5); o.mele(x, o.bulles(.45, 7, () => .01 + .10 * o.r(), () => [o.h(260, 700), .16, .012, .8])); return o.sature(x, 1.7); }],
  os: [.55, .22, 4, o => o.grains(.5, 11, k => k < 3 ? .004 * k : .02 + .22 * o.r() ** 1.5, k => [o.h(620, 2500), (k < 3 ? .8 : .45) * (.4 + .6 * o.r()), o.h(.005, .014)])],
  sang: [.50, .14, 4, o => { const x = o.env(o.filtre(o.filtre(o.bruit(.55), 'bas', t => 2600 * Math.exp(-t / .07) + 380, 1.4), 'haut', 160), t => .8 * pic(t, .004, .045)); return o.mele(x, o.bulles(.55, 20, () => .02 + .34 * o.r() ** 1.4, () => [o.h(280, 1300), .22 * (.3 + .7 * o.r()), o.h(.008, .026), o.h(.4, 1.6)])); }],
  mort: [.86, .34, 3, o => { const x = o.vide(1.9); o.mele(x, RECETTES.coup[3](o)); o.mele(x, RECETTES.os[3](o), .04, .9); o.mele(x, RECETTES.sang[3](o), .05, .7); o.mele(x, o.masse(.7, 92, 36, .05, .16), .30, .9); o.mele(x, o.souffle(1.4, t => 620 - 330 * t, 1.5, t => .5 * cloche_(t, .34, .24)), .26); return x; }],
  peste: [.42, .20, 2, o => { const x = o.vide(1.5); for (let k = 0; k < 4; k++) { const b = o.vide(1.3), f = o.h(148, 214); let p = 0; const a = o.h(3, 8), c = o.r() * 6; for (let i = 0; i < b.length; i++) { const t = i / o.sr; p += f * (1 + .10 * Math.sin(TAU * a * t + c) + .03 * Math.sin(TAU * 27 * t)) / o.sr; b[i] = ((p % 1) * 2 - 1) * (.35 + .65 * Math.max(0, Math.sin(TAU * a * .37 * t + c))) * cloche_(t, .6, .38); } o.mele(x, o.filtre(o.filtre(b, 'haut', 420), 'bas', 2600), k * .05, .20); } return o.mele(x, o.bulles(1.5, 13, () => .05 + 1.0 * o.r(), () => [o.h(90, 260), .55, o.h(.03, .07), .9])); }],
  brume: [.58, .5, 2, o => { const x = o.souffle(3.0, t => 230 + 620 * cloche_(t, 1.15, .62), 1.15, t => cloche_(t, 1.2, .62)); o.mele(x, o.souffle(3.0, t => 900 + 900 * cloche_(t, 1.35, .5), 3.2, t => .32 * cloche_(t, 1.35, .5))); return o.mele(x, o.souffle(3, 120, .8, t => .9 * cloche_(t, 1.1, .8))); }],
  flamme: [.62, .22, 3, o => { const x = o.env(o.filtre(o.bruit(1.4), 'bas', t => 240 + 2300 * cloche_(t, .16, .12) + 420 * cloche_(t, .55, .3), .8), t => pic(t, .10, .30) * (1 + .22 * Math.sin(TAU * 11 * t + 1) + .16 * Math.sin(TAU * 23 * t))); return o.mele(x, o.grains(1.4, 46, () => .06 + 1.1 * o.r() ** 1.3, () => [o.h(900, 5200), .34 * o.r() ** 2, o.h(.0008, .004)])); }],
  crepite: [.30, .10, 3, o => o.grains(.9, 16, () => .8 * o.r(), () => [o.h(900, 5600), .6 * o.r() ** 2, o.h(.0008, .004)])],
  soin: [.42, .5, 1, o => { const x = o.vide(1.9); for (const [f, a] of [[196, .5], [293.7, .34], [392, .22], [494, .12]]) { const b = o.vide(1.9); for (let i = 0; i < b.length; i++) { const t = i / o.sr; b[i] = Math.sin(TAU * f * t + .5 * Math.sin(TAU * 4.6 * t)) * cloche_(t, .55, .36) * a; } o.mele(x, b); } return o.mele(x, o.souffle(1.6, t => 1300 + 500 * t, 1.4, t => .20 * cloche_(t, .5, .3))); }],
  revele: [.62, .42, 2, o => { const x = o.souffle(1.5, t => 340 + 2300 * Math.exp(-t / .22), 1.0, t => 1.1 * pic(t, .035, .24)); o.mele(x, o.masse(.6, 120, 46, .05, .12), .02, .8); return o.mele(x, o.modes(1.3, [[1180, .07, .4, 3], [1770, .05, .3, 4], [2650, .03, .2]]), .05); }],
  piege: [.72, .24, 2, o => { const x = o.modes(.9, [[410, .5, .07], [905, .45, .10, 17], [1630, .36, .13, 23], [2720, .25, .10], [4180, .16, .06]]); o.mele(x, o.env(o.filtre(o.bruit(.06), 'haut', 1400), t => Math.exp(-t / .005)), 0, 1.1); o.mele(x, o.masse(.3, 170, 70, .015, .05), 0, .8); return o.mele(x, o.grains(.9, 14, k => .03 + .025 * k, k => [o.h(1500, 3300), .22 * (1 - k / 15), .010])); }],
  mana: [.28, .35, 3, o => { const x = o.souffle(.6, t => 1500 + 1500 * t, 2.2, t => .6 * cloche_(t, .13, .08)); return o.mele(x, o.modes(.6, [[523, .16, .14, 6], [784, .10, .10]]), .02); }],
  sceau: [.82, .30, 2, o => { const x = o.grains(.7, 8, k => [0, .006, .013, .05, .06, .11, .16, .23][k], k => [o.h(380, 1700), k < 3 ? 1 : .5, o.h(.004, .011)]); o.mele(x, o.env(o.filtre(o.bruit(.12), 'haut', 700), t => Math.exp(-t / .008)), 0, .9); o.mele(x, o.masse(.6, 150, 44, .03, .13), .004, 1); return o.sature(x, 1.4); }],
  assaut: [.90, .42, 1, o => { const x = o.vide(1.9); for (const [t, a] of [[0, 1], [.21, .55], [.42, 1.1]]) { const p = o.modes(1.2, [[56, 1, .26], [89, .62, .17], [120, .42, .13], [129, .30, .11], [148, .24, .09]]); o.mele(p, o.env(o.filtre(o.bruit(.1), 'bas', 900), q => Math.exp(-q / .012)), 0, .6); o.mele(x, p, t, a); } return o.sature(o.mele(x, o.grains(1.9, 34, () => .02 + .75 * o.r(), () => [o.h(1700, 4600), .07 * o.r(), .009])), 1.3); }],
  coeur: [.75, .06, 1, o => { const x = o.masse(.62, 78, 40, .03, .075); o.mele(x, o.masse(.4, 66, 36, .03, .06), .235, .72); return o.filtre(x, 'bas', 160); }],
  passer: [.46, .20, 2, o => { const f = () => o.modes(.3, [[238, .8, .030], [412, .5, .024], [705, .25, .015], [1240, .10, .008]]); const x = o.vide(.5); o.mele(x, f(), 0, 1); return o.mele(x, f(), .12, .6); }],
  lanterne: [.44, .30, 2, o => { const x = o.grains(1.5, 15, k => .02 + .05 * k + .02 * o.r(), k => [o.h(1900, 4700), .5 * (1 - k / 16) * (.4 + .6 * o.r()), o.h(.006, .022)]); o.mele(x, o.filtre(RECETTES.grincement[3](o), 'bas', 1800), .12, .28); return o.mele(x, RECETTES.flamme[3](o), .38, .30); }],
  refus: [.40, .08, 1, o => { const x = o.masse(.22, 104, 78, .02, .04); return o.mele(x, o.masse(.2, 92, 70, .02, .035), .075, .8); }],
  obole: [.38, .24, 4, o => { const b = o.h(.95, 1.06), x = o.vide(.9); [[0, 1], [.10, .5], [.165, .28], [.205, .15]].forEach(([t, a]) => o.mele(x, o.modes(.6, [[2870, .5, .10, 11], [4530, .36, .08], [6980, .22, .05, 19], [9240, .12, .03]].map(([f, g, d, k]) => [f * b, g, d, k])), t, a)); return x; }],
  grincement: [.40, .30, 3, o => { const x = o.vide(1.5); let ph = 0; const f0 = o.h(62, 90); for (let i = 0; i < x.length; i++) { const t = i / o.sr, f = f0 * (1 + .8 * cloche_(t, .75, .4) + .10 * Math.sin(TAU * 3.1 * t)); ph += f / o.sr; if (ph >= 1) { ph -= 1; if (o.r() < .93) x[i] = o.h(.5, 1); } } let y = o.vide(1.5); for (const [f, q, a] of [[420, 9, 1], [870, 11, .7], [1460, 12, .5], [2380, 13, .25]]) o.mele(y, o.filtre(x, 'bande', f, q), 0, a * 3); return o.env(y, t => Math.sin(Math.PI * Math.min(1, t / 1.45)) ** .7); }],
  cercueil: [.88, .46, 1, o => { const x = o.vide(3.6); o.mele(x, RECETTES.sceau[3](o), 0, .8); o.mele(x, RECETTES.grincement[3](o), .30, .85); o.mele(x, RECETTES.os[3](o), .42, .25); o.mele(x, o.masse(1.2, 88, 32, .05, .28), 1.55, 1); o.mele(x, o.env(o.filtre(o.bruit(.3), 'bas', 700), t => Math.exp(-t / .05)), 1.55, .7); return o.mele(x, RECETTES.brume[3](o), .75, .55); }],
  retourne: [.40, .16, 3, o => { const x = o.vide(.42); o.mele(x, RECETTES.pioche[3](o), 0, .8); return o.mele(x, o.masse(.2, 210, 110, .012, .022), .17, .5); }],
  legendaire: [.95, .6, 1, o => { const x = o.vide(5); o.mele(x, o.souffle(1.0, t => 200 + 1400 * t * t, 1.2, t => .9 * Math.min(1, t / .5) ** 2 * (t < .52 ? 1 : 0)), 0, .7); o.mele(x, o.masse(2.6, 82, 28, .08, .75), .52, 1.2); o.mele(x, RECETTES.flamme[3](o), .54, .8); for (const [f, a, t] of [[82.4, .5, .55], [123.5, .34, .60], [164.8, .26, .66], [196, .22, .74], [246.9, .15, .86]]) { const b = o.vide(4.2); for (let i = 0; i < b.length; i++) { const q = i / o.sr, k = TAU * f * q; b[i] = (Math.sin(k) + .35 * Math.sin(2 * k + .3) + .16 * Math.sin(3 * k)) * pic(q, .35, 1.15) * (1 + .05 * Math.sin(TAU * 5 * q)); } o.mele(x, b, t, a * .6); } o.mele(x, RECETTES.cloche[3](o), .56, .42); return x; }],
  victoire: [.80, .6, 1, o => { const x = o.vide(6.5); const n = (f, t, d, a) => { const b = o.vide(Math.min(6.4 - t, d * 4)); for (let i = 0; i < b.length; i++) { const q = i / o.sr, k = TAU * f * q; b[i] = (Math.sin(k + .16 * Math.sin(TAU * 5.1 * q)) + .42 * Math.sin(2 * k) + .22 * Math.sin(3 * k + .4) + .10 * Math.sin(4 * k)) * pic(q, .28, d) * a; } o.mele(x, b, t); }; n(73.4, 0, 1.5, .55); n(110, .02, 1.5, .34); n(146.8, .5, 1.3, .32); n(174.6, .9, .9, .24); n(220, 1.3, 1.1, .22); n(185, 1.9, 1.4, .30); n(293.7, 1.95, 1.3, .16); n(73.4, 1.9, 1.7, .5); o.mele(x, RECETTES.assaut[3](o), 1.72, .5); return o.mele(x, RECETTES.cloche[3](o), 1.9, .5); }],
  defaite: [.80, .62, 1, o => { const x = o.vide(6); o.mele(x, o.souffle(1.0, t => 2600 * Math.exp(-t / .16) + 300, .9, t => pic(t, .012, .16)), 0, .9); const n = (f0, f1, t, d, a) => { const b = o.vide(5); let p = 0; for (let i = 0; i < b.length; i++) { const q = i / o.sr; p += TAU * (f1 + (f0 - f1) * Math.exp(-q / 1.3)) / o.sr; b[i] = (Math.sin(p) + .3 * Math.sin(2 * p) + .12 * Math.sin(3 * p)) * pic(q, .5, d) * a; } o.mele(x, b, t); }; n(98, 73.4, .35, 1.6, .55); n(116.5, 87.3, .45, 1.5, .36); n(155.6, 110, .6, 1.2, .2); return o.mele(x, o.filtre(RECETTES.cloche[3](o), 'bas', 700), 1.5, .55); }],
  bouton: [.34, .10, 3, o => { const x = o.modes(.16, [[640, .5, .012], [1310, .4, .010], [2450, .22, .007]]); return o.mele(x, o.masse(.1, 190, 120, .008, .014), 0, .6); }],
  onglet: [.26, .08, 3, o => o.env(o.filtre(o.bruit(.14), 'bande', t => 2200 + 2600 * t / .12, 1.0), t => cloche_(t, .045, .028))],
  saignee: [.50, .34, 2, o => o.bulles(1.0, 9, k => [.0, .03, .16, .19, .34, .37, .52, .70, .74][k], k => [k % 2 ? o.h(900, 1500) : o.h(420, 640), k % 2 ? .28 : .6, o.h(.020, .042), .7])],
  goutte: [.34, .6, 4, o => o.bulles(.5, 2, k => k * .028, k => [k ? o.h(1100, 1900) : o.h(520, 760), k ? .4 : .7, o.h(.018, .034), .55])],
  rang: [.86, .55, 1, o => { const x = o.vide(4.4); o.mele(x, RECETTES.assaut[3](o), 0, .7); o.mele(x, RECETTES.flamme[3](o), .42, .8); return o.mele(x, RECETTES.cloche[3](o), .44, .8); }],
  meche: [.22, .04, 2, o => o.mele(o.env(o.filtre(o.bruit(.5), 'haut', 3800), t => .22 * Math.sin(Math.PI * t / .5)), RECETTES.crepite[3](o), 0, .5)],
  enterre: [.66, .16, 3, o => { const x = o.env(o.filtre(o.bruit(.8), 'bas', t => 1700 * Math.exp(-t / .2) + 240, .7), t => pic(t, .03, .11)); o.mele(x, o.masse(.4, 110, 50, .03, .08), .03, .8); return o.mele(x, o.grains(.8, 70, () => .04 + .55 * o.r() ** 1.6, () => [o.h(350, 1900), .16 * o.r(), .004])); }],
  rituel: [.56, .48, 2, o => { const x = o.souffle(1.6, t => 260 + 900 * cloche_(t, .5, .25), 2.4, t => .9 * cloche_(t, .5, .28)); return o.mele(x, o.modes(1.6, [[98, .4, .5, 2], [147, .26, .42, 3], [207.6, .16, .34]]), .12); }],
};

/** fabrique un son (utilisable sous Node pour l'écouter ou le mesurer) */
export function fabriquer(nom, sr = 44100, variante = 0) {
  const rec = RECETTES[nom]; if (!rec) return null; const x = rec[3](outils(sr, hasard(nom.length * 7919 + variante * 104729 + 17))); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); const k = m ? .92 / m : 1, q = Math.min(x.length, Math.round(.012 * sr)); for (let i = 0; i < x.length; i++) x[i] *= k * Math.min(1, (x.length - i) / q); return x;
}
export const NOMS_SONS = Object.keys(RECETTES);

// ------------------------------------------------------------------ lecture
const CLE = 'lazaret.sons'; const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
const reglages = { effets: .8, ambiance: .55, coupe: false, ...lire() };
let ctx = null, sortie, sec, eau, busAmb; const tampons = new Map(), der = new Map(); let amb = null, lieu = null, coeurT = 0;

function contexte() {
  if (ctx) return ctx; const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; ctx = new A({ latencyHint: 'interactive' }); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .22;
  sortie = ctx.createGain(); sortie.connect(comp); comp.connect(ctx.destination); sec = ctx.createGain(); sec.connect(sortie); busAmb = ctx.createGain(); busAmb.connect(sortie);
  // une crypte : 2,4 s de queue sombre, tirée d'un bruit qui perd ses aigus
  const l = Math.round(2.4 * ctx.sampleRate), ir = ctx.createBuffer(2, l, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), r = hasard(91 + c); let y = 0; for (let i = 0; i < l; i++) { const t = i / l, k = .62 - .56 * Math.min(1, t * 1.6); y += k * ((r() * 2 - 1) - y); d[i] = y * Math.exp(-t * 5.2) * Math.min(1, i / 260); } for (const [ms, a] of [[13, .5], [23, .4], [37, .33], [53, .25]]) d[Math.round((ms + c * 3) * ctx.sampleRate / 1000)] += a; }
  const conv = ctx.createConvolver(); conv.buffer = ir; eau = ctx.createGain(); eau.connect(conv); const g = ctx.createGain(); g.gain.value = .55; conv.connect(g); g.connect(sortie); appliquer(); return ctx;
}
function appliquer() { if (!ctx) return; const t = ctx.currentTime, v = reglages.coupe ? 0 : 1; sortie.gain.setTargetAtTime(v, t, .03); sec.gain.setTargetAtTime(reglages.effets, t, .03); eau.gain.setTargetAtTime(reglages.effets, t, .03); busAmb.gain.setTargetAtTime(reglages.ambiance, t, .15); }
function tampon(nom, v) { const cle = nom + v; let b = tampons.get(cle); if (!b) { const x = fabriquer(nom, ctx.sampleRate, v); if (!x) return null; b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); tampons.set(cle, b); } return b; }

// ------------------------------------------------------------------ ambiances : vent, bourdon, et de rares événements. Rien ne boucle, rien ne se répète.
const LIEUX = {
  accueil: { vent: [.50, 340, .8], bourdon: [.10, [55, 82.5]], evts: [[9, 22, 'cloche', .10], [6, 15, 'grincement', .07]] },
  duel: { vent: [.17, 210, .6], bourdon: [.17, [49, 73.6, 98.4]], evts: [[5, 13, 'goutte', .16], [14, 32, 'grincement', .06], [18, 40, 'lanterne', .06]] },
  campagne: { vent: [.36, 260, .7], bourdon: [.13, [43.7, 65.4]], evts: [[4, 11, 'goutte', .14], [15, 34, 'cloche', .06]] },
  collection: { vent: [.08, 180, .5], bourdon: [.07, [65.4, 98]], evts: [[2, 7, 'crepite', .16], [16, 36, 'grincement', .07], [10, 26, 'onglet', .06]] },
  cercueil: { vent: [.14, 160, .6], bourdon: [.22, [41.2, 61.7, 82.6]], evts: [[4, 10, 'goutte', .18], [2, 6, 'crepite', .10]] },
  descente: { vent: [.40, 150, 1.4], bourdon: [.24, [36.7, 55, 58.2]], evts: [[3, 9, 'goutte', .20], [12, 28, 'os', .06], [18, 40, 'mort', .035]] },
  fournaise: { vent: [.30, 420, .5], bourdon: [.18, [46.2, 69.3]], evts: [[.3, 1.4, 'crepite', .30], [6, 14, 'flamme', .10]] },
  marais: { vent: [.22, 300, .6], bourdon: [.12, [51.9, 77.8]], evts: [[2, 6, 'peste', .06], [2, 6, 'goutte', .18]] },
};
function lancerAmbiance(nom) {
  const L = LIEUX[nom]; if (!L) return null; const t = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 3); g.connect(busAmb); const src = [], lfo = (f, prof, cible, ph = 0) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = f; a.gain.value = prof; o.connect(a); a.connect(cible); o.start(t + ph); src.push(o); };
  const [gv, fv, ag] = L.vent; if (!lancerAmbiance.b) { const n = ctx.sampleRate * 6, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = hasard(7 + c * 31); let y = 0; for (let i = 0; i < n; i++) { y = .985 * y + .15 * (r() * 2 - 1); d[i] = y; } for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000); } b._fin = n - 4000; lancerAmbiance.b = b; }
  for (let k = 0; k < 2; k++) { const s = ctx.createBufferSource(); s.buffer = lancerAmbiance.b; s.loop = true; s.loopEnd = lancerAmbiance.b._fin / ctx.sampleRate; s.playbackRate.value = k ? .83 : 1; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fv * (k ? 2.3 : 1); f.Q.value = k ? 2.4 : .7; const a = ctx.createGain(); a.gain.value = gv * (k ? .22 : 1); s.connect(f); f.connect(a); a.connect(g); lfo(.043 + k * .031, fv * .42 * ag, f.frequency); lfo(.071 + k * .027, gv * (k ? .14 : .42) * ag, a.gain); s.start(t, k * 1.7); src.push(s); }
  const [gb, fs] = L.bourdon, bas = ctx.createBiquadFilter(); bas.type = 'lowpass'; bas.frequency.value = 260; const ab = ctx.createGain(); ab.gain.value = gb; bas.connect(ab); ab.connect(g); lfo(.057, gb * .35, ab.gain); lfo(.083, 90, bas.frequency); for (const f of fs) for (const d of [-.35, .4]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = d * 9; const q = ctx.createGain(); q.gain.value = .5 / fs.length; o.connect(q); q.connect(bas); o.start(t); src.push(o); }
  const minut = []; const prevoir = (i, [a, b, n, v]) => { minut[i] = setTimeout(() => { if (!document.hidden && !reglages.coupe) sons.jouer(n, { volume: v * (.6 + .4 * Math.random()) * reglages.ambiance / Math.max(.05, reglages.effets), pan: Math.random() * 1.6 - .8, loin: true }); prevoir(i, [a, b, n, v]); }, (a + Math.random() * (b - a)) * 1000); }; L.evts.forEach((e, i) => prevoir(i, e));
  return () => { minut.forEach(clearTimeout); const q = ctx.currentTime; g.gain.cancelScheduledValues(q); g.gain.setValueAtTime(g.gain.value, q); g.gain.linearRampToValueAtTime(0, q + 2.2); setTimeout(() => { src.forEach(s => { try { s.stop(); } catch { /* déjà arrêté */ } }); g.disconnect(); }, 2400); };
}

export const sons = {
  reglages, noms: NOMS_SONS, lieux: [...Object.keys(LIEUX), 'silence'],
  /** premier geste du joueur : crée et réveille le son, prépare les bruits courants pendant les temps morts */
  reveiller() { const c = contexte(); if (!c) return; if (c.state === 'suspended') c.resume(); if (lieu && !amb) amb = lancerAmbiance(lieu); if (!sons._pret) { sons._pret = true; const file = ['bouton', 'pioche', 'prise', 'pose', 'coup', 'lame', 'sang', 'os', 'mort', 'passer', 'cloche', 'brume', 'sceau', 'assaut', 'refus'].flatMap(n => Array.from({ length: RECETTES[n][2] }, (_, v) => [n, v])); const suite = globalThis.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 60)); const pas = d => { while (file.length && d.timeRemaining() > 6) { const [n, v] = file.shift(); tampon(n, v); } if (file.length) suite(pas); }; suite(pas); } },
  /** volume 0..1, pan -1..1, force 1..8 (plus fort et plus grave), retard en secondes, loin : presque tout dans la réverbération */
  jouer(nom, { volume = 1, pan = 0, force = 0, retard = 0, loin = false } = {}) {
    const rec = RECETTES[nom]; if (!rec || !ctx || ctx.state !== 'running' || reglages.coupe) return 0; const [g, rev, nv] = rec, v = nv > 1 ? ((der.get(nom) ?? -1) + 1 + (Math.random() * (nv - 1) | 0)) % nv : 0; der.set(nom, v); const b = tampon(nom, v); if (!b) return 0; const t = ctx.currentTime + retard, s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = (nv > 1 ? .965 + Math.random() * .07 : 1) * (force ? 1.06 - Math.min(8, force) * .022 : 1);
    const a = ctx.createGain(); a.gain.value = g * volume * (force ? .72 + Math.min(8, force) * .07 : 1); s.connect(a); let fin = a; if (pan && ctx.createStereoPanner) { fin = ctx.createStereoPanner(); fin.pan.value = pan; a.connect(fin); } if (!loin) fin.connect(sec); const e = ctx.createGain(); e.gain.value = loin ? 1.5 : rev; fin.connect(e); e.connect(eau); s.start(t); return b.duration * 1000;
  },
  /** change de lieu en fondu ; 'silence' pour couper */
  ambiance(nom) { if (nom === lieu) return; lieu = nom; amb?.(); amb = null; if (ctx && ctx.state === 'running' && LIEUX[nom]) amb = lancerAmbiance(nom); },
  /** le cœur bat tant que la vie est basse ; plus elle est basse, plus il est rapide (urgence 0..1) */
  coeur(actif, urgence = .4) { clearTimeout(coeurT); coeurT = 0; if (!actif) return; const bat = () => { sons.jouer('coeur', { volume: .55 + .45 * urgence }); coeurT = setTimeout(bat, 1250 - 480 * urgence); }; bat(); },
  regler(o) { Object.assign(reglages, o); try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch { /* navigation privée */ } appliquer(); return reglages; },
  couper(v = !reglages.coupe) { return sons.regler({ coupe: v }).coupe; },
};
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sons.reveiller(), { once: true, capture: true }); }
