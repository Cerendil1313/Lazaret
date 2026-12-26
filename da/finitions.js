// LAZARET, finitions de cartes (rareté esthétique, aucun effet sur le jeu).
//
// Sans ce fichier, finitions.css donne déjà une version sobre de chaque finition. Ce module ajoute la version vivante, en WebGL :
//   brillante  un vernis en relief : la lumière accroche chaque trait de peinture et suit le doigt ou l'inclinaison
//   enluminee  rehauts d'or gravés sur les arêtes de l'image, filigrane, éclat qui passe
//   vivante    parallaxe par la profondeur, brume derrière le sujet, flammes qui vacillent, poussières
//   maudite    lune de sang, veines qui battent au rythme d'un cœur, cendres
//
//   import { animerFinitions, inclinaison } from './finitions.js';
//   const arreter = animerFinitions(document.querySelector('.zoom'));       // toutes les cartes animables dessous
//   animerFinitions(grille, { regime: 'grille' });                          // 24 images/s, demi-définition, visibles seulement
//   bouton.onclick = () => inclinaison.demander();                          // iPhone : l'autorisation exige un geste
//
// Un seul contexte WebGL pour toute la page. Rien ne tourne si rien n'est visible, si l'onglet est caché ou si l'animation est réduite
// (dans ce dernier cas une image fixe est dessinée). Sans WebGL : la fonction ne fait rien et le CSS suffit.
import { cheminArt, cheminProfondeur } from './carte.js';

const MATIERES = new URL('./matieres/', import.meta.url).href;
const calme = matchMedia('(prefers-reduced-motion: reduce)');

