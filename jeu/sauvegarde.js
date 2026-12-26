// LAZARET — la sauvegarde. Un seul objet JSON. Enregistrée sur l'appareil à chaque changement, recopiée en ligne quand un serveur est connecté.
//   neuve(), migrer(brut), avancement(S), departager(a, b)   : fonctions pures, testées sous Node
//   Coffre                                                    : lit, écrit, envoie ; ne plante jamais, même sans stockage ni réseau
export const VERSION = 1, CLE = 'lazaret.sauvegarde', CLE_PARTIE = 'lazaret.partie', CLE_DERNIERE = 'lazaret.derniere';

export function neuve({ graine = 1, maintenant = 0 } = {}) {
  return {
    v: VERSION, n: 0, cree: maintenant, maj: maintenant, graine: graine | 0, proprio: null,
    etape: 0,                                            // 0 : rien choisi · 1 : ordre choisi · 2 : prologue proposé
    oboles: 0, cendres: 0, gagne: 0,                     // gagne : Oboles reçues depuis le début (ne baisse jamais)
    cercueils: { bois: 0, fer: 0, plomb: 0 }, ouverts: 0, patience: { epique: 0, legendaire: 0 },
    cartes: {},                                          // id → { n: exemplaires, f: finitions possédées, x: finition portée, a: altérations débloquées ('', 'A', 'B', 'AB'), p: points de maîtrise, d: altérations dues }
    offertes: 0, victoireDepart: 0,                      // altérations offertes encore à placer ; deck de la première victoire déjà reçu
    departs: [], decks: [], deck: null,                  // decks de départ reçus ; decks : [{ id, nom, classe, cartes: [{ id, alt }] }]
    compteurs: {}, victoiresParClasse: {}, maitrise: {}, // maitrise : classe → points
    jour: { d: '', robots: 0, gagne: 0 }, serie: 0, jouees: {}, // jouees : classe → dernier jour joué
    quetes: { d: '', jour: [], echange: 0, s: '', semaine: [] },
    succes: {}, cosmetiques: { a: [], dos: 'dos-bure', lanterne: 'lanterne-laiton', portraits: {} },
    campagne: { classe: null, parClasse: {}, faites: {} },
    descente: { encours: null, records: {}, etages: {} },
    saison: { d: '', max: 0, rendu: '' },
    reglages: { vitesse: 1, calme: 0, niveau: 0 },
  };
}

const objet = x => x && typeof x === 'object' && !Array.isArray(x);
/** complète ce qui manque sans rien perdre de ce qui existe */
function completer(modele, x) { const r = { ...x }; for (const k in modele) { const m = modele[k]; if (r[k] === undefined || r[k] === null && m !== null) r[k] = m; else if (objet(m) && objet(r[k])) r[k] = completer(m, r[k]); else if (Array.isArray(m) && !Array.isArray(r[k])) r[k] = m; else if (typeof m === 'number' && !Number.isFinite(r[k])) r[k] = m; } return r; }
/** Étapes de migration : MIGRATIONS[v] fait passer de la version v à la version v + 1. */
export const MIGRATIONS = {};
/** Toute sauvegarde lue passe ici. Rend null si ce n'est pas une sauvegarde de LAZARET. */
export function migrer(brut) {
  let S = brut; if (typeof S === 'string') { try { S = JSON.parse(S); } catch { return null; } }
  if (!objet(S) || !Number.isInteger(S.v) || !objet(S.cartes)) return null;
  if (S.v > VERSION) return S;                           // venue d'une version plus récente : on n'y touche pas
  S = JSON.parse(JSON.stringify(S)); while (S.v < VERSION) { MIGRATIONS[S.v]?.(S); S.v++; }
  S = completer(neuve(), S); for (const k of ['oboles', 'cendres']) S[k] = Math.max(0, Math.floor(S[k])); if (!S.decks.some(d => d.id === S.deck)) S.deck = S.decks[0]?.id || null; return S;
}

/** Mesure de la progression : ne peut que monter. Sert à choisir entre deux sauvegardes. */
export function avancement(S) {
  if (!S) return -1; let cartes = 0; for (const c of Object.values(S.cartes || {})) cartes += (c.n || 0) + (c.f?.length || 0) + (c.a?.length || 0) + Math.min(150, c.p || 0) / 10;
  const camp = Object.values(S.campagne?.parClasse || {}).reduce((t, c) => t + (c?.etape || 0), 0);
  return (S.gagne || 0) / 10 + 4 * (S.compteurs?.parties || 0) + 2 * (S.ouverts || 0) + cartes + 5 * camp + 5 * Object.keys(S.succes || {}).length + 3 * (S.etape || 0);
}
/** Entre deux sauvegardes du même joueur, la plus avancée gagne ; à égalité, la plus récente. */
export function departager(a, b) { if (!a) return b; if (!b) return a; const x = avancement(a), y = avancement(b); return Math.abs(x - y) > 0.001 ? (x > y ? a : b) : ((a.maj || 0) >= (b.maj || 0) ? a : b); }

