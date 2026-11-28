/* Réglages de l'admin d'Aslan Börek (admin.js est le même pour tous les commerçants). */
window.ADMIN_CFG = {
  id: 'aslan',
  prix: false,            // les prix sont affichés au camion, pas sur le site
  saisons: false,
  element: 'garniture',
  carteSelecteur: '#carte .menu-grid',
  sections: [
    { id: 'vege', titre: 'Végétariens', aide: 'Badge « Végé »' },
    { id: 'viande', titre: 'Viandes', aide: 'Badge « Viande »' }
  ]
};
