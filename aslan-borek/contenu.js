/* Contenu modifiable par Aslan Börek depuis l'admin (aslan-borek/admin/) : enregistré dans Cloudflare
   (api/contenu), contenu.json au départ. La carte écrite dans la page sert de secours.
   Les garnitures déjà dans la page sont réutilisées (photo et vidéo au survol, animation) ; les nouvelles sont ajoutées. */
(function () {
  var NOMBRES = ['Zéro', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze', 'Seize', 'Dix-sept', 'Dix-huit', 'Dix-neuf', 'Vingt'];
  var BADGE = { vege: ['vege', 'Végé'], viande: ['viande', 'Viande'] };
  var existants = {};
  document.querySelectorAll('[data-liste] .dish').forEach(function (d) { existants[d.querySelector('b').textContent] = d; });

  function plat(d, liste) {
    var el = existants[d.nom];
    if (el) { delete existants[d.nom]; } // on garde l'élément (et ses photos au survol)
    else {
      el = document.createElement('div'); el.className = 'dish';
      el.appendChild(document.createElement('b')); el.appendChild(document.createElement('small'));
    }
    el.querySelector('b').textContent = d.nom;
    var tag = el.querySelector('.tag');
    if (d.badge === false) { if (tag) tag.remove(); }
    else {
      if (!tag) { tag = document.createElement('span'); el.insertBefore(tag, el.querySelector('small')); }
      tag.className = 'tag ' + BADGE[liste][0]; tag.textContent = BADGE[liste][1];
    }
    el.querySelector('small').textContent = d.detail || '';
    return el;
  }

  /* Photos et textes changés dans l'admin (data-photo / data-texte dans la page) */
  function photosEtTextes(c) {
    var ph = c.photos || {}, tx = c.textes || {};
    document.querySelectorAll('[data-photo]').forEach(function (img) {
      if (!img.dataset.origine) img.dataset.origine = img.getAttribute('src') + '|' + (img.getAttribute('alt') || '');
      if (img.dataset.originePos === undefined) img.dataset.originePos = img.style.objectPosition || '';
      var p = ph[img.dataset.photo], o = img.dataset.origine.split('|');
      var src = p ? p.src : o[0];
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.style.objectPosition = p ? p.x + '% ' + p.y + '%' : img.dataset.originePos;
      img.setAttribute('alt', p && p.alt ? p.alt : (p && /^api\//.test(p.src) ? '' : o.slice(1).join('|')));
    });
    document.querySelectorAll('[data-texte]').forEach(function (el) {
      if (el.dataset.origineTexte === undefined) el.dataset.origineTexte = el.innerHTML;
      var t = tx[el.dataset.texte];
      if (typeof t !== 'string') { if (el.innerHTML !== el.dataset.origineTexte) el.innerHTML = el.dataset.origineTexte; return; }
      el.textContent = '';
      t.split('\n').forEach(function (ligne, i) { if (i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(ligne)); });
    });
  }

  function appliquer(c) {
    photosEtTextes(c);
    var k = c.carte || {}, total = 0;
    ['vege', 'viande'].forEach(function (nom) {
      var box = document.querySelector('[data-liste="' + nom + '"]'), l = k[nom];
      if (!box || !Array.isArray(l)) return;
      l.forEach(function (d) { if (d && d.nom && !d.masque) { box.appendChild(plat(d, nom)); total++; } });
    });
    Object.keys(existants).forEach(function (n) { existants[n].remove(); delete existants[n]; }); // retirées ou indisponibles
    var mot = NOMBRES[total] || String(total);
    if (total) document.querySelectorAll('[data-compte-nb]').forEach(function (n) { n.textContent = total + ' garnitures'; });
    document.querySelectorAll('[data-compte]').forEach(function (cpt, i) {
      if (!total) return;
      var h = cpt.closest('h2');
      if (i > 0) { cpt.remove(); return; } // un seul nombre, même si le titre a été découpé
      cpt.textContent = mot;
      if (h && h.hasAttribute('aria-label')) h.setAttribute('aria-label', h.getAttribute('aria-label').replace(/^\S+/, mot));
    });
    var a = document.getElementById('annonce');
    if (a) {
      var on = c.annonce && c.annonce.afficher && c.annonce.texte;
      a.hidden = !on; if (on) a.querySelector('span').textContent = c.annonce.texte;
    }
  }

  // Aperçu dans l'admin : le brouillon est envoyé par la page admin (même site seulement)
  if (/[?&]apercu=1/.test(location.search)) {
    addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'admin-apercu') return;
      window.__apercu = true;
      document.querySelectorAll('[data-liste] .dish').forEach(function (d) { existants[d.querySelector('b').textContent] = d; });
      appliquer(e.data.contenu);
    });
  }

  function lire(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  window.contenuPret = lire('api/contenu').catch(function () { return lire('contenu.json'); })
    .then(function (c) { if (!window.__apercu) appliquer(c); return c; })
    .catch(function () { return null; }); // pas de fichier : la carte écrite dans la page reste
})();
