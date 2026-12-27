/* Commande en ligne d'Aslan Börek (propre à ce site, pas un fichier commun de l'admin).
   - Le client voit la carte et les créneaux (GET /api/commande/carte), commande (POST /api/commande),
     paie chez Mollie (compte d'Arnaud), puis suit sa commande (GET /api/commande/suivi?t=…).
   - Mollie prévient le serveur quand le paiement est fait (POST /api/mollie). Le serveur redemande
     toujours le statut à Mollie : on ne croit jamais ce qu'envoie le navigateur.
   - Arnaud (connecté à l'admin) reçoit et gère les commandes (/api/cuisine) et règle tout (/api/commande-reglages).
   Le prix est toujours recalculé ici, à partir des réglages enregistrés : le navigateur n'envoie que des identifiants.
   Secrets dans Cloudflare : MOLLIE_API_KEY (clé test_… pour essayer, live_… pour de vrai),
   COMMANDES_EMAIL (adresse d'Arnaud qui reçoit les commandes ; sinon la 1re adresse de ADMIN_EMAILS). */
import crypto from 'node:crypto';
import * as S from './securite.mjs';

/* ---------- Réglages de départ (reçus d'Arnaud, 25-26/12/2026) ---------- */
export const DEFAUT = {
  lance: false,            // la page de commande est-elle ouverte au public ? (sinon : seulement Arnaud connecté, pour tester)
  pause: false,            // « je suis débordé » : plus personne ne peut commander
  COMMANDES: ['09:00', '11:30'],
  LIVRAISON: ['12:00', '14:30'],
  JOURS: [0, 1, 2, 3, 4, 5, 6],
  MINIMUM: 14,
  ZONES: [['Ixelles', 0], ['Schaerbeek', 0]],
  FERMETURES: [],
  EPUISES: {},
  PRIX_BOREK: { 'Fromage': 7.5, 'Pomme de terre': 8, 'Épinards': 9, 'Poireaux': 9, 'Champignons': 9.5, 'Chèvre-miel': 8.5,
    'Bœuf': 10, 'Lahmacun': 9.5, 'Poulet': 10, 'Poulet-courgette': 11, 'Mix 3 ingrédients': 12 },
  ALLERGENES_BOREK: {},
  ITEMS: {
    packs: [
      { id: 'pack-midi', nom: 'Pack midi', detail: 'Une soupe de lentilles, un börek au choix et un şutlaç.', prix: 20, photo: 'img/cmd-soupe.webp', choix: 'borek' },
      { id: 'pack-midi-boisson', nom: 'Pack midi + boisson', detail: 'Une soupe de lentilles, un börek au choix, un şutlaç et une boisson au choix.', prix: 23, photo: 'img/cmd-soupe.webp', choix: 'borek', boisson: true },
      { id: 'pack-equipe', nom: 'Pack équipe (10 personnes)', detail: '10 packs midi avec boisson, livrés ensemble. Précisez les börek et les boissons dans la note.', prix: 180, photo: 'img/borek-roquette.jpg' }
    ],
    soupes: [{ id: 'soupe', nom: 'Soupe de lentilles rouges', detail: 'Lentilles rouges, carotte, pomme de terre et épices.', prix: 5, photo: 'img/cmd-soupe.webp' }],
    desserts: [{ id: 'riz-au-lait', nom: 'Riz au lait turc « şutlaç »', detail: 'Le riz au lait turc, servi frais.', prix: 4, photo: 'img/cmd-riz-au-lait.webp' }],
    boissons: [
      { id: 'eau-plate', nom: 'Eau plate Spa Reine', detail: '', prix: 3, photo: 'img/cmd-spa-reine.webp' },
      { id: 'eau-petillante', nom: 'Eau pétillante Spa Intense', detail: '', prix: 3, photo: 'img/cmd-spa-intense.webp' },
      { id: 'ayran', nom: 'Ayran Gazi', detail: 'Boisson au yaourt et au sel, 25 cl.', prix: 3, photo: 'img/cmd-ayran.webp' },
      { id: 'istanbul-cola', nom: 'Istanbul Cola', detail: '', prix: 3, photo: 'img/cmd-istanbul-cola.webp' },
      { id: 'istanbul-cola-zero', nom: 'Istanbul Cola Zéro', detail: '', prix: 3 }
    ]
  }
};
export const PHOTOS_BOREK = { 'Poulet': 'img/cmd-poulet.webp', 'Chèvre-miel': 'img/cmd-chevre-miel.webp', 'Bœuf': 'img/cmd-boeuf.webp', 'Pomme de terre': 'img/cmd-pomme-de-terre.webp',
  'Fromage': 'img/cmd-fromage.webp', 'Poireaux': 'img/cmd-poireaux.webp', 'Mix 3 ingrédients': 'img/cmd-mix.webp',
  'Épinards': 'img/garniture-epinards.jpg', 'Champignons': 'img/garniture-champignons.jpg', 'Lahmacun': 'img/lahmacun-poster.jpg' };