// ------------------------------------------------------------------ programmes
const SOMMET = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const TETE = `precision highp float; varying vec2 v; uniform sampler2D art, prof, bruit, orne; uniform float t; uniform vec2 inc; uniform vec3 brume; uniform float prop;
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float la(vec2 u){ return lum(texture2D(art,u).rgb); }
vec2 pente(vec2 u, float r){ vec2 e = vec2(r/640., r/896.); return vec2(la(u+vec2(e.x,0.))-la(u-vec2(e.x,0.)), la(u+vec2(0.,e.y))-la(u-vec2(0.,e.y))); }
`;
const VERNIS = TETE + `
void main(){
  vec3 c = texture2D(art,v).rgb; float l = lum(c);
  vec2 g = pente(v,1.6)*1.0 + pente(v,4.5)*1.5; vec3 n = normalize(vec3(-g*2.3, 1.));
  vec2 src = vec2(.5,.42) + inc*vec2(.62,.55); vec3 L = normalize(vec3((src-v)*vec2(1.,1.4), .34)); vec3 H = normalize(L+vec3(0.,0.,1.));
  float nh = max(dot(n,H),0.); float d = length((v-src)*vec2(1.,1.4));
  float s = pow(nh,34.)*.55*exp(-d*d*3.2) + pow(nh,150.)*1.25*exp(-d*d*1.6);
  // bande de reflet qui glisse en biais, comme une vitre qu'on incline
  float b = dot(v-src, normalize(vec2(1.,.62))); float bande = exp(-pow(b/.085,2.))*.55 + exp(-pow((b-.21)/.030,2.))*.35;
  vec3 froid = vec3(.74,.88,.90), chaud = vec3(1.,.84,.60); vec3 teinte = mix(chaud, froid, smoothstep(.05,.75,d));
  // paillettes d'étain, seulement dans les parties claires
  vec2 q = v*vec2(150.,150./prop); vec2 id = floor(q); float r = h21(id); float pa = step(.965,r)*smoothstep(.5,.08,length(fract(q)-.5)); pa *= pow(max(0., sin(r*90. + dot(inc,vec2(9.,7.)) + t*.7)),12.);
  c *= .92 + .14*bande; c += teinte*(s*(.22+1.25*l) + bande*(.055+.34*l) + pa*(.2+l)*1.1);
  gl_FragColor = vec4(c,1.);
}`;
const ENLUMINE = TETE + `
void main(){
  vec3 c = texture2D(art,v).rgb; float l = lum(c);
  vec2 g = pente(v,2.2); vec2 g2 = pente(v,1.0); float m = length(g);
  vec3 n = normalize(vec3(-g*3.2,1.)); vec2 src = vec2(.5,.4)+inc*vec2(.7,.6); vec3 L = normalize(vec3((src-v)*vec2(1.,1.4),.42));
  float dif = max(dot(n,L),0.); float sp = pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),26.);
  // éclat : une lame de lumière traverse la carte, puis un silence
  float cyc = mod(t,6.4); float pos = -.35 + cyc*.62; float e = dot(v,vec2(.80,.42)); float eclat = exp(-pow((e-pos)/.050,2.)) + .35*exp(-pow((e-pos+.12)/.018,2.));
  float reflet = exp(-pow(dot(v-src,normalize(vec2(1.,.5)))/.17,2.));
  // rehauts : l'or se dépose sur les arêtes éclairées de la peinture, comme gravé
  float o = smoothstep(.085,.26,m)*smoothstep(.06,.34,l)*(1.-smoothstep(.58,.70,v.y));
  vec3 or0 = vec3(.36,.18,.045), or1 = vec3(1.,.74,.32); vec3 dore = mix(or0,or1, clamp(dif*.55+sp*1.2+reflet*.30,0.,1.)) + vec3(1.,.86,.52)*(sp*.55*reflet+eclat*.75);
  c = mix(c*vec3(.95,.93,.90), dore, o*.80);
  vec4 f = texture2D(orne,v); vec3 fc = f.rgb*(.62+.75*reflet) + vec3(1.,.88,.56)*f.a*(eclat*(.35+lum(f.rgb))*.95);
  // l'ombre portée du filigrane sur la peinture
  float om = texture2D(orne, v-vec2(.006,.005)).a; c *= 1.-.55*om*(1.-f.a); c = c*(1.-f.a)+fc;
  gl_FragColor = vec4(c,1.);
}`;
const VIVE = TETE + `
float nap(vec2 u, float s){ vec2 q = u*vec2(1.,prop)*s; return texture2D(bruit,q+vec2(t*.012,t*.003)).r*.6 + texture2D(bruit,q*2.1+vec2(-t*.017,t*.006)).g*.4; }
void main(){
  vec2 u = (v-.5)*.945+.5; vec2 a = inc*vec2(.042,.030); vec2 q = u; float d = 0.;
  for(int i=0;i<6;i++){ d = texture2D(prof,q).r; q = u - a*(d-.42); }
  vec3 c = texture2D(art,q).rgb; float l = lum(c);
  // la brume passe DERRIÈRE le sujet
  float loin = 1.-smoothstep(.26,.56,d); float n1 = smoothstep(.38,.80,nap(q+vec2(0.,.04*sin(t*.23)),.62)); float n2 = smoothstep(.42,.86,nap(q*vec2(1.,1.3)+vec2(.37,.11),1.1));
  float bas = smoothstep(.12,.72,q.y); float m = loin*(n1*.55+n2*.30)*(.30+.70*bas);
  c = mix(c, brume*(.62+.55*l+.25*n2), clamp(m,0.,.78));
  // les flammes vacillent : seules les parties chaudes et claires bougent
  float w = smoothstep(.10,.36,c.r-c.b)*smoothstep(.26,.72,lum(c)); float fl = texture2D(bruit,vec2(t*.21,.37)).g*.6 + texture2D(bruit,vec2(t*.57,.71)).r*.4; fl = (fl-.5)*2.;
  c *= 1.+w*(.10+.62*fl); float w2 = smoothstep(.04,.22,c.r-c.b)*(1.-w); c *= 1.+w2*fl*.22;
  // brume rasante devant, très légère
  float dv = smoothstep(.40,.88,nap(q*vec2(.8,1.7)+vec2(.61,.0)+vec2(t*.010,0.),.8))*smoothstep(.40,.72,v.y)*(1.-smoothstep(.72,1.,v.y)*.3); c = mix(c, brume*.95, dv*.30);
  // poussières prises dans la lumière
  for(int k=0;k<2;k++){ float fk = float(k); vec2 g = (v-a*(.55+.5*fk))*vec2(9.+5.*fk,(9.+5.*fk)/prop); g.y += t*(.10+.05*fk); g.x += sin(t*.31+g.y*.8+fk*2.)*.22; vec2 id = floor(g); float r = h21(id+fk*17.); vec2 ce = vec2(.25+.5*r, .25+.5*fract(r*7.3)); float ds = length(fract(g)-ce); float z = .35+.45*fract(r*3.7); float vis = step(d,z+.12); c += vec3(1.,.80,.52)*smoothstep(.055-.015*fk,.0,ds)*step(.62,r)*(.25+.55*fract(r*11.))*(.5+.5*sin(t*(1.+r)+r*40.))*vis*.75; }
  gl_FragColor = vec4(c,1.);
}`;
const MAUDIT = TETE + `
float bat(float x){ x = fract(x); return exp(-pow((x-.08)/.050,2.)) + .62*exp(-pow((x-.30)/.070,2.)); }
void main(){
  float coeur = bat(t/1.45); vec2 u = (v-.5)*(.955-.006*coeur)+.5; vec2 a = inc*vec2(.030,.022); vec2 q = u; float d = 0.;
  for(int i=0;i<4;i++){ d = texture2D(prof,q).r; q = u - a*(d-.42); }
  vec3 c = texture2D(art,q).rgb; float l = lum(c); float rouge = smoothstep(.18,.60,c.r-max(c.g,c.b)*1.25);
  c *= 1.+rouge*(.20*coeur-.04);
  float n1 = texture2D(bruit,q*vec2(.7,.9)+vec2(t*.014,-t*.020)).r, n2 = texture2D(bruit,q*vec2(1.6,1.9)+vec2(-t*.018,-t*.030)).g;
  float m = smoothstep(.42,.82,n1*.62+n2*.38)*(1.-smoothstep(.40,.72,d)*.82)*(.35+.65*smoothstep(.15,.7,v.y)); c = mix(c, vec3(.20,.010,.012)*(.7+1.1*n2), clamp(m*.72,0.,1.));
  // veines : noires au repos, elles s'allument quand le sang passe
  vec4 ve = texture2D(orne,v); float iv = smoothstep(.10,.75,ve.r); float pas = bat(t/1.45 - ve.g*.42);
  c = mix(c, vec3(.045,.004,.006), iv*.80); c += vec3(.86,.045,.030)*iv*pas*.95 + vec3(.40,.012,.010)*smoothstep(.02,.5,ve.r)*pas*.35;
  float bord = length((v-vec2(.5,.42))*vec2(1.25,1.05)); c *= 1.-smoothstep(.42,.86,bord)*(.62-.14*coeur);
  // cendres noires et quelques braises rouges qui montent
  for(int k=0;k<2;k++){ float fk = float(k); vec2 g = v*vec2(8.+6.*fk,(8.+6.*fk)/prop); g.y += t*(.34+.22*fk); g.x += sin(t*.6+g.y*.9+fk*3.)*.30; vec2 id = floor(g); float r = h21(id+fk*31.); float ds = length((fract(g)-vec2(.3+.4*r,.3+.4*fract(r*5.1)))*vec2(1.,1.+.8*fract(r*9.))); float f = smoothstep(.070-.02*fk,.012,ds)*step(.60,r); if(fract(r*13.)>.42) c = mix(c,vec3(.012,.006,.006),f*.85); else c += vec3(1.,.16,.05)*f*(.45+.55*sin(t*3.+r*50.))*.95; }
  gl_FragColor = vec4(c,1.);
}`;
const SOURCES = { brillante: VERNIS, enluminee: ENLUMINE, vivante: VIVE, maudite: MAUDIT };

