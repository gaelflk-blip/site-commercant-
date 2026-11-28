/* Réglages de l'admin d'Aslan Börek (admin.js est le même pour tous les commerçants). */
window.ADMIN_CFG = {
  id: 'aslan',
  prix: false,            // les prix sont affichés au camion, pas sur le site
  saisons: false,
  element: 'garniture',
  carteSelecteur: '#carte .menu-grid',
  // emplacements modifiables dans les onglets Photos et Textes (mêmes noms que data-photo / data-texte dans la page)
  photos: { 'camion-1': 'Le camion, grande photo', 'camion-2': 'Le camion, petite photo', evenements: 'Traiteur, photo de la salle' },
  textes: {
    accroche: { label: 'Phrase sur l\'affiche rouge', max: 200 },
    'etapes-titre': { label: 'Titre des étapes', max: 40 },
    'etapes-intro': { label: 'Texte des étapes', max: 280 },
    'etape-1-titre': { label: 'Étape 1, titre', max: 30 }, 'etape-1-texte': { label: 'Étape 1, texte', max: 120 },
    'etape-2-titre': { label: 'Étape 2, titre', max: 30 }, 'etape-2-texte': { label: 'Étape 2, texte', max: 120 },
    'etape-3-titre': { label: 'Étape 3, titre', max: 30 }, 'etape-3-texte': { label: 'Étape 3, texte', max: 120 },
    'carte-intro': { label: 'Phrase sous le titre de la carte', max: 240 },
    'relief-titre': { label: 'Titre « Roquette en dernier »', max: 40 },
    'relief-texte': { label: 'Texte « Roquette en dernier »', max: 180 },
    'camion-titre': { label: 'Titre « Le camion »', max: 40 },
    'camion-intro': { label: 'Texte « Le camion »', max: 280 },
    'evenements-titre': { label: 'Titre « Traiteur »', max: 40 },
    'evenements-intro': { label: 'Texte « Traiteur »', max: 240 }
  },
  sections: [
    { id: 'vege', titre: 'Végétariens', aide: 'Badge « Végé »' },
    { id: 'viande', titre: 'Viandes', aide: 'Badge « Viande »' }
  ]
};