const CATS = [['packs', 'Packs'], ['vege', 'Börek végétariens'], ['viande', 'Börek viande'], ['soupes', 'Soupes'], ['desserts', 'Desserts'], ['boissons', 'Boissons']];
const MOLLIE = 'https://api.mollie.com/v2';

/* ---------- Petits outils ---------- */
const copie = (o) => JSON.parse(JSON.stringify(o));
export function slug(s) { return String(s).replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
const min = (hhmm) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const euros = (n) => n.toFixed(2).replace('.', ',') + ' €';
const centimes = (n) => Math.round(n * 100);
// Heure de Bruxelles (le serveur de Cloudflare est en UTC)
export function bruxelles(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
    .formatToParts(new Date(now)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, jour: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: +p.hour * 60 + +p.minute };
}

/* ---------- Vérification des réglages envoyés par l'admin ---------- */
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d{2}-\d{2}$/, ID = /^[a-z0-9-]{1,60}$/;
function montant(v, mini, maxi) {
  if (typeof v !== 'number' || !isFinite(v) || v < mini || v > maxi) throw new Error('montant refusé');
  return Math.round(v * 100) / 100;
}
function plage(v) {
  if (!Array.isArray(v) || v.length !== 2 || !HEURE.test(v[0]) || !HEURE.test(v[1]) || v[0] >= v[1]) throw new Error('horaire refusé');
  return [v[0], v[1]];
}
function carteNoms(v, max, fn) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > max) throw new Error('liste refusée');
  const o = {}; for (const [k, x] of Object.entries(v)) o[S.texte(k, 60, true)] = fn(x); return o;
}
export function verifierReglages(r) {
  if (!r || typeof r !== 'object') throw new Error('réglages manquants');
  const produit = (p) => {
    if (!p || typeof p !== 'object') throw new Error('produit refusé');
    if (!ID.test(p.id || '')) throw new Error('identifiant refusé');
    const o = { id: p.id, nom: S.texte(p.nom, 60, true), detail: S.texte(p.detail, 200), prix: montant(p.prix, 0.5, 500) };
    if (p.photo) { if (typeof p.photo !== 'string' || !S.SRC_PHOTO.test(p.photo)) throw new Error('photo refusée'); o.photo = p.photo; }
    if (p.allergenes) o.allergenes = S.texte(p.allergenes, 200);
    if (p.choix === 'borek') o.choix = 'borek';
    if (p.boisson === true) o.boisson = true;
    return o;
  };
  const items = {};
  for (const [c] of CATS) if (!['vege', 'viande'].includes(c)) {
    items[c] = S.liste(r.ITEMS && r.ITEMS[c] ? r.ITEMS[c] : [], 30, produit);
    if (new Set(items[c].map(p => p.id)).size !== items[c].length) throw new Error('produit en double');
  }
  const zones = S.liste(r.ZONES, 30, (z) => { if (!Array.isArray(z)) throw new Error('commune refusée'); return [S.texte(z[0], 40, true), montant(z[1] || 0, 0, 50)]; });
  if (!zones.length) throw new Error('au moins une commune');
  const jours = S.liste(r.JOURS, 7, (j) => { if (!Number.isInteger(j) || j < 0 || j > 6) throw new Error('jour refusé'); return j; });
  return {
    lance: r.lance === true, pause: r.pause === true,
    COMMANDES: plage(r.COMMANDES), LIVRAISON: plage(r.LIVRAISON),
    JOURS: [...new Set(jours)].sort(), MINIMUM: montant(r.MINIMUM, 0, 500), ZONES: zones,
    FERMETURES: [...new Set(S.liste(r.FERMETURES || [], 100, (d) => { if (typeof d !== 'string' || !DATE.test(d)) throw new Error('date refusée'); return d; }))].sort(),
    EPUISES: Object.fromEntries(Object.keys(carteNoms(r.EPUISES || {}, 200, () => true)).filter(k => ID.test(k)).map(k => [k, true])),
    PRIX_BOREK: carteNoms(r.PRIX_BOREK || {}, 60, (x) => montant(x, 0.5, 500)),
    ALLERGENES_BOREK: carteNoms(r.ALLERGENES_BOREK || {}, 60, (x) => S.texte(x, 200)),
    ITEMS: items
  };
}

