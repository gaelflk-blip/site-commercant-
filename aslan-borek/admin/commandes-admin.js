/* Onglet « Commandes en ligne » de l'admin Aslan Börek (fichier propre à ce site, admin.js commun inchangé).
   Démo : réglages dans ce navigateur (clé aslan-demo-reglages), lus par la page commander/.
   Vraie version : réglages enregistrés sur le serveur (/api/commande-reglages, base D1), photos par /api/photo. */
(function () {
  'use strict';
  var tab = document.getElementById('t-cmd'), panel = document.getElementById('p-cmd'), D = window.ASLAN_DEMO;
  if (!D) { // fichier de la commande en ligne absent
    if (tab) tab.remove(); if (panel) panel.remove();
    document.documentElement.style.setProperty('--nb-onglets', '6');
    return;
  }

  var JOURS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Jeu'], [5, 'Ven'], [6, 'Sam'], [0, 'Dim']];
  var CATS = { packs: 'Packs', soupes: 'Soupes', desserts: 'Desserts', boissons: 'Boissons' };
  var R, VRAI = D.VRAI, SRV = {}; // réglages en cours ; infos du serveur (paiement branché, mode test)
  function chargerReglages() {
    if (!VRAI) { R = lire(); return Promise.resolve(); }
    return fetch('/api/commande-reglages', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (r.status === 401) throw new Error('401');
      if (!r.ok) throw new Error(r.status); return r.json();
    }).then(function (j) { R = j.reglages; SRV = j; D.PHOTOS_GARNITURES = j.photosBorek; R.ALLERGENES_BOREK = R.ALLERGENES_BOREK || {}; });
  }
  function lire() {
    var r = null; try { r = JSON.parse(localStorage.getItem(D.CLE_REGLAGES)); } catch (e) {}
    var d = JSON.parse(JSON.stringify(D.DEFAUT));
    r = r || {};
    Object.keys(d).forEach(function (k) { if (r[k] == null) r[k] = d[k]; });
    Object.keys(d.ITEMS).forEach(function (k) { if (!r.ITEMS[k]) r.ITEMS[k] = d.ITEMS[k]; });
    r.EPUISES = r.EPUISES || {}; r.FERMETURES = r.FERMETURES || []; r.ALLERGENES_BOREK = r.ALLERGENES_BOREK || {};
    return r;
  }
  var file = Promise.resolve();
  function sauver(msg) {
    if (VRAI) { // un enregistrement à la fois, dans l'ordre
      var copie = JSON.stringify({ reglages: R });
      file = file.then(function () {
        return fetch('/api/commande-reglages', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: copie })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || 'Pas enregistré'); toast(msg || 'Enregistré ✓'); }); })
          .catch(function (e) { toast(/fetch|network/i.test(e.message) ? 'Pas de connexion : pas enregistré.' : e.message, true); chargerReglages().then(rendre).catch(function () {}); });
      });
      return;
    }
    try { localStorage.setItem(D.CLE_REGLAGES, JSON.stringify(R)); } catch (e) { toast('Mémoire du navigateur pleine : photo trop lourde ?', true); return; } toast(msg || 'Enregistré ✓'); }
  var tt; function toast(m, err) { var t = document.getElementById('toast'); t.textContent = m; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2200); }
  function el(tag, at, kids) {
    var e = document.createElement(tag);
    Object.keys(at || {}).forEach(function (k) { if (k === 'text') e.textContent = at[k]; else if (k === 'cls') e.className = at[k]; else e.setAttribute(k, at[k]); });
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function slug(s) { return s.replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
  function prix(n) { return n == null ? 'prix ?' : n.toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' }); }
  function enPause() { if (VRAI) return !!R.pause; try { return localStorage.getItem(D.CLE_PAUSE) === '1'; } catch (e) { return false; } }
  function jolieDate(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }); }

  // Les börek viennent de l'onglet Carte (publié dans la démo, sinon contenu.json)
  var BOREKS = [];
  function chargerBoreks() {
    var c = null; if (!VRAI) try { c = JSON.parse(localStorage.getItem('aslan-admin-demo-publie')); } catch (e) {}
    var json = function (u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    var p = c && c.carte ? Promise.resolve(c) : VRAI ? json('/api/contenu').catch(function () { return json('../contenu.json'); }) : json('../contenu.json');
    return p.then(function (c) {
      BOREKS = [];
      [['vege', 'Börek végétariens'], ['viande', 'Börek viande']].forEach(function (g) {
        (c.carte[g[0]] || []).filter(function (x) { return !x.masque; }).forEach(function (x) { BOREKS.push({ id: 'b-' + slug(x.nom), nom: x.nom, groupe: g[1] }); });
      });
    }).catch(function () {});
  }

  function rendre() {
    panel.textContent = '';
    panel.appendChild(el('h1', { text: 'Commandes en ligne' }));
    panel.appendChild(el('p', { cls: 'intro', text: 'Tout ce que les clients voient sur la page de commande. C\'est enregistré tout de suite, sans « Publier ».' }));

    // 1. Ouvert / pause + liens
    var pause = el('input', { type: 'checkbox', cls: 'toggle', id: 'c-ouvert' }); pause.checked = !enPause();
    pause.onchange = function () {
      if (VRAI) { R.pause = !pause.checked; sauver(pause.checked ? 'Commandes ouvertes ✓' : 'Commandes en pause'); return; }
      try { localStorage.setItem(D.CLE_PAUSE, pause.checked ? '0' : '1'); } catch (e) {} toast(pause.checked ? 'Commandes ouvertes ✓' : 'Commandes en pause');
    };
    if (VRAI) { // vraie version : page ouverte au public ? paiement branché ?
      var lance = el('input', { type: 'checkbox', cls: 'toggle', id: 'c-lance' }); lance.checked = !!R.lance;
      lance.onchange = function () {
        if (lance.checked && !SRV.paiement) { lance.checked = false; toast('Branchez d\'abord le paiement Mollie.', true); return; }
        if (lance.checked && !confirm('Ouvrir la page de commande à tous les clients ?')) { lance.checked = false; return; }
        R.lance = lance.checked; sauver(lance.checked ? 'Page de commande ouverte au public ✓' : 'Page de commande fermée au public');
      };
      panel.appendChild(el('label', { cls: 'switch' }, [el('span', {}, [el('b', { text: 'Page de commande en ligne publiée' }),
        el('small', { text: R.lance ? 'Tout le monde peut commander sur aslanborek.be/commander.' : 'Fermée au public. Vous seul (connecté ici) pouvez la voir et tester.' })]), lance]));
      panel.appendChild(el('p', { cls: 'note cmd-etat', text: !SRV.paiement ? '💳 Paiement Mollie : pas encore branché.' : SRV.test ? '💳 Paiement Mollie : mode test (aucun vrai argent).' : '💳 Paiement Mollie : branché ✓' }));
    }
    panel.appendChild(el('label', { cls: 'switch' }, [el('span', {}, [el('b', { text: 'Accepter les commandes' }), el('small', { text: 'Éteignez si vous êtes débordé : plus personne ne peut commander jusqu\'à ce que vous rallumiez.' })]), pause]));
    panel.appendChild(el('div', { cls: 'cmd-liens' }, [
      el('a', { href: '../commander/cuisine/', target: '_blank', rel: 'noopener', text: '🔔 Ouvrir l\'écran des commandes' }),
      el('a', { href: '../commander/', target: '_blank', rel: 'noopener', text: '👀 Voir la page des clients' })]));

    // 2. Horaires
    panel.appendChild(el('h3', { cls: 'sub', text: 'Horaires' }));
    var box = el('div', { cls: 'card cmd-box' });
    function plage(titre, cle) {
      var a = el('input', { type: 'time', value: R[cle][0], step: '900', 'aria-label': titre + ', début' }), b = el('input', { type: 'time', value: R[cle][1], step: '900', 'aria-label': titre + ', fin' });
      function ok() { if (!a.value || !b.value || a.value >= b.value) { toast('L\'heure de fin doit être après l\'heure de début.', true); a.value = R[cle][0]; b.value = R[cle][1]; return; } R[cle] = [a.value, b.value]; sauver(); }
      a.onchange = ok; b.onchange = ok;
      return el('div', { cls: 'cmd-plage' }, [el('b', { text: titre }), el('span', {}, ['de ', a, ' à ', b])]);
    }
    box.appendChild(plage('Les clients commandent', 'COMMANDES'));
    box.appendChild(plage('Vous livrez', 'LIVRAISON'));
    var jours = el('div', { cls: 'cmd-jours', role: 'group', 'aria-label': 'Jours d\'ouverture' });
    JOURS.forEach(function (j) {
      var on = R.JOURS.indexOf(j[0]) >= 0, b = el('button', { type: 'button', 'aria-pressed': String(on), text: j[1] });
      b.onclick = function () { var i = R.JOURS.indexOf(j[0]); if (i >= 0) R.JOURS.splice(i, 1); else R.JOURS.push(j[0]); b.setAttribute('aria-pressed', String(i < 0)); sauver(); };
      jours.appendChild(b);
    });
    box.appendChild(el('div', { cls: 'cmd-plage' }, [el('b', { text: 'Jours d\'ouverture' }), jours]));
    panel.appendChild(box);

    // 3. Fermetures exceptionnelles
    panel.appendChild(el('h3', { cls: 'sub', text: 'Jours de fermeture' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Congés, jour férié, marché… Ce jour-là, personne ne peut commander.' }));
    var auj = D.dateLocale(new Date());
    R.FERMETURES = R.FERMETURES.filter(function (f) { return f >= auj; }).sort();
    var fl = el('div', { cls: 'card' });
    R.FERMETURES.forEach(function (f, k) {
      var x = el('button', { type: 'button', cls: 'cmd-del', 'aria-label': 'Rouvrir le ' + jolieDate(f), text: '✕' });
      x.onclick = function () { R.FERMETURES.splice(k, 1); sauver('Jour rouvert ✓'); rendre(); };
      fl.appendChild(el('div', { cls: 'row' }, [el('span', { cls: 'n' }, [el('b', { text: 'Fermé ' + jolieDate(f) })]), x]));
    });
    var dt = el('input', { type: 'date', min: auj, 'aria-label': 'Date de fermeture' }), add = el('button', { type: 'button', cls: 'cmd-btn', text: 'Fermer ce jour' });
    add.onclick = function () { if (!dt.value) { toast('Choisissez une date.', true); return; } if (R.FERMETURES.indexOf(dt.value) < 0) R.FERMETURES.push(dt.value); sauver('Jour fermé ✓'); rendre(); };
    fl.appendChild(el('div', { cls: 'row cmd-ajout' }, [dt, add]));
    panel.appendChild(fl);

    // 4. Livraison
    panel.appendChild(el('h3', { cls: 'sub', text: 'Livraison' }));
    var lv = el('div', { cls: 'card' });
    R.ZONES.forEach(function (z, k) {
      var x = el('button', { type: 'button', cls: 'cmd-del', 'aria-label': 'Ne plus livrer ' + z[0], text: '✕' });
      x.onclick = function () { if (R.ZONES.length === 1) { toast('Gardez au moins une commune.', true); return; } R.ZONES.splice(k, 1); sauver(); rendre(); };
      lv.appendChild(el('div', { cls: 'row' }, [el('span', { cls: 'n' }, [el('b', { text: z[0] }), el('small', { text: z[1] ? 'Frais ' + prix(z[1]) : 'Livraison gratuite' })]), x]));
    });
    var cn = el('input', { type: 'text', maxlength: '40', placeholder: 'Ex. : Etterbeek', 'aria-label': 'Nouvelle commune' }), ca = el('button', { type: 'button', cls: 'cmd-btn', text: 'Ajouter' });
    ca.onclick = function () { var v = cn.value.trim(); if (v.length < 2) { toast('Écrivez le nom de la commune.', true); return; } if (!R.ZONES.some(function (z) { return z[0].toLowerCase() === v.toLowerCase(); })) R.ZONES.push([v, 0]); sauver(v + ' ajoutée ✓'); rendre(); };
    lv.appendChild(el('div', { cls: 'row cmd-ajout' }, [cn, ca]));
    panel.appendChild(lv);
    var mi = el('input', { inputmode: 'decimal', value: String(R.MINIMUM).replace('.', ','), 'aria-labelledby': 'c-min-l' });
    function setMin(v) { v = Math.round(Math.max(0, Math.min(500, v)) * 2) / 2; R.MINIMUM = v; mi.value = String(v).replace('.', ','); sauver(); }
    var m1 = el('button', { type: 'button', 'aria-label': 'Baisser d\'un euro', text: '−' }), m2 = el('button', { type: 'button', 'aria-label': 'Monter d\'un euro', text: '+' });
    m1.onclick = function () { setMin(R.MINIMUM - 1); }; m2.onclick = function () { setMin(R.MINIMUM + 1); };
    mi.onchange = function () { var v = parseFloat(mi.value.replace(',', '.')); if (isNaN(v)) { mi.value = String(R.MINIMUM).replace('.', ','); return; } setMin(v); };
    panel.appendChild(el('div', { cls: 'field' }, [el('span', { id: 'c-min-l', text: 'Commande minimum (€)' }), el('div', { cls: 'price' }, [m1, mi, m2])]));

    // 5. Produits
    panel.appendChild(el('h3', { cls: 'sub', text: 'Produits et prix' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Touchez un produit pour changer son prix, sa photo, ou le mettre « épuisé aujourd\'hui ». Les noms des börek se changent dans l\'onglet Carte.' }));
    var groupes = {};
    BOREKS.forEach(function (b) { (groupes[b.groupe] = groupes[b.groupe] || []).push(b); });
    ['packs'].forEach(function (c) { carteCat(c); });
    Object.keys(groupes).forEach(function (g) {
      var card = el('div', { cls: 'card' }, [el('div', { cls: 'card-h' }, [el('h2', { text: g })])]);
      groupes[g].forEach(function (b) { card.appendChild(ligne({ id: b.id, nom: b.nom, prix: R.PRIX_BOREK[b.nom], photo: D.PHOTOS_GARNITURES[b.nom], allergenes: R.ALLERGENES_BOREK[b.nom] || '' }, function () { ouvrir({ id: b.id, nom: b.nom, prix: R.PRIX_BOREK[b.nom], allergenes: R.ALLERGENES_BOREK[b.nom] || '', borek: true }); })); });
      panel.appendChild(card);
    });
    ['soupes', 'desserts', 'boissons'].forEach(function (c) { carteCat(c); });

    if (VRAI) return;
    panel.appendChild(el('button', { type: 'button', cls: 'btn-line', id: 'c-reset', text: 'Remettre les réglages d\'origine (démo)' }));
    document.getElementById('c-reset').onclick = function () { if (!confirm('Remettre tous les réglages de la démo comme au départ ?')) return; try { localStorage.removeItem(D.CLE_REGLAGES); } catch (e) {} R = lire(); toast('Réglages d\'origine remis'); rendre(); };
  }

  function ligne(p, onclick) {
    var ep = !!R.EPUISES[p.id];
    var b = el('button', { type: 'button', cls: 'row' + (ep ? ' masque' : '') }, [
      p.photo ? el('img', { cls: 'cmd-ph', src: D.photo(p.photo), alt: '' }) : el('span', { cls: 'cmd-ph vide', 'aria-hidden': 'true', text: '🦁' }),
      el('span', { cls: 'n' }, [el('b', { text: p.nom }), el('small', { text: ep ? 'Épuisé aujourd\'hui' : VRAI && !p.allergenes ? 'Allergènes à indiquer' : (p.detail || '') })]),
      el('span', { cls: 'p', text: prix(p.prix) }), el('span', { cls: 'chev', 'aria-hidden': 'true', text: '›' })]);
    b.onclick = onclick; return b;
  }
  function carteCat(c) {
    var card = el('div', { cls: 'card' }, [el('div', { cls: 'card-h' }, [el('h2', { text: CATS[c] })])]);
    R.ITEMS[c].forEach(function (it, k) { card.appendChild(ligne(it, function () { ouvrir({ cat: c, k: k, id: it.id, nom: it.nom, prix: it.prix, detail: it.detail, photo: it.photo, allergenes: it.allergenes || '' }); })); });
    var add = el('button', { type: 'button', cls: 'add', text: '+ Ajouter un produit' });
    add.onclick = function () { ouvrir({ cat: c, k: -1, id: '', nom: '', prix: 3, detail: '', photo: '' }); };
    card.appendChild(add); panel.appendChild(card);
  }

  // Fiche d'un produit
  var dlg = document.getElementById('c-edit'), cur = null, photoTmp = null;
  function q(id) { return document.getElementById(id); }
  function ouvrir(p) {
    cur = p; photoTmp = p.photo || '';
    q('c-e-titre').textContent = p.k === -1 ? 'Nouveau produit' : p.nom;
    q('c-e-nom').value = p.nom || ''; q('c-e-nom-w').hidden = !!p.borek;
    q('c-e-det').value = p.detail || ''; q('c-e-det-w').hidden = !!p.borek; q('c-e-al').value = p.allergenes || '';
    q('c-e-ph-w').hidden = !!p.borek; majPhoto();
    q('c-e-prix').value = p.prix == null ? '' : String(p.prix).replace('.', ',');
    q('c-e-dispo').checked = !R.EPUISES[p.id]; q('c-e-dispo-w').hidden = p.k === -1;
    q('c-e-del').hidden = !!p.borek || p.k === -1; q('c-e-err').textContent = '';
    dlg.showModal();
  }
  function majPhoto() { var i = q('c-e-ph'); if (photoTmp) { i.src = D.photo(photoTmp); i.hidden = false; } else i.hidden = true; }
  q('c-e-prix-m').onclick = function () { pas(-0.5); }; q('c-e-prix-p').onclick = function () { pas(0.5); };
  function pas(d) { var v = parseFloat(q('c-e-prix').value.replace(',', '.')) || 0; v = Math.max(0, Math.round((v + d) * 2) / 2); q('c-e-prix').value = String(v).replace('.', ','); }
  q('c-e-file').onchange = function () {
    var f = this.files[0]; if (!f) return;
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var w = 600, h = Math.round(600 * img.height / img.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
      if (!VRAI) { photoTmp = cv.toDataURL('image/jpeg', 0.75); majPhoto(); return; }
      q('c-e-err').textContent = 'Envoi de la photo…'; q('c-e-ok').disabled = true;
      cv.toBlob(function (bl) {
        fetch('/api/photo', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'image/jpeg' }, body: bl })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || 'Photo refusée'); return j; }); })
          .then(function (j) { photoTmp = j.src; majPhoto(); q('c-e-err').textContent = ''; })
          .catch(function (e) { q('c-e-err').textContent = e.message; })
          .then(function () { q('c-e-ok').disabled = false; });
      }, 'image/jpeg', 0.8);
    };
    img.onerror = function () { q('c-e-err').textContent = 'Cette photo ne peut pas être lue.'; };
    img.src = url; this.value = '';
  };
  q('c-e-ph-x').onclick = function () { photoTmp = ''; majPhoto(); };
  dlg.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = function () { dlg.close(); }; });
  q('c-e-ok').onclick = function (e) {
    e.preventDefault();
    var v = parseFloat(q('c-e-prix').value.replace(',', '.')), nom = q('c-e-nom').value.trim();
    if (isNaN(v) || v <= 0 || v > 500) { q('c-e-err').textContent = 'Entrez un prix entre 0,50 € et 500 €.'; q('c-e-prix').focus(); return; }
    if (!cur.borek && nom.length < 2) { q('c-e-err').textContent = 'Donnez un nom au produit.'; q('c-e-nom').focus(); return; }
    v = Math.round(v * 100) / 100;
    var al = q('c-e-al').value.trim().replace(/[<>]/g, '');
    if (cur.borek) { R.PRIX_BOREK[cur.nom] = v; if (al) R.ALLERGENES_BOREK[cur.nom] = al; else delete R.ALLERGENES_BOREK[cur.nom]; }
    else {
      var it = { id: cur.id || (slug(nom).slice(0, 40) + '-' + Date.now().toString(36)).replace(/^-+/, ''), nom: nom, detail: q('c-e-det').value.trim().replace(/[<>]/g, ''), prix: v, confirme: true };
      if (al) it.allergenes = al;
      if (photoTmp) it.photo = photoTmp;
      var old = cur.k >= 0 ? R.ITEMS[cur.cat][cur.k] : null;
      if (old) ['choix', 'boisson'].forEach(function (k) { if (old[k]) it[k] = old[k]; });
      if (cur.k >= 0) R.ITEMS[cur.cat][cur.k] = it; else R.ITEMS[cur.cat].push(it);
      cur.id = it.id;
    }
    if (q('c-e-dispo').checked) delete R.EPUISES[cur.id]; else R.EPUISES[cur.id] = true;
    sauver(); dlg.close(); rendre();
  };
  q('c-e-del').onclick = function () {
    if (!confirm('Retirer « ' + cur.nom + ' » de la commande en ligne ?')) return;
    R.ITEMS[cur.cat].splice(cur.k, 1); delete R.EPUISES[cur.id]; sauver('Produit retiré'); dlg.close(); rendre();
  };

  function erreurChargement(e) {
    panel.textContent = '';
    panel.appendChild(el('h1', { text: 'Commandes en ligne' }));
    panel.appendChild(el('p', { cls: 'intro', text: e && e.message === '401' ? 'Connectez-vous pour régler la commande en ligne.' : 'Les réglages ne se chargent pas. Vérifiez la connexion et touchez à nouveau l\'onglet.' }));
  }
  function tout() { return chargerReglages().then(chargerBoreks).then(rendre).catch(erreurChargement); }
  var pret = VRAI ? Promise.resolve() : tout();
  tab.addEventListener('click', function () { pret = pret.then(tout); });
})();
