/* Réglages de l'admin de Büse (admin.js est le même pour tous les commerçants). */
window.ADMIN_CFG = {
  id: 'buse',
  prix: true,
  element: 'boisson',
  carteSelecteur: '.paper',
  saisons: {
    hiver: 'Le site montre : Coffee + Winter drinks + options.',
    normale: 'Le site montre : Coffee + No beans + Specials + options.'
  },
  // emplacements modifiables dans les onglets Photos et Textes (mêmes noms que data-photo / data-texte dans la page)
  photos: {
    'polaroid-1': 'En haut, photo de gauche', 'polaroid-2': 'En haut, photo de droite', 'carte-boisson': 'Carte de la boisson en photo',
    'galerie-1': 'Galerie, photo 1', 'galerie-2': 'Galerie, photo 2', 'galerie-3': 'Galerie, photo 3',
    camion: 'Le camion', evenements: 'Événements privés', trouver: 'Nous trouver'
  },
  textes: {
    hero: { label: 'Phrase sous le logo', max: 180 },
    'polaroid-1-legende': { label: 'Légende de la photo de gauche', max: 40 },
    'polaroid-2-legende': { label: 'Légende de la photo de droite', max: 40 },
    'carte-titre': { label: 'Titre de la carte', max: 40 },
    'carte-intro': { label: 'Phrase sous le titre de la carte', max: 240 },
    'moments-titre': { label: 'Titre de la galerie', max: 40 },
    'moments-intro': { label: 'Phrase de la galerie', max: 240 },
    'galerie-1-legende': { label: 'Galerie, légende 1', max: 50 },
    'galerie-2-legende': { label: 'Galerie, légende 2', max: 50 },
    'galerie-3-legende': { label: 'Galerie, légende 3', max: 50 },
    'camion-titre': { label: 'Titre « Le camion »', max: 40 },
    'camion-intro': { label: 'Texte « Le camion »', max: 280 },
    'evenements-titre': { label: 'Titre « Événements privés »', max: 40 },
    'evenements-intro': { label: 'Texte « Événements privés »', max: 240 },
    'trouver-titre': { label: 'Titre « Nous trouver »', max: 40 }
  },
  sections: [
    { id: 'coffee', titre: 'Coffee', saison: 'toujours', aide: 'Toute l\'année' },
    { id: 'hiver', titre: 'Winter drinks', saison: 'hiver', aide: 'Carte d\'hiver' },
    { id: 'sans_cafe', titre: 'No beans', saison: 'normale', aide: 'Carte normale · sans café' },
    { id: 'specials', titre: 'Specials', saison: 'normale', aide: 'Carte normale' },
    { id: 'options', titre: 'Options', saison: 'toujours', aide: 'Suppléments', plus: true }
  ]
};
