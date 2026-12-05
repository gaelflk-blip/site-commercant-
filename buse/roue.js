/* La roue des boissons signature.
   Les prix et la disponibilité viennent de la carte (contenu.json / admin) : si Büse change un prix
   ou masque une boisson, la roue suit. La description vient du champ « détail » de la carte s'il est rempli,
   sinon du texte ci-dessous (validé par Büse le 5 décembre 2026). */
(function () {
  var ROUE = {
    hiver: [
      { nom: 'Ube coco latte', mot: 'Ube', tags: ['Winter', 'Sans café'], desc: 'Patate douce violette, ube, vanille Bourbon de Madagascar et lait de coco.', fond: '#B79BDB', manchon: '#7B55B0' },
      { nom: 'Matcha coco vanille', mot: 'Matcha', tags: ['Winter', 'Sans café'], desc: 'Matcha, coco et vanille. Le vert du thé, adouci par la coco et la vanille.', fond: '#9DBA6A', manchon: '#4F6E2A' },
      { nom: 'Honey tahini latte', mot: 'Tahini', tags: ['Special', 'Espresso'], desc: 'Espresso, lait, tahini, miel, cannelle. Le special maison de Büse.', fond: '#E6B04A', manchon: '#9A6A0E' },
      { nom: 'Bonbon latte', mot: 'Bonbon', tags: ['Special', 'Espresso'], desc: 'Espresso et lait concentré sucré. Le café qui se boit comme un bonbon.', fond: '#F2A7C3', manchon: '#D14E86' },
      { nom: 'Salted caramel latte', mot: 'Caramel', tags: ['Winter', 'Espresso'], desc: "Espresso, lait et caramel salé. Le sucré-salé de l'hiver.", fond: '#D9955A', manchon: '#8A4B24' },
      { nom: 'Peanut latte', mot: 'Peanut', tags: ['Winter', 'Espresso'], desc: 'Espresso, lait et cacahuète. Pour les fans de beurre de cacahuète.', fond: '#C9A27E', manchon: '#6B4426' }
    ],
    ete: [
      { nom: 'Matcha latte', mot: 'Matcha', tags: ['No beans'], desc: 'Chaud ou glacé.', fond: '#9DBA6A', manchon: '#4F6E2A' },
      { nom: 'Ube latte', mot: 'Ube', tags: ['No beans'], desc: 'Patate douce violette, ube et vanille Bourbon de Madagascar.', fond: '#B79BDB', manchon: '#7B55B0' },
      { nom: 'Honey tahini latte', mot: 'Tahini', tags: ['Special', 'Espresso'], desc: '', fond: '#E6B04A', manchon: '#9A6A0E' },
      { nom: 'Bonbon latte', mot: 'Bonbon', tags: ['Special', 'Espresso'], desc: '', fond: '#F2A7C3', manchon: '#D14E86' }
    ]
  };
  var box = document.getElementById('roue-boissons'); if (!box) return;
  var roue = box.querySelector('.rb-roue'), mot = box.querySelector('.rb-mot'), cuts = matchMedia('(prefers-reduced-motion: reduce)');
  var L = [], i = 0, angle = 0, enCours = false, auto = null, visible = false, interagi = false;

  // Gobelet noir à couvercle, logo Büse blanc : comme ses vrais gobelets chauds (à remplacer par la photo détourée)
  function gobelet(b) {
    return '<svg viewBox="0 0 120 170" aria-hidden="true">'
      + '<path d="M20 34h80l-9 128a6 6 0 0 1-6 5H35a6 6 0 0 1-6-5z" fill="#161616"/>'                   // gobelet
      + '<path d="M27 40l7 120" stroke="rgba(255,255,255,.07)" stroke-width="7" stroke-linecap="round"/>' // reflet
      + '<image href="img/logo-blanc.webp" x="28" y="80" width="64" height="30" preserveAspectRatio="xMidYMid meet"/>'
      + '<rect x="12" y="22" width="96" height="14" rx="5" fill="#2A2A2A"/>'                               // couvercle
      + '<path d="M22 22c2-10 10-14 38-14s36 4 38 14z" fill="#222"/>'
      + '<path d="M14 33h92" stroke="rgba(255,255,255,.12)" stroke-width="1.5"/>'
      + '<rect x="50" y="6" width="20" height="6" rx="3" fill="#2A2A2A"/></svg>';
  }
  function euros(n) { return Number(n).toFixed(2).replace('.', ',') + ' €'; }
  function chercher(k, nom) {
    var tout = [].concat(k.hiver || [], k.specials || [], k.sans_cafe || [], k.coffee || []);
    for (var j = 0; j < tout.length; j++) if (tout[j] && tout[j].nom && tout[j].nom.toLowerCase() === nom.toLowerCase()) return tout[j];
    return null;
  }
  function construire(c) {
    var hiver = c ? c.saison === 'hiver' : document.documentElement.getAttribute('data-saison') === 'hiver';
    var k = (c && c.carte) || null;
    L = ROUE[hiver ? 'hiver' : 'ete'].map(function (b) {
      var d = k ? chercher(k, b.nom) : null;
      if (k && (!d || d.masque)) return null;                 // plus sur la carte ou indisponible : pas dans la roue
      return Object.assign({}, b, { prix: d ? euros(d.prix) : '', desc: (d && d.detail) ? d.detail : b.desc });
    }).filter(Boolean);
    box.hidden = !L.length; if (!L.length) return;
    roue.textContent = ''; i = 0; angle = 0;
    if (window.gsap) gsap.set(roue, { rotation: 0 }); else roue.style.transform = '';
    var pas = 360 / L.length;
    L.forEach(function (b, n) { var g = document.createElement('div'); g.className = 'rb-gob'; g.style.transform = 'rotate(' + (n * pas) + 'deg)'; g.innerHTML = gobelet(b); roue.appendChild(g); });
    mot.textContent = ''; var s = document.createElement('span'); s.textContent = L[0].mot; mot.appendChild(s);
    infos();
  }
  function infos() {
    var b = L[i];
    box.style.backgroundColor = b.fond;
    box.querySelector('.rb-nom').textContent = b.nom;
    box.querySelector('.rb-desc').textContent = b.desc || '';
    var p = box.querySelector('.rb-prix'); p.textContent = b.prix; p.hidden = !b.prix;
    var t = box.querySelector('.rb-tags'); t.textContent = '';
    b.tags.forEach(function (x) { var e = document.createElement('span'); e.textContent = x; t.appendChild(e); });
    box.querySelector('.rb-compte').textContent = (i + 1) + ' / ' + L.length;
  }
  function nouveauMot(sens) {
    var s = document.createElement('span'); s.textContent = L[i].mot; mot.appendChild(s);
    var anciens = [].slice.call(mot.children, 0, -1);
    if (cuts.matches || !window.gsap) { anciens.forEach(function (a) { a.remove(); }); return; }
    gsap.fromTo(s, { yPercent: 100 * sens, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .9, ease: 'power3.out' });
    anciens.forEach(function (a) { gsap.to(a, { yPercent: -100 * sens, opacity: 0, duration: .7, ease: 'power3.in', onComplete: function () { a.remove(); } }); });
  }
  function aller(sens) {
    if (enCours || L.length < 2) return;
    i = (i + sens + L.length) % L.length; angle -= sens * 360 / L.length;
    infos(); nouveauMot(sens);
    if (cuts.matches || !window.gsap) { roue.style.transform = 'rotate(' + angle + 'deg)'; return; }
    enCours = true;
    gsap.to(roue, { rotation: angle, duration: 1.1, ease: 'power3.inOut', onComplete: function () { enCours = false; } });
  }
  function main(sens) { interagi = true; aller(sens); }
  box.querySelector('.rb-suiv').addEventListener('click', function () { main(1); });
  box.querySelector('.rb-prec').addEventListener('click', function () { main(-1); });
  box.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') main(1); if (e.key === 'ArrowLeft') main(-1); });
  var x0 = null, y0 = 0;
  box.addEventListener('pointerdown', function (e) { if (!e.target.closest('button')) { x0 = e.clientX; y0 = e.clientY; } });
  box.addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) main(dx < 0 ? 1 : -1); });
  // tourne tout seul seulement quand on la voit, jamais après un geste de la personne
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: .4 }).observe(box);
  auto = setInterval(function () { if (visible && !interagi && !document.hidden && !cuts.matches) aller(1); }, 3600);

  construire(null);
  window.roueMaj = construire;                       // appelé par contenu.js (carte publiée ou aperçu de l'admin)
  if (window.busePret) window.busePret.then(function (c) { if (c) construire(c); });
})();