/* ---------- Base de données (Cloudflare D1) ---------- */
let tablePrete = null;
export function base(db) {
  const init = () => (tablePrete ||= db.prepare(`CREATE TABLE IF NOT EXISTS commandes (
      num INTEGER PRIMARY KEY AUTOINCREMENT, jeton TEXT NOT NULL UNIQUE, statut TEXT NOT NULL, cree INTEGER NOT NULL, maj INTEGER NOT NULL,
      jour TEXT NOT NULL, mollie TEXT, data TEXT NOT NULL)`).run()
    .then(() => db.prepare('CREATE INDEX IF NOT EXISTS commandes_jour ON commandes (jour)').run())
    .then(() => db.prepare('CREATE INDEX IF NOT EXISTS commandes_mollie ON commandes (mollie)').run()));
  const lireLigne = (r) => r && { ...JSON.parse(r.data), num: r.num + 100, statut: r.statut, cree: r.cree, maj: r.maj, jour: r.jour, mollie: r.mollie, jeton: r.jeton };
  const kv = async (k) => { const r = await db.prepare('SELECT v FROM admin_kv WHERE k = ?').bind(k).first().catch(() => null); return r ? JSON.parse(r.v) : null; };
  return {
    async reglages() { const r = await kv('commandes-reglages'); return r ? { ...copie(DEFAUT), ...r } : copie(DEFAUT); },
    async sauverReglages(r) {
      await db.prepare('CREATE TABLE IF NOT EXISTS admin_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
      await db.prepare('INSERT INTO admin_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('commandes-reglages', JSON.stringify(r)).run();
    },
    contenuPublie: () => kv('contenu'),
    async creer(c, now) {
      await init();
      const jeton = crypto.randomBytes(18).toString('base64url');
      const r = await db.prepare('INSERT INTO commandes (jeton, statut, cree, maj, jour, data) VALUES (?, ?, ?, ?, ?, ?) RETURNING num')
        .bind(jeton, 'attente', now, now, c.jour, JSON.stringify(c)).first();
      return { num: r.num + 100, jeton };
    },
    async parJeton(j) { await init(); return lireLigne(await db.prepare('SELECT * FROM commandes WHERE jeton = ?').bind(j).first()); },
    async parNum(n) { await init(); return lireLigne(await db.prepare('SELECT * FROM commandes WHERE num = ?').bind(n - 100).first()); },
    async parMollie(id) { await init(); return lireLigne(await db.prepare('SELECT * FROM commandes WHERE mollie = ?').bind(id).first()); },
    async depuis(jour) { await init(); const r = await db.prepare("SELECT * FROM commandes WHERE jour >= ? AND statut NOT IN ('attente', 'annulee') ORDER BY num").bind(jour).all(); return (r.results || []).map(lireLigne); },
    async lierMollie(num, id) { await init(); await db.prepare('UPDATE commandes SET mollie = ? WHERE num = ?').bind(id, num - 100).run(); },
    // change le statut seulement s'il est encore celui attendu (deux appareils qui touchent en même temps → un seul gagne)
    async changer(num, de, vers, extra, now) {
      await init();
      const c = await this.parNum(num); if (!c || !de.includes(c.statut)) return null;
      const data = { ...JSON.parse((await db.prepare('SELECT data FROM commandes WHERE num = ?').bind(num - 100).first()).data), ...(extra || {}) };
      const r = await db.prepare('UPDATE commandes SET statut = ?, maj = ?, data = ? WHERE num = ? AND statut = ?').bind(vers, now, JSON.stringify(data), num - 100, c.statut).run();
      return r.meta && r.meta.changes === 0 ? null : { ...c, ...data, statut: vers };
    }
  };
}

/* ---------- La carte telle que le client la voit ---------- */
async function boreks(deps, B) {
  let c = await B.contenuPublie();
  if (!c && deps.assets) { try { c = await deps.assets('/contenu.json'); } catch { c = null; } }
  return (c && c.carte) || { vege: [], viande: [] };
}
export function etat(R, now) {
  const b = bruxelles(now), ferme = !R.JOURS.includes(b.jour) || R.FERMETURES.includes(b.date);
  const dansHeures = b.min >= min(R.COMMANDES[0]) && b.min < min(R.COMMANDES[1]);
  const ouvert = !R.pause && !ferme && dansHeures;
  const creneaux = [];
  if (ouvert) for (let m = min(R.LIVRAISON[0]); m <= min(R.LIVRAISON[1]); m += 15) if (m > b.min + 30) creneaux.push(hhmm(m));
  return { ouvert: ouvert && creneaux.length > 0, raison: R.pause ? 'pause' : ferme ? 'ferme' : !dansHeures ? 'heures' : null, aujourdhui: b.date, creneaux };
}
export async function catalogue(deps, B, R) {
  const carte = await boreks(deps, B), cats = [];
  for (const [id, nom] of CATS) {
    let items;
    if (id === 'vege' || id === 'viande') {
      items = (carte[id] || []).filter(g => !g.masque && R.PRIX_BOREK[g.nom] != null).map(g => ({
        id: 'b-' + slug(g.nom), nom: g.nom, detail: g.detail || '', prix: R.PRIX_BOREK[g.nom], photo: PHOTOS_BOREK[g.nom],
        allergenes: R.ALLERGENES_BOREK[g.nom] || '', dispo: g.dispo !== false, borek: true }));
    } else items = (R.ITEMS[id] || []).map(p => ({ ...p, dispo: true }));
    items.forEach(p => { if (R.EPUISES[p.id]) p.dispo = false; });
    cats.push({ id, nom, items });
  }
  return cats;
}

/* ---------- Mollie ---------- */
async function mollie(env, f, chemin, corps) {
  const r = await f(MOLLIE + chemin, {
    method: corps ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + env.MOLLIE_API_KEY, 'Content-Type': 'application/json' },
    body: corps ? JSON.stringify(corps) : undefined
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Mollie ' + r.status + ' ' + (j.detail || ''));
  return j;
}

/* ---------- E-mails (Brevo, même compte que les codes de l'admin) ---------- */
function adresseArnaud(env) { return S.emailNormal(env.COMMANDES_EMAIL || String(env.ADMIN_EMAILS || '').split(',')[0]); }
async function email(deps, a, sujet, texte) {
  const { env } = deps, f = deps.fetch || fetch;
  if (!a) return;
  if (!env.EMAIL_API_KEY) { console.log(`[e-mail simulé] à ${a} : ${sujet}\n${texte}`); return; }
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(env.EMAIL_FROM || '');
  const repondre = adresseArnaud(env);
  try {
    const r = await f('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': env.EMAIL_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: m ? { name: env.NOM_COMMERCE || m[1], email: m[2] } : { name: env.NOM_COMMERCE || 'Aslan Börek', email: env.EMAIL_FROM },
        to: [{ email: a }], subject: sujet, textContent: texte, ...(repondre && repondre !== a ? { replyTo: { email: repondre } } : {}) })
    });
    if (!r.ok) console.error('e-mail', r.status);
  } catch (e) { console.error('e-mail', e.message); }
}
const lignesTxt = (c) => c.lignes.map(l => `${l.qte} × ${l.nom}${l.choix ? ' (' + l.choix + ')' : ''}${l.note ? ' : ' + l.note : ''}  ${euros(l.prix * l.qte)}`).join('\n');
const heureTxt = (h) => h.replace(':', ' h ');
function lienSuivi(env, c) { return (env.ADMIN_ORIGINE || '') + '/commander/?suivi=' + c.jeton; }
async function prevenir(deps, c, quoi) {
  const { env } = deps, cl = c.client, n = env.NOM_COMMERCE || 'Aslan Börek';
  const pied = `\n\nSuivre la commande : ${lienSuivi(env, c)}\n\n${n}`;
  if (quoi === 'payee') {
    await email(deps, adresseArnaud(env), `🔔 Nouvelle commande n° ${c.num} pour ${heureTxt(c.heure)}`,
      `Nouvelle commande n° ${c.num}, payée (${euros(c.total)}).\nÀ livrer vers ${heureTxt(c.heure)}.\n\n${lignesTxt(c)}\n\n${cl.nom}${cl.societe ? ' · ' + cl.societe : ''}\n${cl.adresse}, ${cl.commune}${cl.etage ? '\n' + cl.etage : ''}\n${cl.tel}\n\nAcceptez-la sur l'écran des commandes : ${env.ADMIN_ORIGINE || ''}/commander/cuisine/`);
    await email(deps, cl.email, `Commande n° ${c.num} reçue · ${n}`,
      `Bonjour ${cl.nom},\n\nMerci ! Votre commande n° ${c.num} est payée et envoyée à Arnaud. Il la confirme dans quelques minutes.\nLivraison vers ${heureTxt(c.heure)} : ${cl.adresse}, ${cl.commune}.\n\n${lignesTxt(c)}\nTotal payé : ${euros(c.total)}${pied}`);
  } else if (quoi === 'acceptee') {
    await email(deps, cl.email, `Commande n° ${c.num} confirmée · ${n}`, `Bonjour ${cl.nom},\n\nArnaud a accepté votre commande n° ${c.num}. Elle arrive vers ${heureTxt(c.heure)}.${pied}`);
  } else if (quoi === 'en-route') {
    await email(deps, cl.email, `Commande n° ${c.num} en route · ${n}`, `Bonjour ${cl.nom},\n\nVotre commande n° ${c.num} est en route. Bon appétit !${pied}`);
  } else if (quoi === 'refusee') {
    await email(deps, cl.email, `Commande n° ${c.num} annulée · ${n}`,
      `Bonjour ${cl.nom},\n\nDésolé, Arnaud ne peut pas préparer votre commande n° ${c.num} aujourd'hui. Vous êtes remboursé (${euros(c.total)}) : l'argent revient sur votre compte en quelques jours.${pied}`);
  }
}

