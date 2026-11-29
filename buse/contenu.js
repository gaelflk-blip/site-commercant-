/* Contenu modifiable par Büse depuis l'admin (buse/admin/) : enregistré dans Cloudflare (api/contenu), contenu.json au départ.
   La page contient déjà une copie de la carte (affichée si ce fichier ne charge pas) ;
   ce script la remplace par la version à jour : saison, carte, prix, annonce, marchés, Instagram. */
(function () {
  function prix(n, plus) {
    var t = Number(n).toFixed(2).replace('.', ',') + ' €';
    return plus ? '+' + t : t;
  }
  function item(d, plus, cls) {
    var p = document.createElement('p'); p.className = 'item' + (cls ? ' ' + cls : '');
    var s = document.createElement('span'); s.textContent = d.nom;
    var e = document.createElement('em'); e.textContent = prix(d.prix, plus);
    p.append(s, document.createElement('i'), e);
    if (d.detail) { var sm = document.createElement('small'); sm.textContent = d.detail; p.appendChild(sm); }
    return p;
  }
  function remplir(nom, liste, plus) {
    var box = document.querySelector('[data-liste="' + nom + '"]');
    if (!box || !Array.isArray(liste)) return;
    box.querySelectorAll('.item').forEach(function (p) { p.remove(); });
    liste.forEach(function (d) {
      if (!d || !d.nom || d.masque) return; // masque : boisson indisponible
      box.appendChild(item(d, plus, nom === 'options' && d.en_hiver === false ? 'ete' : ''));
    });
    box.hidden = !liste.length && nom !== 'coffee';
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
    var root = document.documentElement;
    if (c.saison === 'hiver') root.setAttribute('data-saison', 'hiver'); else root.removeAttribute('data-saison');

    var k = c.carte || {};
    remplir('coffee', k.coffee); remplir('sans_cafe', k.sans_cafe); remplir('specials', k.specials);
    remplir('hiver', k.hiver); remplir('options', k.options, true);
    if (window.roueMaj) window.roueMaj(c); // la roue des boissons suit les prix et la disponibilité

    // annonce du moment (ex. « Fermé ce week-end »)
    var a = document.getElementById('annonce');
    if (a) {
      var on = c.annonce && c.annonce.afficher && c.annonce.texte;
      a.hidden = !on; if (on) a.textContent = c.annonce.texte;
    }

    // données pour Google : la carte affichée
    var ld = document.querySelector('script[type="application/ld+json"]');
    if (ld) {
      try {
        var j = JSON.parse(ld.textContent);
        var sec = function (name, l, plus) {
          return { '@type': 'MenuSection', name: name, hasMenuItem: (l || []).filter(function (d) { return d && d.nom && !d.masque; }).map(function (d) {
            var m = { '@type': 'MenuItem', name: d.nom, offers: { '@type': 'Offer', price: Number(d.prix).toFixed(2), priceCurrency: 'EUR' } };
            if (d.detail) m.description = d.detail; return m;
          }) };
        };
        var hiver = c.saison === 'hiver';
        var opts = (k.options || []).filter(function (d) { return !hiver || d.en_hiver !== false; });
        var sections = [sec('Coffee', k.coffee)].concat(hiver ? [sec('Winter drinks', k.hiver)] : [sec('No beans', k.sans_cafe), sec('Specials', k.specials)], [sec('Options', opts)]);
        var all = [].concat(k.coffee || [], hiver ? (k.hiver || []) : [].concat(k.sans_cafe || [], k.specials || [])).map(function (d) { return Number(d.prix); }).filter(isFinite);
        (j['@graph'] || []).forEach(function (g) {
          if (g.hasMenu) g.hasMenu.hasMenuSection = sections;
          if (g.priceRange && all.length) g.priceRange = prix(Math.min.apply(0, all)) + ' – ' + prix(Math.max.apply(0, all));
        });
        ld.textContent = JSON.stringify(j);
      } catch (e) {}
    }
  }

  // Aperçu dans l'admin : le brouillon est envoyé par la page admin (même site seulement)
  if (/[?&]apercu=1/.test(location.search)) {
    addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'admin-apercu') return;
      window.__apercu = true; appliquer(e.data.contenu);
    });
  }

  // « no-cache » : le navigateur revérifie le fichier, une modification se voit tout de suite
  // la carte publiée depuis l'admin (Cloudflare), sinon le fichier contenu.json (aperçu GitHub, ou rien publié encore)
  function lire(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  window.busePret = lire('api/contenu').catch(function () { return lire('contenu.json'); })
    .then(function (c) { if (!window.__apercu) appliquer(c); return c; }) // l'aperçu de l'admin a la priorité
    .catch(function () { return null; }); // pas de fichier : la carte écrite dans la page reste
})();
