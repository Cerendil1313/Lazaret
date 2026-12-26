// LAZARET — l'état de l'application : la sauvegarde ouverte et le serveur en ligne, s'il y en a un.
import { Coffre, CLE_PARTIE, CLE_DERNIERE } from './sauvegarde.js';
const appareil = (() => { try { return window.localStorage; } catch { return null; } })();
export const coffre = new Coffre({ stockage: appareil });
export const S = () => coffre.S;
export const changer = f => coffre.changer(f);

/** partie locale en cours : gardée à chaque coup, pour reprendre après une fermeture */
const place = genre => CLE_PARTIE + (genre === 'descente' ? '.descente' : '');   // la Descente a la sienne : s'entraîner à côté n'efface pas son combat
export const partieGardee = genre => { const p = coffre.lireJSON(place(genre)); return p?.config && Array.isArray(p.actions) ? p : null; };
export const garderPartie = (p, genre = p?.genre) => coffre.ecrire(place(genre), p);
/** dernier match terminé, pour l'Autopsie */
export const derniere = () => coffre.lireJSON(CLE_DERNIERE);
export const garderDerniere = p => coffre.ecrire(CLE_DERNIERE, p);

/** en ligne : etat 'cherche' | 'absent' (pas de serveur ici) | 'compte' (il faut se connecter) | 'pret' */
export const ligne = { serveur: null, etat: 'cherche', joueur: null, ecoutes: new Set(), dire() { for (const f of [...this.ecoutes]) { try { f(this); } catch (e) { console.error(e); } } } };