/* ---------- Ce que le client a le droit de voir de sa commande ---------- */
function vueClient(c) {
  return { num: c.num, statut: c.statut, quand: c.jour + 'T' + c.heure, eta: c.eta || null, total: c.total, lignes: c.lignes,
    client: { nom: c.client.nom, adresse: c.client.adresse, commune: c.client.commune } };
}
function vueCuisine(c) {
  return { num: c.num, statut: c.statut, cree: c.cree, quand: c.jour + 'T' + c.heure, eta: c.eta || null, lignes: c.lignes, sousTotal: c.sousTotal, frais: c.frais,
    total: c.total, pay: 'Mollie', client: c.client, rembourse: c.rembourse, remboursementRate: c.remboursementRate };
}
const connecte = (req, env, now) => S.sessionValide(S.lireCookie(req, S.COOKIE), env.SESSION_SECRET, now);

/* ---------- Routes publiques ---------- */
// deps : { env, db, fetch, now(), assets(chemin) → JSON }
export function carte(deps) {
  return async (req) => {
    if (req.method !== 'GET') return S.json(405, { erreur: 'Méthode refusée.' });
    const now = deps.now ? deps.now() : Date.now(), B = base(deps.db), R = await B.reglages();
    const admin = connecte(req, deps.env, now);
    if (!R.lance && !admin) return S.json(200, { lance: false });
    return S.json(200, { lance: true, apercu: !R.lance, paiement: !!deps.env.MOLLIE_API_KEY, test: /^test_/.test(deps.env.MOLLIE_API_KEY || ''),
      ...etat(R, now), pause: R.pause, COMMANDES: R.COMMANDES, LIVRAISON: R.LIVRAISON, JOURS: R.JOURS, ZONES: R.ZONES, MINIMUM: R.MINIMUM,
      categories: await catalogue(deps, B, R) });
  };
}

