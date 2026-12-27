/* Commande en ligne Aslan Börek : données et outils partagés par la page client, l'écran des commandes et l'admin.
   Deux modes :
   - DÉMO (github.io, ou localhost:8765) : tout reste dans ce navigateur (localStorage), paiement simulé.
   - VRAI (aslanborek.be) : carte, créneaux et commandes viennent du serveur (/api/commande/…), paiement Mollie.
   Les valeurs ci-dessous servent à la démo ; la vraie version a les mêmes au départ (serveur/commandes.mjs). */
window.ASLAN_DEMO = {
  CLE_COMMANDES: 'aslan-demo-commandes',
  CLE_PAUSE: 'aslan-demo-pause',
  // Horaires reçus d'Arnaud (25/12) : commandes de 9 h à 11 h 30, livrées à l'heure du lunch.
  COMMANDES: ['09:00', '11:30'],
  LIVRAISON: ['12:00', '14:30'], // livraison de 12 h à 14 h 30 (Arnaud, 26/12)
  JOURS: [0, 1, 2, 3, 4, 5, 6],  // tous les jours (Arnaud, 26/12)
  MINIMUM: 14,                   // commande minimum (Arnaud, 26/12)
  ZONES: [                       // communes reçues d'Arnaud ; pas de frais de livraison (Arnaud, 26/12)
    ['Ixelles', 0], ['Schaerbeek', 0]
  ],
  CATEGORIES: [
    { id: 'packs', nom: 'Packs', items: [
      { id: 'pack-midi', nom: 'Pack midi', detail: 'Une soupe de lentilles, un börek au choix et un şutlaç.', prix: 20, photo: 'cmd-soupe.webp', choix: 'borek', confirme: true },
      { id: 'pack-midi-boisson', nom: 'Pack midi + boisson', detail: 'Une soupe de lentilles, un börek au choix, un şutlaç et une boisson au choix.', prix: 23, photo: 'cmd-soupe.webp', choix: 'borek', boisson: true, confirme: true },
      { id: 'pack-equipe', nom: 'Pack équipe (10 personnes)', detail: '10 packs midi avec boisson, livrés ensemble. Précisez les börek et les boissons dans la note.', prix: 180, photo: 'borek-roquette.jpg', confirme: true }
    ]},
    { id: 'vege', nom: 'Börek végétariens', items: 'vege' },
    { id: 'viande', nom: 'Börek viande', items: 'viande' },
    { id: 'soupes', nom: 'Soupes', items: [
      { id: 'soupe', nom: 'Soupe de lentilles rouges', detail: 'Lentilles rouges, carotte, pomme de terre et épices.', prix: 5, confirme: true, photo: 'cmd-soupe.webp' }
    ]},
    { id: 'desserts', nom: 'Desserts', items: [
      { id: 'riz-au-lait', nom: 'Riz au lait turc « şutlaç »', detail: 'Le riz au lait turc, servi frais.', prix: 4, confirme: true, photo: 'cmd-riz-au-lait.webp' }
    ]},
    { id: 'boissons', nom: 'Boissons', items: [
      { id: 'eau-plate', nom: 'Eau plate Spa Reine', detail: '', prix: 3, confirme: true, photo: 'cmd-spa-reine.webp' },
      { id: 'eau-petillante', nom: 'Eau pétillante Spa Intense', detail: '', prix: 3, confirme: true, photo: 'cmd-spa-intense.webp' },
      { id: 'ayran', nom: 'Ayran Gazi', detail: 'Boisson au yaourt et au sel, 25 cl.', prix: 3, confirme: true, photo: 'cmd-ayran.webp' },
      { id: 'istanbul-cola', nom: 'Istanbul Cola', detail: '', prix: 3, confirme: true, photo: 'cmd-istanbul-cola.webp' },
      { id: 'istanbul-cola-zero', nom: 'Istanbul Cola Zéro', detail: '', prix: 3, confirme: true }
    ]}
  ],
  // Prix des börek reçus d'Arnaud (26/12)
  PRIX_BOREK: { 'Fromage': 7.5, 'Pomme de terre': 8, 'Épinards': 9, 'Poireaux': 9, 'Champignons': 9.5, 'Chèvre-miel': 8.5,
    'Bœuf': 10, 'Lahmacun': 9.5, 'Poulet': 10, 'Poulet-courgette': 11, 'Mix 3 ingrédients': 12 },
  // Photos envoyées par Gaël (25/12) : ordre donné « poulet, chèvre-miel, bœuf, pomme de terre, fromage, mix, soupe, riz au lait turc »
  // (poireaux = la photo des poireaux, déduite). Épinards, Champignons et Lahmacun gardent les photos du site.
  PHOTOS_GARNITURES: { 'Poulet': 'cmd-poulet.webp', 'Chèvre-miel': 'cmd-chevre-miel.webp', 'Bœuf': 'cmd-boeuf.webp', 'Pomme de terre': 'cmd-pomme-de-terre.webp',
    'Fromage': 'cmd-fromage.webp', 'Poireaux': 'cmd-poireaux.webp', 'Mix 3 ingrédients': 'cmd-mix.webp',
    'Épinards': 'garniture-epinards.jpg', 'Champignons': 'garniture-champignons.jpg', 'Lahmacun': 'lahmacun-poster.jpg' }
};

