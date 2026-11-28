/* Ce qu'Aslan Börek a le droit de publier depuis l'admin (vérifié par le serveur, champ par champ).
   C'est le seul fichier du dossier serveur/ qui change d'un commerçant à l'autre. */
import { texte, liste, IG } from './securite.mjs';
import { photos, textes, bibliotheque } from './securite.mjs';

// emplacements de photos et textes que le commerçant peut changer (mêmes noms que data-photo / data-texte dans la page)
export const PHOTOS = ["camion-1", "camion-2", "evenements"];
export const TEXTES = {"accroche": 200, "etapes-titre": 40, "etapes-intro": 280, "etape-1-titre": 30, "etape-1-texte": 120, "etape-2-titre": 30, "etape-2-texte": 120, "etape-3-titre": 30, "etape-3-texte": 120, "carte-intro": 240, "relief-titre": 40, "relief-texte": 180, "camion-titre": 40, "camion-intro": 280, "evenements-titre": 40, "evenements-intro": 240};

export function verifierContenu(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error('contenu refusé');
  const garniture = d => {
    if (!d || typeof d !== 'object') throw new Error('garniture refusée');
    const o = { nom: texte(d.nom, 60, true), detail: texte(d.detail, 160) };
    if (d.badge === false) o.badge = false;
    if (d.masque === true) o.masque = true;
    return o;
  };
  const k = c.carte || {};
  return {
    annonce: { afficher: c.annonce && c.annonce.afficher === true, texte: texte(c.annonce && c.annonce.texte, 90) },
    carte: {
      vege: liste(k.vege || [], 30, garniture),
      viande: liste(k.viande || [], 30, garniture)
    },
    marches: liste(c.marches || [], 12, m => ({ nom: texte(m && m.nom, 80, true), quand: texte(m && m.quand, 80), adresse: texte(m && m.adresse, 140) })),
    photos: photos(c.photos, PHOTOS),
    textes: textes(c.textes, TEXTES),
    bibliotheque: bibliotheque(c.bibliotheque),
    instagram: liste(c.instagram || [], 6, x => {
      const lien = texte(x && x.lien, 200, true);
      if (!IG.test(lien)) throw new Error('lien Instagram refusé');
      return { lien };
    })
  };
}
