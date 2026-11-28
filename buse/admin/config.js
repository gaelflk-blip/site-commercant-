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
  sections: [
    { id: 'coffee', titre: 'Coffee', saison: 'toujours', aide: 'Toute l\'année' },
    { id: 'hiver', titre: 'Winter drinks', saison: 'hiver', aide: 'Carte d\'hiver' },
    { id: 'sans_cafe', titre: 'No beans', saison: 'normale', aide: 'Carte normale · sans café' },
    { id: 'specials', titre: 'Specials', saison: 'normale', aide: 'Carte normale' },
    { id: 'options', titre: 'Options', saison: 'toujours', aide: 'Suppléments', plus: true }
  ]
};
