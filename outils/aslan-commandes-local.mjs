/* Test de la VRAIE commande en ligne d'Aslan Börek sur l'ordinateur (mêmes fonctions qu'en ligne).
   node outils/aslan-commandes-local.mjs  → http://localhost:8093/commander/ et http://localhost:8093/admin/
   - Base D1 imitée avec SQLite (en mémoire), Mollie imité (page de paiement factice : « Payer » ou « Annuler »).
   - Adresse admin : test@exemple.be ; le code s'affiche ici (et dans TEST_CODE_FICHIER si donné).
   - TEST_HEURE=10:00 fait comme s'il était 10 h à Bruxelles (pour tester hors des heures de commande). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { connexion, lireContenu, publier, photo } from '../aslan-borek/serveur/handlers.mjs';
import { stockageD1 } from '../aslan-borek/serveur/stockage-d1.mjs';
import * as C from '../aslan-borek/serveur/commandes.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'aslan-borek');
const PORT = +(process.env.PORT || 8093), ORIGINE = `http://localhost:${PORT}`;

// D1 imitée
const sql = new DatabaseSync(':memory:');
const db = { prepare(q) { let a = []; const st = {
  bind(...x) { a = x; return st; },
  async first() { return sql.prepare(q).get(...a) ?? null; },
  async run() { const r = sql.prepare(q).run(...a); return { meta: { changes: Number(r.changes) } }; },
  async all() { return { results: sql.prepare(q).all(...a) }; } }; return st; } };

// heure simulée
let decalage = 0;
if (process.env.TEST_HEURE) { const [h, m] = process.env.TEST_HEURE.split(':').map(Number); decalage = ((h * 60 + m) - C.bruxelles().min) * 60e3; }
const now = () => Date.now() + decalage;

// Mollie imité
const paiements = new Map();
async function fetchFaux(url, opt = {}) {
  const u = String(url);
  if (!u.startsWith('https://api.mollie.com/v2/')) return fetch(url, opt);
  const rep = (s, j) => new Response(JSON.stringify(j), { status: s, headers: { 'Content-Type': 'application/json' } });
  const m = /\/payments(?:\/([^/]+))?(\/refunds)?$/.exec(new URL(u).pathname);
  if (opt.method === 'POST' && !m[1]) {
    const b = JSON.parse(opt.body), id = 'tr_' + crypto.randomBytes(6).toString('hex');
    const p = { id, status: 'open', amount: b.amount, redirectUrl: b.redirectUrl, description: b.description, _links: { checkout: { href: `${ORIGINE}/__mollie/${id}` } } };
    paiements.set(id, p); console.log(`[Mollie test] paiement ${id} : ${b.amount.value} € (${b.description})`); return rep(201, p);
  }
  const p = paiements.get(m[1]); if (!p) return rep(404, { detail: 'inconnu' });
  if (m[2]) { p.rembourse = true; console.log(`[Mollie test] remboursement ${p.id}`); return rep(201, { id: 're_1', status: 'pending' }); }
  return rep(200, p);
}

const env = { ADMIN_EMAILS: 'test@exemple.be', SESSION_SECRET: crypto.randomBytes(32).toString('base64url'), ADMIN_ORIGINE: ORIGINE, NOM_SITE: 'aslanborek.be', NOM_COMMERCE: 'Aslan Börek',
  MOLLIE_API_KEY: process.env.SANS_MOLLIE ? '' : 'test_local' };
const store = stockageD1(db);
const envoyer = async (_e, email, code) => { console.log(`[e-mail simulé] code pour ${email} : ${code}`); if (process.env.TEST_CODE_FICHIER) fs.writeFileSync(process.env.TEST_CODE_FICHIER, code); };
const deps = { env, db, fetch: fetchFaux, now, assets: async (c) => JSON.parse(fs.readFileSync(path.join(ROOT, c), 'utf8')) };
const routes = {
  '/api/connexion': connexion({ env, store, delai: 30, envoyer, now }), '/api/publier': publier({ env, store, now }), '/api/contenu': lireContenu({ store }),
  '/api/photo': photo({ env, store, now }),
  '/api/commande': C.creer(deps), '/api/commande/carte': C.carte(deps), '/api/commande/suivi': C.suivi(deps),
  '/api/mollie': C.webhookMollie(deps), '/api/cuisine': C.cuisine(deps), '/api/commande-reglages': C.reglages(deps)
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGINE);
  // page de paiement Mollie factice
  const pm = /^\/__mollie\/(tr_\w+)(?:\/(payer|annuler))?$/.exec(url.pathname);
  if (pm) {
    const p = paiements.get(pm[1]); if (!p) { res.writeHead(404); return res.end(); }
    if (pm[2]) { // comme Mollie : statut changé, webhook appelé, client renvoyé vers le site
      p.status = pm[2] === 'payer' ? 'paid' : 'canceled';
      await routes['/api/mollie'](new Request(ORIGINE + '/api/mollie', { method: 'POST', body: 'id=' + p.id, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }));
      res.writeHead(303, { Location: p.redirectUrl }); return res.end();
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(`<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:system-ui;padding:30px;max-width:420px;margin:auto">
      <p style="color:#888">Mollie · MODE TEST LOCAL</p><h1>${p.amount.value} €</h1><p>${p.description}</p>
      <p><a id="payer" href="/__mollie/${p.id}/payer" style="display:block;background:#0a7;color:#fff;padding:16px;border-radius:10px;text-align:center;text-decoration:none">Payer (test)</a></p>
      <p><a id="annuler" href="/__mollie/${p.id}/annuler">Annuler</a></p>`);
  }
  const route = routes[url.pathname] || (url.pathname.startsWith('/api/photo/') && routes['/api/photo']);
  if (route) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await route(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), { ip: req.socket.remoteAddress });
    res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer()));
  }
  let f = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
  if (!f.startsWith(ROOT) || /\/(serveur|functions|node_modules)\//.test(f)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Commande en ligne (test) : ${ORIGINE}/commander/  ·  admin : ${ORIGINE}/admin/ (test@exemple.be)`));
