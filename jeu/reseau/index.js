// LAZARET — choisit la destination en ligne. `reglages.supabase` = {url, cle} sur le site ; rien dans l'artefact.
import { ServeurSupabase } from './supabase.js';
import { ServeurArtefact, CAPACITES } from './artefact.js';
export * from './commun.js';
export { ServeurSupabase, ServeurArtefact, CAPACITES };
export async function ouvrirServeur({ supabase, stockage } = {}) {
  if (supabase?.url && supabase?.cle) return new ServeurSupabase({ ...supabase, stockage });
  return ServeurArtefact.ouvrir({ stockage });
}