/** stockage de l'appareil, ou à défaut la mémoire de la page */
export function stockageSur(st) { try { st.setItem('lazaret.essai', '1'); st.removeItem('lazaret.essai'); return st; } catch { const m = new Map(); return { memoire: true, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; } }

export class Coffre {
  constructor({ stockage, horloge = Date.now, graine = Math.floor(Math.random() * 2147483647), delai = 4000 } = {}) {
    this.st = stockageSur(stockage); this.h = horloge; this.delai = delai; this.serveur = null; this.rev = 0; this.ecoutes = new Set(); this.etat = 'local';
    this.S = migrer(this.lire(CLE)) || neuve({ graine, maintenant: this.h() });
  }
  lire(cle) { try { return this.st.getItem(cle); } catch { return null; } }
  ecrire(cle, v) { try { if (v === null) this.st.removeItem(cle); else this.st.setItem(cle, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { return false; } }
  lireJSON(cle) { try { return JSON.parse(this.lire(cle)); } catch { return null; } }
  surChange(f) { this.ecoutes.add(f); return () => this.ecoutes.delete(f); }
  prevenir() { for (const f of [...this.ecoutes]) { try { f(this.S); } catch (e) { console.error(e); } } }
  /** seule façon de modifier la sauvegarde : coffre.changer(S => { … }) ; rend ce que rend f */
  changer(f) { const r = f(this.S); this.S.n++; this.S.maj = this.h(); this.garder(); return r; }
  garder() { this.ecrire(CLE, this.S); this.prevenir(); this.programmer(); }
  remplacer(S) { this.S = S; this.ecrire(CLE, S); this.prevenir(); }

  // ————— copie en ligne —————
  programmer() { if (!this.serveur || this.S.v > VERSION) return; this.sale = true; clearTimeout(this.t); this.t = setTimeout(() => this.envoyer(), this.delai); }
  /** Relie la sauvegarde au compte connecté. Rend 'ligne' si la copie en ligne l'a emporté, 'local' sinon. */
  async brancher(serveur, joueur) {
    this.serveur = null; const r = await serveur.charger(), ligne = migrer(r?.donnees), autre = this.S.proprio && joueur && this.S.proprio !== joueur; this.rev = r?.rev || 0;
    if (autre) { this.ecrire(CLE + '.' + this.S.proprio, this.S); this.S = ligne || migrer(this.lire(CLE + '.' + joueur)) || neuve({ graine: Math.floor(Math.random() * 2147483647), maintenant: this.h() }); }
    const garde = autre ? this.S : departager(ligne, this.S), venu = garde !== this.S || autre; this.S = garde; if (joueur) this.S.proprio = joueur;
    this.serveur = serveur; this.etat = 'ligne'; this.ecrire(CLE, this.S); this.prevenir(); if (!ligne || garde !== ligne) { this.sale = true; await this.envoyer(); } return venu ? 'ligne' : 'local';
  }
  debrancher() { clearTimeout(this.t); this.serveur = null; this.etat = 'local'; }
  async envoyer() {
    if (!this.serveur || !this.sale) return; if (this.envoi) return this.envoi; clearTimeout(this.t);
    this.envoi = (async () => {
      try {
        for (let i = 0; i < 3 && this.sale; i++) {
          this.sale = false; const r = await this.serveur.sauver(this.S, this.rev); if (!r?.erreur) { this.rev = r.rev; this.etat = 'ligne'; continue; }
          const l = await this.serveur.charger(); this.rev = l?.rev || 0; const ligne = migrer(l?.donnees), garde = departager(ligne, this.S);
          if (garde === ligne) { this.S = { ...ligne, proprio: this.S.proprio }; this.ecrire(CLE, this.S); this.prevenir(); } else this.sale = true;
        }
      } catch { this.sale = true; this.etat = 'attente'; clearTimeout(this.t); this.t = setTimeout(() => this.envoyer(), 20000); }
    })(); await this.envoi; this.envoi = null;
  }

  // ————— export et import à la main (réglages) —————
  exporter() { const t = JSON.stringify(this.S), o = new TextEncoder().encode(t); let b = ''; for (const x of o) b += String.fromCharCode(x); return 'LAZARET1.' + btoa(b); }
  /** lit un texte exporté ; rend la sauvegarde ou null (ne remplace rien) */
  static lireExport(texte) { try { const t = String(texte).replace(/\s+/g, ''); if (!t.startsWith('LAZARET1.')) return null; const b = atob(t.slice(9)); return migrer(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)))); } catch { return null; } }
}
