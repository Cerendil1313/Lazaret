// LAZARET — l'écran de duel. Il dessine une partie, traduit les gestes en actions, anime les évènements du moteur.
//   const d = new Duel({ racine, meneur, adversaire: { nom, sousTitre, classe, portrait, dos }, toi: { nom, sousTitre, classe, portrait }, options })
//   d.sur('fini', r => …)   d.fermer()
// options : { vitesse: 1, chrono: joueur → secondes (en ligne) ou null, arbitre: true si le résultat vient d'ailleurs, decor: 'decor-plateau', lecture: false, fx, sons, affichage, surMenu, surLecon(evt, duel) → promesse }
import { Emetteur, DELAI_COUP } from '../reseau/commun.js';
import { vue, vueEvenements, actionsLegales, cloner, jouer, coutDe, infoPouvoir, infoSaignee, trajetBrume, texteCarte } from '../../moteur/moteur.js';
import { CLASSES, remplir, espaces } from '../../moteur/cartes.js';
import { icone } from '../../da/icones.js';
import { cheminArt } from '../../da/carte.js';
import { fiche, complete, enMain, enTable, motsDe, carteHTML, definition } from './cartes-ui.js';

const ech = s => espaces(String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
const ico = (n, o) => { try { return icone(n, o); } catch { return ''; } };
const mana = (a, m, vise = 0) => `<span class="mana__compte">${a}<small>/${m}</small></span><span class="mana__feux" style="--c:${m > 5 ? Math.ceil(m / 2) : Math.max(1, m)}">${Array.from({ length: Math.max(a, m) }, (_, i) => ico('mana', { classe: i >= a ? 'vide' : i >= a - vise ? 'vise' : '' })).join('')}</span>`;
const pluriel = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
// mes évènements → les bruits du kit (da/sons.js)
const SON = { carte: 'prise', fer: 'bouton', parchemin: 'retourne', 'coup-heros': 'coup', chair: 'sang', terre: 'enterre', pierre: 'enterre', vol: 'retourne', chaine: 'lanterne', pouvoir: 'mana', piece: 'obole', passe: 'passer' };
const MATIERES = new URL('../../da/matieres/', import.meta.url).href;

export class Duel extends Emetteur {
  constructor({ racine, meneur, adversaire = {}, toi = {}, options = {} }) {
    super(); Object.assign(this, { racine, g: meneur, moi: meneur.moi, eux: 1 - meneur.moi, adv: adversaire, toi, o: options, fx: options.fx, sons: options.sons });
    this.file = []; this.anime = false; this.sel = null; this.legales = []; this.html = {}; this.journal = []; this.vitesse = options.vitesse || 1; this.vu = null; this.ferme_ = false;
    this.calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.batir(); this.V = vue(this.g.etat, this.moi); this.synchroniser(this.V, true);
    this.off = [this.g.sur('coup', c => this.recevoir(c)), this.g.sur('attente', () => { if (!this.anime && !this.file.length) this.reprendre(); }), this.g.sur('fini', r => { this.resultat = r; if (!this.anime && !this.file.length) this.finir(); }), this.g.sur('reprise', () => { this.file.length = 0; this.synchroniser(vue(this.g.etat, this.moi)); this.reprendre(); })];
    document.documentElement.classList.add('en-duel'); this.gestes(); this.reprendre();
  }
  $(s) { return this.d.querySelector(s); }

  // ═════════════════════ construction ═════════════════════
  batir() {
    const E = this.g.etat, cl = [this.toi.classe || E.j[this.moi].classe, this.adv.classe || E.j[this.eux].classe], nom = [this.toi.nom || E.j[this.moi].nom, this.adv.nom || E.j[this.eux].nom], por = [this.toi.portrait || CLASSES[cl[0]]?.heros, this.adv.portrait || CLASSES[cl[1]]?.heros];
    const med = (k, i) => `<button class="heros__medaillon" data-heros="${k}" aria-label="${ech(nom[i])}"><span class="heros__portrait">${por[i] ? `<img src="${ech(cheminArt(por[i]))}" alt="" data-id="${ech(por[i])}">` : ''}</span><span class="heros__vie"><b></b></span></button>`;
    const fosses = (c, j) => [0, 1, 2, 3, 4].map(i => `<div class="fosse" data-camp="${c}" data-j="${j}" data-i="${i}"></div>`).join('');
    this.racine.innerHTML = `<main class="duel${this.o.lecture ? ' est-lecture' : ''}" data-lanterne="" data-tour="">
  <div class="duel__fond"></div><div class="duel__ombre duel__ombre--haut"></div><div class="duel__ombre duel__ombre--bas"></div><div class="duel__lumiere"></div>
  <section class="heros heros--eux ${ech(cl[1])}" aria-label="Adversaire">${med('eux', 1)}<div class="heros__infos"><div><h2 class="heros__nom">${ech(nom[1])}</h2><p class="heros__ordre">${ech(this.adv.sousTitre || CLASSES[cl[1]]?.nom || '')}</p></div>
    <div class="mana" data-mana="eux"></div><div class="heros__comptes"><span class="compte" data-c="main" title="Cartes en main">${ico('main')}<b></b></span><span class="compte" data-c="deck" title="Cartes dans le deck">${ico('deck')}<b></b></span><span class="pouvoir-eux"></span></div></div>
    <button class="rond" data-acte="menu" aria-label="Menu">${ico('reglages')}</button></section>
  <section class="plateau" aria-label="Table">${fosses('eux', this.eux)}<div class="rigole"><div class="trajet" role="img">${[1, 2, 3, 4, 5].map(c => `<i class="trajet__clou" style="left:calc((${c} - 1) * (var(--s) + var(--ecart)) + var(--s) / 2)"></i>`).join('')}<span class="trajet__suite"></span><span class="trajet__ici">${ico('brume')}</span><span class="trajet__sens">${ico('retour')}</span></div></div>${fosses('moi', this.moi)}<div class="brume"><i></i><i></i></div><div class="brume brume--devant"><i></i><i></i></div></section>
  <section class="heros heros--moi ${ech(cl[0])}" aria-label="Toi">${med('moi', 0)}<div class="heros__poste"><p class="annonce-tour si-portrait"></p><div class="meche si-portrait"></div><div class="mana" data-mana="moi"></div><button class="pouvoir" data-acte="pouvoir"></button></div></section>
  <section class="actions" aria-label="Actes"><p class="annonce-tour si-paysage"></p><div class="meche si-paysage"></div><div class="lanterne"><img src="${MATIERES}lanterne-allumee.webp" alt=""></div><button class="assaut" data-acte="assaut"><img src="${MATIERES}sceau-assaut.webp" alt=""><span class="assaut__mot">Assaut</span></button><button class="bouton bouton--etain passer" data-acte="passer">Passer</button></section>
  <section class="main" aria-label="Ta main"></section><p class="consigne" hidden></p><div class="lecture" hidden></div><div class="reperes" hidden></div><canvas class="toile-fx"></canvas><p class="vh" aria-live="polite"></p></main>`;
    this.d = this.racine.firstElementChild; this.fosses = { [this.eux]: [...this.d.querySelectorAll('.fosse[data-camp=eux]')], [this.moi]: [...this.d.querySelectorAll('.fosse[data-camp=moi]')] };
    const decor = this.o.decor || 'decor-plateau', pays = matchMedia('(min-aspect-ratio: 1/1)'), fond = () => { this.$('.duel__fond').style.backgroundImage = `url("${cheminArt(decor + (pays.matches ? '-paysage' : '-portrait'))}")`; }; fond(); pays.addEventListener('change', fond); this.finFond = () => pays.removeEventListener('change', fond);
    if (this.o.creerFx && !this.calme) try { this.fx = this.o.creerFx(this.$('.toile-fx')); this.fx.plateau?.(this.$('.plateau')); const u = () => this.fx?.regler?.({ unite: this.fosses[this.moi][0].offsetWidth || 68 }); u(); addEventListener('resize', u); this.finUnite = () => removeEventListener('resize', u); } catch (e) { console.warn(e); this.fx = null; }
  }

  // ═════════════════════ dessin de l'état ═════════════════════
  synchroniser(V, premier) {
    this.V = V; const m = this.moi, o = this.eux, d = this.d;
    this.poserLanterne(V.lanterne, premier);
    for (const j of [o, m]) for (let i = 0; i < 5; i++) this.poserPiece(j, i, enTable(V, j, i, m));
    this.dessinerMain(V); this.dessinerReperes(V); this.dessinerHeros(V); this.dessinerBrume(V); d.dataset.manche = V.manche; const vie = V.j[m].vie, bas = vie <= V.regles.seuilExsangue && vie > 0 && !V.fin && !this.o.lecture; if (bas !== this.bas) { this.bas = bas; try { this.sons?.coeur?.(bas, Math.min(1, 1 - vie / 12)); } catch {} }
  }
  poserPiece(j, i, html) {
    const f = this.fosses[j][i], cle = j + '-' + i; if (this.html[cle] === html && (html === '') === !f.querySelector(':scope > .stele, :scope > .cadavre')) return f.firstElementChild;
    this.html[cle] = html; f.querySelectorAll(':scope > .stele, :scope > .cadavre').forEach(e => e.remove()); if (html) f.insertAdjacentHTML('afterbegin', html); this.habiller(f); return f.firstElementChild;
  }
  habiller(el) { if (this.o.habiller) return this.o.habiller(el); for (const im of el.querySelectorAll('img.carte__art')) im.addEventListener('error', () => { im.style.opacity = 0; }, { once: true }); }
  dessinerMain(V) {
    const z = this.$('.main'), main = V.j[this.moi].main, vus = new Set(); let av = null;
    z.style.setProperty('--total', main.length);
    main.forEach((k, r) => {
      const html = enMain(V, this.moi, k), cle = 'm' + k.n; let el = z.querySelector(`.carte[data-n="${k.n}"]`); vus.add(String(k.n));
      if (!el || this.html[cle] !== html) { const neuf = document.createElement('div'); neuf.innerHTML = html; const e = neuf.firstElementChild; if (el) el.replaceWith(e); else { z.append(e); if (this.pret) { e.classList.add('arrive'); setTimeout(() => e.classList.remove('arrive'), 420); } } el = e; this.html[cle] = html; this.habiller(el); }
      el.style.setProperty('--n', r); if (av ? av.nextElementSibling !== el : z.firstElementChild !== el) av ? av.after(el) : z.prepend(el); av = el;
    });
    z.querySelectorAll('.carte').forEach(e => { if (!vus.has(e.dataset.n)) { delete this.html['m' + e.dataset.n]; e.remove(); } }); this.pret = true;
  }
  dessinerHeros(V) {
    for (const [c, j] of [['moi', this.moi], ['eux', this.eux]]) {
      const p = V.j[j], h = this.$('.heros--' + c), aff = c === 'eux' ? this.affiche?.heros : null; const v = aff && aff.vie === null ? '' : p.vie;
      const b = h.querySelector('.heros__vie b'); if (b.textContent !== String(v)) b.textContent = v; h.querySelector('.heros__vie').hidden = v === ''; h.classList.toggle('est-exsangue', p.vie <= V.regles.seuilExsangue && v !== '');
      const mh = mana(p.mana, p.manaMax, c === 'moi' && this.sel?.cout ? Math.min(p.mana, this.sel.cout) : 0), me = h.querySelector('[data-mana]'); if (this.html['mana' + c] !== mh) { me.innerHTML = mh; this.html['mana' + c] = mh; me.setAttribute('aria-label', `Mana : ${p.mana} sur ${p.manaMax}`); }
    }
    this.$('[data-c=main] b').textContent = V.j[this.eux].main.length; this.$('[data-c=deck] b').textContent = V.j[this.eux].deck.length;
    const w = infoPouvoir(V, this.moi), bt = this.$('.pouvoir'), W = CLASSES[V.j[this.moi].classe]?.pouvoir; bt.hidden = !w;
    if (w) { const ph = `<span class="pouvoir__sceau">${ico(w.id)}<i class="pouvoir__cout">${w.cout}</i></span><span><b>${ech(w.nom)}</b><small>${ech(this.courtPouvoir(w))}</small></span>`; if (this.html.pouvoir !== ph) bt.innerHTML = this.html.pouvoir = ph; bt.classList.toggle('est-use', w.reste <= 0); bt.setAttribute('aria-label', `${w.nom}, ${w.cout} mana. ${this.textePouvoir(W)}`); }
    const we = infoPouvoir(V, this.eux), pe = this.$('.pouvoir-eux'); pe.hidden = !we; if (we) { pe.innerHTML = ico(we.id); pe.classList.toggle('est-use', we.reste <= 0); pe.title = we.nom + (we.reste > 0 ? ', prêt' : ', utilisé'); }
  }
  courtPouvoir(w) { const v = w.v || {}; return { dissequer: 'un cadavre, une carte', detrousser: 'un cadavre, une Bourse', relever: 'un cadavre, un Squelette', boire: `un cadavre, ${v.soin} vies`, bruler: `un cadavre, ${v.degats + (w.bonus || 0)} dégâts` }[w.id] || 'un cadavre'; }
  textePouvoir(W) { try { return remplir(W?.texte || '', W?.v || {}); } catch { return ''; } }
  dessinerBrume(V) {
    const b = V.brume, pl = this.$('.plateau'), [s] = trajetBrume(V, 1), tr = this.$('.trajet'); const absente = !V.regles.brume || b.levee > 0;
    pl.style.setProperty('--col', b.p + 1); pl.style.setProperty('--col2', s + 1); pl.style.setProperty('--d', Math.sign(s - b.p) || 1); pl.style.setProperty('--bord', s > b.p ? s + 2 : s + 1);
    pl.classList.toggle('sans-brume', absente); pl.classList.toggle('brume-totale', !absente && b.nuit > 0); pl.classList.toggle('brume-tenue', s === b.p); tr.setAttribute('aria-label', absente ? 'La Brume est levée.' : b.nuit > 0 ? 'La Brume couvre toute la table.' : `La Brume couvre les colonnes ${b.p + 1} et ${b.p + 2}. Manche suivante : ${s === b.p ? 'elle ne bouge pas' : `${s + 1} et ${s + 2}`}.`);
  }
  poserLanterne(j, premier) {
    const c = j === this.moi ? 'moi' : 'eux', l = this.$('.lanterne'); if (this.d.dataset.lanterne === c) return; const a = l.getBoundingClientRect(); this.d.dataset.lanterne = c;
    (c === 'moi' ? this.$('.actions') : this.$('.heros--eux')).append(l); if (premier || this.calme) return; const b = l.getBoundingClientRect(); l.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: '0 0' }], { duration: 900 / this.vitesse, easing: 'cubic-bezier(.45,.05,.3,1)' });
  }
  /** règles spéciales (campagne, Descente) : bandeau, compteurs, marques sur les colonnes */
  dessinerReperes(V) {
    if (!this.o.affichage) return; let a; try { a = this.o.affichage(V, this.g.etat); } catch (e) { console.error(e); return; } this.affiche = a; const z = this.$('.reperes'); if (!a) { z.hidden = true; return; }
    const court = t => { const i = t.indexOf(' : '); return i < 0 ? ech(t) : `${ech(t.slice(0, i))}<i>${ech(t.slice(i))}</i>`; };   // petit écran : le nom seul, l'explication vient en touchant
    const h = (a.compteurs || []).map(c => `<span class="repere" title="${ech(c.titre)}">${ico(c.icone)}<b>${ech(c.valeur)}${c.max != null ? `<small>/${ech(c.max)}</small>` : ''}</b><em>${court(c.titre)}</em></span>`).join('') + (a.bandeau ? `<p>${ech(a.bandeau)}</p>` : ''); if (this.html.rep !== h) { z.innerHTML = this.html.rep = h; } z.hidden = !h;
    this.d.classList.toggle('a-reperes', !!h); this.d.querySelectorAll('.marque').forEach(e => e.remove());
    for (const k of a.marques || []) for (const j of k.j === null || k.j === undefined ? [this.eux, this.moi] : [k.j]) this.fosses[j]?.[k.i]?.insertAdjacentHTML('beforeend', `<span class="marque${k.urgent ? ' est-urgente' : ''}" title="${ech(k.titre)}">${ico(k.icone)}</span>`);
    if (a.heros?.nom) this.$('.heros--eux .heros__nom').textContent = a.heros.nom;
    const deux = a.heros?.vies; let ds = this.$('.vies-deux'); if (deux) { const t = deux.map(x => `<span class="${x.vie <= 0 ? 'est-morte' : ''}"><em>${ech(x.nom)}</em><b>${ech(Math.max(0, x.vie))}</b></span>`).join(''); if (!ds) { this.$('.heros--eux .heros__infos').insertAdjacentHTML('beforeend', '<div class="vies-deux"></div>'); ds = this.$('.vies-deux'); } if (ds.innerHTML !== t) ds.innerHTML = t; } else ds?.remove();
  }

  // ═════════════════════ à qui d'agir ═════════════════════
  reprendre() {
    if (this.ferme_ || this.anime || this.file.length) return;
    if (!this.resultat && this.o.arbitre && this.V.fin) this.resultat = { vainqueur: this.V.fin.gagnant, raison: this.V.fin.raison, attente: true };   // ma table est finie, l'arbitre n'a pas encore parlé
    if (this.resultat) return this.finir();
    const att = this.g.attendus, V = this.V, p = V.j[this.moi], aMoi = this.g.aMoi && !this.o.lecture; this.legales = aMoi ? actionsLegales(this.g.etat, this.moi) : [];
    const choix = aMoi && (V.phase === 'remplacement' || p.attente.length > 0), nomA = (this.adv.court || this.adv.nom || this.g.etat.j[this.eux].nom).split(',')[0];
    this.d.dataset.tour = aMoi && !choix ? 'moi' : att.includes(this.eux) ? 'eux' : ''; const dit = this.o.lecture ? '' : aMoi ? (choix ? 'Choisis' : V.passes ? 'Il a passé, à toi' : "À toi d'agir") : V.phase === 'remplacement' || V.j[this.eux].attente.length ? `${nomA} choisit` : att.length ? `${nomA} réfléchit` : '';
    this.d.querySelectorAll('.annonce-tour').forEach(e => { e.textContent = dit; }); this.chronometrer();
    if (aMoi && V.phase === 'remplacement') this.ouvrirRemplacement(); else if (aMoi && p.attente.length) this.ouvrirChoix(p.attente[0]); else this.fermerCouche();
    this.selectionner(null); if (!aMoi) this.g.pret?.(); this.emettre('tour', aMoi);
  }
  /** la mèche : temps restant, en ligne seulement */
  chronometrer() {
    clearInterval(this.tic); const el = this.d.querySelectorAll('.meche'), T = this.o.chrono?.(this.g.aMoi ? this.moi : this.eux), nb = this.g.ordre?.length; if (this.nbChrono !== nb) { this.nbChrono = nb; this.departChrono = Date.now(); } el.forEach(e => { e.style.visibility = T && !this.resultat ? 'visible' : 'hidden'; }); if (!T || this.resultat) return; const debut = T < DELAI_COUP ? this.departChrono : this.g.depuis; let alerte = false;   // un délai court ne part qu'une fois la table lisible : qui revient a une vraie chance
    const maj = () => { const r = Math.max(0, T - (Date.now() - debut) / 1000); el.forEach(e => e.style.setProperty('--reste', (100 * r / T) + '%')); this.d.classList.toggle('est-presse', r < 10 && this.g.aMoi); if (r < 10 && !alerte && this.g.aMoi) { alerte = true; this.son('meche'); } if (r <= 0) { if (this.g.aMoi) { clearInterval(this.tic); this.emettre('temps'); } else this.emettre('tempsAdverse', (Date.now() - this.g.depuis) / 1000); } }; maj(); this.tic = setInterval(maj, 250);
  }

  // ═════════════════════ sélection ═════════════════════
  selectionner(s) {
    this.sel = s; const d = this.d, L = this.legales, m = this.moi, jeu = this.d.dataset.tour === 'moi';
    d.querySelectorAll('.est-possible,.est-visee').forEach(e => e.classList.remove('est-possible', 'est-visee')); d.querySelectorAll('.est-ciblable,.est-ciblable-ennemi,.est-attaque,.est-choisie').forEach(e => e.classList.remove('est-ciblable', 'est-ciblable-ennemi', 'est-attaque', 'est-choisie')); d.querySelectorAll('.fosse__note,.stele__presage').forEach(e => e.remove()); this.$('.plateau').classList.remove('est-invite');
    const parN = {}; for (const a of L) if (a.t === 'jouer') (parN[a.n] ||= []).push(a);
    d.querySelectorAll('.main .carte').forEach(e => { const a = parN[e.dataset.n]; e.classList.toggle('est-jouable', !!a && !a[0].s && !s); e.classList.toggle('est-saignable', !!a && !!a[0].s && !s); e.classList.toggle('est-injouable', jeu && !a); e.classList.toggle('est-choisie', s?.mode === 'carte' && String(s.n) === e.dataset.n); });
    const peutP = L.some(a => a.t === 'pouvoir'), peutA = L.some(a => a.t === 'assaut'), as = this.$('.assaut'), pa = this.$('.passer'); this.$('.pouvoir').classList.toggle('est-pret', peutP && !s); this.$('.pouvoir').classList.toggle('est-choisi', s?.mode === 'pouvoir');
    as.className = 'assaut ' + (peutA ? 'est-pret' : 'est-eteint'); as.disabled = !peutA && s?.mode !== 'assaut'; const im = as.querySelector('img'), src = MATIERES + (s?.mode === 'assaut' ? 'sceau-assaut' : peutA ? 'sceau-assaut' : 'sceau-assaut-eteint') + '.webp'; if (im.src !== src) im.src = src;
    this.$('.assaut__mot').textContent = s?.mode === 'assaut' ? 'Frapper' : 'Assaut'; pa.textContent = s ? (s.mode === 'assaut' ? 'Renoncer' : 'Annuler') : this.V.passes && jeu ? 'Clore' : 'Passer'; pa.disabled = !jeu; pa.classList.toggle('bouton--flamme', jeu && !s && L.length === 1);
    this.dire(''); this.ficher(null); if (s) this['marquer_' + s.mode](s); const V = this.V; if (s?.cout !== undefined || this.html.manamoi?.includes('vise')) this.dessinerHeros(V);
  }
  marquerPiece(j, i, cls) { const e = this.fosses[j][i].querySelector(':scope > .stele, :scope > .cadavre'); e?.classList.add(cls || (j === this.moi ? 'est-ciblable' : 'est-ciblable-ennemi')); return e; }
  noter(j, i, ic, titre) { this.fosses[j][i].insertAdjacentHTML('beforeend', `<span class="fosse__note" title="${ech(titre)}">${ico(ic)}</span>`); }
  marquer_carte(s) {
    const d = definition(s.k.id, s.k.alt), V = this.V, T = V.j[this.moi].table; this.ficher(s.k);
    const saigne = s.acts[0]?.s ? `Il te manque ${s.acts[0].s} mana : tu paieras ${pluriel(s.acts[0].s * infoSaignee(V, this.moi).parMana, 'vie')}` : '';
    if (!s.acts.length) { this.dire(s.raison || 'Impossible maintenant'); return; }
    if (d.rituel) {
      if (!s.acts[0].x) { this.$('.plateau').classList.add('est-invite'); this.dire(saigne || 'Touche la table pour jouer ce rituel'); return; }
      const deplace = s.acts[0].x.v !== undefined, vus = new Set();
      for (const a of s.acts) { if (s.de) { this.fosses[a.x.j][a.x.v].classList.add('est-possible'); continue; } const c = a.x.j + ':' + a.x.e; if (vus.has(c)) continue; vus.add(c); if (a.x.e < 0) this.$('.heros--eux .heros__medaillon').classList.add('est-ciblable-ennemi'); else this.marquerPiece(a.x.j, a.x.e); }
      // un piège ou une carte masquée en face avale le coup : la créature serait sacrifiée pour rien
      const perdus = d.id === 'derniere-ferveur' && !d.alt ? s.acts.map(a => a.x.e).filter(i => { const c = V.j[this.eux].table[i]; return c && (c.t === 'p' || c.m); }) : []; for (const i of perdus) this.noter(this.moi, i, V.j[this.eux].table[i].m ? 'masquee' : 'piege', 'En face, rien à frapper : le coup serait perdu');
      this.dire(saigne || (s.de ? 'Vers où ?' : deplace ? 'Qui déplacer ?' : perdus.length ? 'Qui sacrifier ? Face à un piège ou à une carte masquée, le coup est perdu' : d.cible === 'offrande' ? 'Qui sacrifier ?' : 'Choisis une cible')); return;
    }
    for (const a of s.acts) { const f = this.fosses[this.moi][a.e], c = T[a.e]; if (d.offrande) { this.marquerPiece(this.moi, a.e); this.noter(this.moi, a.e, 'offrande', 'Sacrifier'); continue; } if (!c || c.t === 'x') { f.classList.add('est-possible'); if (c) this.noter(this.moi, a.e, 'enterrer', 'Poser ici enterre ce cadavre'); } else if (s.surPlace === a.e) f.classList.add('est-visee'); }
    this.dire(saigne || (d.offrande ? 'Qui sacrifier ?' : s.surPlace !== undefined ? `Touche encore : ${definition(T[s.surPlace].id, T[s.surPlace].alt).nom.split(',')[0]} quittera la table` : d.piege ? 'Où cacher le piège ?' : 'Choisis une place'));
  }
  marquer_pouvoir(s) { for (const a of s.acts) this.marquerPiece(a.x.j, a.x.e); this.dire('Choisis un cadavre'); }
  marquer_piece(s) { this.fosses[this.moi][s.i].querySelector('.stele')?.classList.add('est-choisie'); for (const a of s.acts) this.fosses[this.moi][a.v].classList.add('est-possible'); const c = this.V.j[this.moi].table[s.i]; this.ficher(c, { table: [this.moi, s.i] }); this.dire([this.marqueDe(this.moi, s.i), s.acts.length ? 'Glisse-la à côté, une fois par manche' : ''].filter(Boolean).join('. ')); }
  /** ce que veut dire la marque posée sur une place par une règle spéciale : sur un téléphone, on la touche pour le lire */
  marqueDe(j, i) { return (this.affiche?.marques || []).filter(m => m.i === i && (m.j ?? j) === j).map(m => m.titre).join('. '); }
  marquer_assaut(s) {
    for (const i of s.possibles) this.fosses[this.moi][i].querySelector('.stele')?.classList.add(s.q.has(i) ? 'est-attaque' : 'est-ciblable');
    this.dire(s.q.size ? 'Touche tes créatures pour choisir qui attaque' : 'Choisis au moins une attaquante'); this.$('.assaut').disabled = !s.q.size; this.presager([...s.q].sort((a, b) => a - b));
  }
  /** ce que donnerait l'Assaut lancé maintenant, d'après ce que je vois */
  presager(q) {
    if (!q.length) return; const V = this.V, C = cloner(V); let ev; try { ev = jouer(C, { t: 'assaut', j: this.moi, q }, { sur: true }); } catch { return; } const pertes = {}, morts = new Set(); let heros = 0;
    for (const e of ev) { if (e.t === 'degats') pertes[e.n] = (pertes[e.n] || 0) + e.nb; if (e.t === 'mort') morts.add(e.n); if (e.t === 'degatsHeros' && e.j === this.eux) heros += e.nb; if (e.t === 'fin') break; }
    for (const j of [0, 1]) for (let i = 0; i < 5; i++) { const c = V.j[j].table[i]; if (!c || c.t !== 'c' || !(pertes[c.n] || morts.has(c.n)) || c.id === '?') continue; this.fosses[j][i].querySelector('.stele')?.insertAdjacentHTML('beforeend', `<span class="stele__presage${morts.has(c.n) ? ' est-fatal' : ''}">${morts.has(c.n) ? ico('cadavre') : '−' + pertes[c.n]}</span>`); }
    if (heros) this.$('.heros--eux .heros__medaillon').insertAdjacentHTML('beforeend', `<span class="stele__presage${heros >= V.j[this.eux].vie ? ' est-fatal' : ''}">−${heros}</span>`);
  }
  dire(t) { const c = this.$('.consigne'); c.textContent = espaces(t || ''); c.hidden = !t; }
  /** le texte d'une carte, avec son compte du moment (« 3 pour l'instant ») tant qu'il peut encore servir : en main, ou masquée */
  texteDe(k, enMain) { return enMain || k.a ? texteCarte(k, this.V, this.moi) : fiche(k.id, k.alt).texte; }
  /** texte de la carte touchée, lisible sans agrandir */
  ficher(k, { table } = {}) {
    const f = this.$('.lecture'); if (!k || k.id === '?') { f.hidden = true; return; } const x = fiche(k.id, k.alt), h = `<b>${ech(x.nom.split(',')[0])}</b><span>${ech(this.texteDe(k, !table)) || '<i>Sans effet.</i>'}</span>`; f.innerHTML = h.replace(/(Arrivée|Embuscade|Trépas|Garde|Preste|Percée|Cuirasse \d|Soif|Peste \d|Contrat|Offrande|Exsangue|Début de manche|Fin de manche)/g, '<strong>$1</strong>'); f.hidden = false;
  }
  raisonRefus(k) {
    const V = this.V, p = V.j[this.moi], d = definition(k.id, k.alt), c = coutDe(V, this.moi, k), m = c - p.mana; if (this.d.dataset.tour !== 'moi') return 'Attends ton tour';
    if (m > 0) { const s = infoSaignee(V, this.moi); return p.saignees >= s.fois && m <= V.regles.saigneeMax ? `Il manque ${m} mana, et tu as déjà saigné` : `Il te manque ${m} mana`; }
    return d.offrande ? "Il faut une créature à sacrifier" : 'Aucune cible possible';
  }
  choisirCarte(n) {
    const k = this.V.j[this.moi].main.find(x => x.n === n); if (!k) return; const acts = this.legales.filter(a => a.t === 'jouer' && a.n === n); this.son(acts.length ? 'carte' : 'refus');
    this.selectionner({ mode: 'carte', n, k, acts, cout: acts.length ? coutDe(this.V, this.moi, k) : undefined, raison: acts.length ? '' : this.raisonRefus(k) });
  }
  jouer(a) { this.selectionner(null); this.legales = []; if (!this.g.proposer(a)) { this.reprendre(); return false; } return true; }

  toucherFosse(j, i) {
    const s = this.sel, c = this.V.j[j].table[i];
    if (s?.mode === 'carte' && s.acts.length) {
      const d = definition(s.k.id, s.k.alt); let ok;
      if (d.rituel) { if (!s.acts[0].x) return this.jouer(s.acts[0]); ok = s.de ? s.acts.filter(a => a.x.j === j && a.x.v === i) : s.acts.filter(a => a.x.j === j && a.x.e === i); if (ok.length > 1) return this.selectionner({ ...s, acts: ok, de: true }); }
      else { ok = j === this.moi ? s.acts.filter(a => a.e === i) : []; if (ok.length && c && c.t !== 'x' && !d.offrande && s.surPlace !== i) return this.selectionner({ ...s, surPlace: i }); }
      if (ok?.length) return this.jouer(ok[0]); return this.selectionner(null);
    }
    if (s?.mode === 'pouvoir') { const a = s.acts.find(x => x.x.j === j && x.x.e === i); return a ? this.jouer(a) : this.selectionner(null); }
    if (s?.mode === 'assaut') { if (j === this.moi && s.possibles.includes(i)) { s.q.has(i) ? s.q.delete(i) : s.q.add(i); this.son('fer'); this.selectionner(s); } return; }
    if (s?.mode === 'piece') { const a = j === this.moi && s.acts.find(x => x.v === i); if (a) return this.jouer(a); if (j === this.moi && i === s.i) return this.selectionner(null); }
    if (!c) { this.selectionner(null); return s ? undefined : this.dire(this.marqueDe(j, i)); }
    if (j === this.moi && c.t !== 'x') { const acts = this.legales.filter(a => a.t === 'glisser' && a.e === i); this.son('fer'); return this.selectionner({ mode: 'piece', i, acts }); }
    this.selectionner(null); this.zoomer({ j, i }, true);
  }
  toucherHeros(c) { const s = this.sel; if (s?.mode === 'carte' && c === 'eux') { const a = s.acts.find(x => x.x && x.x.e === -1); if (a) return this.jouer(a); } if (!s) this.emettre('heros', c); }
  acte(n) {
    if (n === 'menu') return this.ouvrirMenu(); if (this.d.dataset.tour !== 'moi') return;
    if (n === 'passer') { if (this.sel) return this.selectionner(null); return this.jouer({ t: 'passer', j: this.moi }); }
    if (n === 'pouvoir') { if (this.sel?.mode === 'pouvoir') return this.selectionner(null); const acts = this.legales.filter(a => a.t === 'pouvoir'); if (acts.length) return this.selectionner({ mode: 'pouvoir', acts }); const w = infoPouvoir(this.V, this.moi); this.selectionner(null); return this.dire(!w ? '' : w.reste <= 0 ? 'Déjà utilisé cette manche' : w.cout > this.V.j[this.moi].mana ? 'Pas assez de mana' : w.id === 'relever' && this.cadavres().length ? 'La place de la même colonne doit être libre' : 'Il faut un cadavre sur la table'); }
    if (n === 'assaut') { if (this.sel?.mode === 'assaut') { const q = [...this.sel.q].sort((a, b) => a - b); return q.length && this.jouer({ t: 'assaut', j: this.moi, q }); } const acts = this.legales.filter(a => a.t === 'assaut'); if (!acts.length) return; const possibles = [...new Set(acts.flatMap(a => a.q))].sort(); this.son('fer'); this.selectionner({ mode: 'assaut', possibles, q: new Set(possibles) }); }
  }
  cadavres() { const r = []; for (const j of [0, 1]) this.V.j[j].table.forEach((c, i) => c?.t === 'x' && r.push([j, i])); return r; }

  // ═════════════════════ gestes : toucher, appui long, glisser-déposer, clavier ═════════════════════
  gestes() {
    const d = this.d; let p = null;
    const cible = e => { const c = e.target.closest?.('.main .carte'); if (c) return { type: 'main', n: +c.dataset.n, el: c }; const f = e.target.closest?.('.fosse'); if (f) return { type: 'fosse', j: +f.dataset.j, i: +f.dataset.i, el: f }; const h = e.target.closest?.('.heros__medaillon'); if (h) return { type: 'heros', c: h.dataset.heros, el: h }; const a = e.target.closest?.('[data-acte]'); if (a) return { type: 'acte', n: a.dataset.acte, el: a }; const r = e.target.closest?.('.repere'); if (r) return { type: 'repere', el: r }; if (e.target.closest?.('.plateau')) return { type: 'table' }; return null; };
    const dessous = (x, y) => { const e = document.elementFromPoint(x, y), f = e?.closest('.fosse'); return { f, plateau: !!e?.closest('.plateau'), heros: e?.closest('.heros--eux .heros__medaillon') }; };
    const lacher = () => { if (!p) return; clearTimeout(p.long); p.fantome?.remove(); p.t?.el?.classList.remove('est-portee'); d.querySelectorAll('.est-visee').forEach(x => x.classList.remove('est-visee')); p = null; };
    this.ecoute = {
      pointerdown: e => { if (e.button) return; if (this.accel) this.accel(); if (this.zoomFixe && !e.target.closest('.zoom')) { this.dezoomer(); } const t = cible(e); if (!t || this.couche) return; lacher(); p = { t, x: e.clientX, y: e.clientY, id: e.pointerId, souris: e.pointerType === 'mouse' }; if (t.type === 'main' || t.type === 'fosse') p.long = setTimeout(() => { if (!p) return; p.lu = true; navigator.vibrate?.(8); this.zoomer(t.type === 'main' ? { n: t.n } : { j: t.j, i: t.i }); }, 380); },
      pointermove: e => {
        if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
        if (!p.port && Math.hypot(dx, dy) > 12) { clearTimeout(p.long); if (p.lu) { if (p.t.type === 'main' && dy < -34) { this.dezoomer(); p.lu = false; } else return; }
          if (this.d.dataset.tour !== 'moi') return; if (p.t.type === 'main' && (dy < -10 || p.souris)) { this.choisirCarte(p.t.n); p.port = true; } else if (p.t.type === 'fosse' && p.t.j === this.moi && !this.sel && this.legales.some(a => a.t === 'glisser' && a.e === p.t.i)) { this.selectionner({ mode: 'piece', i: p.t.i, acts: this.legales.filter(a => a.t === 'glisser' && a.e === p.t.i) }); p.port = true; } else return;
          const src = p.t.type === 'main' ? this.$(`.main .carte[data-n="${p.t.n}"]`) : p.t.el.querySelector('.stele'); if (!src) return; p.fantome = src.cloneNode(true); p.fantome.classList.remove('est-choisie', 'est-jouable', 'est-saignable'); p.fantome.classList.add('fantome'); p.fantome.style.setProperty('--l', src.offsetWidth + 'px'); this.d.append(p.fantome); src.classList.add('est-portee'); p.t.el = src; }
        if (p.fantome) { const r = this.d.getBoundingClientRect(); p.fantome.style.left = e.clientX - r.left + 'px'; p.fantome.style.top = e.clientY - r.top + 'px'; const u = dessous(e.clientX, e.clientY - (p.souris ? 0 : 26)); d.querySelectorAll('.fosse.est-visee').forEach(x => x.classList.remove('est-visee')); if (u.f && this.accepte(+u.f.dataset.j, +u.f.dataset.i)) u.f.classList.add('est-visee'); }
      },
      pointerup: e => {
        if (!p || e.pointerId !== p.id) return; const q = p; clearTimeout(p.long);
        if (q.port) { const u = dessous(e.clientX, e.clientY - (q.souris ? 0 : 26)); lacher(); const s = this.sel; if (!s) return; if (u.heros && s.acts.some(a => a.x?.e === -1)) return this.toucherHeros('eux'); if (u.f && this.accepte(+u.f.dataset.j, +u.f.dataset.i)) return this.toucherFosse(+u.f.dataset.j, +u.f.dataset.i); if (u.plateau && s.mode === 'carte' && s.acts.length && definition(s.k.id, s.k.alt).rituel && !s.acts[0].x) return this.jouer(s.acts[0]); if (s.mode !== 'carte' || !s.acts.length || !s.acts[0].x) this.selectionner(null); return; }
        lacher(); if (q.lu) return this.dezoomer(); const t = q.t;
        if (t.type === 'main') { if (this.sel?.mode === 'carte' && this.sel.n === t.n) this.selectionner(null); else this.choisirCarte(t.n); } else if (t.type === 'fosse') this.toucherFosse(t.j, t.i); else if (t.type === 'heros') this.toucherHeros(t.c); else if (t.type === 'repere') { this.selectionner(null); this.dire(t.el.title); } else if (t.type === 'table') { const s = this.sel; if (s?.mode === 'carte' && s.acts.length && !s.acts[0].x && definition(s.k.id, s.k.alt).rituel) this.jouer(s.acts[0]); else this.selectionner(null); } else if (t.type === 'acte' && !t.el.disabled) this.acte(t.n);
      },
      pointercancel: () => { const port = p?.port; if (p?.lu) this.dezoomer(); lacher(); if (port) this.selectionner(null); }, contextmenu: e => e.preventDefault(),
      pointerover: e => { if (e.pointerType !== 'mouse' || p || this.couche) return; clearTimeout(this.survol); const t = cible(e); if (this.zoomSurvol) { this.dezoomer(); } if (t && (t.type === 'main' || (t.type === 'fosse' && this.V.j[t.j].table[t.i]))) this.survol = setTimeout(() => { if (!p && !this.sel) { this.zoomer(t.type === 'main' ? { n: t.n } : { j: t.j, i: t.i }); this.zoomSurvol = true; } }, 420); },
      keydown: e => { if (this.couche && e.key !== 'Escape') return; const c = document.activeElement; if (e.key === 'Escape') { if (this.sel) this.selectionner(null); else if (this.zoomFixe) this.dezoomer(); } else if ((e.key === 'Enter' || e.key === ' ') && c?.closest?.('.main .carte')) { e.preventDefault(); this.choisirCarte(+c.closest('.carte').dataset.n); } else if (e.target === document.body || d.contains(e.target)) { const k = e.key.toLowerCase(), i = '12345'.indexOf(e.key); if (i >= 0 && this.sel) this.toucherFosse(this.sel.acts?.[0]?.x && this.sel.acts.some(a => a.x.j === this.eux && a.x.e === i) ? this.eux : this.moi, i); else if (k === 'a') this.acte('assaut'); else if (k === 'p') this.acte('passer'); else if (k === 'e') this.acte('pouvoir'); } },
    };
    for (const n of ['pointerdown', 'contextmenu', 'pointerover']) d.addEventListener(n, this.ecoute[n]); for (const n of ['pointermove', 'pointerup', 'pointercancel', 'keydown']) window.addEventListener(n, this.ecoute[n]);
  }
  accepte(j, i) { const s = this.sel; if (!s?.acts) return false; if (s.mode === 'piece') return j === this.moi && s.acts.some(a => a.v === i); if (s.mode !== 'carte') return false; return s.acts.some(a => a.x ? a.x.j === j && (s.de ? a.x.v === i : a.x.e === i) : a.e !== undefined ? j === this.moi && a.e === i : true); }

  // ═════════════════════ agrandir une carte ═════════════════════
  zoomer({ n, j, i }, fixe) {
    this.dezoomer(); let k, plus = '', V = this.V; if (n !== undefined) k = V.j[this.moi].main.find(x => x.n === n); else k = V.j[j].table[i]; if (!k) return; const notes = [];
    if (k.id === '?') { plus = `<div class="zoom"><div class="zoom__masque">${ico('masquee')}<h3>Carte masquée</h3><p>Elle a coûté ${k.k} mana. Créature ou piège, tu le sauras quand elle se battra ou quand la Brume la quittera.</p></div></div>`; }
    else {
      const d = definition(k.id, k.alt), o = { plus: { texte: this.texteDe(k, n !== undefined) } }, marque = j === undefined ? '' : this.marqueDe(j, i); if (marque) notes.push(['marque', 'Cette place', marque + '.']); if (j !== undefined && k.t === 'c') { if (k.m) notes.push(['masquee', 'Masquée', "L'adversaire voit seulement son coût. Aucun effet ne l'atteint."]); if (k.peste) notes.push(['peste', `Peste ${k.peste}`, `Subira ${pluriel(k.peste, 'dégât')} à la fin de la manche.`]); if (k.contrat) notes.push(['contrat', k.contrat - 1 === this.moi ? 'Ton Contrat' : 'Contrat adverse', `À sa mort, ${k.contrat - 1 === this.moi ? 'tu pioches' : "l'adversaire pioche"} ${pluriel(k.prime || 1, 'carte')}.`]); if (k.entrave >= V.manche && k.entrave) notes.push(['entrave', 'Entravée', 'Ne peut ni attaquer ni glisser.']); }
      if (j !== undefined && k.t === 'x') notes.push(['cadavre', 'Cadavre', 'Les deux joueurs peuvent s\'en servir. Poser une carte dessus l\'enterre.']);
      const mots = motsDe(k.id, k.alt).map(m => [m.id, m.nom, m.texte]); if (d.rituel) mots.push(['rituel', 'Rituel', 'Effet immédiat.']); if (d.piege) mots.push(['piege', 'Piège', 'Absorbe le coup de la première attaquante, puis se déclenche.']); if (d.nomAlteration) notes.push(['alteration-' + d.alt.toLowerCase(), 'Altération ' + d.alt, d.nomAlteration]);
      plus = `<div class="zoom">${complete(k, o)}<div class="zoom__mots">${[...notes, ...mots].slice(0, 5).map(([ic, t, x]) => `<p class="mot">${ico(ic)}<b>${ech(t)}</b> ${ech(x)}</p>`).join('')}</div></div>`;
    }
    this.d.insertAdjacentHTML('beforeend', plus); this.z = this.d.lastElementChild; this.habiller(this.z); this.zoomFixe = !!fixe; if (fixe) this.z.classList.add('est-fixe'); this.o.animerFinitions?.(this.z);
  }
  dezoomer() { this.o.figerFinitions?.(this.z); this.z?.remove(); this.z = null; this.zoomFixe = this.zoomSurvol = false; }

  // ═════════════════════ couches : main de départ, pioche, choix ═════════════════════
  ouvrirCouche(html, cle) { if (this.coucheCle === cle) return this.couche; this.fermerCouche(); clearTimeout(this.survol); this.dezoomer(); this.d.insertAdjacentHTML('beforeend', `<div class="voile-ecran couche">${html}</div>`); this.couche = this.d.lastElementChild; this.coucheCle = cle; this.habiller(this.couche); return this.couche; }
  fermerCouche() { this.couche?.remove(); this.couche = this.coucheCle = null; }
  rangee(k, attrs) { const x = fiche(k.id, k.alt); return `<button class="rangee" ${attrs}>${carteHTML(x, { taille: 'main', finition: k.fin || 'normale', presse: true })}<span class="rangee__texte"><b>${ech(x.nom.split(',')[0])}</b><em>${{ creature: 'Créature', rituel: 'Rituel', piege: 'Piège' }[x.type] || ''}${x.force != null ? `, ${x.force}/${x.vie}` : ''}, ${x.cout} mana</em><span>${ech(x.texte) || 'Sans effet.'}</span></span></button>`; }
  ouvrirRemplacement() {
    const main = this.V.j[this.moi].main, q = new Set(), prem = this.V.premier === this.moi;
    const c = this.ouvrirCouche(`<div class="choix choix--main"><h2 class="titre-2">Ta première main</h2><p class="discret">${prem ? 'Tu tiens la Lanterne : tu joues en premier.' : "L'adversaire tient la Lanterne : il joue en premier. Tu l'auras à la manche suivante."} Touche les cartes à remplacer.</p><div class="rangees">${main.map(k => this.rangee(k, `data-n="${k.n}"${k.jt ? ' disabled' : ''}`)).join('')}</div><button class="bouton bouton--flamme bouton--grand" data-ok>Garder</button></div>`, 'remplacement');
    c.onclick = e => { const r = e.target.closest('.rangee'); if (r && !r.disabled) { const n = +r.dataset.n; q.has(n) ? q.delete(n) : q.add(n); r.classList.toggle('est-rendue', q.has(n)); c.querySelector('[data-ok]').textContent = q.size ? `Remplacer ${q.size}` : 'Garder'; this.son('carte'); return; } if (e.target.closest('[data-ok]')) { this.fermerCouche(); this.jouer({ t: 'remplacer', j: this.moi, q: [...q] }); } };
  }
  ouvrirChoix(a) {
    if (a.type === 'pioche') {
      if (!a.cartes) return; const vole = a.de !== undefined && a.de !== this.moi;
      const c = this.ouvrirCouche(`<div class="choix choix--pioche"><h2 class="titre-2">${vole ? 'Vole une carte' : 'Garde une carte'}</h2><div class="choix__cartes">${a.cartes.map((k, i) => { const x = fiche(k.id, k.alt); return `<button class="offre" data-i="${i}">${carteHTML(x, { taille: 'main', finition: k.fin || 'normale', presse: true })}<span class="offre__texte"><em>${{ creature: 'Créature', rituel: 'Rituel', piege: 'Piège' }[x.type] || ''}</em>${ech(x.texte) || 'Sans effet.'}</span></button>`; }).join('')}</div><p class="discret">L'autre va sous ${vole ? 'son' : 'ton'} deck.</p><button class="lien" data-table>Voir la table</button></div>`, 'pioche' + a.cartes.map(k => k.n).join('-'));
      c.onclick = e => { if (e.target.closest('[data-table]')) return this.regarderTable(c); const b = e.target.closest('.offre'); if (!b) return; b.classList.add('est-prise'); this.son('carte'); this.fermerCouche(); this.jouer({ t: 'garder', j: this.moi, i: +b.dataset.i }); }; return;
    }
    const c = this.ouvrirCouche(`<div class="choix choix--pari"><h2 class="titre-2">${ech(a.titre || 'Choisis')}</h2>${a.texte ? `<p class="ambiance">${ech(a.texte)}</p>` : ''}<div class="options">${a.options.map((o, i) => { const x = typeof o === 'object' ? o : { nom: o }; return `<button class="bouton${x.icone ? '' : ' bouton--etain'}" data-i="${i}">${x.icone ? ico(x.icone) : ''}<span>${ech(x.nom || x.titre || x.texte)}${x.nom && x.texte ? `<small>${ech(x.texte)}</small>` : ''}</span></button>`; }).join('')}</div><button class="lien" data-table>Voir la table</button></div>`, 'choix' + a.id + JSON.stringify(a.options).length + this.V.manche);
    c.onclick = e => { if (e.target.closest('[data-table]')) return this.regarderTable(c); const b = e.target.closest('[data-i]'); if (b) { this.fermerCouche(); this.jouer({ t: 'choisir', j: this.moi, i: +b.dataset.i }); } };
  }
  regarderTable(c) { c.classList.add('est-ecartee'); const r = document.createElement('button'); r.className = 'bouton bouton--flamme retour-choix'; r.textContent = 'Revenir au choix'; this.d.append(r); this.couche = null; r.onclick = () => { r.remove(); c.classList.remove('est-ecartee'); this.couche = c; }; }
  ouvrirMenu() {
    if (this.o.surMenu) return this.o.surMenu(this);
    const c = this.ouvrirCouche(`<div class="panneau menu-duel"><h2 class="titre-3">Pause</h2><button class="bouton" data-m="journal">Journal du match</button><button class="bouton" data-m="regles">Mots-clés</button><button class="bouton bouton--cire" data-m="abandon">Abandonner</button><button class="bouton bouton--flamme" data-m="">Reprendre</button></div>`, 'menu');
    c.onclick = e => { const b = e.target.closest('[data-m]'); if (!b && e.target !== c) return; const m = b?.dataset.m; if (m === 'abandon') { if (b.dataset.sur) { this.fermerCouche(); this.g.abandonner(); } else { b.dataset.sur = 1; b.textContent = 'Vraiment abandonner ?'; } return; } this.fermerCouche(); if (m === 'journal') this.ouvrirJournal(); else if (m === 'regles') this.emettre('lexique'); else this.reprendre(); };
  }
  ouvrirJournal() { const c = this.ouvrirCouche(`<div class="panneau journal"><h2 class="titre-3">Journal</h2><ol>${this.journal.slice(-80).map(l => `<li class="${l.c || ''}">${ech(l.t)}</li>`).join('') || '<li>Rien encore.</li>'}</ol><button class="bouton bouton--flamme" data-x>Reprendre</button></div>`, 'journal'); c.querySelector('ol').scrollTop = 1e6; c.onclick = e => { if (e.target === c || e.target.closest('[data-x]')) { this.fermerCouche(); this.reprendre(); } }; }

  // ═════════════════════ file des évènements ═════════════════════
  recevoir(c) { this.file.push({ j: c.j, action: c.action, ev: vueEvenements(c.evenements, this.moi, c.etat), V: vue(c.etat, this.moi) }); if (!this.anime) this.derouler(); }
  async derouler() {
    this.anime = true; this.legales = []; this.selectionner(null); this.d.dataset.tour = this.d.dataset.tour === 'moi' ? '' : this.d.dataset.tour; clearInterval(this.tic);
    while (this.file.length && !this.ferme_) {
      const c = this.file.shift(); this.hate = document.hidden ? 50 : this.file.length > 3 ? 4 : this.file.length > 1 ? 2 : 1; this.accel = () => { this.hate = Math.max(this.hate, 5); };
      try { for (let k = 0; k < c.ev.length; k++) { const e = c.ev[k], f = this['ev_' + e.t]; this.raconter(e); if (f) await f.call(this, e, c, c.ev[k + 1], c.ev, k); } } catch (x) { console.error(x); }
      this.synchroniser(c.V);
    }
    this.accel = null; this.anime = false; this.reprendre();
  }
  attendre(ms) { return ms <= 0 || this.hate >= 40 ? Promise.resolve() : new Promise(f => setTimeout(f, ms / (this.vitesse * this.hate * (this.calme ? 2 : 1)))); }
  duree(ms) { return ms / (this.vitesse * this.hate); }
  son(n, o = {}) { if (n === 'pose' && o.rarete && o.rarete !== 'commune') n = 'pose-' + o.rarete; try { this.sons?.jouer?.(SON[n] || n, o); } catch {} }
  centre(el) { const r = el.getBoundingClientRect(), b = this.d.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2, r.width, r.height]; }
  effet(n, el, ...a) { if (!this.fx || this.calme || !el || this.hate >= 40) return; try { const [x, y] = this.centre(el); this.fx[n]?.(x, y, ...a); } catch (e) { console.warn(e); } }
  trait(n, de, a, ...p) { if (!this.fx || this.calme || !de || !a) return; try { const [x, y] = this.centre(de), [u, v] = this.centre(a); this.fx[n]?.(x, y, u, v, ...p); } catch (e) { console.warn(e); } }
  piece(n) { return this.d.querySelector(`.plateau [data-n="${n}"]`); }
  medaillon(j) { return this.$(j === this.moi ? '.heros--moi .heros__medaillon' : '.heros--eux .heros__medaillon'); }
  /** petit chiffre qui jaillit */
  chiffre(el, t, cls = '') { if (!el || this.hate >= 40) return; const [x, y] = this.centre(el), p = document.createElement('span'); p.className = 'jaillit ' + cls; p.textContent = t; p.style.left = x + 'px'; p.style.top = y + 'px'; this.d.append(p); setTimeout(() => p.remove(), 1000); }
  secouer(el, f = 6) { if (!this.calme) el?.animate([{ translate: '0 0' }, { translate: `${f}px 0` }, { translate: `${-f}px 1px` }, { translate: `${f / 2}px 0` }, { translate: '0 0' }], { duration: this.duree(260) }); }
  ecrireVie(el, v, sel = '.carte__vie b') { const b = el?.querySelector(sel); if (b) { b.textContent = v; b.classList.toggle('moins', true); } }
  annoncer(t, cls = '') { const a = document.createElement('p'); a.className = 'manche-annonce ' + cls; a.textContent = espaces(t); this.d.append(a); this.$('.vh[aria-live]').textContent = t; setTimeout(() => a.remove(), Math.max(200, this.duree(1150))); }

  async ev_manche(e) { this.annoncer('Manche ' + e.n); this.son('cloche'); this.poserLanterne(e.lanterne); await this.attendre(760); }
  ev_mana(e) { const c = e.j === this.moi ? 'moi' : 'eux', h = mana(e.mana, e.max); this.$(`[data-mana=${c}]`).innerHTML = this.html['mana' + c] = h; }
  async ev_brume(e) { this.dessinerBrume({ ...this.V, brume: e, regles: this.V.regles }); this.son('brume'); this.fx?.brume?.(e.nuit ? [1, 2, 3, 4, 5] : e.levee ? [] : [e.p + 1, e.p + 2]); await this.attendre(520); }
  async ev_brumeFerme(e) { this.annoncer('La Brume se referme', 'est-petite'); await this.attendre(500); }
  async ev_demasque(e) { const f = this.fosses[e.j][e.i], el = this.poserPiece(e.j, e.i, carteHTML(fiche(e.id, e.alt), { taille: 'table', finition: e.fin || 'normale', presse: true, attrs: `data-n="${e.n}"` })); el?.animate([{ opacity: .1, filter: 'blur(9px) brightness(2)' }, { opacity: 1, filter: 'none' }], { duration: this.duree(420) }); this.effet('revele', f); this.son('revele'); await this.attendre(460); }
  async ev_joue(e) {
    if (e.j === this.moi) { const c = this.$(`.main .carte[data-n="${e.n}"]`); this.depart = c?.getBoundingClientRect(); c?.remove(); delete this.html['m' + e.n]; const r = [...this.d.querySelectorAll('.main .carte')]; this.$('.main').style.setProperty('--total', r.length); r.forEach((x, i) => x.style.setProperty('--n', i)); this.son(e.type === 'rituel' ? 'rituel' : 'parchemin'); if (e.type === 'rituel') await this.montrerCarte(e, 520); return; }
    if (e.masquee) { this.son('parchemin'); return; } this.son(e.type === 'rituel' ? 'rituel' : 'parchemin'); await this.montrerCarte(e, e.type === 'rituel' ? 1500 : 950);
  }
  /** la carte jouée est montrée en grand ; un toucher abrège */
  async montrerCarte(e, ms) { const z = document.createElement('div'); z.className = 'montree'; z.innerHTML = complete(e, {}); this.d.append(z); this.habiller(z); let vite; const p = new Promise(f => vite = f); z.onpointerdown = vite; await Promise.race([this.attendre(ms), p]); z.classList.add('s-en-va'); setTimeout(() => z.remove(), 240); if (e.x) { const c = e.x.e < 0 ? this.medaillon(e.x.j) : this.fosses[e.x.j][e.x.e]; this.trait('ame', this.$('.main'), c); } await this.attendre(120); }
  async ev_pose(e, c) {
    const f = this.fosses[e.j][e.i], k = { id: e.id, alt: e.alt, fin: e.fin }, moi = e.j === this.moi, html = e.id === '?' ? carteHTML({ cout: e.cout, nom: '', id: '' }, { taille: 'table', etats: ['voilee'], attrs: `data-n="${e.n}"` }) : carteHTML(fiche(e.id, e.alt), { taille: 'table', finition: e.fin || 'normale', presse: true, etats: e.masquee ? ['masquee'] : [], attrs: `data-n="${e.n}"` });
    const el = this.poserPiece(e.j, e.i, html), a = el?.getBoundingClientRect(), d0 = moi && this.depart; this.depart = null; const dep = d0 ? `${d0.left + d0.width / 2 - a.left - a.width / 2}px ${d0.top + d0.height / 2 - a.top - a.height / 2}px` : `0 ${moi ? 60 : -60}px`;
    el?.animate([{ translate: dep, scale: 1.35, opacity: d0 ? 1 : .2 }, { translate: '0 -8px', scale: 1.12, opacity: 1, offset: .72 }, { translate: '0 0', scale: 1, opacity: 1 }], { duration: this.duree(340), easing: 'cubic-bezier(.3,.1,.5,1)' }); await this.attendre(300);
    const r = e.id === '?' ? 'commune' : definition(e.id, e.alt).rarete; this.effet('pose', f, r); this.son('pose', { rarete: r }); if (r === 'legendaire' && !e.masquee) { this.effet('legendaire', f); this.secouer(this.$('.plateau'), 4); } await this.attendre(170);
  }
  async ev_surgit(e) { const el = this.poserPiece(e.j, e.i, carteHTML({ ...fiche(e.id, e.alt || null), force: e.force, vie: e.vie }, { taille: 'table', finition: e.fin || 'normale', presse: true, attrs: `data-n="${e.n}"` })); el?.animate([{ translate: '0 26px', scale: .8, opacity: 0 }, { translate: '0 0', scale: 1, opacity: 1 }], { duration: this.duree(360), easing: 'cubic-bezier(.16,.84,.3,1)' }); this.effet('pose', this.fosses[e.j][e.i], 'epique'); this.son('os'); await this.attendre(260); }
  ev_ranime(e) { return this.ev_surgit(e); } ev_copie(e) { return this.ev_surgit(e); }
  async ev_assaut(e) { this.son('assaut'); const im = this.$('.assaut img'); if (e.j === this.moi) { im.src = MATIERES + 'sceau-assaut-brise.webp'; this.effet('sceau', im); } else this.annoncer("L'Assaut", 'est-petite est-sang'); for (const i of e.q) this.fosses[e.j][i].querySelector('.stele')?.classList.add('est-attaque'); await this.attendre(420); }
  async ev_attaque(e) {
    const el = this.piece(e.n) || this.fosses[e.j][e.i].firstElementChild, but = e.cible === 'heros' ? this.medaillon(1 - e.j) : this.fosses[1 - e.j][e.ci], f = el?.closest('.fosse'); if (!el || !but) return; const [x, y] = this.centre(el), [u, v] = this.centre(but), t = e.cible === 'heros' ? .62 : .52; f.style.zIndex = 30;
    el.animate([{ translate: '0 0', scale: 1 }, { translate: `0 ${e.j === this.moi ? 12 : -12}px`, scale: 1.04, offset: .28 }, { translate: `${(u - x) * t}px ${(v - y) * t}px`, scale: 1.1, offset: .56 }, { translate: '0 0', scale: 1 }], { duration: this.duree(620), easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => { f.style.zIndex = ''; el.classList.remove('est-attaque'); }; await this.attendre(330); this.effet('coup', but); this.son(e.cible === 'heros' ? 'coup-heros' : 'lame');
  }
  async ev_degats(e, c, suiv) { const el = this.piece(e.n) || this.fosses[e.j][e.i].firstElementChild; this.ecrireVie(el, Math.max(0, e.reste)); this.chiffre(el, '−' + e.nb); this.secouer(el, 4); this.effet('sang', el, e.nb); this.son('chair', { force: e.nb }); if (suiv?.t !== 'degats') await this.attendre(240); }
  async ev_degatsHeros(e) { const m = this.medaillon(e.j); m.querySelector('.heros__vie b').textContent = e.reste; this.chiffre(m, '−' + e.nb, 'est-grand'); this.secouer(m, 8); this.effet('sang', m, e.nb + 2); this.son('coup-heros', { force: e.nb + 1 }); if (e.j === this.moi) this.d.classList.add('est-touche'), setTimeout(() => this.d.classList.remove('est-touche'), 420); await this.attendre(300); }
  async ev_perteVie(e) { const m = this.medaillon(e.j); m.querySelector('.heros__vie b').textContent = e.reste; this.chiffre(m, '−' + e.nb, 'est-grand'); if (e.cause === 'saignee') { this.trait('saignee', m, this.$('[data-mana=' + (e.j === this.moi ? 'moi' : 'eux') + ']')); this.son('saignee'); } else { this.effet('sang', m, 1); this.son('goutte'); } await this.attendre(220); }
  async ev_soinHeros(e) { const m = this.medaillon(e.j); m.querySelector('.heros__vie b').textContent = e.reste; this.chiffre(m, '+' + e.nb, 'est-soin'); this.effet('soin', m); this.son('soin'); await this.attendre(200); }
  async ev_soin(e) { const el = this.piece(e.n); this.ecrireVie(el, e.reste); this.chiffre(el, '+' + e.nb, 'est-soin'); this.effet('soin', el); await this.attendre(120); }
  async ev_mort(e, c, suiv) { const f = this.fosses[e.j][e.i], el = this.piece(e.n) || f.firstElementChild; this.effet('mort', f); this.son('mort'); el?.animate([{ filter: 'none', opacity: 1, scale: 1 }, { filter: 'grayscale(1) brightness(.4)', opacity: e.cadavre ? .75 : 0, scale: .9 }], { duration: this.duree(360), fill: 'forwards' }); if (suiv?.t !== 'mort') await this.attendre(340); this.poserPiece(e.j, e.i, e.cadavre ? enTable({ j: { [e.j]: { table: { [e.i]: { t: 'x', id: e.id, alt: null, n: e.n } } } } }, e.j, e.i, this.moi) : ''); if (e.cadavre) this.effet('cadavre', f); }
  async ev_cadavre(e) { this.poserPiece(e.j, e.i, enTable({ j: { [e.j]: { table: { [e.i]: { t: 'x', id: e.id, alt: null, n: e.n } } } } }, e.j, e.i, this.moi)); this.effet('cadavre', this.fosses[e.j][e.i]); this.son('os'); await this.attendre(200); }
  async partir(e, son, fx) { const f = this.fosses[e.j]?.[e.i], el = f?.querySelector(`[data-n="${e.n}"]`); if (el) { el.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .82, translate: '0 10px' }], { duration: this.duree(260), fill: 'forwards' }); if (fx) this.effet(fx, f); this.son(son); await this.attendre(220); if (f.querySelector(`[data-n="${e.n}"]`) === el) { el.remove(); this.html[e.j + '-' + e.i] = ''; } } }
  ev_retire(e) { return this.partir(e, 'os', 'cadavre'); } ev_enterre(e) { return this.partir(e, 'terre', 'enterre'); } ev_congedie(e) { return this.partir(e, 'parchemin', 'enterre'); }
  async ev_retourne(e) { if (e.i < 0) return; await this.partir(e, 'parchemin', 'revele'); }
  async ev_sacrifie(e) { const el = this.piece(e.n); this.effet('feu', el); this.son('flamme'); await this.attendre(260); }
  async ev_detruit(e) { const el = this.piece(e.n); this.effet('coup', el); this.son('lame'); await this.attendre(200); }
  async bouger(j, de, vers) { const a = this.fosses[j][de], b = this.fosses[j][vers], el = a.querySelector(':scope > .stele'); if (!el) return; const [x] = this.centre(a), [u] = this.centre(b), h = this.html[j + '-' + de]; el.animate([{ translate: '0 0' }, { translate: `${u - x}px -6px`, offset: .8 }, { translate: `${u - x}px 0` }], { duration: this.duree(300), easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' }); this.son('pierre'); await this.attendre(290); return h; }
  async ev_deplace(e) { const h = await this.bouger(e.j, e.de, e.vers); if (h === undefined) return; this.poserPiece(e.j, e.de, ''); this.poserPiece(e.j, e.vers, h); }
  async ev_echange(e) { const [a, b] = await Promise.all([this.bouger(e.j, e.a, e.b), this.bouger(e.j, e.b, e.a)]); this.poserPiece(e.j, e.b, a || ''); this.poserPiece(e.j, e.a, b || ''); }
  async ev_changeCamp(e) { const o = 1 - e.j, a = this.fosses[e.j][e.i], b = this.fosses[o][e.vers], el = a.querySelector('.stele'), h = this.html[e.j + '-' + e.i]; if (!el) return; const [x, y] = this.centre(a), [u, v] = this.centre(b); a.style.zIndex = 30; el.animate([{ translate: '0 0' }, { translate: `${u - x}px ${v - y}px` }], { duration: this.duree(620), easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' }); this.effet('revele', a); this.son('vol'); await this.attendre(600); a.style.zIndex = ''; this.poserPiece(e.j, e.i, ''); this.poserPiece(o, e.vers, h || ''); }
  pion(n, ic, nb) { const el = this.piece(n); if (!el || el.classList.contains('cadavre')) return; let z = el.querySelector('.stele__maux'); if (!z) { el.insertAdjacentHTML('beforeend', '<span class="stele__maux"></span>'); z = el.lastElementChild; } z.querySelector(`[data-pion="${ic}"]`)?.remove(); z.insertAdjacentHTML('beforeend', `<i class="pion" data-pion="${ic}">${ico(ic)}${nb ? `<b>${nb}</b>` : ''}</i>`); return el; }
  async ev_peste(e, c, s) { const el = this.pion(e.n, 'peste', e.total); this.effet('peste', el); this.son('peste'); if (s?.t !== 'peste') await this.attendre(240); }
  async ev_contrat(e, c, s) { const el = this.pion(e.n, 'contrat'); this.effet('enterre', el); this.son('sceau'); if (s?.t !== 'contrat') await this.attendre(200); }
  async ev_entrave(e) { this.pion(e.n, 'entrave'); this.son('chaine'); await this.attendre(200); }
  async ev_guerit(e) { const el = this.piece(e.n); el?.querySelector('[data-pion=peste]')?.remove(); this.effet('soin', el); await this.attendre(120); }
  async ev_bonus(e, c, s) { const el = this.piece(e.n); if (!el) return; for (const [q, x] of [['.carte__force b', e.f], ['.carte__vie b', e.v]]) { const b = el.querySelector(q); if (b && x) { b.textContent = +b.textContent + x; b.classList.toggle('plus', x > 0); } } const t = [e.f ? (e.f > 0 ? '+' : '−') + Math.abs(e.f) : '', e.v ? (e.v > 0 ? '+' : '−') + Math.abs(e.v) : '']; this.chiffre(el, e.f && e.v ? t.join('/') : t.join('') + (e.f ? ' force' : ' vie'), 'est-bonus'); this.son('fer'); if (s?.t !== 'bonus') await this.attendre(180); }
  async ev_piege(e) { const f = this.fosses[e.j][e.i]; this.son('piege'); this.effet('coup', f); this.secouer(f.firstElementChild, 7); await this.montrerCarte(e, e.j === this.moi ? 700 : 1100); await this.partir(e, 'fer', 'enterre'); }
  async ev_pouvoir(e) { const el = e.j === this.moi ? this.$('.pouvoir__sceau') : this.$('.pouvoir-eux'); el?.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: this.duree(360) }); this.son('pouvoir'); if (e.j === this.eux) this.annoncer(e.nom, 'est-petite'); await this.attendre(300); }
  async ev_masque(e) { const el = this.piece(e.n); el?.classList.add('est-masquee'); this.effet('revele', el); this.son('brume'); await this.attendre(220); }
  async ev_crise(e) { this.annoncer('La Peste ronge', 'est-petite est-peste'); this.son('peste'); await this.attendre(420); }
  async ev_fatigue(e) { this.annoncer(e.j === this.moi ? 'Ton deck est vide' : 'Son deck est vide', 'est-petite'); await this.attendre(400); }
  async ev_bourse(e) { this.son('piece'); this.effet('mana', this.medaillon(e.j)); await this.attendre(120); }
  async ev_pioche(e) { if (e.j !== this.moi) { this.son('carte'); await this.attendre(60); } }
  async ev_passe(e) { if (e.j === this.eux) { this.annoncer((this.adv.court || this.adv.nom || 'Il') .split(',')[0] + ' passe', 'est-petite'); await this.attendre(420); } this.son('passe'); }
  async ev_gardeLanterne(e) { this.effet('feu', this.$('.lanterne')); await this.attendre(200); }
  async ev_special(e) { this.annoncer(e.titre || '', 'est-petite est-sang'); this.son(e.son || 'cloche'); if (e.j !== undefined && e.i !== undefined && e.j !== null) this.effet('coup', this.fosses[e.j][e.i]); else if (e.i !== undefined && e.i !== null) for (const j of [0, 1]) this.effet('coup', this.fosses[j][e.i]); await this.attendre(620); }
  async ev_lecon(e) { await this.o.surLecon?.(e, this); }
  ev_actions() { }

  // ═════════════════════ journal ═════════════════════
  raconter(e) {
    const n = j => j === this.moi ? 'Tu' : (this.adv.court || this.adv.nom || 'Adversaire').split(',')[0], c = id => id === '?' ? 'une carte masquée' : definition(id).nom.split(',')[0], v = (j, tu, il) => j === this.moi ? tu : il; let t = null, cl = e.j === this.moi ? 'moi' : 'eux';
    switch (e.t) {
      case 'manche': t = `Manche ${e.n}`; cl = 'titre'; break; case 'joue': t = `${n(e.j)} ${v(e.j, 'joues', 'joue')} ${c(e.id)}${e.masquee && e.j === this.moi ? ', masquée' : ''} (${e.cout} mana)`; break; case 'pouvoir': t = `${n(e.j)} ${v(e.j, 'utilises', 'utilise')} ${e.nom}`; break; case 'assaut': t = `${n(e.j)} ${v(e.j, 'lances', 'lance')} l'Assaut`; break;
      case 'mort': t = `${c(e.id)} meurt`; break; case 'demasque': t = `${c(e.id)} se démasque`; break; case 'degatsHeros': t = `${v(e.j, 'Tu perds', n(e.j) + ' perd')} ${pluriel(e.nb, 'vie')}`; break; case 'perteVie': t = `${v(e.j, 'Tu perds', n(e.j) + ' perd')} ${pluriel(e.nb, 'vie')}${e.cause === 'saignee' ? ' (saignée)' : ''}`; break; case 'soinHeros': t = `${v(e.j, 'Tu récupères', n(e.j) + ' récupère')} ${pluriel(e.nb, 'vie')}`; break; case 'passe': t = `${n(e.j)} ${v(e.j, 'passes', 'passe')}`; break; case 'piege': t = `${c(e.id)} se déclenche`; break; case 'special': t = e.titre; break;
    } if (t) this.journal.push({ t, c: cl });
  }

  // ═════════════════════ fin ═════════════════════
  async finir() {
    if (this.fini) return; this.fini = true; clearInterval(this.tic); this.fermerCouche(); this.selectionner(null); const r = this.resultat, g = r.vainqueur === this.moi, nul = r.vainqueur !== 0 && r.vainqueur !== 1; this.d.dataset.tour = ''; this.d.querySelectorAll('.annonce-tour').forEach(e => { e.textContent = ''; }); this.d.classList.add('est-fini', nul ? 'est-nul' : g ? 'est-gagne' : 'est-perdu');
    this.annoncer(nul ? 'Égalité' : g ? 'Victoire' : 'Défaite', 'est-finale'); this.son(nul ? 'cloche' : g ? 'victoire' : 'defaite'); try { nul || this.fx?.[g ? 'victoire' : 'defaite']?.(); } catch {} await new Promise(f => setTimeout(f, 1900)); this.emettre('fini', this.resultat);   // l'arbitre a pu répondre entre-temps
  }
  fermer() { this.ferme_ = true; document.documentElement.classList.remove('en-duel'); clearInterval(this.tic); clearTimeout(this.survol); this.off.forEach(f => f?.()); this.finFond?.(); for (const n of ['pointermove', 'pointerup', 'pointercancel', 'keydown']) window.removeEventListener(n, this.ecoute[n]); this.finUnite?.(); this.fx?.vider?.(); this.fx?.detruire?.(); this.sons?.coeur?.(false); this.racine.innerHTML = ''; }
}