const TEL = /^[+\d][\d\s./()-]{7,24}$/, EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
export function creer(deps) {
  return async (req) => {
    const { env } = deps, f = deps.fetch || fetch, now = deps.now ? deps.now() : Date.now();
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });
    if (!S.origineOk(req, env)) return S.json(403, { erreur: 'Origine refusée.' });
    if (+(req.headers.get('content-length') || 0) > 20000) return S.json(413, { erreur: 'Commande trop grosse.' });
    const B = base(deps.db), R = await B.reglages();
    if (!R.lance && !connecte(req, env, now)) return S.json(403, { erreur: 'La commande en ligne n\'est pas encore ouverte.' });
    if (!env.MOLLIE_API_KEY) return S.json(503, { erreur: 'Le paiement en ligne n\'est pas encore branché.' });
    const e = etat(R, now);
    if (!e.ouvert) return S.json(409, { erreur: 'Les commandes sont fermées pour l\'instant.', ferme: true });

    let corps, c;
    try {
      corps = await req.json();
      const cats = await catalogue(deps, B, R), tous = {};
      cats.forEach(k => k.items.forEach(p => { tous[p.id] = p; }));
      const boreksOk = cats.filter(k => k.id === 'vege' || k.id === 'viande').flatMap(k => k.items).filter(p => p.dispo).map(p => p.nom);
      const boissonsOk = (cats.find(k => k.id === 'boissons') || { items: [] }).items.filter(p => p.dispo).map(p => p.nom);
      const lignes = S.liste(corps.lignes, 30, (l) => {
        const p = l && tous[l.id];
        if (!p) throw new Error('un produit n\'existe plus, rechargez la page');
        if (!p.dispo) throw new Error(`« ${p.nom} » est épuisé aujourd'hui`);
        const qte = l.qte; if (!Number.isInteger(qte) || qte < 1 || qte > 50) throw new Error('quantité refusée');
        let choix = '';
        if (p.choix === 'borek') {
          if (!boreksOk.includes(l.borek)) throw new Error(`choisissez un börek disponible pour « ${p.nom} »`);
          choix = l.borek;
        }
        if (p.boisson) {
          if (!boissonsOk.includes(l.boisson)) throw new Error(`choisissez une boisson disponible pour « ${p.nom} »`);
          choix += ' + ' + l.boisson;
        }
        return { id: p.id, nom: p.nom, choix, note: S.texte(l.note, 120), qte, prix: p.prix };
      });
      if (!lignes.length) throw new Error('le panier est vide');
      const cl = corps.client || {};
      const client = { nom: S.texte(cl.nom, 60, true), tel: S.texte(cl.tel, 30, true), email: S.emailNormal(cl.email), adresse: S.texte(cl.adresse, 120, true),
        commune: S.texte(cl.commune, 40, true), etage: S.texte(cl.etage, 120), societe: S.texte(cl.societe, 80) };
      if (!TEL.test(client.tel) || client.tel.replace(/\D/g, '').length < 8) throw new Error('numéro de téléphone refusé');
      if (!EMAIL.test(client.email)) throw new Error('e-mail refusé');
      const zone = R.ZONES.find(z => z[0] === client.commune); if (!zone) throw new Error('on ne livre pas encore dans cette commune');
      if (!e.creneaux.includes(corps.heure)) throw new Error('cette heure de livraison n\'est plus disponible, choisissez-en une autre');
      const sousTotal = Math.round(lignes.reduce((s, l) => s + l.prix * l.qte, 0) * 100) / 100;
      if (sousTotal < R.MINIMUM) throw new Error(`le minimum de commande est de ${euros(R.MINIMUM)}`);
      const frais = zone[1];
      c = { jour: e.aujourdhui, heure: corps.heure, lignes, sousTotal, frais, total: Math.round((sousTotal + frais) * 100) / 100, client };
    } catch (err) { return S.json(400, { erreur: 'Commande refusée : ' + err.message + '.' }); }

    const { num, jeton } = await B.creer(c, now);
    try {
      const origine = env.ADMIN_ORIGINE || new URL(req.url).origin;
      const p = await mollie(env, f, '/payments', {
        amount: { currency: 'EUR', value: (centimes(c.total) / 100).toFixed(2) },
        description: `${env.NOM_COMMERCE || 'Aslan Börek'} · commande ${num}`,
        redirectUrl: origine + '/commander/?suivi=' + jeton,
        webhookUrl: /^https:/.test(origine) ? origine + '/api/mollie' : undefined, // Mollie ne peut pas joindre localhost
        locale: 'fr_BE', metadata: { num }
      });
      await B.lierMollie(num, p.id);
      return S.json(200, { ok: true, num, jeton, paiement: p._links.checkout.href });
    } catch (err) {
      console.error('création paiement', err.message);
      await B.changer(num, ['attente'], 'annulee', {}, now);
      return S.json(502, { erreur: 'Le paiement n\'a pas pu démarrer. Réessayez dans un instant.' });
    }
  };
}

