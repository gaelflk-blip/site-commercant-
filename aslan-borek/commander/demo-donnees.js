/* DÉMO de commande en ligne Aslan Börek.
   Tout ce qui est marqué « exemple » ou [à compléter] doit venir d'Arnaud (prix, soupes, desserts, boissons, zones, horaires).
   Les garnitures viennent de contenu.json (validées par Arnaud). Les commandes restent dans ce navigateur (localStorage). */
window.ASLAN_DEMO = {
  CLE_COMMANDES: 'aslan-demo-commandes',
  CLE_PAUSE: 'aslan-demo-pause',
  // Horaires reçus d'Arnaud (25/12) : commandes de 9 h à 11 h 30, livrées à l'heure du lunch.
  COMMANDES: ['09:00', '11:30'],
  LIVRAISON: ['12:00', '14:00'], // créneaux du lunch : EXEMPLE, à confirmer avec Arnaud
  JOURS: [1, 2, 3, 4, 5],        // lundi à vendredi : EXEMPLE, à confirmer (0 = dimanche)
  MINIMUM: 20,                   // commande minimum : EXEMPLE
  ZONES: [                       // communes reçues d'Arnaud ; frais : EXEMPLE
    ['Ixelles', 3], ['Schaerbeek', 3]
  ],
  CATEGORIES: [
    { id: 'packs', nom: 'Packs', items: [
      { id: 'pack-midi', nom: 'Pack midi', detail: 'Une soupe de lentilles, un börek au choix, un şutlaç et une boisson.', prix: 14.9, photo: 'cmd-soupe.webp', choix: 'borek' },
      { id: 'pack-equipe', nom: 'Pack équipe (10 pers.)', detail: '10 packs midi, livrés ensemble au bureau. Précisez les börek dans la note.', prix: 139, photo: 'borek-roquette.jpg' }
    ]},
    { id: 'vege', nom: 'Börek végétariens', items: 'vege', prix: 7.5 },
    { id: 'viande', nom: 'Börek viande', items: 'viande', prix: 8.5 },
    { id: 'soupes', nom: 'Soupes', items: [
      { id: 'soupe', nom: 'Soupe de lentilles rouges', detail: 'Lentilles rouges, carotte, pomme de terre et épices.', prix: 5, confirme: true, photo: 'cmd-soupe.webp' }
    ]},
    { id: 'desserts', nom: 'Desserts', items: [
      { id: 'riz-au-lait', nom: 'Riz au lait turc « şutlaç »', detail: 'Le riz au lait turc, servi frais.', prix: 4, confirme: true, photo: 'cmd-riz-au-lait.webp' }
    ]},
    { id: 'boissons', nom: 'Boissons', items: [
      { id: 'eau-plate', nom: 'Eau plate', detail: '', prix: 2 },
      { id: 'eau-petillante', nom: 'Eau pétillante', detail: '', prix: 2 },
      { id: 'ayran', nom: 'Ayran', detail: 'Boisson turque au yaourt.', prix: 2.5 },
      { id: 'istanbul-cola', nom: 'Istanbul Cola', detail: '', prix: 2.5 },
      { id: 'istanbul-cola-zero', nom: 'Istanbul Cola Zéro', detail: '', prix: 2.5 }
    ]}
  ],
  // Photos envoyées par Gaël (25/12) : ordre donné « poulet, chèvre-miel, bœuf, pomme de terre, fromage, mix, soupe, riz au lait turc »
  // (poireaux = la photo des poireaux, déduite). Épinards, Champignons et Lahmacun gardent les photos du site.
  PHOTOS_GARNITURES: { 'Poulet': 'cmd-poulet.webp', 'Chèvre-miel': 'cmd-chevre-miel.webp', 'Bœuf': 'cmd-boeuf.webp', 'Pomme de terre': 'cmd-pomme-de-terre.webp',
    'Fromage': 'cmd-fromage.webp', 'Poireaux': 'cmd-poireaux.webp', 'Mix 3 ingrédients': 'cmd-mix.webp',
    'Épinards': 'garniture-epinards.jpg', 'Champignons': 'garniture-champignons.jpg', 'Lahmacun': 'lahmacun-poster.jpg' }
};

/* Outils partagés */
(function (D) {
  D.euros = function (n) { return n.toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' }); };
  D.lire = function () { try { return JSON.parse(localStorage.getItem(D.CLE_COMMANDES)) || []; } catch (e) { return []; } };
  D.ecrire = function (l) { try { localStorage.setItem(D.CLE_COMMANDES, JSON.stringify(l)); } catch (e) {} };
  D.enPause = function () { try { return localStorage.getItem(D.CLE_PAUSE) === '1'; } catch (e) { return false; } };
  D.min = function (hhmm) { var p = hhmm.split(':'); return +p[0] * 60 + +p[1]; };
  D.hhmm = function (m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  // Démo : « faire comme s'il était 10 h » pour pouvoir tester à toute heure
  D.simule = function () { try { return sessionStorage.getItem('aslan-demo-10h') === '1'; } catch (e) { return false; } };
  D.maintenant = function () { var d = new Date(); if (D.simule()) { d.setHours(10, 0, 0, 0); while (D.JOURS.indexOf(d.getDay()) < 0) d.setDate(d.getDate() + 1); } return d; };
  D.ouvertMaintenant = function () {
    var d = D.maintenant(), m = d.getHours() * 60 + d.getMinutes();
    return D.JOURS.indexOf(d.getDay()) >= 0 && m >= D.min(D.COMMANDES[0]) && m < D.min(D.COMMANDES[1]);
  };
  D.dateLocale = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  // Créneaux de 15 min pour le lunch du jour, seulement pendant les heures de commande
  D.creneaux = function () {
    if (!D.ouvertMaintenant()) return [];
    var slots = [];
    for (var m = D.min(D.LIVRAISON[0]); m < D.min(D.LIVRAISON[1]); m += 15) slots.push(D.hhmm(m));
    var d = D.maintenant(); return [{ date: new Date(d.getFullYear(), d.getMonth(), d.getDate()), slots: slots }];
  };
})(window.ASLAN_DEMO);
