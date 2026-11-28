/* Logique des fonctions, séparée pour pouvoir la tester sur l'ordinateur (outils/admin-local.mjs).
   Connexion simple pour le commerçant : son e-mail → code à 6 chiffres reçu par e-mail
   → connecté 30 jours sur ce téléphone. Nouveau téléphone : nouveau code.
   En bonus : Face ID / empreinte (passkey), proposé après la 1re connexion, pour ne plus attendre de code.
   La carte est enregistrée dans la base Cloudflare (pas de GitHub), avec les 10 dernières versions. */
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import * as S from './securite.mjs';
import { verifierContenu } from './schema.mjs';

const VERSIONS = 10;
const b64 = (u8) => Buffer.from(u8).toString('base64url');
const u8 = (s) => new Uint8Array(Buffer.from(s, 'base64url'));
const DEFI_MINUTES = 5;

// deps : { env, store (base Cloudflare D1, voir stockage-d1.mjs), fetch, now(), delai, envoyer }
export function connexion(deps) {
  return async (req, context) => {
    const { env, store } = deps, now = deps.now ? deps.now() : Date.now();
    if (!env.SESSION_SECRET || !env.ADMIN_EMAILS) return S.json(503, { erreur: 'Admin pas encore configuré.' });
    const connecte = () => S.sessionValide(S.lireCookie(req, S.COOKIE), env.SESSION_SECRET, now);
    const passkeys = async () => (await store.get('passkeys', { type: 'json' })) || [];
    const ouvrirSession = (data = { ok: true }) => S.json(200, data, { 'Set-Cookie': S.cookieSession(S.creerSession(env.SESSION_SECRET, now)) });

    if (req.method === 'GET') {
      return S.json(connecte() ? 200 : 401, { connecte: connecte(), faceId: (await passkeys()).length > 0 });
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

    const { rpID, origine, rpName } = S.rp(env);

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
        return ouvrirSession({ ok: true, faceId: (await passkeys()).length > 0 });
      }
      /* --- 3. Activer Face ID (déjà connecté) --- */
      case 'faceid-options': {
        if (!connecte()) return S.json(401, { erreur: 'Connectez-vous d\'abord.' });
        const liste = await passkeys();
        const options = await generateRegistrationOptions({
          rpName, rpID, userName: 'admin', userDisplayName: rpName, userID: u8(env.ADMIN_USER_ID || b64(crypto.createHash('sha256').update(rpID).digest().subarray(0, 16))),
          attestationType: 'none', excludeCredentials: liste.map(p => ({ id: p.id, transports: p.transports })),
          authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
        });
        await store.setJSON('defi-inscription', { defi: options.challenge, exp: now + DEFI_MINUTES * 60e3 });
        return S.json(200, options);
      }
      case 'faceid-activer': {
        if (!connecte()) return S.json(401, { erreur: 'Connectez-vous d\'abord.' });
        const d = await store.get('defi-inscription', { type: 'json' });
        await store.delete('defi-inscription');
        if (!d || d.exp < now) return S.json(400, { erreur: 'Trop lent, réessayez.' });
        try {
          const v = await verifyRegistrationResponse({ response: corps.reponse, expectedChallenge: d.defi, expectedOrigin: origine, expectedRPID: rpID, requireUserVerification: true });
          if (!v.verified) throw new Error('refusé');
          const c = v.registrationInfo.credential;
          const liste = (await passkeys()).filter(p => p.id !== c.id);
          liste.push({ id: c.id, cle: b64(c.publicKey), compteur: c.counter, transports: c.transports || [], cree: now, appareil: String(corps.appareil || '').slice(0, 40) });
          await store.setJSON('passkeys', liste.slice(-5)); // 5 appareils maximum
          return S.json(200, { ok: true });
        } catch (e) { return S.json(400, { erreur: 'Face ID n\'a pas pu être activé.' }); }
      }
      /* --- 4. Se connecter avec Face ID --- */
      case 'faceid-defi': {
        if (await S.bloque(store, cle, now)) return S.json(429, { erreur: 'Trop d\'essais. Réessayez dans 15 minutes.' });
        const options = await generateAuthenticationOptions({ rpID, userVerification: 'required', allowCredentials: [] });
        const id = crypto.randomBytes(16).toString('base64url');
        await store.setJSON('defi-' + id, { defi: options.challenge, exp: now + DEFI_MINUTES * 60e3 });
        return S.json(200, { id, options });
      }
      case 'faceid-verifier': {
        if (await S.bloque(store, cle, now)) return S.json(429, { erreur: 'Trop d\'essais. Réessayez dans 15 minutes.' });
        const id = String(corps.id || '').replace(/[^\w-]/g, '').slice(0, 40);
        const d = id && await store.get('defi-' + id, { type: 'json' });
        if (id) await store.delete('defi-' + id);
        if (!d || d.exp < now) return echec('Trop lent, réessayez.');
        const liste = await passkeys();
        const p = liste.find(x => corps.reponse && x.id === corps.reponse.id);
        if (!p) return echec('Ce téléphone n\'est pas reconnu. Recevez un code par e-mail.');
        try {
          const v = await verifyAuthenticationResponse({
            response: corps.reponse, expectedChallenge: d.defi, expectedOrigin: origine, expectedRPID: rpID, requireUserVerification: true,
            credential: { id: p.id, publicKey: u8(p.cle), counter: p.compteur, transports: p.transports }
          });
          if (!v.verified) throw new Error('refusé');
          p.compteur = v.authenticationInfo.newCounter; p.utilise = now;
          await store.setJSON('passkeys', liste);
          await S.effacerEchecs(store, cle);
          return ouvrirSession();
        } catch (e) { return echec('Face ID refusé.'); }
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
    try { const corps = await req.json(); propre = verifierContenu(corps.contenu); }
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

// /api/photo : POST = envoyer une photo (connecté), GET /api/photo/<id> = la lire (public, mise en cache)
const PHOTO_MAX = 2.5 * 1024 * 1024, PHOTOS_MAX = 300;
export function photo(deps) {
  return async (req, context) => {
    const { env, store } = deps, now = deps.now ? deps.now() : Date.now();
    const url = new URL(req.url);
    if (req.method === 'GET' || req.method === 'HEAD') {
      const id = url.pathname.split('/').pop();
      if (!/^[A-Za-z0-9_-]{20,40}$/.test(id)) return S.json(404, { erreur: 'Photo introuvable.' });
      const ph = await store.getPhoto(id);
      if (!ph) return S.json(404, { erreur: 'Photo introuvable.' });
      return new Response(req.method === 'HEAD' ? null : ph.data, { headers: {
        'Content-Type': ph.type, 'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'"
      } });
    }
    if (req.method !== 'POST') return S.json(405, { erreur: 'Méthode refusée.' });
    if (!S.origineOk(req, env)) return S.json(403, { erreur: 'Origine refusée.' });
    if (!S.sessionValide(S.lireCookie(req, S.COOKIE), env.SESSION_SECRET, now)) return S.json(401, { erreur: 'Session expirée, reconnectez-vous.' });
    if (+(req.headers.get('content-length') || 0) > PHOTO_MAX) return S.json(413, { erreur: 'Photo trop lourde.' });
    const octets = new Uint8Array(await req.arrayBuffer());
    if (!octets.length || octets.length > PHOTO_MAX) return S.json(413, { erreur: 'Photo trop lourde.' });
    const type = S.typeImage(octets);
    if (!type) return S.json(415, { erreur: 'Ce fichier n\'est pas une photo.' });
    if ((await store.nbPhotos()) >= PHOTOS_MAX) return S.json(507, { erreur: 'Trop de photos enregistrées.' });
    const id = crypto.randomBytes(18).toString('base64url');
    await store.putPhoto(id, type, octets);
    return S.json(200, { ok: true, src: 'api/photo/' + id });
  };
}
