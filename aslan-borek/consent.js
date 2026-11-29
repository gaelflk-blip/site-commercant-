/* Contenus externes (Instagram, Google Maps) et consentement aux cookies.
   Rien n'est chargé chez Instagram ou Google tant que le visiteur n'a pas accepté (RGPD).
   Le choix est gardé dans le navigateur (localStorage, pas un cookie) et modifiable via « Gérer les cookies ». */
(function () {
  /* Les publications Instagram et les marchés se remplissent dans l'admin (contenu.json, lu par contenu.js). */
  (window.contenuPret || Promise.resolve(null)).then(function (c) {
  c = c || {};
  var INSTAGRAM_POSTS = (c.instagram || []).map(function (x) { return x && (x.lien || x); }).filter(function (u) { return typeof u === 'string' && /^https:\/\/(www\.)?instagram\.com\//.test(u); });
  var MARCHES = (c.marches || []).filter(function (m) { return m && m.nom; });

  var KEY = 'aslan-consent';
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var hasEmbeds = INSTAGRAM_POSTS.length || MARCHES.length;

  /* Instagram : section construite seulement s'il y a des publications */
  var insta = document.getElementById('instagram');
  if (insta && INSTAGRAM_POSTS.length) {
    insta.hidden = false;
    var grid = insta.querySelector('.insta-grid');
    INSTAGRAM_POSTS.forEach(function (url) {
      var bq = document.createElement('blockquote');
      bq.className = 'instagram-media'; bq.setAttribute('data-instgrm-permalink', url); bq.setAttribute('data-instgrm-version', '14');
      var lk = document.createElement('a'); lk.href = url; lk.textContent = 'Voir cette publication sur Instagram'; bq.appendChild(lk);
      grid.appendChild(bq);
    });
  }

  /* Marchés : liste toujours visible, carte Google seulement après accord */
  var box = document.getElementById('marches');
  if (box && MARCHES.length) {
    box.hidden = false;
    var ul = box.querySelector('ul');
    MARCHES.forEach(function (m, i) {
      var li = document.createElement('li');
      var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'carreau map-btn'; bt.dataset.i = i; bt.setAttribute('aria-pressed', 'false');
      var mm = /^(place\s+(?:des\s+|du\s+|de\s+la\s+|de\s+l'|d')?)(.+)$/i.exec(m.nom);
      var haut = document.createElement('span');
      if (mm) { var pl = document.createElement('span'); pl.className = 'c-place'; pl.textContent = mm[1].trim(); haut.appendChild(pl); }
      var nom = document.createElement('span'); nom.className = 'c-nom'; nom.textContent = mm ? mm[2] : m.nom; haut.appendChild(nom);
      var bas = document.createElement('span');
      if (m.quand) { var h = document.createElement('span'); h.className = 'c-heure'; h.textContent = m.quand; bas.appendChild(h); }
      var cp = /\b(\d{4}\s+[^,]+)$/.exec(m.adresse || '');
      if (cp) { var co = document.createElement('span'); co.className = 'c-commune'; co.textContent = cp[1]; bas.appendChild(co); }
      var vo = document.createElement('span'); vo.className = 'c-voir'; vo.textContent = 'Voir sur la carte'; bas.appendChild(vo);
      bt.append(haut, bas);
      li.appendChild(bt);
      ul.appendChild(li);
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.map-btn'); if (!b) return;
      if (get() !== 'yes') { openBanner(); return; }
      showMap(+b.dataset.i, true);
    });
  }
  function showMap(i, voir) {
    var frame = box.querySelector('.map-frame');
    frame.hidden = false;
    frame.textContent = '';
    box.querySelectorAll('.map-btn').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.i === i)); });
    var f = document.createElement('iframe'); f.title = 'Carte : ' + MARCHES[i].nom; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.google.com/maps?q=' + encodeURIComponent(MARCHES[i].adresse || MARCHES[i].nom) + '&output=embed'; frame.appendChild(f);
    if (voir) frame.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }

  function loadEmbeds() {
    if (INSTAGRAM_POSTS.length && !document.getElementById('ig-embed')) {
      var s = document.createElement('script'); s.id = 'ig-embed'; s.async = true; s.src = 'https://www.instagram.com/embed.js';
      document.body.appendChild(s);
      insta.querySelector('.insta-consent').hidden = true;
    }
    if (MARCHES.length) showMap(0);
  }

  /* Bannière */
  var banner = document.getElementById('cookie-banner');
  function openBanner() { banner.hidden = false; banner.querySelector('button').focus(); }
  function choose(v) {
    set(v); banner.hidden = true;
    if (v === 'yes') loadEmbeds(); else location.reload(); // refus après acceptation : on recharge sans les contenus externes
  }
  banner.querySelector('[data-choice="yes"]').addEventListener('click', function () { choose('yes'); });
  banner.querySelector('[data-choice="no"]').addEventListener('click', function () { var was = get(); set('no'); banner.hidden = true; if (was === 'yes') location.reload(); });
  document.querySelectorAll('[data-open-cookies]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); openBanner(); });
  });
  document.querySelectorAll('[data-accept-cookies]').forEach(function (a) {
    a.addEventListener('click', function () { choose('yes'); });
  });

  if (!hasEmbeds) return;           // aucun contenu externe configuré : pas de bannière
  if (get() === 'yes') loadEmbeds();
  else if (get() === null) openBanner();
  });
})();