// Mollie (ou le client) demande : où en est le paiement ? On redemande toujours à Mollie.
async function verifierPaiement(deps, B, c, now) {
  if (!c || c.statut !== 'attente' || !c.mollie || !deps.env.MOLLIE_API_KEY) return c;
  const p = await mollie(deps.env, deps.fetch || fetch, '/payments/' + encodeURIComponent(c.mollie));
  if (p.status === 'paid' && p.amount && centimes(+p.amount.value) === centimes(c.total)) {
    const n = await B.changer(c.num, ['attente'], 'nouvelle', { payeLe: now }, now);
    if (n) { await prevenir(deps, n, 'payee'); return n; }
  } else if (['canceled', 'expired', 'failed'].includes(p.status)) {
    return (await B.changer(c.num, ['attente'], 'annulee', {}, now)) || c;
  }
  return (await B.parNum(c.num)) || c;
}
export function webhookMollie(deps) {
  return async (req) => {
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });
    const now = deps.now ? deps.now() : Date.now(), B = base(deps.db);
    let id = '';
    try { id = new URLSearchParams(await req.text()).get('id') || ''; } catch {}
    if (!/^tr_[A-Za-z0-9]{5,40}$/.test(id)) return new Response('', { status: 200 }); // rien à faire (Mollie veut une réponse 200)
    try { await verifierPaiement(deps, B, await B.parMollie(id), now); }
    catch (e) { console.error('webhook', e.message); return new Response('', { status: 500 }); } // Mollie réessaiera
    return new Response('', { status: 200 });
  };
}
export function suivi(deps) {
  return async (req) => {
    if (req.method !== 'GET') return S.json(405, { erreur: 'Méthode refusée.' });
    const now = deps.now ? deps.now() : Date.now(), B = base(deps.db);
    const t = new URL(req.url).searchParams.get('t') || '';
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(t)) return S.json(404, { erreur: 'Commande introuvable.' });
    let c = await B.parJeton(t);
    if (!c) return S.json(404, { erreur: 'Commande introuvable.' });
    try { c = await verifierPaiement(deps, B, c, now); } catch (e) { console.error('suivi', e.message); }
    return S.json(200, vueClient(c));
  };
}

