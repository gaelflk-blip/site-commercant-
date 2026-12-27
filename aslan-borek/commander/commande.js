/* Commande en ligne : carte, panier, commande, paiement (Mollie en vrai, simulé en démo), suivi. */
(function () {
  var D = window.ASLAN_DEMO, $ = function (id) { return document.getElementById(id); };
  var CLE_PANIER = 'aslan-demo-panier', CLE_MIENNE = 'aslan-demo-ma-commande';
  var panier = lireJSON(CLE_PANIER, []), produits = {}, courant = null, qte = 1, suiviNum = null;

  function lireJSON(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } }
  function ecrireJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var a in attrs || {}) { if (a === 'text') n.textContent = attrs[a]; else if (a === 'cls') n.className = attrs[a]; else n.setAttribute(a, attrs[a]); }
    (kids || []).forEach(function (k) { if (k) n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return n;
  }
  // texte avec [à compléter] surligné
  function texteTodo(t) {
    var f = document.createDocumentFragment();
    String(t).split(/(\[[^\]]+\])/).forEach(function (p) { if (!p) return; f.appendChild(/^\[/.test(p) ? el('span', { cls: 'todo', text: p }) : document.createTextNode(p)); });
    return f;
  }
  function slug(s) { return s.replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'); }

  /* ---------- Carte ---------- */
  if (D.VRAI) {
    document.querySelector('.demo').hidden = true; $('simuler').hidden = true;
    $('c-mollie').hidden = false; $('c-moyens').hidden = true; $('s-mail').textContent = 'Un e-mail de confirmation vous est envoyé.';
    D.charger().then(function (j) {
      if (!j.lance) { bientot(); return; }
      var info = [];
      if (j.apercu) info.push('Aperçu réservé à vous (connecté à l\'admin) : la page n\'est pas encore ouverte au public.');
      if (!j.paiement) info.push('Le paiement Mollie n\'est pas encore branché.');
      else if (j.test) info.push('Paiement en mode test : aucun vrai argent.');
      if (info.length) { var b = document.querySelector('.demo'); b.textContent = info.join(' '); b.hidden = false; }
      construire(j.categories);
    }).catch(function () { bientot('La page de commande ne répond pas. Réessayez dans un instant.'); });
  } else {
    var publie = null; try { publie = JSON.parse(localStorage.getItem('aslan-admin-demo-publie')); } catch (e) {} // démo : carte publiée dans l'admin
    (publie && publie.carte ? Promise.resolve(publie) : fetch('../contenu.json', { cache: 'no-cache' }).then(function (r) { return r.json(); })).catch(function () { return { carte: { vege: [], viande: [] } }; }).then(function (c) { construire(categoriesDemo(c)); });
  }
  function bientot(msg) {
    $('statut').textContent = 'Bientôt'; $('statut').classList.add('ferme'); $('infos').textContent = '';
    $('menu').textContent = '';
    $('menu').appendChild(el('div', { cls: 'bientot' }, [el('h2', { text: 'La commande en ligne arrive bientôt' }),
      el('p', { text: msg || 'En attendant, retrouvez le camion sur les marchés de Bruxelles.' }), el('a', { href: '../', cls: 'go', text: 'Retour au site' })]));
    document.querySelectorAll('.panier, #barre').forEach(function (x) { x.hidden = true; });
  }

  function categoriesDemo(contenu) {
    return D.CATEGORIES.map(function (c) {
      var items = c.items;
      if (typeof items === 'string') {
        items = (contenu.carte[items] || []).filter(function (g) { return !g.masque; }).map(function (g) {
          return { id: 'b-' + slug(g.nom), nom: g.nom, detail: g.detail || '', prix: D.PRIX_BOREK[g.nom], confirme: D.PRIX_BOREK[g.nom] != null, photo: D.PHOTOS_GARNITURES[g.nom], dispo: g.dispo !== false };
        }).filter(function (i) { return i.prix != null;
        });
      }
      items.forEach(function (i) { if (D.EPUISES[i.id]) i.dispo = false; });
      return { id: c.id, nom: c.nom, items: items };
    });
  }
  function construire(cats) {
    cats.forEach(function (c) { c.items.forEach(function (i) { produits[i.id] = i; }); });
    D.BOISSONS = (cats.filter(function (c) { return c.id === 'boissons'; })[0] || { items: [] }).items.filter(function (b) { return b.dispo !== false; });
    D.BOREKS = cats.filter(function (c) { return c.id === 'vege' || c.id === 'viande'; }).reduce(function (a, c) { return a.concat(c.items); }, []);

    var menu = $('menu'), tabs = $('tabs');
    cats.forEach(function (c) {
      if (!c.items.length) return;
      tabs.appendChild(el('a', { href: '#' + c.id, text: c.nom }));
      var grille = el('div', { cls: 'items' });
      c.items.forEach(function (i) {
        var ph = i.photo ? el('img', { cls: 'ph', src: D.photo(i.photo), alt: '', loading: 'lazy', width: '96', height: '96' })
                         : el('span', { cls: 'ph vide' }, [el('img', { src: '../img/lion-sticker.webp?v=45', alt: '' })]);
        var b = el('button', { type: 'button', cls: 'item' + (i.dispo === false ? ' indispo' : ''), 'data-id': i.id },
          [el('span', { cls: 'txt' }, [el('b', { text: i.nom }), el('span', { cls: 'det' }, [texteTodo(i.detail)]), el('span', { cls: 'px' }, [i.dispo === false ? 'Épuisé aujourd\'hui' : D.euros(i.prix)])]),
           ph, el('span', { cls: 'plus', 'aria-hidden': 'true', text: '+' })]);
        b.setAttribute('aria-label', i.nom + ', ' + D.euros(i.prix) + ', ajouter');
        if (i.dispo === false) b.disabled = true;
        b.addEventListener('click', function () { ouvrirFiche(i); });
        grille.appendChild(b);
      });
      menu.appendChild(el('section', { cls: 'cat', id: c.id }, [el('h2', { text: c.nom }), grille]));
    });
    menu.appendChild(el('p', { cls: 'allerg', text: 'Allergènes : indiqués sur chaque produit (touchez-le). Une allergie ? Dites-le dans la note avant de commander. Prix TVA comprise.' }));

    // onglet actif au défilement
    var liens = tabs.querySelectorAll('a');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) liens.forEach(function (a) { var on = a.getAttribute('href') === '#' + e.target.id; a.classList.toggle('actif', on); if (on) tabs.scrollTo({ left: a.offsetLeft - (tabs.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); }); });
    }, { rootMargin: '-80px 0px -70% 0px' });
    menu.querySelectorAll('.cat').forEach(function (s) { io.observe(s); });
    rendrePanier(); majStatut(); ouvrirSuiviLien();
  }

  /* ---------- Statut ouvert / fermé ---------- */
  function ouvert() { return D.ouvertMaintenant() && !D.enPause(); }
  function majStatut() {
    if (D.VRAI && !D.SERVEUR.lance) return;
    var s = $('statut'), o = ouvert();
    var h = function (t) { return (+t.slice(0, 2)) + ' h' + (t.slice(3) === '00' ? '' : ' ' + t.slice(3)); };
    s.textContent = o ? 'Commandes ouvertes jusqu\'à ' + h(D.COMMANDES[1]) : (D.enPause() ? 'Plus de commandes aujourd\'hui' : D.fermeAujourdhui() ? 'Fermé aujourd\'hui' : 'Fermé · commandes de ' + h(D.COMMANDES[0]) + ' à ' + h(D.COMMANDES[1]));
    $('simuler').hidden = D.VRAI || o || D.enPause();
    s.classList.toggle('ferme', !o);
    var inf = $('infos'); inf.textContent = '';
    ['Livré pour le lunch', 'Livraison gratuite', (function (n) { return n.length > 1 ? n.slice(0, -1).join(', ') + ' et ' + n[n.length - 1] : n[0]; })(D.ZONES.map(function (z) { return z[0]; })), 'Minimum ' + D.euros(D.MINIMUM), 'Paiement en ligne sécurisé'].forEach(function (t) { inf.appendChild(el('span', { text: t })); });
  }
  majStatut(); setInterval(function () {
    if (D.VRAI) { if (D.SERVEUR.lance) D.charger().then(function () { majStatut(); rendrePanier(); }).catch(function () {}); }
    else { majStatut(); rendrePanier(); }
  }, 30000);
  $('simuler').onclick = function () { try { sessionStorage.setItem('aslan-demo-10h', '1'); } catch (e) {} majStatut(); rendrePanier(); };

  /* ---------- Fiche produit ---------- */
  function ouvrirFiche(i) {
    courant = i; qte = 1;
    $('f-nom').textContent = i.nom; $('f-det').textContent = ''; $('f-det').appendChild(texteTodo(i.detail));
    var ph = $('f-ph'); if (i.photo) { ph.src = D.photo(i.photo); ph.hidden = false; } else ph.hidden = true;
    $('f-note').value = '';
    $('f-allerg').textContent = i.allergenes ? 'Allergènes : ' + i.allergenes : 'Allergènes : demandez-nous avant de commander, ou précisez votre allergie dans la note.';
    var choix = $('f-choix'), l = $('f-choix-l'); l.textContent = '';
    choix.hidden = i.choix !== 'borek';
    if (i.choix === 'borek') D.BOREKS.filter(function (b) { return b.dispo !== false; }).forEach(function (b, k) {
      l.appendChild(el('label', {}, [(function () { var r = el('input', { type: 'radio', name: 'f-borek', value: b.nom }); if (!k) r.checked = true; return r; })(), b.nom]));
    });
    var cb = $('f-boisson'), lb = $('f-boisson-l'); lb.textContent = ''; cb.hidden = !i.boisson;
    if (i.boisson) D.BOISSONS.forEach(function (b, k) {
      lb.appendChild(el('label', {}, [(function () { var r = el('input', { type: 'radio', name: 'f-bo', value: b.nom }); if (!k) r.checked = true; return r; })(), b.nom]));
    });
    majQte(); $('d-fiche').showModal();
  }
  function majQte() { $('f-qte').textContent = qte; $('f-ajouter').textContent = 'Ajouter · ' + D.euros(courant.prix * qte); }
  $('f-moins').onclick = function () { if (qte > 1) { qte--; majQte(); } };
  $('f-plus').onclick = function () { if (qte < 50) { qte++; majQte(); } };
  $('f-ajouter').onclick = function () {
    var c = document.querySelector('input[name=f-borek]:checked'), choix = courant.choix ? (c ? c.value : '') : '', bo = document.querySelector('input[name=f-bo]:checked'), note = $('f-note').value.trim().slice(0, 120);
    var borek = choix;
    if (courant.boisson && bo) choix += ' + ' + bo.value;
    var cle = courant.id + '|' + choix + '|' + note, ex = panier.filter(function (l) { return l.cle === cle; })[0];
    if (ex) ex.qte += qte; else panier.push({ cle: cle, id: courant.id, nom: courant.nom, choix: choix, borek: borek, boisson: courant.boisson && bo ? bo.value : '', note: note, prix: courant.prix, qte: qte });
    sauver(); $('d-fiche').close();
  };

  /* ---------- Panier ---------- */
  function sousTotal() { return panier.reduce(function (s, l) { return s + l.prix * l.qte; }, 0); }
  function nb() { return panier.reduce(function (s, l) { return s + l.qte; }, 0); }
  function sauver() { ecrireJSON(CLE_PANIER, panier); rendrePanier(); }
  function rendrePanier() {
    [$('panier'), $('panier-m')].forEach(function (box) {
      box.textContent = '';
      box.appendChild(el('h2', { text: 'Votre panier' }));
      var mienne = lireJSON(CLE_MIENNE, null);
      if (mienne) { var lk = el('button', { type: 'button', cls: 'go suivre', text: D.VRAI ? 'Suivre ma commande' : 'Suivre ma commande n° ' + mienne }); lk.onclick = function () { fermerTout(); ouvrirSuivi(mienne); }; box.appendChild(lk); }
      if (!panier.length) { box.appendChild(el('p', { cls: 'vide', text: 'Il est vide. Touchez un börek pour l\'ajouter.' })); return; }
      var ul = el('ul', { cls: 'lignes' });
      panier.forEach(function (l, k) {
        var moins = el('button', { type: 'button', 'aria-label': 'Retirer un ' + l.nom, text: '−' }), plus = el('button', { type: 'button', 'aria-label': 'Ajouter un ' + l.nom, text: '+' });
        moins.onclick = function () { l.qte--; if (!l.qte) panier.splice(k, 1); sauver(); };
        plus.onclick = function () { l.qte++; sauver(); };
        ul.appendChild(el('li', {}, [el('span', { cls: 'nm' }, [l.nom, (l.choix || l.note) ? el('small', { text: [l.choix, l.note].filter(Boolean).join(' · ') }) : null]),
          el('span', { cls: 'stepper' }, [moins, el('span', { text: String(l.qte) }), plus]), el('b', { text: D.euros(l.prix * l.qte) })]));
      });
      box.appendChild(ul);
      var st = sousTotal();
      box.appendChild(el('p', { cls: 'tot grand' }, [el('span', { text: 'Sous-total' }), el('span', { text: D.euros(st) })]));
      var go = el('button', { type: 'button', cls: 'go', text: !ouvert() ? 'Commandes fermées pour l\'instant' : st < D.MINIMUM ? 'Encore ' + D.euros(D.MINIMUM - st) + ' pour commander' : 'Commander' });
      go.disabled = st < D.MINIMUM || !ouvert(); go.onclick = function () { fermerTout(); ouvrirCommande(); };
      box.appendChild(go);
      box.appendChild(el('p', { cls: 'aide', text: D.ZONES.every(function (z) { return !z[1]; }) ? 'Livraison gratuite.' : 'Frais de livraison selon la commune.' }));
    });
    var n = nb(); $('barre').classList.toggle('on', n > 0); $('barre-n').textContent = n; $('barre-tot').textContent = D.euros(sousTotal());
  }
  $('barre-btn').onclick = function () { $('d-panier').showModal(); };

  /* ---------- Commande ---------- */
  var communes = $('commune');
  D.ZONES.forEach(function (z) { communes.appendChild(el('option', { value: z[0], text: z[0] + ' · ' + (z[1] ? D.euros(z[1]) : 'gratuit') })); });
  function frais() {
    var z = D.ZONES.filter(function (z) { return z[0] === communes.value; })[0];
    return z ? z[1] : null;
  }
  function ouvrirCommande() {
    remplirJours(); recap(); $('c-err').textContent = '';
    $('d-commande').showModal();
  }
  var CR = [];
  function remplirJours() {
    CR = D.creneaux(); var h = $('heure'), c = CR[0]; h.textContent = '';
    (c ? c.slots : []).forEach(function (s) { h.appendChild(el('option', { value: s, text: 'vers ' + s.replace(':', ' h ') })); });
  }
  communes.onchange = function () { recap(); efface(communes); };
  function total() { var f = frais(); return sousTotal() + (f || 0); }
  function recap() {
    var r = $('recap'), f = frais(); r.textContent = '';
    r.appendChild(el('p', { cls: 'tot' }, [el('span', { text: nb() + ' article' + (nb() > 1 ? 's' : '') }), el('span', { text: D.euros(sousTotal()) })]));
    r.appendChild(el('p', { cls: 'tot' }, [el('span', { text: 'Livraison' }), el('span', { text: f === null ? 'choisissez la commune' : f === 0 ? 'offerte' : D.euros(f) })]));
    r.appendChild(el('p', { cls: 'tot grand' }, [el('span', { text: 'Total' }), el('span', { text: D.euros(total()) })]));
    $('c-payer').textContent = 'Payer ' + D.euros(total());
  }
  function erreur(f, msg) {
    f.setAttribute('aria-invalid', 'true'); var id = f.id + '-e', p = $(id);
    if (!p) { p = el('p', { cls: 'err', id: id }); f.parentNode.appendChild(p); }
    p.textContent = msg; f.setAttribute('aria-describedby', id);
  }
  function efface(f) { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); var p = $(f.id + '-e'); if (p) p.remove(); }
  ['adresse', 'nom', 'tel', 'email'].forEach(function (id) { $(id).addEventListener('input', function () { efface($(id)); }); });

  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var pb = [];
    function need(id, ok, msg) { var f = $(id); if (!ok) { erreur(f, msg); pb.push(f); } else efface(f); }
    need('adresse', $('adresse').value.trim().length >= 4, 'Indiquez la rue et le numéro.');
    need('commune', !!communes.value, 'Choisissez votre commune.');
    need('nom', !!$('nom').value.trim(), 'Indiquez votre prénom.');
    need('tel', $('tel').value.replace(/\D/g, '').length >= 8, 'Entrez un numéro valide.');
    need('email', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim()), 'Entrez un e-mail valide.');
    if (!ouvert() || !$('heure').value) { $('c-err').textContent = 'Les commandes sont fermées pour l\'instant.'; return; }
    if (pb.length) { $('c-err').textContent = pb.length === 1 ? 'Un champ est à corriger.' : pb.length + ' champs sont à corriger.'; pb[0].focus(); return; }
    var btn = $('c-payer'); btn.disabled = true; btn.textContent = 'Paiement en cours…';
    if (D.VRAI) {
      fetch('/api/commande', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        heure: $('heure').value,
        lignes: panier.map(function (l) { return { id: l.id, qte: l.qte, note: l.note, borek: l.borek || '', boisson: l.boisson || '' }; }),
        client: { nom: $('nom').value.trim(), tel: $('tel').value.trim(), email: $('email').value.trim(), adresse: $('adresse').value.trim(), commune: communes.value, etage: $('etage').value.trim(), societe: $('societe').value.trim() }
      }) }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (x) {
        if (!x.ok || !x.j.paiement) throw new Error(x.j.erreur || 'La commande n\'a pas pu partir.');
        ecrireJSON(CLE_MIENNE, x.j.jeton);
        location.href = x.j.paiement; // page de paiement Mollie (Bancontact, carte, Apple Pay…)
      }).catch(function (err) {
        $('c-err').textContent = err.message && !/fetch|network/i.test(err.message) ? err.message : 'Pas de connexion. Réessayez.';
        btn.disabled = false; recap(); D.charger().then(function () { majStatut(); rendrePanier(); remplirJours(); }).catch(function () {});
      });
      return;
    }
    setTimeout(function () { // paiement simulé (dans la vraie version : Mollie, puis confirmation par le serveur)
      var liste = D.lire(), num = (liste.reduce(function (m, c) { return Math.max(m, c.num); }, 100) + 1);
      var quand = D.dateLocale(CR[0].date) + 'T' + $('heure').value;
      liste.push({ num: num, cree: Date.now(), quand: quand, statut: 'nouvelle', eta: null,
        lignes: panier.map(function (l) { return { nom: l.nom, choix: l.choix, note: l.note, qte: l.qte, prix: l.prix }; }),
        sousTotal: sousTotal(), frais: frais(), total: total(), pay: document.querySelector('input[name=pay]:checked').value,
        client: { nom: $('nom').value.trim(), tel: $('tel').value.trim(), email: $('email').value.trim(), adresse: $('adresse').value.trim(), commune: communes.value, etage: $('etage').value.trim(), societe: $('societe').value.trim() } });
      D.ecrire(liste); ecrireJSON(CLE_MIENNE, num);
      panier = []; sauver(); btn.disabled = false;
      $('d-commande').close(); ouvrirSuivi(num);
    }, 1200);
  });

  /* ---------- Suivi ---------- */
  function quandTxt(c) {
    if (c.quand === 'asap') return 'Livraison dès que possible.';
    var d = new Date(c.quand); return 'Livraison prévue ' + d.toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }) + ', vers ' + c.quand.slice(11).replace(':', ' h ') + '.';
  }
  function ouvrirSuivi(num) { suiviNum = num; majSuivi(); if (!$('d-suivi').open) $('d-suivi').showModal(); }
  // Retour de la page de paiement : commander/?suivi=<jeton>
  function ouvrirSuiviLien() {
    var m = /[?&]suivi=([A-Za-z0-9_-]{20,40})/.exec(location.search);
    if (D.VRAI && m) { ecrireJSON(CLE_MIENNE, m[1]); ouvrirSuivi(m[1]); }
  }
  var dejaVide = false;
  function majSuivi() {
    if (suiviNum === null) return;
    if (D.VRAI) {
      fetch('/api/commande/suivi?t=' + encodeURIComponent(suiviNum), { cache: 'no-store' }).then(function (r) {
        if (r.status === 404) { try { localStorage.removeItem(CLE_MIENNE); } catch (e) {} return null; }
        return r.ok ? r.json() : null;
      }).then(function (c) { if (c) dessinerSuivi(c); }).catch(function () {});
      return;
    }
    var c = D.lire().filter(function (x) { return x.num === suiviNum; })[0];
    if (!c) { try { localStorage.removeItem(CLE_MIENNE); } catch (e) {} return; }
    dessinerSuivi(c);
  }
  function dessinerSuivi(c) {
    $('s-num').textContent = 'n° ' + c.num; $('s-quand').textContent = quandTxt(c) + ' ' + c.client.adresse + ', ' + c.client.commune + '.';
    var ordre = ['nouvelle', 'acceptee', 'en-route', 'livree'], k = ordre.indexOf(c.statut), ol = $('s-etapes'); ol.textContent = '';
    if (c.statut === 'attente') { $('s-titre').textContent = 'Paiement en cours…'; ol.appendChild(el('li', {}, [el('span', {}, ['On attend la confirmation de la banque', el('small', { text: 'Ça prend quelques secondes. Gardez cette page ouverte.' })])])); return; }
    if (c.statut === 'annulee') {
      $('s-titre').textContent = 'Paiement annulé'; ol.appendChild(el('li', {}, [el('span', {}, ['Rien n\'a été débité', el('small', { text: 'Votre panier est toujours là : vous pouvez réessayer.' })])]));
      try { localStorage.removeItem(CLE_MIENNE); } catch (e) {} return;
    }
    if (D.VRAI && !dejaVide && panier.length) { dejaVide = true; panier = []; sauver(); } // payée : le panier est vidé
    if (c.statut === 'refusee') { $('s-titre').textContent = 'Commande annulée'; ol.appendChild(el('li', { cls: 'fait' }, [el('span', {}, ['Arnaud ne peut pas la préparer', el('small', { text: 'Vous êtes remboursé automatiquement.' })])])); return; }
    $('s-titre').textContent = c.statut === 'livree' ? 'Bon appétit !' : 'Merci ' + c.client.nom + ' !';
    [['Payée et envoyée à Arnaud', 'Il la confirme dans quelques minutes.'],
     ['Acceptée, au four', c.eta ? (c.quand === 'asap' ? 'Arrivée vers ' + c.eta : 'Prête pour l\'heure choisie') : ''],
     ['En route', 'Arnaud arrive.'], ['Livrée', '']].forEach(function (e, i) {
      ol.appendChild(el('li', { cls: i <= k ? 'fait' : '' }, [el('span', {}, [e[0], e[1] && i <= k + 1 ? el('small', { text: e[1] }) : null])]));
    });
    if (c.statut === 'livree') try { localStorage.removeItem(CLE_MIENNE); } catch (e) {}
  }
  addEventListener('storage', function (e) { if (e.key === D.CLE_COMMANDES) majSuivi(); if (e.key === D.CLE_PAUSE) majStatut(); });
  setInterval(majSuivi, D.VRAI ? 6000 : 3000);
  $('d-suivi').addEventListener('close', function () { suiviNum = null; rendrePanier(); });

  /* ---------- Fenêtres ---------- */
  function fermerTout() { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); }
  document.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = function () { b.closest('dialog').close(); }; });
  document.querySelectorAll('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });
})();
