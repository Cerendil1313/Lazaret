// LAZARET — dates du joueur, dans son fuseau. Seul endroit qui lit l'horloge pour l'économie.
const deux = n => String(n).padStart(2, '0');
export const aujourdhui = (d = new Date()) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const mois = (d = new Date()) => aujourdhui(d).slice(0, 7);
/** « 5 h 20 » ou « 12 min » jusqu'à minuit */
export function jusquaMinuit(d = new Date()) { const m = Math.max(1, Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} h ${deux(m % 60)}` : `${m} min`; }
export const jusquaLundi = (d = new Date()) => { const j = (8 - (d.getDay() || 7)) % 7 || 7; return j > 1 ? j + ' jours' : jusquaMinuit(d); };
export const duree = s => s < 60 ? `${s} seconde${s > 1 ? 's' : ''}` : `${Math.floor(s / 60)} min ${deux(s % 60)}`;
