/* Écran des commandes d'Arnaud : sonnerie, accepter / refuser / en route / livrée, pause.
   Démo : commandes dans ce navigateur. Vraie version : commandes du serveur (/api/cuisine, connecté à l'admin). */
(function () {
  var D = window.ASLAN_DEMO, $ = function (id) { return document.getElementById(id); };
  var LISTE = [], PAUSE = false, ACTIONS = { acceptee: 'accepter', refusee: 'refuser', 'en-route': 'en-route', livree: 'livree' };
  if (D.VRAI) {
    document.querySelector('.demo').hidden = true; $('reset').hidden = true;
    D.lire = function () { return LISTE; };
    D.enPause = function () { return PAUSE; };
  }
  function charger() {
    return fetch('/api/cuisine', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (r.status === 401) { connexion(); return null; }
      return r.ok ? r.json() : null;
    }).then(function (j) {
      if (!j) return;
      var avant = JSON.stringify(LISTE) + PAUSE; LISTE = j.commandes; PAUSE = j.pause;
      if (avant !== JSON.stringify(LISTE) + PAUSE) { majPause(); rendre(); }
    }).catch(function () {});
  }
  function connexion() {
    var l = $('liste'); l.textContent = '';
    l.appendChild(el('div', { cls: 'connexion' }, [el('b', { text: 'Connectez-vous d\'abord dans votre admin.' }), el('br'), el('a', { href: '../../admin/', text: 'Ouvrir l\'admin' })]));
  }
  function poster(data) {
    return fetch('/api/cuisine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || 'Erreur'); return j; }); });
  }
  var onglet = 'a-faire', vues = {}, delais = {}, son = false, ctx = null, titre = document.title, clign = null;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var a in attrs || {}) { if (a === 'text') n.textContent = attrs[a]; else if (a === 'cls') n.className = attrs[a]; else n.setAttribute(a, attrs[a]); }
    (kids || []).forEach(function (k) { if (k) n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return n;
  }
  function changer(num, statut, extra) {
    if (D.VRAI) {
      poster({ action: ACTIONS[statut], num: num }).then(function (j) {
        if (statut === 'refusee' && j.commande && j.commande.remboursementRate) alert('Commande refusée, mais le remboursement automatique n\'a pas marché : remboursez le client dans votre compte Mollie.');
        return charger();
      }).catch(function (e) { alert(e.message); charger(); });
      return;
    }
    var l = D.lire(); l.forEach(function (c) { if (c.num === num) { c.statut = statut; Object.assign(c, extra || {}); } }); D.ecrire(l); rendre();
  }

  /* Sonnerie : le navigateur exige un premier geste pour jouer un son */
  $('son').onclick = function () {
    son = !son;
    if (son && !ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (son) bip();
    $('son').textContent = son ? '🔔 Sonnerie active' : '🔕 Activer la sonnerie';
    $('son').classList.toggle('son-off', !son); $('son').setAttribute('aria-pressed', son);
  };
  function bip() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (!son || !ctx) return;
    [0, .25, .5].forEach(function (t) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = t === .25 ? 1046 : 880;
      g.gain.setValueAtTime(.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.35, ctx.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + t + .2);
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .22);
    });
  }

  /* Pause */
  function majPause() { var p = D.enPause(); $('pause').textContent = p ? '⏸ En pause, toucher pour reprendre' : 'Pause'; $('pause').classList.toggle('on', p); $('pause').setAttribute('aria-pressed', p); }
  $('pause').onclick = function () {
    if (D.VRAI) { poster({ action: 'pause', pause: !PAUSE }).then(function (j) { PAUSE = j.pause; majPause(); }).catch(function (e) { alert(e.message); }); return; }
    try { localStorage.setItem(D.CLE_PAUSE, D.enPause() ? '0' : '1'); } catch (e) {} majPause();
  };
  majPause();

  document.querySelectorAll('[role=tab]').forEach(function (b) {
    b.onclick = function () { onglet = b.dataset.t; document.querySelectorAll('[role=tab]').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); rendre(); };
  });
  $('reset').onclick = function () { if (confirm('Effacer toutes les commandes de la démo ?')) { D.ecrire([]); rendre(); } };

  function quand(c) {
    if (c.quand === 'asap') return { t: 'Dès que possible', asap: true };
    var d = new Date(c.quand), auj = new Date(); auj.setHours(0, 0, 0, 0);
    var j = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - auj) / 864e5);
    return { t: (j === 0 ? 'Aujourd\'hui ' : j === 1 ? 'Demain ' : d.toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ') + c.quand.slice(11).replace(':', ' h ') };
  }

  function carte(c) {
    var q = quand(c), box = el('article', { cls: 'cmd ' + c.statut });
    box.appendChild(el('div', { cls: 'cmd-top' }, [el('span', { cls: 'num', text: 'n° ' + c.num }), el('span', { cls: 'quand' + (q.asap ? ' asap' : ''), text: q.t })]));
    box.appendChild(el('p', { cls: 'meta', text: 'Reçue à ' + new Date(c.cree).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) + (c.eta ? ' · livraison prévue ' + c.eta : '') }));
    var ul = el('ul', { cls: 'lignes' });
    c.lignes.forEach(function (l) { ul.appendChild(el('li', {}, [el('b', { text: l.qte + '×' }), l.nom, l.choix ? el('small', { text: l.choix }) : null, l.note ? el('small', { cls: 'note', text: '⚠ ' + l.note }) : null])); });
    box.appendChild(ul);
    var cl = c.client, carteUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(cl.adresse + ', ' + cl.commune + ', Belgique');
    box.appendChild(el('div', { cls: 'client' }, [
      el('span', {}, [el('b', { text: cl.nom }), cl.societe ? ' · ' + cl.societe : '']),
      el('a', { href: carteUrl, target: '_blank', rel: 'noopener', text: cl.adresse + ', ' + cl.commune + ' ↗' }),
      cl.etage ? el('span', { text: cl.etage }) : null,
      el('a', { href: 'tel:' + cl.tel.replace(/[^\d+]/g, ''), text: '📞 ' + cl.tel }),
      cl.email && D.VRAI ? el('a', { href: 'mailto:' + cl.email, text: '✉️ ' + cl.email }) : null]));
    box.appendChild(el('p', { cls: 'total' }, [el('span', { cls: 'paye', text: '✓ Payée · ' + c.pay }), el('span', { text: D.euros(c.total) })]));

    if (c.statut === 'nouvelle') {
      var choixD = delais[c.num] || (q.asap ? 30 : 0), zone = el('div', { cls: 'delais', role: 'group', 'aria-label': 'Temps de livraison' });
      if (q.asap) [20, 30, 45, 60].forEach(function (m) {
        var b = el('button', { type: 'button', 'aria-pressed': String(m === choixD), text: m + ' min' });
        b.onclick = function () { delais[c.num] = m; rendre(); }; zone.appendChild(b);
      });
      if (q.asap) box.appendChild(zone);
      var acc = el('button', { type: 'button', cls: 'big vert', text: q.asap ? 'Accepter · ' + choixD + ' min' : 'Accepter' });
      acc.onclick = function () {
        var eta = q.asap ? new Date(Date.now() + choixD * 60000).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) : q.t;
        changer(c.num, 'acceptee', { eta: eta });
      };
      var ref = el('button', { type: 'button', cls: 'big sec', text: 'Refuser' });
      ref.onclick = function () { if (confirm('Refuser la commande n° ' + c.num + ' ? Le client sera remboursé automatiquement.')) changer(c.num, 'refusee'); };
      box.appendChild(el('div', { cls: 'boutons' }, [acc, ref]));
    } else if (c.statut === 'acceptee') {
      var r = el('button', { type: 'button', cls: 'big', text: '🛵 Je pars livrer' }); r.onclick = function () { changer(c.num, 'en-route'); };
      box.appendChild(el('div', { cls: 'boutons' }, [r]));
    } else if (c.statut === 'en-route') {
      var lv = el('button', { type: 'button', cls: 'big vert', text: '✓ Livrée' }); lv.onclick = function () { changer(c.num, 'livree'); };
      box.appendChild(el('div', { cls: 'boutons' }, [lv]));
    } else {
      box.appendChild(el('p', { cls: 'meta', text: c.statut === 'livree' ? 'Livrée ✓' : c.remboursementRate ? 'Refusée · remboursement à faire dans Mollie' : 'Refusée, client remboursé' }));
    }
    return box;
  }

  function rendre() {
    var l = D.lire(), groupes = { 'a-faire': [], 'en-cours': [], finies: [] };
    l.forEach(function (c) { groupes[c.statut === 'nouvelle' ? 'a-faire' : (c.statut === 'acceptee' || c.statut === 'en-route') ? 'en-cours' : 'finies'].push(c); });
    // les commandes « dès que possible » d'abord, puis par heure
    ['a-faire', 'en-cours'].forEach(function (g) { groupes[g].sort(function (a, b) { return (a.quand === 'asap' ? 0 : 1) - (b.quand === 'asap' ? 0 : 1) || String(a.quand).localeCompare(String(b.quand)) || a.cree - b.cree; }); });
    groupes.finies.reverse();
    Object.keys(groupes).forEach(function (g) { $('c-' + g).textContent = groupes[g].length; });
    var box = $('liste'); box.textContent = '';
    if (!groupes[onglet].length) box.appendChild(el('p', { cls: 'vide', text: onglet === 'a-faire' ? 'Aucune nouvelle commande. Elles arrivent ici avec une sonnerie.' : 'Rien pour le moment.' }));
    groupes[onglet].forEach(function (c) { box.appendChild(carte(c)); });

    // nouvelle commande → sonnerie + titre de l'onglet qui clignote
    var nouvelles = groupes['a-faire'].filter(function (c) { return !vues[c.num]; });
    if (nouvelles.length && rendre.pret) { bip(); clignoter(groupes['a-faire'].length); }
    l.forEach(function (c) { vues[c.num] = true; });
    if (!groupes['a-faire'].length) arreterClign();
    rendre.pret = true;
  }
  function clignoter(n) { arreterClign(); var on = false; clign = setInterval(function () { on = !on; document.title = on ? '🔔 ' + n + ' nouvelle' + (n > 1 ? 's' : '') + ' commande' + (n > 1 ? 's' : '') : titre; }, 900); }
  function arreterClign() { if (clign) clearInterval(clign); clign = null; document.title = titre; }

  if (D.VRAI) { // vérifie le serveur toutes les 8 s (et tout de suite quand on revient sur l'écran)
    rendre(); charger(); setInterval(charger, 8000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) charger(); });
    return;
  }
  addEventListener('storage', function (e) { if (e.key === D.CLE_COMMANDES) rendre(); if (e.key === D.CLE_PAUSE) majPause(); });
  // vérifie toutes les 2,5 s, mais ne redessine que si une commande a changé (sinon le doigt perd le bouton)
  function brut() { try { return localStorage.getItem(D.CLE_COMMANDES); } catch (e) { return null; } }
  var dernier = brut();
  setInterval(function () { var v = brut(); if (v !== dernier) { dernier = v; rendre(); } }, 2500);
  rendre();
})();
