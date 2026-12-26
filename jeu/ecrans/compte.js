// Entrer dans le jeu en ligne : un nom et un mot de passe (site), ou changer de nom (claude.ai).
import { ech, poser, decor, barre, dire, demander, sons, pluriel } from '../outils.js';
import { ligne } from '../etat.js';
import { entrer, sortir } from '../connexion.js';
import { retour } from '../routeur.js';
import { nomRang } from '../rangs.js';

const ERREURS = { PSEUDO: 'Un nom de 3 à 16 lettres, sans signe étrange.', MDP: 'Un mot de passe de 6 signes au moins.', PRIS: 'Ce nom est déjà pris.', INCONNU: 'Nom ou mot de passe inconnu.', ATTENDRE: 'Trop d\'essais. Reviens dans deux minutes.' };
export default function (el) {
  let neuf = true;
  const connecte = () => { const j = ligne.joueur, art = ligne.serveur?.genre === 'artefact'; poser(el, `<main class="ecran compte"><div class="decor decor--sombre"></div>${barre('Ton compte')}<div class="colonne"><h2 class="titre-2">${ech(j.pseudo)}</h2><p class="discret">${nomRang(j.lp)}, ${j.lp} LP au total. ${pluriel(j.victoires, 'victoire')} sur ${pluriel(j.parties, 'match classé', 'matchs classés')}.</p><p>Ta progression est gardée en ligne : tu la retrouves sur un autre appareil avec ce compte.</p>${art ? `<form class="carte-form"><label>Changer de nom<input class="champ" name="p" maxlength="16" value="${ech(j.pseudo)}" autocomplete="off"></label><button class="bouton bouton--flamme">Changer</button></form>` : '<button class="bouton" data-sortir>Se déconnecter</button>'}</div></main>`); };
  const formulaire = () => poser(el, `<main class="ecran compte"><div class="decor decor--sombre"></div>${barre('Entrer en ligne')}<div class="colonne">
    <div class="onglets bande" role="tablist"><button class="onglet onglet--mot" role="tab" data-neuf="1" aria-selected="${neuf}">Nouveau</button><button class="onglet onglet--mot" role="tab" data-neuf="0" aria-selected="${!neuf}">J'ai un compte</button></div>
    <form class="carte-form"><label>Ton nom dans le Lazaret<input class="champ" name="p" maxlength="16" autocomplete="username" autocapitalize="words" required></label><label>Mot de passe<input class="champ" name="m" type="password" autocomplete="${neuf ? 'new-password' : 'current-password'}" minlength="6" required></label>
    <p class="alerte" hidden></p><button class="bouton bouton--flamme bouton--grand">${neuf ? 'Créer mon compte' : 'Entrer'}</button></form>
    <p class="discret petit">${neuf ? "Aucune adresse n'est demandée : personne ne pourra te rendre un mot de passe oublié. Ce que tu as déjà gagné ici te suit." : 'Entre ta progression en ligne et celle de cet appareil, la plus avancée est gardée.'}</p></div></main>`);
  const dessiner = () => ligne.joueur ? connecte() : formulaire(); dessiner(); const fin = decor(el.querySelector('.decor'), 'decor-collection');
  el.onclick = async e => { if (e.target.closest('[data-retour]')) return retour(); const o = e.target.closest('[data-neuf]'); if (o) { neuf = o.dataset.neuf === '1'; formulaire(); decor(el.querySelector('.decor'), 'decor-collection'); } if (e.target.closest('[data-sortir]') && await demander({ titre: 'Se déconnecter ?', texte: 'Ta progression reste en ligne.', oui: 'Se déconnecter', non: 'Rester' })) { await sortir(); retour(); } };
  el.onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('.bouton'), p = f.p.value.trim(), srv = ligne.serveur, al = f.querySelector('.alerte'), non = t => { if (al) { al.hidden = false; al.textContent = t; } else dire(t, { grave: true }); b.disabled = false; }; b.disabled = true; if (al) al.hidden = true;
    try {
      if (srv.genre === 'artefact') { const r = await srv.renommer(p); if (r.erreur) return non(ERREURS[r.erreur] || 'Nom refusé.'); dire(`Tu t'appelles ${r.joueur.pseudo}`); return retour(); }
      const r = await srv[neuf ? 'inscrire' : 'connecter'](p, f.m.value); if (r.erreur) return non(ERREURS[r.erreur] || 'Entrée refusée.'); f.m.value = ''; await entrer(); sons.jouer('cloche'); dire(`Bienvenue, ${ligne.joueur?.pseudo || p}`); retour();
    } catch { non('Le Lazaret ne répond pas. Vérifie ta connexion.'); }
  };
  return { fermer: fin };
}
