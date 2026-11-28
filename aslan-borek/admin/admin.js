/* Admin d'un commerçant : le même fichier pour tous les sites, les différences sont dans admin/config.js.
   Fichier séparé pour que la page puisse interdire tout script intégré (CSP). */
(function () {
  /* ---------- Réglages ----------
     Fonctions serveur (Cloudflare) : /api/connexion (code par e-mail, connecté 30 jours, Face ID en bonus), /api/publier et /api/contenu.
     Sur l'ordinateur de test : wrangler pages dev (vrai moteur Cloudflare) ou node outils/admin-local.mjs. */
  var API = '/api/publier', AUTH = '/api/connexion';
  /* Mode démo : sur l'aperçu GitHub (pas de serveur), pour essayer l'admin sans rien publier.
     Le code est toujours 123456 et la « publication » reste dans ce navigateur. Jamais actif sur le vrai site. */
  var DEMO = /\.github\.io$/.test(location.hostname) || (/[?&]demo=1/.test(location.search) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  var CFG = window.ADMIN_CFG || {};
  var KEY = CFG.id + '-admin-brouillon', FACEID_KEY = CFG.id + '-faceid-ici', DEMO_KEY = CFG.id + '-admin-demo-publie';
  if (DEMO) {
    var bandeau = document.createElement('p');
    bandeau.className = 'demo';
    bandeau.textContent = 'Démo : essayez tout, rien n\'est publié pour de vrai. Code : 123456';
    document.body.insertBefore(bandeau, document.body.firstChild);
  }
  var SECTIONS = CFG.sections || [];
  var PRIX = CFG.prix !== false, SAISONS = !!CFG.saisons, ELEMENT = CFG.element || 'boisson';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var publie = null, b = null; // b = brouillon en cours
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var prixTxt = function (n, plus) { return (plus ? '+' : '') + Number(n || 0).toFixed(2).replace('.', ',') + ' €'; };
  var lirePrix = function (s) { var n = parseFloat(String(s).replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; };

  function toast(msg, err) {
    var t = $('#toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3500);
  }

  /* ---------- Chargement ---------- */
  function lire(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var ORIG = { photos: {}, textes: {} };
  function lireOriginaux() {
    return fetch('../', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (html) {
      var d = new DOMParser().parseFromString(html, 'text/html');
      d.querySelectorAll('img[data-photo]').forEach(function (im) {
        ORIG.photos[im.dataset.photo] = { src: (im.getAttribute('src') || '').split('?')[0], alt: im.getAttribute('alt') || '', w: +im.getAttribute('width') || 3, h: +im.getAttribute('height') || 4 };
      });
      d.querySelectorAll('[data-texte]').forEach(function (el) {
        var t = document.createElement('template'); t.innerHTML = el.innerHTML.replace(/<br\s*\/?>/gi, '\n');
        ORIG.textes[el.dataset.texte] = t.content.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
      });
    }).catch(function () {});
  }
  function charger() { return lireOriginaux().then(function () { return (DEMO ? demoLire() : lire('../api/contenu')); }).catch(function () { return lire('../contenu.json'); }).then(function (c) {
    publie = c;
    var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    b = saved && saved.base === JSON.stringify(c) ? saved.data : clone(c); // brouillon gardé s'il part de la version en ligne
    $('#app').hidden = false; $('#bottom').hidden = false; $('#logout').hidden = false;
    renderAll();
    if (saved && saved.base === JSON.stringify(c) && changes().length) toast('Vos modifications non publiées sont revenues.');
  }).catch(function () { $('#status').textContent = 'Erreur'; toast('Impossible de charger le contenu du site.', true); }); }

  // on n'affiche rien tant que la connexion n'est pas vérifiée par le serveur
  function demoLire() {
    return new Promise(function (ok, ko) { var c = null; try { c = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) {} if (c) ok(c); else ko(new Error('vide')); });
  }
  var faceIdConnu = false;
  if (DEMO) setTimeout(function () { askLogin(''); }, 0); else
  fetch(AUTH, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (d) {
      faceIdConnu = !!d.faceId;
      if (r.ok) charger(); else askLogin(r.status === 503 ? 'L\'admin n\'est pas encore configuré.' : '');
    });
  }).catch(function () { askLogin('Pas de connexion internet ?'); });

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ base: JSON.stringify(publie), data: b })); } catch (e) {}
    updateStatus(); sendPreview();
  }

  /* ---------- Carte ---------- */
  function renderCarte() {
    $('.seg').hidden = !SAISONS; $('#saison-hint').hidden = !SAISONS;
    $$('.seg button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.saison === b.saison ? 'true' : 'false'); });
    if (SAISONS) $('#saison-hint').textContent = CFG.saisons[b.saison === 'hiver' ? 'hiver' : 'normale'];
    var box = $('#sections'); box.textContent = '';
    var order = SECTIONS.slice().sort(function (x, y) { return off(x) - off(y); });
    order.forEach(function (s) {
      var card = document.createElement('section'); card.className = 'card' + (off(s) ? ' off' : '');
      var h = document.createElement('div'); h.className = 'card-h';
      var t = document.createElement('h2'); t.textContent = s.titre;
      var tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = off(s) ? 'Pas affiché en ce moment' : s.aide;
      h.append(t, tag); card.appendChild(h);
      var list = b.carte[s.id] = b.carte[s.id] || [];
      var old = (publie.carte[s.id] || []);
      list.forEach(function (d, i) {
        var row = document.createElement('button'); row.type = 'button';
        var was = old.filter(function (o) { return o.nom === d.nom; })[0];
        var changed = !was || (PRIX && was.prix !== d.prix) || (was.detail || '') !== (d.detail || '') || !!was.masque !== !!d.masque;
        row.className = 'row' + (d.masque ? ' masque' : '') + (changed ? ' changed' : '');
        var n = document.createElement('span'); n.className = 'n';
        var nb = document.createElement('b'); nb.textContent = d.nom || 'Sans nom';
        n.appendChild(nb);
        var sm = document.createElement('small');
        sm.textContent = d.masque ? 'Indisponible : caché sur le site' : (d.detail || (s.id === 'options' && d.en_hiver === false ? 'Pas avec la carte d\'hiver' : ''));
        if (sm.textContent) n.appendChild(sm);
        var ch = document.createElement('span'); ch.className = 'chev'; ch.setAttribute('aria-hidden', 'true'); ch.textContent = '›';
        if (PRIX) { var p = document.createElement('span'); p.className = 'p'; p.textContent = prixTxt(d.prix, s.plus); row.append(n, p, ch); }
        else row.append(n, ch);
        row.setAttribute('aria-label', 'Modifier ' + (d.nom || 'la ' + ELEMENT) + (PRIX ? ', ' + prixTxt(d.prix, s.plus) : ''));
        row.addEventListener('click', function () { openEdit(s, i); });
        card.appendChild(row);
      });
      var add = document.createElement('button'); add.type = 'button'; add.className = 'add';
      add.textContent = '+ Ajouter ' + (s.plus ? 'une option' : 'une ' + ELEMENT);
      add.addEventListener('click', function () { var n = { nom: '', detail: '' }; if (PRIX) n.prix = 0; if (s.plus) n.en_hiver = true; list.push(n); openEdit(s, list.length - 1, true); });
      card.appendChild(add);
      box.appendChild(card);
    });
  }
  function off(s) { return SAISONS && s.saison && s.saison !== 'toujours' && s.saison !== b.saison ? 1 : 0; }
  $$('.seg button').forEach(function (x) { x.addEventListener('click', function () { b.saison = x.dataset.saison; renderCarte(); save(); }); });

  /* fenêtre « Modifier » */
  var cur = null, dlg = $('#edit');
  function openEdit(s, i, isNew) {
    cur = { s: s, i: i, isNew: !!isNew };
    var d = b.carte[s.id][i];
    $('#edit-title').textContent = isNew ? (s.plus ? 'Nouvelle option' : 'Nouvelle ' + ELEMENT) : 'Modifier ' + d.nom;
    $('#e-prix-w').hidden = !PRIX;
    $('#e-nom').value = d.nom; $('#e-prix').value = Number(d.prix || 0).toFixed(2).replace('.', ',');
    $('#e-prix-l').textContent = s.plus ? 'Supplément (€)' : 'Prix (€)';
    $('#e-detail').value = d.detail || ''; $('#e-dispo').checked = !d.masque;
    $('#e-hiver-w').hidden = !s.plus; $('#e-hiver').checked = d.en_hiver !== false;
    $('#e-prix-err').textContent = ''; $('#e-prix').removeAttribute('aria-invalid');
    $('[data-move="-1"]', dlg).disabled = i === 0; $('[data-move="1"]', dlg).disabled = i === b.carte[s.id].length - 1;
    dlg.showModal();
    if (isNew) $('#e-nom').focus();
  }
  $$('[data-step]', dlg).forEach(function (x) { x.addEventListener('click', function () {
    var n = lirePrix($('#e-prix').value); if (!isFinite(n)) n = 0;
    n = Math.max(0, Math.round((n + parseFloat(x.dataset.step)) * 100) / 100);
    $('#e-prix').value = n.toFixed(2).replace('.', ',');
  }); });
  function applyEdit() {
    var d = b.carte[cur.s.id][cur.i], n = lirePrix($('#e-prix').value), nom = $('#e-nom').value.trim();
    if (!nom) { $('#e-nom').focus(); $('#e-nom').setAttribute('aria-invalid', 'true'); return false; }
    if (PRIX && (!isFinite(n) || n < 0 || n > 100)) { $('#e-prix-err').textContent = 'Entrez un prix, par exemple 4,50.'; $('#e-prix').setAttribute('aria-invalid', 'true'); $('#e-prix').focus(); return false; }
    d.nom = nom; if (PRIX) d.prix = n; d.detail = $('#e-detail').value.trim();
    if ($('#e-dispo').checked) delete d.masque; else d.masque = true;
    if (cur.s.plus) d.en_hiver = $('#e-hiver').checked;
    return true;
  }
  $('#edit-form').addEventListener('submit', function (e) { e.preventDefault(); if (applyEdit()) { dlg.close(); renderCarte(); save(); } });
  $$('[data-move]', dlg).forEach(function (x) { x.addEventListener('click', function () {
    if (!applyEdit()) return;
    var l = b.carte[cur.s.id], j = cur.i + Number(x.dataset.move); if (j < 0 || j >= l.length) return;
    l.splice(j, 0, l.splice(cur.i, 1)[0]); dlg.close(); renderCarte(); save(); openEdit(cur.s, j);
  }); });
  $('#e-del').addEventListener('click', function () {
    var d = b.carte[cur.s.id][cur.i];
    if (!cur.isNew && !confirm('Supprimer « ' + d.nom + ' » de la carte ?')) return;
    b.carte[cur.s.id].splice(cur.i, 1); cur.isNew = false; dlg.close(); renderCarte(); save();
  });
  // fermer une nouvelle boisson vide sans l'enregistrer
  dlg.addEventListener('close', function () {
    if (!cur) return; var l = b.carte[cur.s.id], d = l[cur.i];
    if (cur.isNew && d && !d.nom) { l.splice(cur.i, 1); renderCarte(); save(); }
    cur.isNew = false;
  });
  $$('[data-close]').forEach(function (x) { x.addEventListener('click', function () { x.closest('dialog').close(); }); });

  /* ---------- Annonce ---------- */
  function renderAnnonce() {
    b.annonce = b.annonce || { afficher: false, texte: '' };
    $('#an-on').checked = !!b.annonce.afficher; $('#an-txt').value = b.annonce.texte || ''; annoncePrev();
  }
  function annoncePrev() {
    var t = $('#an-txt').value, on = $('#an-on').checked && t.trim();
    $('#an-count').textContent = t.length + ' / 90';
    var p = $('#an-prev'); p.textContent = on ? t : 'Pas d\'annonce affichée'; p.className = on ? '' : 'vide';
  }
  $('#an-on').addEventListener('change', function () { b.annonce.afficher = this.checked; annoncePrev(); save(); });
  $('#an-txt').addEventListener('input', function () { b.annonce.texte = this.value; annoncePrev(); save(); });
  $$('#p-annonce .chips button').forEach(function (x) { x.addEventListener('click', function () {
    b.annonce.texte = x.textContent; b.annonce.afficher = true; renderAnnonce(); save();
  }); });

  /* ---------- Instagram et marchés ---------- */
  var IG = /^https:\/\/(www\.)?instagram\.com\/(p|reel)\/[\w-]+/;
  function renderLiens() {
    var box = $('#insta'); box.textContent = '';
    b.instagram = b.instagram || []; b.marches = b.marches || [];
    b.instagram.forEach(function (x, i) {
      var w = document.createElement('div'); w.className = 'item-edit';
      var f = field('Lien de la publication ' + (i + 1), x.lien || '', 'https://www.instagram.com/p/…', function (v, inp, err) {
        x.lien = v.trim(); var ok = !x.lien || IG.test(x.lien);
        err.textContent = ok ? '' : 'Collez un lien de publication Instagram (il commence par https://www.instagram.com/p/).';
        inp.setAttribute('aria-invalid', ok ? 'false' : 'true'); save();
      }, 'url');
      w.append(del(function () { b.instagram.splice(i, 1); renderLiens(); save(); }, 'Retirer la publication ' + (i + 1)), f);
      box.appendChild(w);
    });
    var mb = $('#marches'); mb.textContent = '';
    b.marches.forEach(function (m, i) {
      var w = document.createElement('div'); w.className = 'item-edit';
      w.append(del(function () { b.marches.splice(i, 1); renderLiens(); save(); }, 'Retirer ce marché'),
        field('Nom', m.nom || '', 'Ex. : Marché du Châtelain', function (v) { m.nom = v; save(); }),
        field('Quand', m.quand || '', 'Ex. : Mercredi 14 h – 20 h', function (v) { m.quand = v; save(); }),
        field('Adresse (pour la carte)', m.adresse || '', 'Ex. : Place du Châtelain, 1050 Ixelles', function (v) { m.adresse = v; save(); }));
      mb.appendChild(w);
    });
  }
  function field(label, val, ph, on, type) {
    var l = document.createElement('label'); l.className = 'field';
    var s = document.createElement('span'); s.textContent = label;
    var i = document.createElement('input'); i.value = val; i.placeholder = ph; if (type) { i.type = type; i.inputMode = 'url'; }
    var err = document.createElement('p'); err.className = 'err'; err.id = 'err' + Math.random().toString(36).slice(2); i.setAttribute('aria-describedby', err.id);
    i.addEventListener('input', function () { on(i.value, i, err); });
    l.append(s, i, err); return l;
  }
  function del(fn, label) { var x = document.createElement('button'); x.type = 'button'; x.className = 'del'; x.textContent = '✕'; x.setAttribute('aria-label', label); x.addEventListener('click', fn); return x; }
  $('#add-insta').addEventListener('click', function () { b.instagram.push({ lien: '' }); renderLiens(); save(); var l = $$('#insta input'); l[l.length - 1].focus(); });
  $('#add-marche').addEventListener('click', function () { b.marches.push({ nom: '', quand: '', adresse: '' }); renderLiens(); save(); var l = $$('#marches .item-edit'); $('input', l[l.length - 1]).focus(); });

  /* ---------- Photos ---------- */
  var urlPhoto = function (src) { return /^data:/.test(src) ? src : '../' + src; };
  function photoDe(id) { var p = (b.photos || {})[id], o = ORIG.photos[id] || {}; return p ? p : { src: o.src, x: 50, y: 50 }; }
  function renderPhotos() {
    b.photos = b.photos || {}; b.bibliotheque = b.bibliotheque || [];
    var g = $('#ph-grid'); g.textContent = '';
    Object.keys(CFG.photos || {}).forEach(function (id) {
      if (!ORIG.photos[id]) return;
      var p = photoDe(id), was = (publie.photos || {})[id];
      var btn = document.createElement('button'); btn.type = 'button';
      btn.className = 'ph-card' + (JSON.stringify(was || null) !== JSON.stringify(b.photos[id] || null) ? ' changed' : '');
      var im = document.createElement('img'); im.src = urlPhoto(p.src); im.alt = ''; im.style.objectPosition = p.x + '% ' + p.y + '%'; im.loading = 'lazy';
      var t = document.createElement('b'); t.textContent = CFG.photos[id];
      var sm = document.createElement('small'); sm.textContent = b.photos[id] ? 'Changée' : 'Photo d\'origine';
      btn.append(im, t, sm); btn.setAttribute('aria-label', 'Changer la photo : ' + CFG.photos[id]);
      btn.addEventListener('click', function () { ouvrirPhoto(id); });
      g.appendChild(btn);
    });
  }
  var ph = null, dlgPh = $('#photo');
  function ouvrirPhoto(id) {
    var p = photoDe(id), o = ORIG.photos[id];
    ph = { id: id, src: p.src, x: p.x, y: p.y };
    $('#photo-title').textContent = CFG.photos[id];
    $('#cadre').style.aspectRatio = o.w + ' / ' + o.h;
    $('#ph-alt').value = (b.photos[id] && b.photos[id].alt) || (b.photos[id] && /^(api|data)/.test(b.photos[id].src) ? '' : o.alt);
    $('#ph-err').textContent = ''; $('#ph-biblio').hidden = true;
    cadre(); dlgPh.showModal();
  }
  function cadre() {
    $('#cadre-img').src = urlPhoto(ph.src); $('#cadre-img').style.objectPosition = ph.x + '% ' + ph.y + '%';
    $('#cadre-point').style.left = ph.x + '%'; $('#cadre-point').style.top = ph.y + '%';
  }
  (function () { // toucher ou glisser sur la photo : le point important reste visible
    var c = $('#cadre'), actif = false;
    function pos(e) { var r = c.getBoundingClientRect(); ph.x = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100))); ph.y = Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100))); cadre(); }
    c.addEventListener('pointerdown', function (e) { actif = true; c.setPointerCapture(e.pointerId); pos(e); });
    c.addEventListener('pointermove', function (e) { if (actif) pos(e); });
    c.addEventListener('pointerup', function () { actif = false; });
  })();
  function compresser(fichier, max) {
    return new Promise(function (ok, ko) {
      var u = URL.createObjectURL(fichier), im = new Image();
      im.onload = function () {
        var r = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * r); c.height = Math.round(im.naturalHeight * r);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (bl) {
          if (bl && bl.type === 'image/webp') ok(bl);
          else c.toBlob(function (j) { j ? ok(j) : ko(new Error('La photo n\'a pas pu être préparée.')); }, 'image/jpeg', 0.85);
        }, 'image/webp', 0.82);
      };
      im.onerror = function () { URL.revokeObjectURL(u); ko(new Error('Ce fichier n\'est pas une photo.')); };
      im.src = u;
    });
  }
  $('#ph-fichier').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f) return;
    var lab = $('#ph-fichier').parentNode, err = $('#ph-err'); err.textContent = ''; lab.classList.add('occupe'); lab.lastChild.textContent = ' Envoi de la photo…';
    compresser(f, DEMO ? 900 : 1600).then(function (bl) {
      if (DEMO) return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok({ src: fr.result }); }; fr.readAsDataURL(bl); });
      return fetch('/api/photo', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': bl.type }, body: bl })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) {
          if (r.status === 401) { dlgPh.close(); askLogin('Session terminée : reconnectez-vous.'); throw new Error(''); }
          if (!r.ok) throw new Error(d.erreur || 'La photo n\'a pas pu être envoyée.'); return d; }); });
    }).then(function (d) {
      ph.src = d.src; ph.x = 50; ph.y = 50; $('#ph-alt').value = '';
      if (!DEMO && b.bibliotheque.indexOf(d.src) < 0) b.bibliotheque.unshift(d.src);
      cadre();
    }).catch(function (e) { if (e.message) err.textContent = e.message; })
      .then(function () { lab.classList.remove('occupe'); lab.lastChild.textContent = ' Prendre ou choisir une photo'; });
  });
  $('#ph-biblio-btn').addEventListener('click', function () {
    var box = $('#ph-biblio'); box.hidden = !box.hidden; if (box.hidden) return; box.textContent = '';
    var vus = {}, liste = [];
    Object.keys(ORIG.photos).forEach(function (k) { var s2 = ORIG.photos[k].src; if (!vus[s2]) { vus[s2] = 1; liste.push(s2); } });
    (b.bibliotheque || []).forEach(function (s2) { if (!vus[s2]) { vus[s2] = 1; liste.push(s2); } });
    liste.forEach(function (s2) {
      var bt = document.createElement('button'); bt.type = 'button'; bt.setAttribute('aria-pressed', s2 === ph.src ? 'true' : 'false'); bt.setAttribute('aria-label', 'Choisir cette photo');
      var im = document.createElement('img'); im.src = urlPhoto(s2); im.alt = ''; im.loading = 'lazy'; bt.appendChild(im);
      bt.addEventListener('click', function () { ph.src = s2; ph.x = 50; ph.y = 50; cadre(); box.hidden = true; });
      box.appendChild(bt);
    });
  });
  $('#ph-origine').addEventListener('click', function () { var o = ORIG.photos[ph.id]; ph.src = o.src; ph.x = 50; ph.y = 50; $('#ph-alt').value = o.alt; cadre(); });
  $('#ph-ok').addEventListener('click', function () {
    var o = ORIG.photos[ph.id], alt = $('#ph-alt').value.trim();
    if (ph.src === o.src && ph.x === 50 && ph.y === 50 && (!alt || alt === o.alt)) delete b.photos[ph.id];
    else { b.photos[ph.id] = { src: ph.src, x: ph.x, y: ph.y }; if (alt && alt !== o.alt) b.photos[ph.id].alt = alt; }
    dlgPh.close(); renderPhotos(); save();
  });

  /* ---------- Textes ---------- */
  function renderTextes() {
    b.textes = b.textes || {};
    var box = $('#tx-liste'); box.textContent = '';
    Object.keys(CFG.textes || {}).forEach(function (id) {
      if (!(id in ORIG.textes)) return;
      var spec = CFG.textes[id], orig = ORIG.textes[id];
      var w = document.createElement('div'); w.className = 'tx-item' + (b.textes[id] !== undefined ? ' changed' : '');
      var l = document.createElement('label'); l.className = 'field';
      var sp = document.createElement('span'); sp.textContent = spec.label;
      var ta = document.createElement('textarea'); ta.value = b.textes[id] !== undefined ? b.textes[id] : orig; ta.maxLength = spec.max; ta.rows = spec.max > 90 ? 4 : 2;
      l.append(sp, ta);
      var bas = document.createElement('div'); bas.className = 'bas';
      var cpt = document.createElement('span'); cpt.textContent = ta.value.length + ' / ' + spec.max;
      var re = document.createElement('button'); re.type = 'button'; re.textContent = 'Texte d\'origine'; re.hidden = b.textes[id] === undefined;
      bas.append(cpt, re); w.append(l, bas); box.appendChild(w);
      ta.addEventListener('input', function () {
        var v = ta.value.replace(/\r/g, '');
        if (!v.trim() || v.trim() === orig) delete b.textes[id]; else b.textes[id] = v;
        cpt.textContent = ta.value.length + ' / ' + spec.max; re.hidden = b.textes[id] === undefined;
        w.classList.toggle('changed', b.textes[id] !== undefined); save();
      });
      re.addEventListener('click', function () { delete b.textes[id]; ta.value = orig; re.hidden = true; w.classList.remove('changed'); cpt.textContent = orig.length + ' / ' + spec.max; save(); });
    });
  }

  /* ---------- Aperçu en direct ---------- */
  var frame = $('#preview'), frameReady = false;
  function sendPreview() { if (frameReady) frame.contentWindow.postMessage({ type: 'admin-apercu', contenu: propre() }, location.origin); }
  frame.addEventListener('load', function () { frameReady = frame.src.indexOf('apercu') > -1; setTimeout(sendPreview, 400); });
  $$('.prev-jump button').forEach(function (x) { x.addEventListener('click', function () {
    var d = frame.contentDocument; if (!d) return;
    var w = frame.contentWindow, el = x.dataset.go === 'carte' ? (d.querySelector(CFG.carteSelecteur || '#carte') || d.getElementById('carte')) : d.getElementById(x.dataset.go);
    // on fait défiler seulement l'aperçu, pas la page admin
    w.scrollTo(0, x.dataset.go === 'top' || !el ? 0 : el.getBoundingClientRect().top + w.pageYOffset - 80);
  }); });

  /* ---------- Onglets ---------- */
  $$('.tabs [role=tab]').forEach(function (t) { t.addEventListener('click', function () {
    $$('.tabs [role=tab]').forEach(function (o) { o.setAttribute('aria-selected', o === t ? 'true' : 'false'); $('#' + o.getAttribute('aria-controls')).hidden = o !== t; });
    scrollTo(0, 0);
    if (t.id === 't-apercu' && frame.src === 'about:blank') frame.src = '../?apercu=1';
    else if (t.id === 't-apercu') sendPreview();
  }); });

  /* ---------- Modifications et publication ---------- */
  function propre() { // contenu à publier : sans lignes vides
    var c = clone(b);
    Object.keys(c.carte).forEach(function (k) { c.carte[k] = c.carte[k].filter(function (d) { return d.nom; }); });
    c.instagram = (c.instagram || []).filter(function (x) { return x.lien && IG.test(x.lien); });
    c.marches = (c.marches || []).filter(function (m) { return m.nom; });
    c.textes = c.textes || {}; Object.keys(c.textes).forEach(function (k) { c.textes[k] = c.textes[k].trim(); if (!c.textes[k]) delete c.textes[k]; });
    c.photos = c.photos || {}; c.bibliotheque = c.bibliotheque || [];
    return c;
  }
  function changes() {
    var a = publie, c = propre(), out = [];
    if (SAISONS && a.saison !== c.saison) out.push(['Carte affichée', a.saison === 'hiver' ? 'Hiver' : 'Normale', c.saison === 'hiver' ? 'Hiver' : 'Normale']);
    SECTIONS.forEach(function (s) {
      var o = a.carte[s.id] || [], n = c.carte[s.id] || [];
      n.forEach(function (d) {
        var w = o.filter(function (x) { return x.nom === d.nom; })[0];
        if (!w) out.push(['Ajouté dans ' + s.titre, null, d.nom + (PRIX ? ' · ' + prixTxt(d.prix, s.plus) : '')]);
        else {
          if (PRIX && w.prix !== d.prix) out.push([d.nom, prixTxt(w.prix, s.plus), prixTxt(d.prix, s.plus)]);
          if ((w.detail || '') !== (d.detail || '')) out.push([d.nom + ' (détail)', w.detail || 'vide', d.detail || 'vide']);
          if (!!w.masque !== !!d.masque) out.push([d.nom, null, d.masque ? 'indisponible' : 'de nouveau disponible']);
          if (s.plus && (w.en_hiver !== false) !== (d.en_hiver !== false)) out.push([d.nom, null, d.en_hiver === false ? 'plus avec la carte d\'hiver' : 'aussi avec la carte d\'hiver']);
        }
      });
      o.forEach(function (d) { if (!n.some(function (x) { return x.nom === d.nom; })) out.push(['Retiré de ' + s.titre, null, d.nom]); });
      var on = o.map(function (d) { return d.nom; }).filter(function (x) { return n.some(function (y) { return y.nom === x; }); }).join('|');
      var nn = n.map(function (d) { return d.nom; }).filter(function (x) { return o.some(function (y) { return y.nom === x; }); }).join('|');
      if (on !== nn) out.push([s.titre, null, 'nouvel ordre']);
    });
    var ao = a.annonce || {}, an = c.annonce || {};
    var vo = ao.afficher && ao.texte ? ao.texte : '', vn = an.afficher && an.texte ? an.texte : '';
    if (vo !== vn) out.push(['Annonce', vo || 'aucune', vn || 'aucune']);
    Object.keys(CFG.photos || {}).forEach(function (id) {
      if (JSON.stringify((a.photos || {})[id] || null) !== JSON.stringify(c.photos[id] || null)) out.push(['Photo « ' + CFG.photos[id] + ' »', null, c.photos[id] ? 'changée' : 'photo d\'origine']);
    });
    var court = function (t) { t = String(t || '').replace(/\n/g, ' '); return t.length > 40 ? t.slice(0, 40) + '…' : t; };
    Object.keys(CFG.textes || {}).forEach(function (id) {
      var av = (a.textes || {})[id], ap = c.textes[id];
      if (av !== ap) out.push(['Texte « ' + CFG.textes[id].label + ' »', court(av !== undefined ? av : ORIG.textes[id]), court(ap !== undefined ? ap : ORIG.textes[id])]);
    });
    if (JSON.stringify(a.instagram || []) !== JSON.stringify(c.instagram)) out.push(['Instagram', null, c.instagram.length + ' publication(s)']);
    if (JSON.stringify(a.marches || []) !== JSON.stringify(c.marches)) out.push(['Marchés', null, c.marches.length ? c.marches.map(function (m) { return m.nom; }).join(', ') : 'aucun']);
    return out;
  }
  function updateStatus() {
    var n = changes().length, s = $('#status');
    s.textContent = n ? n + ' modif' + (n > 1 ? 's' : '') + ' à publier' : 'Tout est en ligne ✓';
    s.className = 'status ' + (n ? 'todo' : 'ok');
    $('#pub').hidden = !n; $('#go').textContent = 'Publier (' + n + ')';
  }
  function renderAll() { renderCarte(); renderAnnonce(); renderPhotos(); renderTextes(); renderLiens(); updateStatus(); }

  $('#undo').addEventListener('click', function () {
    if (!confirm('Annuler toutes les modifications non publiées ?')) return;
    b = clone(publie); try { localStorage.removeItem(KEY); } catch (e) {} renderAll(); sendPreview(); toast('Modifications annulées.');
  });
  $('#go').addEventListener('click', function () {
    var ul = $('#diff'); ul.textContent = '';
    changes().forEach(function (c) {
      var li = document.createElement('li'); var t = document.createElement('b'); t.textContent = c[0] + ' : '; li.appendChild(t);
      if (c[1] !== null) { var o = document.createElement('span'); o.className = 'old'; o.textContent = c[1]; li.append(o, document.createTextNode(' → ')); }
      li.appendChild(document.createTextNode(c[2])); ul.appendChild(li);
    });
    $('#check').showModal();
  });

  $('#publish').addEventListener('click', function () {
    var btn = this; btn.disabled = true; btn.textContent = 'Publication…';
    if (DEMO) {
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(propre())); } catch (e) {}
      setTimeout(function () {
        publie = propre(); b = clone(publie); try { localStorage.removeItem(KEY); } catch (e) {}
        $('#check').close(); renderAll(); toast('Démo : « publié » dans ce téléphone seulement. Le vrai site ne change pas.');
        btn.disabled = false; btn.textContent = 'Publier maintenant';
      }, 600);
      return;
    }
    fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contenu: propre() }) })
      .then(function (r) {
        if (r.status === 401) { $('#check').close(); askLogin('Session terminée : reconnectez-vous. Vos modifications sont gardées.'); throw new Error('auth'); }
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (d) { throw new Error(d.erreur || 'erreur'); });
        return r.json();
      })
      .then(function () {
        publie = propre(); b = clone(publie); try { localStorage.removeItem(KEY); } catch (e) {}
        $('#check').close(); renderAll(); toast('Publié ! C\'est déjà en ligne.');
      })
      .catch(function (e) { if (e.message !== 'auth') $('#check').close(); if (e.message !== 'auth') toast((/refusé/.test(e.message) ? e.message + '. ' : 'La publication n\'a pas marché. ') + 'Vos modifications sont gardées.', true); })
      .then(function () { btn.disabled = false; btn.textContent = 'Publier maintenant'; });
  });

  /* ---------- Connexion : code reçu par e-mail (connecté 30 jours), et en bonus Face ID ---------- */
  var WA = window.SimpleWebAuthnBrowser, faceIdPossible = !DEMO && !!(WA && WA.browserSupportsWebAuthn && WA.browserSupportsWebAuthn());
  var EMAIL_KEY = CFG.id + '-admin-email';
  function etape(id) { ['l-faceid', 'l-email', 'l-code'].forEach(function (x) { $('#' + x).hidden = x !== id; }); }
  function erreur(msg) { $('#login-err').textContent = msg || ''; }
  function post(data) {
    if (DEMO) return new Promise(function (ok) { setTimeout(function () {
      if (data.action === 'verifier') ok(data.code === '123456' ? { _ok: true } : { _ok: false, erreur: 'Code incorrect. (Démo : le code est 123456)' });
      else ok({ _ok: true });
    }, 500); });
    return fetch(AUTH, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._ok = r.ok; return d; }); });
  }
  function occupe(btn, txt) { btn.disabled = !!txt; if (txt) { btn.dataset.t = btn.textContent; btn.textContent = txt; } else if (btn.dataset.t) btn.textContent = btn.dataset.t; }
  function askLogin(msg) {
    $('#login').hidden = false; $('#app').hidden = true; $('#bottom').hidden = true; $('#logout').hidden = true;
    erreur(msg); $('#status').textContent = 'Connexion'; $('#status').className = 'status';
    var mail = ''; try { mail = localStorage.getItem(EMAIL_KEY) || ''; } catch (e) {}
    $('#email').value = mail;
    if (faceIdConnu && faceIdPossible) { etape('l-faceid'); $('#b-faceid').focus(); } else { etape('l-email'); $('#email').focus(); }
  }
  function entrer(proposerFaceId) {
    $('#login').hidden = true; erreur(''); $('#logout').hidden = false;
    var suite = function () {
      if (proposerFaceId && faceIdPossible) { var vu = ''; try { vu = localStorage.getItem(FACEID_KEY); } catch (e) {} if (!vu) $('#propose').showModal(); }
    };
    if (publie) { $('#app').hidden = false; $('#bottom').hidden = false; updateStatus(); toast('Connecté pour 30 jours sur ce téléphone.'); suite(); }
    else charger().then(function () { toast('Connecté pour 30 jours sur ce téléphone.'); suite(); });
  }
  // Face ID
  $('#b-faceid').addEventListener('click', function () {
    var btn = this; occupe(btn, 'Face ID…'); erreur('');
    post({ action: 'faceid-defi' }).then(function (d) {
      if (!d._ok) throw new Error(d.erreur || 'Réessayez.');
      return WA.startAuthentication({ optionsJSON: d.options }).then(function (rep) { return post({ action: 'faceid-verifier', id: d.id, reponse: rep }); });
    }).then(function (d) { if (!d._ok) throw new Error(d.erreur || 'Face ID refusé.'); entrer(false); })
      .catch(function (e) { erreur(e && e.name === 'NotAllowedError' ? 'Face ID annulé. Réessayez ou recevez un code par e-mail.' : e.message); })
      .then(function () { occupe(btn); });
  });
  $('#b-vers-email').addEventListener('click', function () { erreur(''); etape('l-email'); $('#email').focus(); });
  // 1. e-mail → code
  function demanderCode(btn) {
    var email = $('#email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { erreur('Entrez une adresse e-mail valide.'); $('#email').focus(); return; }
    occupe(btn, 'Envoi…'); erreur('');
    post({ action: 'code', email: email }).then(function (d) {
      if (!d._ok) throw new Error(d.erreur || 'Réessayez.');
      try { localStorage.setItem(EMAIL_KEY, email); } catch (e) {}
      $('#code-pour').textContent = DEMO ? 'Démo : aucun e-mail n\'est envoyé. Tapez 123456.' : 'Code envoyé à ' + email + '. Regardez vos e-mails (et les indésirables).';
      $('#code').value = ''; etape('l-code'); $('#code').focus();
    }).catch(function (e) { erreur(e.message || 'Pas de connexion internet ?'); }).then(function () { occupe(btn); });
  }
  $('#l-email').addEventListener('submit', function (e) { e.preventDefault(); demanderCode($('#l-email .btn')); });
  $('#b-renvoyer').addEventListener('click', function () { demanderCode(this); });
  $('#b-autre').addEventListener('click', function () { erreur(''); etape('l-email'); $('#email').select(); });
  // 2. code → entrer
  $('#l-code').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('#l-code .btn'), code = $('#code').value.replace(/\D/g, '');
    if (code.length !== 6) { erreur('Le code a 6 chiffres.'); $('#code').focus(); return; }
    occupe(btn, 'Vérification…'); erreur('');
    post({ action: 'verifier', email: $('#email').value.trim(), code: code }).then(function (d) {
      if (!d._ok) { erreur(d.erreur || 'Code incorrect.'); $('#code').value = ''; $('#code').focus(); return; }
      faceIdConnu = !!d.faceId; entrer(true);
    }).catch(function () { erreur('Pas de connexion internet ?'); }).then(function () { occupe(btn); });
  });
  $('#code').addEventListener('input', function () { if (this.value.replace(/\D/g, '').length === 6) $('#l-code').requestSubmit(); });
  // proposer Face ID après le code
  $('#b-activer').addEventListener('click', function () {
    var btn = this; occupe(btn, 'Activation…');
    post({ action: 'faceid-options' }).then(function (o) {
      if (!o._ok) throw new Error(o.erreur);
      delete o._ok;
      return WA.startRegistration({ optionsJSON: o });
    }).then(function (rep) { return post({ action: 'faceid-activer', reponse: rep, appareil: /iPhone/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Ordinateur' }); })
      .then(function (d) {
        if (!d._ok) throw new Error(d.erreur);
        try { localStorage.setItem(FACEID_KEY, '1'); } catch (e) {}
        faceIdConnu = true; $('#propose').close(); toast('Face ID activé. La prochaine fois, un seul geste.');
      })
      .catch(function (e) { $('#propose').close(); toast(e && e.name === 'NotAllowedError' ? 'Face ID pas activé. Vous pourrez réessayer à la prochaine connexion.' : 'Face ID n\'a pas pu être activé.', true); })
      .then(function () { occupe(btn); });
  });
  $('#b-plus-tard').addEventListener('click', function () { try { localStorage.setItem(FACEID_KEY, 'plus-tard'); } catch (e) {} });
  $('#logout').addEventListener('click', function () {
    if (DEMO) { location.reload(); return; }
    fetch(AUTH, { method: 'DELETE', credentials: 'same-origin' }).then(function () { location.reload(); });
  });
})();
