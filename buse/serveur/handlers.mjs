/* Logique des fonctions, séparée pour pouvoir la tester sur l'ordinateur (outils/admin-local.mjs).
   Connexion simple pour le commerçant : son e-mail → code à 6 chiffres reçu par e-mail
   → connecté 30 jours sur ce téléphone. Nouveau téléphone : nouveau code.
   La carte est enregistrée dans la base Cloudflare (pas de GitHub), avec les 10 dernières versions. */
import * as S from './securite.mjs';

const VERSIONS = 10;

// deps : { env, store (base Cloudflare D1, voir stockage-d1.mjs), fetch, now(), delai, envoyer }
export function connexion(deps) {
  return async (req, context) => {
    const { env, store } = deps, now = deps.now ? deps.now() : Date.now();
    if (!env.SESSION_SECRET || !env.ADMIN_EMAILS) return S.json(503, { erreur: 'Admin pas encore configuré.' });
    const connecte = () => S.sessionValide(S.lireCookie(req, S.COOKIE), env.SESSION_SECRET, now);
    const ouvrirSession = (data = { ok: true }) => S.json(200, data, { 'Set-Cookie': S.cookieSession(S.creerSession(env.SESSION_SECRET, now)) });

    if (req.method === 'GET') {
      return S.json(connecte() ? 200 : 401, { connecte: connecte() });
    }
    if (!S.origineOk(req, env)) return S.json(403, { erreur: 'Origine refusée.' });
    if (req.method === 'DELETE') return S.json(200, { ok: true }, { 'Set-Cookie': S.cookieEfface() });
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });

    const cle = S.ip(req, context).replace(/[^\w.:-]/g, '_').slice(0, 64);
    let corps; try { corps = await req.json(); } catch { corps = {}; }
    const echec = async (msg, code = 401) => {
      await S.noterEchec(store, cle, now);
      await new Promise(r => setTimeout(r, deps.delai ?? 500));
      return S.json(code, { erreur: msg });
    };

    switch (corps.action) {
      /* --- 1. Demander un code par e-mail --- */
      case 'code': {
        if (await S.bloque(store, cle, now)) return S.json(429, { erreur: 'Trop d\'essais. Réessayez dans 15 minutes.' });
        const email = S.emailNormal(corps.email);
        const reponse = S.json(200, { ok: true, message: 'Si cette adresse est autorisée, un code vient d\'être envoyé.' });
        if (!S.emailAutorise(env, email)) { await S.noterEchec(store, cle, now); return reponse; } // même réponse : on ne révèle pas les adresses autorisées
        const k = 'code-' + S.cleEmail(email);
        const prec = (await store.get(k, { type: 'json' })) || { envois: [] };
        const envois = (prec.envois || []).filter(t => t > now - S.ENVOIS_FENETRE_MIN * 60e3);
        if (envois.length >= S.ENVOIS_MAX) return S.json(429, { erreur: 'Déjà 3 codes envoyés. Attendez 15 minutes.' });
        const code = S.nouveauCode();
        await store.setJSON(k, { h: S.empreinteCode(env.SESSION_SECRET, email, code), exp: now + S.CODE_MINUTES * 60e3, essais: 0, envois: [...envois, now] });
        try { await (deps.envoyer || S.envoyerCode)(env, email, code, deps.fetch); }
        catch (e) { console.error('e-mail', e.message); return S.json(502, { erreur: 'L\'e-mail n\'a pas pu partir. Réessayez.' }); }
        return reponse;
      }
      /* --- 2. Vérifier le code reçu --- */
      case 'verifier': {
        if (await S.bloque(store, cle, now)) return S.json(429, { erreur: 'Trop d\'essais. Réessayez dans 15 minutes.' });
        const email = S.emailNormal(corps.email), code = String(corps.code || '').replace(/\D/g, '');
        const k = 'code-' + S.cleEmail(email);
        const c = await store.get(k, { type: 'json' });
        if (!c || !c.h || c.exp < now || c.essais >= S.CODE_ESSAIS) return echec('Code expiré. Demandez-en un nouveau.');
        if (!/^\d{6}$/.test(code) || !S.egal(S.empreinteCode(env.SESSION_SECRET, email, code), c.h)) {
          await store.setJSON(k, { ...c, essais: c.essais + 1 });
          return echec('Code incorrect.');
        }
        await store.setJSON(k, { envois: c.envois }); // le code ne sert qu'une fois
        await S.effacerEchecs(store, cle);
        return ouvrirSession();
      }
      default: return S.json(400, { erreur: 'Action inconnue.' });
    }
  };
}

export function publier(deps) {
  return async (req) => {
    const { env } = deps, now = deps.now ? deps.now() : Date.now();
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });
    if (!S.origineOk(req, env)) return S.json(403, { erreur: 'Origine refusée.' });
    if (!S.sessionValide(S.lireCookie(req, S.COOKIE), env.SESSION_SECRET, now)) return S.json(401, { erreur: 'Session expirée, reconnectez-vous.' });
    const taille = +(req.headers.get('content-length') || 0);
    if (taille > 100000) return S.json(413, { erreur: 'Contenu trop gros.' });
    let propre;
    try { const corps = await req.json(); propre = S.verifierContenu(corps.contenu); }
    catch (e) { return S.json(400, { erreur: 'Contenu refusé : ' + e.message }); }
    try {
      const { store } = deps;
      const avant = await store.get('contenu', { type: 'json' });
      if (avant) { // on garde les 10 versions précédentes, pour revenir en arrière en cas d'erreur
        const h = (await store.get('historique', { type: 'json' })) || [];
        h.unshift({ date: now, contenu: avant });
        await store.setJSON('historique', h.slice(0, VERSIONS));
      }
      await store.setJSON('contenu', propre);
    }
    catch (e) { console.error('publication', e.message); return S.json(502, { erreur: 'La publication n\'a pas marché.' }); }
    return S.json(200, { ok: true });
  };
}

// La carte publiée, lue par le site et par l'admin. Rien de publié encore : 404 → ils lisent contenu.json.
export function lireContenu(deps) {
  return async (req) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return S.json(405, { erreur: 'Méthode refusée.' });
    const c = await deps.store.get('contenu', { type: 'json' });
    if (!c) return S.json(404, { erreur: 'Pas encore publié.' });
    return new Response(JSON.stringify(c), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' } });
  };
}
