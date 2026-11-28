/* Ce que Büse a le droit de publier depuis l'admin (vérifié par le serveur, champ par champ).
   C'est le seul fichier du dossier serveur/ qui change d'un commerçant à l'autre. */
import { texte, prix, liste, IG } from './securite.mjs';
import { photos, textes, bibliotheque } from './securite.mjs';

// emplacements de photos et textes que le commerçant peut changer (mêmes noms que data-photo / data-texte dans la page)
export const PHOTOS = ["polaroid-1", "polaroid-2", "carte-boisson", "galerie-1", "galerie-2", "galerie-3", "camion", "evenements", "trouver"];
export const TEXTES = {"hero": 180, "polaroid-1-legende": 40, "polaroid-2-legende": 40, "carte-titre": 40, "carte-intro": 240, "moments-titre": 40, "moments-intro": 240, "galerie-1-legende": 50, "galerie-2-legende": 50, "galerie-3-legende": 50, "camion-titre": 40, "camion-intro": 280, "evenements-titre": 40, "evenements-intro": 240, "trouver-titre": 40};

export function verifierContenu(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error('contenu refusé');
  const boisson = d => {
    if (!d || typeof d !== 'object') throw new Error('boisson refusée');
    const o = { nom: texte(d.nom, 60, true), prix: prix(d.prix), detail: texte(d.detail, 120) };
    if (d.masque === true) o.masque = true;
    return o;
  };
  const k = c.carte || {};
  return {
    saison: c.saison === 'hiver' ? 'hiver' : 'normale',
    annonce: { afficher: c.annonce && c.annonce.afficher === true, texte: texte(c.annonce && c.annonce.texte, 90) },
    carte: {
      coffee: liste(k.coffee || [], 40, boisson),
      sans_cafe: liste(k.sans_cafe || [], 40, boisson),
      specials: liste(k.specials || [], 40, boisson),
      hiver: liste(k.hiver || [], 40, boisson),
      options: liste(k.options || [], 20, d => ({ ...boisson(d), en_hiver: d.en_hiver !== false }))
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