/* Réglages faits par Arnaud dans son admin (démo : gardés dans ce navigateur) */
(function (D) {
  D.CLE_REGLAGES = 'aslan-demo-reglages';
  D.DEFAUT = JSON.parse(JSON.stringify({ COMMANDES: D.COMMANDES, LIVRAISON: D.LIVRAISON, JOURS: D.JOURS, ZONES: D.ZONES, MINIMUM: D.MINIMUM, PRIX_BOREK: D.PRIX_BOREK,
    ITEMS: D.CATEGORIES.reduce(function (o, c) { if (Array.isArray(c.items)) o[c.id] = c.items; return o; }, {}) }));
  var r = null; try { r = JSON.parse(localStorage.getItem(D.CLE_REGLAGES)); } catch (e) {}
  if (r) {
    ['COMMANDES', 'LIVRAISON', 'JOURS', 'ZONES', 'MINIMUM', 'PRIX_BOREK'].forEach(function (k) { if (r[k] != null) D[k] = r[k]; });
    if (r.ITEMS) D.CATEGORIES.forEach(function (c) { if (Array.isArray(c.items) && r.ITEMS[c.id]) c.items = r.ITEMS[c.id]; });
  }
  D.EPUISES = (r && r.EPUISES) || {};
  D.FERMETURES = (r && r.FERMETURES) || [];
})(window.ASLAN_DEMO);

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
  D.dateLocale = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  D.jourOuvert = function (d) { return D.JOURS.indexOf(d.getDay()) >= 0 && D.FERMETURES.indexOf(D.dateLocale(d)) < 0; };
  D.maintenant = function () { var d = new Date(); if (D.simule()) { d.setHours(10, 0, 0, 0); for (var k = 0; k < 60 && !D.jourOuvert(d); k++) d.setDate(d.getDate() + 1); } return d; };
  D.ouvertMaintenant = function () {
    var d = D.maintenant(), m = d.getHours() * 60 + d.getMinutes();
    return D.jourOuvert(d) && m >= D.min(D.COMMANDES[0]) && m < D.min(D.COMMANDES[1]);
  };
  D.fermeAujourdhui = function () { return !D.jourOuvert(D.maintenant()); };
  D.photo = function (p, racine) { racine = racine || '../'; return /^data:image\//.test(p) ? p : /^(img|api)\//.test(p) ? racine + p : racine + 'img/' + p + '?v=45'; };
  // Créneaux de 15 min pour le lunch du jour, seulement pendant les heures de commande
  D.creneaux = function () {
    if (!D.ouvertMaintenant()) return [];
    var slots = [];
    for (var m = D.min(D.LIVRAISON[0]); m <= D.min(D.LIVRAISON[1]); m += 15) slots.push(D.hhmm(m));
    var d = D.maintenant(); return [{ date: new Date(d.getFullYear(), d.getMonth(), d.getDate()), slots: slots }];
  };
})(window.ASLAN_DEMO);

/* Vraie version : tout vient du serveur */
(function (D) {
  D.VRAI = !/\.github\.io$/.test(location.hostname) && !(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (location.port === '8765' || /[?&]demo=1/.test(location.search)));
  if (!D.VRAI) return;
  D.SERVEUR = { lance: false };
  D.charger = function () {
    return fetch('/api/commande/carte', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      D.SERVEUR = j;
      if (j.lance) ['COMMANDES', 'LIVRAISON', 'JOURS', 'ZONES', 'MINIMUM'].forEach(function (k) { D[k] = j[k]; });
      return j;
    });
  };
  D.EPUISES = {}; D.FERMETURES = [];
  D.enPause = function () { return !!D.SERVEUR.pause; };
  D.ouvertMaintenant = function () { return !!D.SERVEUR.ouvert; };
  D.fermeAujourdhui = function () { return D.SERVEUR.raison === 'ferme'; };
  D.simule = function () { return false; };
  D.creneaux = function () {
    var s = D.SERVEUR; if (!s.ouvert || !s.creneaux || !s.creneaux.length) return [];
    var p = s.aujourdhui.split('-'); return [{ date: new Date(+p[0], +p[1] - 1, +p[2]), slots: s.creneaux }];
  };
})(window.ASLAN_DEMO);
