// LAZARET, effets de jeu. Une toile WebGL transparente au-dessus du plateau, des planches issues de simulations de fluide, zéro forme plate.
//
//   import { creerFx } from './fx.js';
//   const fx = creerFx(document.querySelector('.toile-fx'));      // pixels CSS, origine = coin haut gauche de la toile
//   fx.regler({ unite: 68 });                                     // largeur d'une stèle : tout est à cette échelle
//   const ms = fx.coup(x, y, { force: 3, angle: 0 });             // chaque effet renvoie le temps à attendre avant l'événement suivant
//   fx.centre(element)                                            // -> [x, y] du centre d'un élément, dans le repère de la toile
//
// Effets : pose coup sang mort cadavre peste feu soin revele legendaire sceau saignee ame mana brume enterre bouclier cercueil carte victoire defaite secouer
// La boucle s'arrête d'elle-même dès qu'il n'y a plus rien à dessiner. Si le téléphone peine, la qualité baisse toute seule.

const MAT = new URL('./matieres/', import.meta.url).href;
const reduit = matchMedia('(prefers-reduced-motion: reduce)');
const FUMEE = 0, FLAMME = 1, TACHE = 2, LUEUR = 3, ECLAT = 4, GOUTTE = 5, TRAIT = 6, VOILE = 7, MOUCHE = 8;

const VS = `attribute vec2 k; attribute vec2 o; attribute vec4 g; attribute vec4 c; attribute vec4 p; uniform vec2 vue; varying vec2 v; varying vec4 C; varying vec4 P; varying float M; varying float R;
void main(){ float a=cos(g.z), b=sin(g.z); vec2 q=k*g.xy; q=vec2(q.x*a-q.y*b,q.x*b+q.y*a)+o; gl_Position=vec4(q.x/vue.x*2.-1.,1.-q.y/vue.y*2.,0.,1.); v=k*.5+.5; C=c; P=p; M=g.w; R=g.z; }`;
const FS = `precision mediump float; varying vec2 v; varying vec4 C; varying vec4 P; varying float M; varying float R; uniform sampler2D fumee, flamme, sang;
vec2 cel(vec2 u,float f,vec2 n){ float i=floor(f); return (vec2(mod(i,n.x),floor(i/n.x))+u)/n; }
void main(){ vec2 q=v*2.-1.; vec4 s=vec4(0.);
 if(M<.5){ float f=min(P.x,34.98); vec4 a=mix(texture2D(fumee,cel(v,f,vec2(6.))),texture2D(fumee,cel(v,f+1.,vec2(6.))),fract(f)); float al=smoothstep(P.y,P.y+.30+.65*P.z,a.r)*a.r*C.a; vec2 l=vec2(cos(R),-sin(R)); float lu=mix(a.g,.5+.5*dot(normalize(q+.001),vec2(-l.x-l.y*0.,-.7)),.28); s=vec4(C.rgb*(.30+.98*lu)*al,al*(1.-P.w)); }
 else if(M<1.5){ vec2 u=vec2(v.x,v.y); float f=mod(P.x,32.); float h=mix(texture2D(flamme,cel(u,f,vec2(8.,4.))).r,texture2D(flamme,cel(u,mod(f+1.,32.),vec2(8.,4.))).r,fract(f)); h*=1.-.86*smoothstep(.66,.90,v.y); h=max(0.,h-P.y); vec3 c=vec3(1.,.24,.03)*smoothstep(.015,.26,h)+vec3(.55,.42,.08)*smoothstep(.20,.55,h)+vec3(.30,.42,.40)*smoothstep(.55,.95,h); float al=smoothstep(.01,.20,h)*C.a; s=vec4(c*C.rgb*al*1.25,al*.30); }
 else if(M<2.5){ vec2 n=vec2(4.,2.); vec4 a=texture2D(sang,cel(v,P.x,n)); vec2 e=vec2(1.6/768.,1.6/384.); vec2 b=cel(v,P.x,n); float hx=texture2D(sang,b+vec2(e.x,0.)).r-texture2D(sang,b-vec2(e.x,0.)).r, hy=texture2D(sang,b+vec2(0.,e.y)).r-texture2D(sang,b-vec2(0.,e.y)).r; float ok=smoothstep(a.g,a.g+.07,P.y); float al=a.b*ok*C.a;
   float ca=cos(R),sa=sin(R); vec2 w=vec2(hx*ca-hy*sa,hx*sa+hy*ca); vec3 no=normalize(vec3(-w*3.4,1.)); float sp=pow(max(dot(no,normalize(vec3(-.45,-.62,.92))),0.),46.); vec3 c=mix(vec3(.40,.014,.018),vec3(.13,.003,.006),a.r)*C.rgb; c=mix(c+vec3(1.,.72,.62)*sp*.62,c*vec3(.62,.60,.62),P.z); s=vec4(c*al,al); }
 else if(M<3.5){ float d=dot(q,q); float a=max(0.,exp(-d*4.6)-.010)*C.a; s=vec4(C.rgb*a,a*(1.-P.w)); }
 else if(M<4.5){ float x=max(.16,abs(cos(P.x))); vec2 u=vec2(q.x/x,q.y); float b=0.; for(int i=0;i<5;i++){ float fi=float(i); float an=fi*1.2566+P.z*6.28+sin(P.z*40.+fi*2.3)*.42; b=max(b,dot(u,vec2(cos(an),sin(an)))/(.50+.38*fract(P.z*7.3+fi*.37))); } float al=(1.-smoothstep(.84,1.,b))*C.a; s=vec4(C.rgb*(.42+.75*abs(cos(P.x+.7)))*al,al); }
 else if(M<5.5){ float r=length(q); float al=smoothstep(1.,.78,r)*C.a; float sp=smoothstep(.36,.0,length(q-vec2(-.30,-.34))); s=vec4((C.rgb*(.55+.6*(1.-r))+sp*.55)*al,al); }
 else if(M<6.5){ float al=pow(max(0.,1.-abs(q.y)),2.2)*pow(max(0.,1.-abs(q.x)),.8)*smoothstep(-1.,.4,q.x+.2)*C.a; s=vec4(C.rgb*al,al*(1.-P.w)); }
 else if(M<7.5){ float al=smoothstep(P.x,P.y,length(q))*C.a; s=vec4(C.rgb*al,al); }
 else { float co=smoothstep(.46,.30,length(q*vec2(1.,1.9))); float ai=smoothstep(.55,.38,length((abs(q)-vec2(.34,.30))*vec2(1.2,1.7)))*(.25+.35*P.x); float al=max(co,ai)*C.a; s=vec4(C.rgb*al*(co>.1?1.:2.6),al); }
 if(s.a<.002&&dot(s.rgb,s.rgb)<.00001) discard; gl_FragColor=s; }`;