/* ---------- Routes d'Arnaud (connecté) ---------- */
function garde(req, env, now, post) {
  if (post && !S.origineOk(req, env)) return S.json(403, { erreur: 'Origine refusée.' });
  if (!connecte(req, env, now)) return S.json(401, { erreur: 'Connectez-vous dans l\'admin.' });
  return null;
}
export function cuisine(deps) {
  return async (req) => {
    const { env } = deps, f = deps.fetch || fetch, now = deps.now ? deps.now() : Date.now(), B = base(deps.db);
    if (req.method === 'GET') {
      const g = garde(req, env, now, false); if (g) return g;
      const hier = bruxelles(now - 86400e3).date, R = await B.reglages();
      return S.json(200, { pause: R.pause, commandes: (await B.depuis(hier)).map(vueCuisine), aujourdhui: bruxelles(now).date });
    }
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });
    const g = garde(req, env, now, true); if (g) return g;
    let a; try { a = await req.json(); } catch { return S.json(400, { erreur: 'Demande illisible.' }); }
    if (a.action === 'pause') {
      const R = await B.reglages(); R.pause = a.pause === true; await B.sauverReglages(verifierReglages(R));
      return S.json(200, { ok: true, pause: R.pause });
    }
    const num = a.num; if (!Number.isInteger(num)) return S.json(400, { erreur: 'Numéro refusé.' });
    const etapes = { accepter: [['nouvelle'], 'acceptee'], refuser: [['nouvelle', 'acceptee'], 'refusee'], 'en-route': [['acceptee'], 'en-route'], livree: [['acceptee', 'en-route'], 'livree'] };
    const e = etapes[a.action]; if (!e) return S.json(400, { erreur: 'Action inconnue.' });
    let extra = a.action === 'accepter' ? { eta: (await B.parNum(num) || {}).heure } : {};
    if (a.action === 'refuser') {
      const c = await B.parNum(num);
      if (!c || !e[0].includes(c.statut)) return S.json(409, { erreur: 'Cette commande a déjà changé.' });
      try {
        await mollie(env, f, '/payments/' + encodeURIComponent(c.mollie) + '/refunds', { amount: { currency: 'EUR', value: c.total.toFixed(2) }, description: 'Commande ' + num + ' annulée' });
        extra = { rembourse: true };
      } catch (err) { console.error('remboursement', err.message); extra = { remboursementRate: true }; }
    }
    const n = await B.changer(num, e[0], e[1], extra, now);
    if (!n) return S.json(409, { erreur: 'Cette commande a déjà changé.' });
    await prevenir(deps, n, e[1]);
    return S.json(200, { ok: true, commande: vueCuisine(n) });
  };
}
export function reglages(deps) {
  return async (req) => {
    const { env } = deps, now = deps.now ? deps.now() : Date.now(), B = base(deps.db);
    if (req.method === 'GET') {
      const g = garde(req, env, now, false); if (g) return g;
      return S.json(200, { reglages: await B.reglages(), defaut: DEFAUT, photosBorek: PHOTOS_BOREK, paiement: !!env.MOLLIE_API_KEY, test: /^test_/.test(env.MOLLIE_API_KEY || '') });
    }
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });
    const g = garde(req, env, now, true); if (g) return g;
    if (+(req.headers.get('content-length') || 0) > 100000) return S.json(413, { erreur: 'Réglages trop gros.' });
    let propre; try { propre = verifierReglages((await req.json()).reglages); } catch (err) { return S.json(400, { erreur: 'Réglages refusés : ' + err.message + '.' }); }
    await B.sauverReglages(propre);
    return S.json(200, { ok: true, reglages: propre });
  };
}
