/* DÉMO de commande en ligne Aslan Börek.
   Tout ce qui est marqué « exemple » ou [à compléter] doit venir d'Arnaud (prix, soupes, desserts, boissons, zones, horaires).
   Les garnitures viennent de contenu.json (validées par Arnaud). Les commandes restent dans ce navigateur (localStorage). */
window.ASLAN_DEMO = {
  CLE_COMMANDES: 'aslan-demo-commandes',
  CLE_PAUSE: 'aslan-demo-pause',
  // Horaires de livraison (exemple) : jour 0 = dimanche
  HORAIRES: { 1: [['11:00', '14:30'], ['18:00', '21:00']], 2: [['11:00', '14:30'], ['18:00', '21:00']], 3: [['11:00', '14:30'], ['18:00', '21:00']],
              4: [['11:00', '14:30'], ['18:00', '21:00']], 5: [['11:00', '14:30'], ['18:00', '21:30']], 6: [['11:00', '21:30']] },
  DELAI_MIN: 45,            // minutes entre la commande et la première livraison possible
  MINIMUM: 20,              // commande minimum (exemple)
  GRATUIT_DES: 50,          // livraison offerte à partir de (exemple)
  ZONES: [                  // communes livrées et frais (exemple)
    ['Ixelles', 2.5], ['Etterbeek', 2.5], ['Saint-Gilles', 3], ['Bruxelles-Ville', 3], ['Schaerbeek', 3.5],
    ['Woluwe-Saint-Pierre', 3.5], ['Woluwe-Saint-Lambert', 3.5], ['Auderghem', 3.5], ['Uccle', 4], ['Forest', 4], ['Evere', 4], ['Wezembeek-Oppem', 4.5]
  ],
  CATEGORIES: [
    { id: 'packs', nom: 'Packs', items: [
      { id: 'pack-midi', nom: 'Pack midi', detail: 'Une soupe, un börek au choix, un riz au lait turc et une boisson.', prix: 14.9, photo: 'cmd-soupe.webp', choix: 'borek' },
      { id: 'pack-equipe', nom: 'Pack équipe (10 pers.)', detail: '10 packs midi, livrés ensemble au bureau. Précisez les börek dans la note.', prix: 139, photo: 'borek-roquette.jpg' }
    ]},
    { id: 'vege', nom: 'Börek végétariens', items: 'vege', prix: 7.5 },
    { id: 'viande', nom: 'Börek viande', items: 'viande', prix: 8.5 },
    { id: 'soupes', nom: 'Soupes', items: [
      { id: 'soupe', nom: 'Soupe', detail: '[laquelle ? à compléter avec Arnaud]', prix: 5, photo: 'cmd-soupe.webp' }
    ]},
    { id: 'desserts', nom: 'Desserts', items: [
      { id: 'riz-au-lait', nom: 'Riz au lait turc', detail: '[ingrédients à compléter avec Arnaud]', prix: 4, photo: 'cmd-riz-au-lait.webp' }
    ]},
    { id: 'boissons', nom: 'Boissons', items: [
      { id: 'boisson-1', nom: 'Boisson fraîche', detail: '[à compléter : ayran, soda, eau ?]', prix: 2.5 },
      { id: 'boisson-2', nom: 'Boisson chaude', detail: '[à compléter : thé, café ?]', prix: 2.5 }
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
  D.ouvertMaintenant = function (d) {
    d = d || new Date(); var m = d.getHours() * 60 + d.getMinutes();
    return (D.HORAIRES[d.getDay()] || []).some(function (p) { return m >= D.min(p[0]) && m < D.min(p[1]); });
  };
  // Créneaux de 15 min sur 7 jours, au plus tôt maintenant + DELAI_MIN
  D.creneaux = function () {
    var res = [], now = new Date(), tot = now.getTime() + D.DELAI_MIN * 60000;
    for (var j = 0; j < 7; j++) {
      var jour = new Date(now.getFullYear(), now.getMonth(), now.getDate() + j), slots = [];
      (D.HORAIRES[jour.getDay()] || []).forEach(function (p) {
        for (var m = D.min(p[0]) + 30; m <= D.min(p[1]); m += 15) {
          var t = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), Math.floor(m / 60), m % 60);
          if (t.getTime() >= tot) slots.push(D.hhmm(m));
        }
      });
      if (slots.length) res.push({ date: jour, slots: slots });
    }
    return res;
  };
})(window.ASLAN_DEMO);