const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const TAU = Math.PI * 2, borne = (x, a, b) => x < a ? a : x > b ? b : x;
const C = { poussiere: [.46, .44, .40], pierre: [.40, .43, .42], brume: [.60, .68, .65], brumeSombre: [.34, .39, .38], suie: [.10, .095, .09], os: [.86, .78, .62], fer: [.34, .34, .33], etain: [.80, .86, .85], sang: [.52, .02, .025], cire: [.46, .03, .035], peste: [.50, .60, .22], braise: [1, .42, .10], flamme: [1, .62, .24], follet: [.70, .90, .90], aube: [.95, .80, .55], ame: [.74, .86, .84] };
const RARETE = { commune: C.pierre, rare: C.etain, epique: C.os, legendaire: C.flamme };

export function creerFx(toile, options = {}) {
  let unite = options.unite || 68, qual = 1, W = 0, H = 0, dpr = 1, raf = 0, der = 0, lent = 0, gl = null, d2 = null, prog, buf, pret = false;
  const P = [], libre = [], MAX = 900, V = 16, data = new Float32Array(MAX * 4 * V), COINS = [-1, -1, 1, -1, 1, 1, -1, 1];

  // ---------------------------------------------------------------- mise en route
  try { gl = toile.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); } catch { /* repli 2D */ }
  if (gl) demarrerGl(); else { d2 = toile.getContext('2d'); pret = true; }
  function demarrerGl() {
    const s = (t, x) => { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('fx : ' + gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, s(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, s(gl.FRAGMENT_SHADER, FS)); ['k', 'o', 'g', 'c', 'p'].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); gl.useProgram(prog);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); [2, 2, 4, 4, 4].reduce((o, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, V * 4, o * 4); return o + n; }, 0);
    const ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) ix.set([0, 1, 2, 0, 2, 3].map(n => n + i * 4), i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    Promise.all(['fumee', 'flamme', 'sang'].map((n, i) => new Promise(ok => { const t = gl.createTexture(), im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x); gl.uniform1i(gl.getUniformLocation(prog, n), i); ok(); }; im.onerror = ok; im.src = MAT + 'fx-' + n + '.webp'; }))).then(() => { pret = true; reveil(); });
  }
  toile.addEventListener('webglcontextlost', e => { e.preventDefault(); pret = false; cancelAnimationFrame(raf); raf = 0; }); toile.addEventListener('webglcontextrestored', demarrerGl);
  function mesure() { const w = toile.clientWidth || innerWidth, h = toile.clientHeight || innerHeight, k = Math.min(qual < .8 ? 1 : 1.6, devicePixelRatio || 1); if (w !== W || h !== H || k !== dpr) { W = w; H = h; dpr = k; toile.width = Math.round(w * k); toile.height = Math.round(h * k); if (gl) { gl.viewport(0, 0, toile.width, toile.height); gl.uniform2f(gl.getUniformLocation(prog, 'vue'), W, H); } } }

  // ---------------------------------------------------------------- particules
  /** m mode, x y, vx vy, g gravité, f frottement, vie (s), d délai, s0 s1 tailles, et étirement, r rotation, vr, c couleur, a alpha, in/out fondus (part de vie), add additif 0..1, i0 i1 images, e0 e1 érosion, z graine, tb turbulence */
  function p(o) { if (P.length >= MAX * qual) return; const q = libre.pop() || {}; q.m = o.m; q.x = o.x; q.y = o.y; q.vx = o.vx || 0; q.vy = o.vy || 0; q.g = o.g || 0; q.f = o.f ?? 0; q.vie = o.vie || 1; q.t = -(o.d || 0); q.s0 = o.s0 ?? 10; q.s1 = o.s1 ?? q.s0; q.et = o.et || 1; q.r = o.r || 0; q.vr = o.vr || 0; q.c = o.c || C.pierre; q.a = o.a ?? 1; q.en = o.en ?? .08; q.so = o.so ?? .4; q.add = o.add || 0; q.i0 = o.i0 || 0; q.i1 = o.i1 ?? q.i0; q.e0 = o.e0 || 0; q.e1 = o.e1 ?? q.e0; q.z = o.z ?? Math.random(); q.tb = o.tb || 0; q.fil = o.fil || null; q.sens = !!o.sens; P.push(q); reveil(); return q; }
  const n = x => Math.max(1, Math.round(x * qual * (reduit.matches ? .3 : 1))), u = x => x * unite / 68;
  const fume = (x, y, o = {}) => p({ m: FUMEE, x, y, r: R(TAU), vr: R(-.5, .5), i0: 0, i1: 35, vie: R(.8, 1.3), s0: u(24), s1: u(60), a: .6, en: .06, so: .45, e0: .02, e1: .16, f: 2.2, z: .30, ...o });
  const braise = (x, y, o = {}) => p({ m: LUEUR, x, y, c: C.braise, add: 1, s0: u(R(1.6, 3.6)), s1: u(.6), vie: R(.7, 1.8), f: 1.3, g: u(-46), tb: u(70), a: 1, so: .5, ...o });

  function avance(dt) {
    let w = 0; for (let i = 0; i < P.length; i++) { const q = P[i]; q.t += dt; if (q.t >= q.vie) { libre.push(q); continue; } if (q.t > 0) { if (q.fil) { const k = borne(q.t / q.vie, 0, 1), e = k * k * (3 - 2 * k), [x0, y0, x1, y1, x2, y2] = q.fil; q.x = (1 - e) * (1 - e) * x0 + 2 * e * (1 - e) * x1 + e * e * x2; q.y = (1 - e) * (1 - e) * y0 + 2 * e * (1 - e) * y1 + e * e * y2; } else { const k = Math.exp(-q.f * dt); q.vx *= k; q.vy = q.vy * k + q.g * dt; if (q.tb) { q.vx += Math.sin(q.t * 7.3 + q.z * 40) * q.tb * dt; q.vy += Math.cos(q.t * 5.9 + q.z * 70) * q.tb * .6 * dt; } q.x += q.vx * dt; q.y += q.vy * dt; } q.r = q.sens ? Math.atan2(q.vy, q.vx) : q.r + q.vr * dt; } P[w++] = q; } P.length = w;
  }
  function dessine() {
    let b = 0; for (const q of P) { if (q.t <= 0) continue; const k = q.t / q.vie, al = q.a * Math.min(1, k / Math.max(.001, q.en)) * Math.min(1, (1 - k) / Math.max(.001, q.so)); if (al < .004) continue; const s = q.s0 + (q.s1 - q.s0) * (1 - (1 - k) * (1 - k)), sx = s * q.et * .5, sy = s * .5, fr = q.m === ECLAT || q.m === MOUCHE ? q.i0 + q.t * q.i1 : q.i0 + (q.i1 - q.i0) * k, er = q.m === TACHE ? Math.min(1.3, q.t / .24) : q.m === VOILE ? q.e0 : q.e0 + (q.e1 - q.e0) * k, z = q.m === TACHE ? borne((k - .35) * 1.6, 0, 1) : q.z;
      for (let j = 0; j < 4; j++) { const f = (b * 4 + j) * V; data[f] = COINS[j * 2]; data[f + 1] = COINS[j * 2 + 1]; data[f + 2] = q.x; data[f + 3] = q.y; data[f + 4] = sx; data[f + 5] = sy; data[f + 6] = q.r; data[f + 7] = q.m; data[f + 8] = q.c[0]; data[f + 9] = q.c[1]; data[f + 10] = q.c[2]; data[f + 11] = al; data[f + 12] = q.m === MOUCHE ? .5 + .5 * Math.sin(q.t * 160 + q.z * 9) : q.m === VOILE ? q.i0 : fr; data[f + 13] = er; data[f + 14] = z; data[f + 15] = q.add; } if (++b >= MAX) break; }
    if (gl) { gl.clear(gl.COLOR_BUFFER_BIT); if (b) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, b * 4 * V)); gl.drawElements(gl.TRIANGLES, b * 6, gl.UNSIGNED_SHORT, 0); } } else dessine2d();
  }
  /** repli sans WebGL : moins riche, mais jamais vide */
  function dessine2d() { d2.setTransform(dpr, 0, 0, dpr, 0, 0); d2.clearRect(0, 0, W, H); for (const q of P) { if (q.t <= 0) continue; const k = q.t / q.vie, al = q.a * Math.min(1, k / q.en) * Math.min(1, (1 - k) / q.so), s = (q.s0 + (q.s1 - q.s0) * k) * .5, c = q.c.map(x => Math.round(x * 255)).join(); if (q.m === VOILE) { d2.fillStyle = `rgba(${c},${al * .7})`; d2.fillRect(0, 0, W, H); continue; } d2.globalCompositeOperation = q.add > .5 ? 'lighter' : 'source-over'; const g = d2.createRadialGradient(q.x, q.y, 0, q.x, q.y, Math.max(.5, s)); const dur = q.m === GOUTTE || q.m === ECLAT; g.addColorStop(0, `rgba(${c},${al * (q.m === FUMEE ? .45 : 1)})`); g.addColorStop(dur ? .8 : .4, `rgba(${c},${al * (dur ? 1 : .3)})`); g.addColorStop(1, `rgba(${c},0)`); d2.fillStyle = g; d2.beginPath(); d2.arc(q.x, q.y, Math.max(.5, s), 0, TAU); d2.fill(); } d2.globalCompositeOperation = 'source-over'; }
  function boucle(m) {
    raf = 0; if (!pret) return; mesure(); const dt = Math.min(.05, (m - der) / 1000 || .016); if (der && m - der < 200) { lent += ((m - der) > 24 ? 1 : -.5); lent = Math.max(0, lent); if (lent > 24 && qual > .55) { qual -= .2; lent = 0; } } der = m; avance(dt); dessine(); if (P.length) raf = requestAnimationFrame(boucle); else { der = 0; }
  }
  function reveil() { if (!raf && pret && P.length) raf = requestAnimationFrame(boucle); }
  const attendre = (ms, f) => setTimeout(f, ms);

  // ---------------------------------------------------------------- effets
  const fx = {
    regler(o) { if (o.unite) unite = o.unite; if (o.qualite) qual = o.qualite; return fx; },
    centre(el, dx = .5, dy = .5) { const a = toile.getBoundingClientRect(), b = el.getBoundingClientRect(); return [b.left - a.left + b.width * dx, b.top - a.top + b.height * dy]; },
    get actif() { return P.length; },
    vider() { P.length = 0; if (gl) gl.clear(gl.COLOR_BUFFER_BIT); else d2?.clearRect(0, 0, W, H); },
    /** pour les captures et les tests : avance de `s` secondes et dessine, sans horloge */
    avancer(s) { mesure(); for (let t = 0; t < s; t += 1 / 60) avance(1 / 60); dessine(); },

    /** secousse d'un élément (translation amortie) */
    secouer(el, force = 1) { if (reduit.matches || !el?.animate) return 0; const k = []; for (let i = 0; i <= 9; i++) { const a = force * 5 * (1 - i / 9) ** 1.6; k.push({ transform: `translate(${(i % 2 ? 1 : -1) * a}px, ${R(-a, a) * .6}px)` }); } el.animate(k, { duration: 260 + force * 60, easing: 'linear' }); return 120; },

    /** une carte touche la pierre */
    pose(x, y, rarete = 'commune') {
      const c = rarete === 'commune' ? C.poussiere : C.pierre, b = y + u(44);
      for (let i = 0; i < n(13); i++) { const s = i % 2 ? 1 : -1, k = R(); fume(x + s * u(30) * k, b - u(R(0, 10)), { vx: s * u(R(40, 130)) * (.4 + k), vy: u(R(-34, -4)), s0: u(R(16, 26)), s1: u(R(44, 78)), a: .46, c, vie: R(.6, 1.1), so: .7 }); }
      for (let i = 0; i < n(9); i++) p({ m: ECLAT, x: x + u(R(-32, 32)), y: b, vx: u(R(-70, 70)), vy: u(R(-150, -50)), g: u(560), vie: R(.35, .65), s0: u(R(2, 5)), i1: R(6, 20), r: R(TAU), vr: R(-8, 8), c: rarete === 'epique' ? C.os : C.pierre, so: .2 });
      if (rarete === 'rare') for (let i = 0; i < n(10); i++) p({ m: LUEUR, x: x + u(R(-36, 36)), y: y + u(R(-46, 46)), vy: u(-14), vie: R(.4, .9), d: R(.25), s0: u(R(3, 7)), s1: 0, c: C.etain, add: 1, a: .9 });
      if (rarete === 'epique') { for (let i = 0; i < n(12); i++) p({ m: ECLAT, x: x + u(R(-20, 20)), y: y + u(R(-30, 30)), vx: u(R(-130, 130)), vy: u(R(-190, -20)), g: u(520), vie: R(.5, .9), s0: u(R(4, 9)), et: R(.5, 1), i1: R(6, 16), r: R(TAU), vr: R(-7, 7), c: C.os, so: .25 }); p({ m: LUEUR, x, y, s0: u(150), s1: u(210), c: C.os, a: .34, add: 1, vie: .5, so: .8 }); }
      if (rarete === 'legendaire') return fx.legendaire(x, y);
      return 240;
    },

    /** frappe : acier, étincelles, puis le sang. angle en radians (0 = vers le haut). { sec:true } pour une armure ou un os */
    coup(x, y, { force = 2, angle = 0, sec = false } = {}) {
      const a0 = angle - Math.PI / 2, f = Math.min(8, force);
      for (let i = 0; i < 2; i++) { const a = a0 + (i ? .55 : -.5) + R(-.12, .12); p({ m: TRAIT, x: x + Math.cos(a) * u(4), y: y + Math.sin(a) * u(4), r: a, s0: u(9 + f * 1.4), s1: u(2), et: u(1) * (9 + f), c: [1, .93, .82], add: .9, vie: .17, d: i * .035, en: .15, so: .7 }); }
      p({ m: LUEUR, x, y, s0: u(60 + f * 10), s1: u(90 + f * 14), c: sec ? [1, .8, .5] : [1, .5, .34], a: .8, add: 1, vie: .16, en: .05, so: .8 });
      for (let i = 0; i < n(sec ? 20 : 9); i++) { const a = a0 + R(-1.1, 1.1); const v = u(R(140, 420)); p({ m: TRAIT, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: u(620), f: 1.2, sens: true, vie: R(.18, .5), s0: u(R(1.6, 3)), s1: u(.8), et: R(5, 11), c: C.flamme, add: 1, so: .5 }); }
      if (sec) for (let i = 0; i < n(6); i++) p({ m: ECLAT, x, y, vx: u(R(-160, 160)), vy: u(R(-220, 0)), g: u(600), vie: R(.4, .7), s0: u(R(3, 6)), i1: R(8, 20), r: R(TAU), c: C.fer, so: .3 }); else fx.sang(x, y, f, a0);
      for (let i = 0; i < n(3); i++) fume(x, y, { c: C.poussiere, a: .3, vx: u(R(-40, 40)), vy: u(R(-60, 10)) });
      return 230;
    },

    sang(x, y, force = 2, dir = null) {
      const f = Math.min(9, force), t = u(74 + f * 15);
      p({ m: TACHE, x: x + u(R(-6, 6)), y: y + u(R(-6, 6)), s0: t, s1: t * 1.02, r: dir == null ? R(TAU) : dir + R(-.5, .5), i0: dir == null ? [0, 2, 4, 6][R(4) | 0] : [1, 3, 5, 7][R(4) | 0], c: [1, 1, 1], vie: 2.5 + f * .12, en: .001, so: .34, a: .96 });
      for (let i = 0; i < n(7 + f * 4); i++) { const a = dir == null ? R(TAU) : dir + R(-1, 1) * R(.3, 1.3), v = u(R(60, 170 + f * 34)); p({ m: GOUTTE, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - u(50), g: u(640), f: .8, sens: true, vie: R(.32, .8), s0: u(R(2.2, 5.6)), s1: u(R(1.4, 3)), et: R(1.1, 1.9), c: C.sang, so: .15, en: .01 }); }
      return 160;
    },

    /** la créature meurt : elle éclate, la fosse avale */
    mort(x, y) {
      fx.sang(x, y + u(6), 7); p({ m: LUEUR, x, y, s0: u(120), s1: u(60), c: [.9, .12, .08], a: .5, add: 1, vie: .32, so: .8 });
      for (let i = 0; i < n(15); i++) { const a = R(TAU); fume(x + Math.cos(a) * u(12), y + Math.sin(a) * u(16), { vx: Math.cos(a) * u(R(30, 110)), vy: Math.sin(a) * u(R(30, 90)) - u(16), c: i % 3 ? C.suie : [.20, .05, .05], a: .74, s0: u(R(26, 40)), s1: u(R(70, 118)), vie: R(.9, 1.7), d: R(.08) }); }
      for (let i = 0; i < n(13); i++) p({ m: ECLAT, x: x + u(R(-26, 26)), y: y + u(R(-36, 36)), vx: u(R(-120, 120)), vy: u(R(-210, -30)), g: u(540), vie: R(.6, 1), s0: u(R(3, 8)), et: R(.5, 1), i1: R(5, 15), r: R(TAU), vr: R(-6, 6), c: i % 2 ? C.fer : C.os, so: .25 });
      return 460;
    },
    /** ce qui reste tombe au fond de la fosse ; un souffle pâle s'en va */
    cadavre(x, y) {
      for (let i = 0; i < n(9); i++) fume(x + u(R(-26, 26)), y + u(R(24, 40)), { vx: u(R(-34, 34)), vy: u(R(-22, 0)), c: [.34, .30, .26], a: .72, s0: u(28), s1: u(R(64, 100)), vie: R(.8, 1.2) });
      for (let i = 0; i < n(12); i++) fume(x + u(R(-6, 6)), y + u(R(-2, 16)), { vx: u(R(-7, 7)), vy: u(R(-86, -44)), f: .35, tb: u(44), c: C.ame, a: .50, z: .7, s0: u(16), s1: u(R(40, 62)), vie: R(1.2, 2.1), d: .10 + i * .06, add: .55 });
      p({ m: LUEUR, x, y: y + u(6), vy: u(-50), s0: u(26), s1: u(54), c: C.ame, a: .5, add: 1, vie: 1.2, d: .12, en: .25, so: .6 });
      return 300;
    },
    /** Peste : un miasme qui monte, des mouches */
    peste(x, y, dose = 1) {
      for (let i = 0; i < n(9 + dose * 3); i++) fume(x + u(R(-28, 28)), y + u(R(10, 46)), { vx: u(R(-12, 12)), vy: u(R(-52, -16)), f: .7, tb: u(26), c: i % 3 ? C.peste : [.30, .36, .12], a: .52, s0: u(R(16, 26)), s1: u(R(48, 84)), vie: R(1, 1.9), d: R(.4) });
      for (let i = 0; i < n(7 + dose * 3); i++) p({ m: MOUCHE, x: x + u(R(-22, 22)), y: y + u(R(-20, 34)), vx: u(R(-60, 60)), vy: u(R(-60, 40)), f: .9, tb: u(900), sens: true, vie: R(.9, 1.7), d: R(.3), s0: u(R(4.5, 7)), c: [.05, .055, .035], a: .95, so: .3 });
      p({ m: LUEUR, x, y: y + u(14), s0: u(110), s1: u(130), c: C.peste, a: .26, add: 1, vie: .9, en: .25, so: .6 }); return 380;
    },
    /** le Bûcher : la flamme prend, la suie monte */
    feu(x, y, force = 2) {
      const f = Math.min(6, force);
      for (let i = 0; i < 3 + (f > 3 ? 2 : 0); i++) { const w = u(R(62, 82) + f * 6), d = i ? u((i % 2 ? 1 : -1) * R(10, 25)) : 0; p({ m: FLAMME, x: x + d, y: y - u(i ? 20 : 36), s0: w * 1.75 * R(.8, 1), s1: w * 2.0, et: .6, i0: R(32) | 0, i1: 0, vie: R(.8, 1.15) + f * .05, d: i * .05, en: .16, so: .45, e0: 0, e1: .20, c: [1, 1, 1], a: i ? .85 : 1 }).i1 = 32 + (R(20) | 0); }
      p({ m: LUEUR, x, y, s0: u(130), s1: u(190), c: [1, .44, .12], a: .62, add: 1, vie: 1, en: .12, so: .6 });
      for (let i = 0; i < n(18 + f * 3); i++) braise(x + u(R(-26, 26)), y + u(R(-6, 34)), { vy: u(R(-150, -40)), vx: u(R(-34, 34)), d: R(.5) });
      for (let i = 0; i < n(8); i++) fume(x + u(R(-20, 20)), y - u(20), { vy: u(R(-84, -38)), vx: u(R(-16, 16)), f: .6, c: C.suie, a: .55, s0: u(26), s1: u(R(74, 120)), vie: R(1.1, 1.9), d: .2 + R(.5) }); return 420;
    },
    /** vie rendue : la chaleur revient */
    soin(x, y) {
      p({ m: LUEUR, x, y: y + u(10), s0: u(90), s1: u(180), c: [1, .72, .40], a: .62, add: 1, vie: 1.1, en: .25, so: .6 });
      for (let i = 0; i < n(6); i++) fume(x + u(R(-20, 20)), y + u(R(10, 40)), { vy: u(R(-60, -28)), f: .5, tb: u(30), c: [.96, .80, .52], a: .30, z: .8, add: .7, s0: u(20), s1: u(R(50, 80)), vie: R(.9, 1.5), d: R(.2) });
      for (let i = 0; i < n(30); i++) { const a = R(TAU), r = u(R(24, 48)); p({ m: LUEUR, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r + u(12), vx: -Math.sin(a) * u(22), vy: u(R(-54, -20)), tb: u(30), f: .6, s0: u(R(4, 9)), s1: u(1), c: i % 3 ? [1, .80, .48] : C.os, add: 1, vie: R(.7, 1.4), d: R(.25), en: .2 }); }
      return 300;
    },
    /** la carte sort de la Brume */
    revele(x, y) {
      for (let i = 0; i < n(18); i++) { const a = R(TAU), r = R(.4, 1); fume(x + Math.cos(a) * u(24) * r, y + Math.sin(a) * u(34) * r, { vx: Math.cos(a) * u(R(70, 190)), vy: Math.sin(a) * u(R(60, 170)), f: 2.6, c: i % 3 ? C.brume : C.brumeSombre, a: .74, z: 1, s0: u(R(40, 60)), s1: u(R(100, 156)), vie: R(.8, 1.4) }); }
      p({ m: LUEUR, x, y, s0: u(40), s1: u(170), c: [1, .86, .62], a: .72, add: 1, vie: .42, en: .06, so: .85 }); return 340;
    },
    /** entrée d'une légendaire : tout s'éteint, un cierge s'allume */
    legendaire(x, y) {
      const d = Math.hypot(W || toile.clientWidth, H || toile.clientHeight), yc = y - u(52);
      if (!reduit.matches) p({ m: VOILE, x, y, s0: d * 2.1, s1: d * 2.1, i0: .05, e0: .30, c: [.012, .014, .013], a: .90, vie: 1.75, en: .13, so: .42 });
      p({ m: LUEUR, x, y: yc, s0: u(90), s1: u(340), c: [1, .52, .18], a: .85, add: 1, vie: 1.5, d: .22, en: .12, so: .7 }); p({ m: LUEUR, x, y: yc, s0: u(30), s1: u(90), c: [1, .88, .62], a: 1, add: 1, vie: 1.1, d: .22, en: .06, so: .6 });
      p({ m: FLAMME, x, y: yc - u(20), s0: u(120), s1: u(104), et: .6, i0: 3, i1: 44, vie: 1.35, d: .20, en: .10, so: .35, c: [1, 1, 1], a: 1 });
      for (let i = 0; i < n(54); i++) { const a = R(TAU), v = u(R(60, 330)); braise(x, yc, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - u(60), g: u(70), f: 1.5, vie: R(.8, 2.1), d: .24 + R(.12), s0: u(R(2, 5)) }); }
      for (let i = 0; i < n(22); i++) { const a = i / 22 * TAU; fume(x + Math.cos(a) * u(30), y + u(20) + Math.sin(a) * u(22), { vx: Math.cos(a) * u(R(120, 230)), vy: Math.sin(a) * u(R(60, 120)), f: 2.4, c: [.40, .34, .28], a: .55, s0: u(34), s1: u(R(96, 150)), vie: R(1, 1.7), d: .24 }); }
      return 900;
    },
    /** le sceau de cire se brise : l'Assaut est lancé */
    sceau(x, y) {
      const e = u(1) * 1.25; p({ m: LUEUR, x, y, s0: 60 * e, s1: 200 * e, c: [1, .34, .16], a: .9, add: 1, vie: .4, en: .05, so: .85 });
      for (let i = 0; i < n(26); i++) { const a = R(TAU), v = R(90, 300) * e; p({ m: ECLAT, x: x + Math.cos(a) * 14 * e, y: y + Math.sin(a) * 14 * e, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * e, g: 720 * e, f: .5, vie: R(.5, 1.05), s0: R(4, 13) * e, et: R(.7, 1.2), i1: R(5, 14), r: R(TAU), vr: R(-9, 9), c: i % 4 ? C.cire : [.62, .07, .06], so: .2 }); }
      for (let i = 0; i < n(8); i++) fume(x, y, { vx: R(-90, 90) * e, vy: R(-90, 60) * e, c: [.30, .07, .06], a: .5, s0: 24 * e, s1: 80 * e }); return 260;
    },
    /** la saignée : un filet de sang va du héros à la carte */
    saignee(x0, y0, x1, y1) { const mx = (x0 + x1) / 2 + u(R(-40, 40)), my = Math.min(y0, y1) - u(46); for (let i = 0; i < n(34); i++) p({ m: GOUTTE, x: x0, y: y0, fil: [x0 + u(R(-5, 5)), y0 + u(R(-5, 5)), mx + u(R(-12, 12)), my + u(R(-12, 12)), x1 + u(R(-7, 7)), y1 + u(R(-7, 7))], vie: R(.42, .60), d: i * .012, s0: u(R(3, 6.5)), s1: u(R(2, 4)), c: C.sang, en: .05, so: .12 }); attendre(460, () => fx.sang(x1, y1, 1)); return 520; },
    /** ce qu'un pouvoir arrache à un cadavre et emporte vers le héros. teinte : 'medecins' 'pegre' 'fossoyeurs' 'lignee' 'bucher' */
    ame(x0, y0, x1, y1, teinte = 'fossoyeurs') {
      const c = { medecins: [.62, .74, .40], pegre: [.80, .66, .34], fossoyeurs: C.ame, lignee: [.62, .06, .08], bucher: C.braise }[teinte] || C.ame, mx = (x0 + x1) / 2 + u(R(-70, 70)), my = (y0 + y1) / 2 - u(60);
      for (let i = 0; i < n(16); i++) fume(x0, y0, { fil: [x0 + u(R(-10, 10)), y0 + u(R(-14, 14)), mx + u(R(-16, 16)), my + u(R(-16, 16)), x1, y1], vie: R(.6, .85), d: i * .02, c, a: .78, z: .6, add: .6, s0: u(R(18, 30)), s1: u(R(12, 20)), i1: 20, so: .25 });
      for (let i = 0; i < n(14); i++) p({ m: LUEUR, x: x0, y: y0, fil: [x0 + u(R(-14, 14)), y0 + u(R(-18, 18)), mx + u(R(-26, 26)), my + u(R(-26, 26)), x1, y1], vie: R(.55, .85), d: i * .022, c, add: 1, s0: u(R(4, 9)), s1: u(2), so: .15 }); return 640;
    },
    mana(x, y) { for (let i = 0; i < n(8); i++) p({ m: LUEUR, x: x + u(R(-6, 6)), y: y + u(R(-6, 6)), vy: u(R(-46, -14)), vx: u(R(-14, 14)), tb: u(40), s0: u(R(6, 13)), s1: 0, c: C.follet, add: 1, vie: R(.4, .9) }); fume(x, y, { c: C.follet, a: .6, z: .6, add: .6, s0: u(14), s1: u(38), vy: u(-26), vie: .8 }); p({ m: LUEUR, x, y, s0: u(16), s1: u(44), c: C.follet, a: .7, add: 1, vie: .35 }); return 90; },
    /** la terre retombe sur un cadavre */
    enterre(x, y) { for (let i = 0; i < n(40); i++) p({ m: ECLAT, x: x + u(R(-28, 28)), y: y - u(R(40, 70)), vx: u(R(-18, 18)), vy: u(R(20, 90)), g: u(620), vie: R(.30, .48), d: R(.22), s0: u(R(5, 14)), i1: R(4, 12), r: R(TAU), vr: R(-6, 6), c: i % 3 ? [.30, .225, .155] : [.20, .15, .10], so: .1 }); for (let i = 0; i < n(8); i++) fume(x + u(R(-26, 26)), y + u(R(6, 34)), { c: [.36, .29, .22], a: .66, vx: u(R(-36, 36)), vy: u(R(-26, 0)), d: .22 + R(.15) }); return 420; },
    /** le coup est paré : Garde, Cuirasse, piège */
    bouclier(x, y) { return fx.coup(x, y, { force: 2, sec: true }); },
    /** la Brume se déplace. brume(['x0','y0','x1','y1']) en pixels, ou brume([3,4]) si fx.plateau(element) a été appelé */
    plateau(el) { fx._pl = el; return fx; },
    brume(cols) {
      const el = fx._pl; if (!el) return 0; const f = [...el.querySelectorAll('.fosse')].filter(q => cols.includes(+q.dataset.col)), a = el.querySelectorAll('.brume'), t = el.querySelector('.trajet'); a.forEach(b => b.style.setProperty('--col', Math.min(...cols))); t?.style.setProperty('--col', Math.min(...cols));
      f.forEach(q => { const [x, y] = fx.centre(q); for (let i = 0; i < n(7); i++) fume(x + u(R(-40, 40)), y + u(R(-40, 40)), { vx: u(R(-46, 46)), vy: u(R(-14, 14)), f: .8, c: i % 2 ? C.brume : C.brumeSombre, a: .40, z: 1, s0: u(R(60, 80)), s1: u(R(130, 180)), vie: R(1.3, 2.2), d: .3 + R(.7), en: .3 }); }); return 1400;
    },
    /** ouverture d'un Cercueil ; rarete = la meilleure carte dedans */
    cercueil(x, y, rarete = 'commune') { const c = RARETE[rarete], l = rarete === 'legendaire' ? 1.5 : rarete === 'epique' ? 1.2 : 1; fx.sceau(x, y); p({ m: LUEUR, x, y, s0: u(60), s1: u(420 * l), c: rarete === 'commune' ? [.80, .72, .58] : c, a: .62, add: 1, vie: 1.8, d: .18, en: .18, so: .65 }); for (let i = 0; i < n(24 * l); i++) { const a = -Math.PI / 2 + R(-1.3, 1.3); fume(x + u(R(-60, 60)), y + u(R(-10, 20)), { vx: Math.cos(a) * u(R(40, 170)), vy: Math.sin(a) * u(R(60, 210)), f: 1.5, c: i % 3 ? C.brume : [.70, .60, .44], a: .50, z: .9, s0: u(R(40, 64)), s1: u(R(120, 210)), vie: R(1.1, 2.2), d: .14 + R(.25) }); } for (let i = 0; i < n(26 * l); i++) braise(x + u(R(-70, 70)), y, { c: rarete === 'commune' ? C.aube : c, vx: u(R(-70, 70)), vy: u(R(-260, -70)), d: .2 + R(.4), vie: R(1, 2.4) }); return 900; },
    /** une carte se retourne à l'ouverture */
    carte(x, y, rarete = 'commune', finition = 'normale') { if (rarete === 'legendaire') fx.legendaire(x, y); else fx.pose(x, y, rarete); if (finition === 'maudite') { fx.sang(x, y, 8); for (let i = 0; i < n(16); i++) fume(x + u(R(-50, 50)), y + u(R(-70, 70)), { c: [.32, .02, .025], a: .6, s0: u(40), s1: u(130), vie: R(1, 1.9) }); } else if (finition !== 'normale') for (let i = 0; i < n(26); i++) { const a = R(TAU); p({ m: LUEUR, x: x + Math.cos(a) * u(50), y: y + Math.sin(a) * u(70), vx: Math.cos(a) * u(30), vy: Math.sin(a) * u(30) - u(24), s0: u(R(3, 8)), s1: 0, c: finition === 'enluminee' ? [1, .76, .34] : finition === 'vivante' ? C.flamme : C.etain, add: 1, vie: R(.6, 1.5), d: R(.4) }); } return 500; },

    /** l'aube passe la herse */
    victoire() { mesure(); p({ m: LUEUR, x: W / 2, y: H * .32, s0: W * .5, s1: Math.max(W, H) * 1.5, c: C.aube, a: .50, add: 1, vie: 4.2, en: .3, so: .5 }); for (let i = 0; i < n(70); i++) braise(R(W), H + R(20), { c: i % 4 ? C.aube : C.flamme, vx: R(-14, 14), vy: R(-190, -60), g: -6, f: .25, tb: 34, s0: R(2, 5), vie: R(2.4, 4.6), d: R(1.8), en: .2 }); for (let i = 0; i < n(16); i++) p({ m: ECLAT, x: R(W), y: -20, vx: R(-26, 26), vy: R(40, 90), f: .1, tb: 60, s0: R(8, 18), et: .34, i1: R(1, 3), r: R(TAU), vr: R(-1.4, 1.4), c: [.035, .038, .04], vie: R(4, 6), d: R(1.6), a: .95 }); return 1400; },
    /** la Lanterne s'éteint. x y : là où elle est */
    defaite(x, y) { mesure(); x ??= W / 2; y ??= H * .45; p({ m: VOILE, x: W / 2, y: H / 2, s0: Math.hypot(W, H) * 1.5, s1: Math.hypot(W, H) * 1.5, i0: .10, e0: .85, c: [.01, .013, .014], a: .82, vie: 5, en: .22, so: .4 }); for (let i = 0; i < n(18); i++) fume(x + R(-4, 4), y, { vx: R(-6, 6), vy: R(-74, -40), f: .22, tb: 26, c: [.50, .54, .54], a: .42, s0: 12, s1: R(60, 110), vie: R(2, 3.4), d: i * .13 }); for (let i = 0; i < n(60); i++) p({ m: ECLAT, x: R(W), y: -12, vx: R(-20, 20), vy: R(26, 72), tb: 30, s0: R(2, 5), i1: R(1, 4), r: R(TAU), vr: R(-2, 2), c: [.42, .43, .42], a: .7, vie: R(4, 7), d: R(2.6) }); return 1600; },
  };
  return fx;
}
