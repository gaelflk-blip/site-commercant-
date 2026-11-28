/* Ce qu'Aslan Börek a le droit de publier depuis l'admin (vérifié par le serveur, champ par champ).
   C'est le seul fichier du dossier serveur/ qui change d'un commerçant à l'autre. */
import { texte, liste, IG } from './securite.mjs';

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
    instagram: liste(c.instagram || [], 6, x => {
      const lien = texte(x && x.lien, 200, true);
      if (!IG.test(lien)) throw new Error('lien Instagram refusé');
      return { lien };
    })
  };
}