// ------------------------------------------------------------------ inclinaison : doigt, souris ou téléphone
export const inclinaison = {
  x: 0, y: 0, actif: 0,
  /** à appeler dans un geste (clic) : iOS demande l'autorisation, ailleurs c'est immédiat */
  async demander() { try { const D = window.DeviceOrientationEvent; if (!D) return false; if (D.requestPermission && await D.requestPermission() !== 'granted') return false; addEventListener('deviceorientation', this._o); return true; } catch { return false; } },
  _o(e) { if (e.gamma == null) return; const b0 = inclinaison._b ??= e.beta; inclinaison._b += (e.beta - inclinaison._b) * .01; inclinaison.x = Math.max(-1, Math.min(1, e.gamma / 28)); inclinaison.y = Math.max(-1, Math.min(1, (e.beta - b0) / 26)); inclinaison.actif = performance.now(); },
};

// ------------------------------------------------------------------ moteur
let M = null;
function moteur() {
  if (M !== null) return M;
  const cv = document.createElement('canvas'); const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', premultipliedAlpha: false });
  if (!gl || !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision) return M = false;
  const tampon = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  M = { cv, gl, prog: {}, tex: new Map(), cartes: new Set(), raf: 0, perdu: false };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); M.perdu = true; for (const c of M.cartes) { c.toile.style.opacity = 0; c.el.classList.remove('est-vive'); } });
  cv.addEventListener('webglcontextrestored', () => { const cs = [...M.cartes]; M = null; if (moteur()) cs.forEach(c => { c.prete = false; M.cartes.add(c); preparer(c); }); });
  M.vue = new IntersectionObserver(es => { for (const e of es) { const c = e.target._finition; if (c) { c.visible = e.isIntersecting; if (c.visible) reveiller(); } } }, { rootMargin: '60px' });
  return M;
}
function programme(nom) {
  const { gl, prog } = M; if (prog[nom]) return prog[nom];
  const f = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(nom + ' : ' + gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, f(gl.VERTEX_SHADER, SOMMET)); gl.attachShader(p, f(gl.FRAGMENT_SHADER, SOURCES[nom])); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(nom + ' : ' + gl.getProgramInfoLog(p));
  const u = {}; for (const k of ['art', 'prof', 'bruit', 'orne', 't', 'inc', 'brume', 'prop']) u[k] = gl.getUniformLocation(p, k); return prog[nom] = { p, u };
}
/** « prof:<id> » : les cartes de profondeur tiennent toutes dans un fichier, chargé à la première carte Vivante */
let profondeurs = null;
const adresse = async url => { if (!url.startsWith('prof:')) return url; profondeurs ||= import('../art/profondeurs.js').then(m => m.default, () => ({})); return (await profondeurs)[url.slice(5)] || ''; };
function texture(url, { boucle = false, secours = null } = {}) {
  const { gl, tex } = M; if (tex.has(url)) { const x = tex.get(url); x.n++; return x.ok; }
  const x = { n: 1, t: gl.createTexture() }; tex.set(url, x);
  const pose = src => { gl.bindTexture(gl.TEXTURE_2D, x.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, /filigrane/.test(url)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); const m = boucle ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return x.t; };
  return x.ok = new Promise((oui, non) => { const im = new Image(); im.decoding = 'async'; if (/^https?:/.test(url) && !url.startsWith(location.origin)) im.crossOrigin = 'anonymous'; im.onload = () => { try { oui(M.perdu ? null : pose(im)); } catch (e) { non(e); } }; im.onerror = () => secours ? oui(pose(secours())) : non(new Error('image absente : ' + url)); adresse(url).then(u => { if (u) im.src = u; else im.onerror(); }); });
}
function rendreTexture(url) { const x = M?.tex?.get(url); if (x && --x.n <= 0 && !/matieres/.test(url)) { M.gl.deleteTexture(x.t); M.tex.delete(url); } }
/** profondeur de secours quand l'illustrateur n'a pas encore fourni la carte : un sujet central bombé */
function bombe() { const c = document.createElement('canvas'); c.width = 40; c.height = 56; const x = c.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, 40, 56); const g = x.createRadialGradient(20, 26, 3, 20, 30, 27); g.addColorStop(0, '#ddd'); g.addColorStop(.6, '#999'); g.addColorStop(1, 'rgba(60,60,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 40, 56); return c; }

async function preparer(c) {
  const { el, fin } = c, src = el.dataset.art || el.querySelector('.carte__art')?.currentSrc || el.querySelector('.carte__art')?.src || cheminArt(el.dataset.id, fin);
  c.urls = { art: src, prof: el.dataset.profondeur || (/\.webp$/.test(src) ? src.replace(/(\.m)?\.webp$/, '.p.webp') : cheminProfondeur(el.dataset.id)), bruit: MATIERES + 'bruit.webp', orne: MATIERES + (fin === 'enluminee' ? 'filigrane.webp' : 'veines.webp') };
  const besoin = { brillante: ['art'], enluminee: ['art', 'orne'], vivante: ['art', 'prof', 'bruit'], maudite: ['art', 'prof', 'bruit', 'orne'] }[fin];
  try { c.prog = programme(fin); c.tex = {}; await Promise.all(besoin.map(async k => { c.tex[k] = await texture(c.urls[k], { boucle: k === 'bruit', secours: k === 'prof' ? bombe : null }); })); }
  catch (e) { console.warn('finition', fin, e.message); demonter(c); return; }
  if (!M || !M.cartes.has(c)) return;
  const col = getComputedStyle(el).getPropertyValue('--m').trim().match(/[0-9a-f]{2}/gi) || ['6b', '75', '72']; c.brume = col.slice(0, 3).map(h => parseInt(h, 16) / 255);
  c.prete = true; dessiner(c, performance.now(), true); c.toile.style.opacity = 1; setTimeout(() => c.el.classList.toggle('est-vive', M?.cartes.has(c)), 380); reveiller();
}
function taille(c) { const r = c.toile.getBoundingClientRect(), k = c.grille ? 1 : Math.min(2, devicePixelRatio || 1); const w = Math.max(8, Math.round(Math.min(720, c.toile.clientWidth * k))), h = Math.max(8, Math.round(w * (c.toile.clientHeight || 7) / (c.toile.clientWidth || 5))); if (c.toile.width !== w || c.toile.height !== h) { c.toile.width = w; c.toile.height = h; } return [w, h, r]; }
function dessiner(c, maintenant, fige) {
  const { gl, cv } = M, [w, h] = taille(c); if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
  gl.viewport(0, 0, w, h); gl.useProgram(c.prog.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = c.prog.u; ['art', 'prof', 'bruit', 'orne'].forEach((k, i) => { if (c.tex[k] && u[k]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, c.tex[k]); gl.uniform1i(u[k], i); } });
  // visée : doigt sur la carte, sinon téléphone, sinon un très lent balancier
  const s = (maintenant - c.t0) / 1000; let vx, vy;
  if (c.doigt) { vx = c.doigt[0]; vy = c.doigt[1]; } else if (maintenant - inclinaison.actif < 1500) { vx = inclinaison.x; vy = inclinaison.y; } else { vx = Math.sin(s * .55 + c.ph) * .55; vy = Math.cos(s * .41 + c.ph) * .38; }
  if (fige) { c.ix = c.ix ?? .32; c.iy = c.iy ?? -.28; } else { const k = 1 - Math.pow(.0018, c.dt || .016); c.ix = (c.ix ?? 0) + (vx - (c.ix ?? 0)) * k; c.iy = (c.iy ?? 0) + (vy - (c.iy ?? 0)) * k; }
  gl.uniform1f(u.t, fige && calme.matches ? 2.1 : s + c.ph * 3); gl.uniform2f(u.inc, c.ix, c.iy); if (u.brume) gl.uniform3fv(u.brume, c.brume); if (u.prop) gl.uniform1f(u.prop, w / h);
  gl.drawArrays(gl.TRIANGLES, 0, 3); c.ctx.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h);
}
function boucle(m) {
  M.raf = 0; if (M.perdu || document.hidden || calme.matches) return; let encore = false;
  for (const c of M.cartes) { if (!c.prete || !c.visible) continue; encore = true; const pas = c.grille ? 1000 / 24 : 0; if (m - (c.der || 0) < pas - 2) continue; c.dt = Math.min(.1, (m - (c.der || m)) / 1000); c.der = m; dessiner(c, m); }
  if (encore) M.raf = requestAnimationFrame(boucle);
}
function reveiller() { if (M && !M.raf && !calme.matches && !document.hidden) M.raf = requestAnimationFrame(boucle); }
document.addEventListener('visibilitychange', reveiller);

function monter(el, grille) {
  if (el._finition || !SOURCES[el.dataset.finition]) return null;
  const hote = el.querySelector('.carte__eclat'); if (!hote) return null;
  const toile = document.createElement('canvas'); toile.className = 'finition-toile'; hote.append(toile);
  const c = { el, fin: el.dataset.finition, toile, ctx: toile.getContext('2d', { alpha: false }), grille, t0: performance.now(), ph: Math.random() * 6.28, visible: true, prete: false };
  c.surBouge = e => { const r = el.getBoundingClientRect(); c.doigt = [Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)), Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1))]; el.style.setProperty('--px', c.doigt[0].toFixed(3)); el.style.setProperty('--py', c.doigt[1].toFixed(3)); reveiller(); };
  c.surFin = () => { c.doigt = null; };
  el.addEventListener('pointermove', c.surBouge, { passive: true }); el.addEventListener('pointerleave', c.surFin); el.addEventListener('pointercancel', c.surFin); el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') c.surFin(); });
  el._finition = c; M.cartes.add(c); M.vue.observe(el); preparer(c); return c;
}
function demonter(c) {
  if (!c || !M) return; M.cartes.delete(c); M.vue.unobserve(c.el); c.el.removeEventListener('pointermove', c.surBouge); c.el.removeEventListener('pointerleave', c.surFin); c.el.removeEventListener('pointercancel', c.surFin);
  c.toile.remove(); c.el.classList.remove('est-vive'); delete c.el._finition; if (c.urls) for (const k of ['art', 'prof']) if (c.tex?.[k]) rendreTexture(c.urls[k]);
}

/** anime toutes les cartes à finition sous `racine` ; renvoie une fonction qui arrête tout et libère la mémoire */
export function animerFinitions(racine = document, { regime = 'zoom' } = {}) {
  if (!moteur()) return () => {};
  const els = [...racine.querySelectorAll('.carte[data-finition]')]; if (racine.matches?.('.carte[data-finition]')) els.push(racine);
  const cs = els.map(e => monter(e, regime === 'grille')).filter(Boolean); return () => cs.forEach(demonter);
}
/** vrai si la version WebGL est possible ici */
export const finitionsVives = () => !!moteur();
