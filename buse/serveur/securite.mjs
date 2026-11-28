/* Sécurité de l'admin Büse (fonctions serveur Cloudflare Pages, dossier functions/).
   Rien ici n'est secret : les secrets sont dans les variables d'environnement de Cloudflare.

   Protections :
   1. Pas de mot de passe à retenir : Face ID / empreinte (passkey, impossible à voler ou à deviner,
      inutilisable sur un faux site), ou un code à 6 chiffres envoyé par e-mail
      (10 minutes, 5 essais, une seule utilisation, seulement aux adresses autorisées).
   2. Blocage après trop d'essais ratés (par adresse IP et au total).
   3. Session signée (HMAC), cookie HttpOnly + Secure + SameSite=Strict, 30 jours maximum.
   4. Requêtes acceptées seulement depuis le site lui-même (en-tête Origin).
   5. Contenu vérifié champ par champ : seuls les champs prévus, types et longueurs limités,
      liens Instagram seulement, aucun caractère < ou >.
   6. Le jeton GitHub reste sur le serveur (variables Cloudflare) et n'écrit qu'un seul fichier : contenu.json.
   7. Chaque publication est un commit : on peut revenir en arrière à tout moment. */
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';

export const SESSION_JOURS = 30; // on reste connecté 30 jours sur son téléphone (« Quitter » pour sortir)
const ESSAIS_IP = 5, FENETRE_IP_MIN = 15;      // 5 essais ratés par IP en 15 min
const ESSAIS_TOTAL = 20, FENETRE_TOTAL_MIN = 60; // 20 essais ratés au total en 1 h → admin fermé 1 h

/* ---------- Réponses ---------- */
export function json(status, data, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra }
  });
}

/* ---------- Origine : la requête doit venir du site lui-même ---------- */
export function origineOk(req, env) {
  const o = req.headers.get('origin');
  if (!o) return false;
  const permis = [env.ADMIN_ORIGINE, env.URL].filter(Boolean).map(u => new URL(u).origin);
  try { return permis.includes(new URL(o).origin); } catch { return false; }
}
export function ip(req, context) {
  return (context && context.ip) || req.headers.get('cf-connecting-ip') || 'inconnue';
}

/* ---------- Code reçu par e-mail ---------- */
export const CODE_MINUTES = 10, CODE_ESSAIS = 5, ENVOIS_MAX = 3, ENVOIS_FENETRE_MIN = 15;
export function nouveauCode() { return String(crypto.randomInt(0, 1e6)).padStart(6, '0'); }
// on ne garde jamais le code en clair, seulement son empreinte (HMAC avec le secret du site)
export function empreinteCode(secret, email, code) { return crypto.createHmac('sha256', secret).update(email + '|' + code).digest('base64url'); }
export function egal(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
export function cleEmail(email) { return crypto.createHash('sha256').update(email).digest('base64url').slice(0, 24); }
export function emailNormal(e) { return typeof e === 'string' ? e.trim().toLowerCase().slice(0, 200) : ''; }
export function emailAutorise(env, email) {
  return !!email && String(env.ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean).includes(email);
}
export async function envoyerCode(env, email, code, fetchFn = fetch) {
  // test sur l'ordinateur uniquement (adresse localhost, pas de clé e-mail) : le code s'affiche dans le terminal
  if (!env.EMAIL_API_KEY && /^http:\/\/localhost:\d+$/.test(env.ADMIN_ORIGINE || '')) { console.log(`[test] code pour ${email} : ${code}`); return; }
  // service d'envoi d'e-mails Resend (gratuit jusqu'à 3 000 e-mails par mois)
  const r = await fetchFn('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.EMAIL_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.EMAIL_FROM, to: [email],
      subject: `Votre code Büse : ${code}`,
      text: `Votre code pour modifier le site Büse : ${code}\n\nIl est valable ${CODE_MINUTES} minutes.\nSi vous n'avez rien demandé, ignorez cet e-mail : personne ne peut entrer sans ce code.`
    })
  });
  if (!r.ok) throw new Error('envoi e-mail ' + r.status);
}

/* ---------- Face ID / empreinte (passkeys, WebAuthn) ---------- */
export function rp(env) {
  const u = new URL(env.ADMIN_ORIGINE || env.URL);
  return { rpID: u.hostname, origine: u.origin, rpName: env.NOM_SITE || 'Admin du site' };
}

/* ---------- Session signée ---------- */
export function creerSession(secret, maintenant = Date.now()) {
  const data = Buffer.from(JSON.stringify({ exp: maintenant + SESSION_JOURS * 86400e3, n: crypto.randomBytes(12).toString('base64url') })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return data + '.' + sig;
}
export function sessionValide(jeton, secret, maintenant = Date.now()) {
  if (!jeton || !secret) return false;
  const [data, sig] = String(jeton).split('.');
  if (!data || !sig) return false;
  const attendu = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(attendu);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(data, 'base64url').toString()).exp > maintenant; } catch { return false; }
}
export function lireCookie(req, nom) {
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(nom + '='));
  return m ? decodeURIComponent(m.slice(nom.length + 1)) : '';
}
export const COOKIE = '__Host-buse-admin';
export function cookieSession(jeton) {
  return `${COOKIE}=${jeton}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_JOURS * 86400}`;
}
export function cookieEfface() { return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`; }

/* ---------- Blocage après trop d'essais (stockage Cloudflare D1) ---------- */
export async function bloque(store, cleIp, maintenant = Date.now()) {
  const total = (await store.get('echecs-total', { type: 'json' })) || [];
  const parIp = (await store.get('echecs-' + cleIp, { type: 'json' })) || [];
  const recentsTotal = total.filter(t => t > maintenant - FENETRE_TOTAL_MIN * 60e3);
  const recentsIp = parIp.filter(t => t > maintenant - FENETRE_IP_MIN * 60e3);
  return recentsIp.length >= ESSAIS_IP || recentsTotal.length >= ESSAIS_TOTAL;
}
export async function noterEchec(store, cleIp, maintenant = Date.now()) {
  for (const [k, min] of [['echecs-total', FENETRE_TOTAL_MIN], ['echecs-' + cleIp, FENETRE_IP_MIN]]) {
    const l = ((await store.get(k, { type: 'json' })) || []).filter(t => t > maintenant - min * 60e3);
    l.push(maintenant); await store.setJSON(k, l.slice(-50));
  }
}
export async function effacerEchecs(store, cleIp) { await store.delete('echecs-' + cleIp); }

/* ---------- Vérification du contenu envoyé ---------- */
const TEXTE_OK = /^[^<>\u0000-\u001f\u007f]*$/; // pas de balise HTML, pas de caractère de contrôle
function texte(v, max, obligatoire) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') throw new Error('texte attendu');
  v = v.trim();
  if (obligatoire && !v) throw new Error('texte vide');
  if (v.length > max || !TEXTE_OK.test(v)) throw new Error('texte refusé');
  return v;
}
function prix(v) {
  if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 100) throw new Error('prix refusé');
  return Math.round(v * 100) / 100;
}
function liste(v, max, fn) {
  if (!Array.isArray(v) || v.length > max) throw new Error('liste refusée');
  return v.map(fn);
}
const IG = /^https:\/\/(www\.)?instagram\.com\/(p|reel)\/[A-Za-z0-9_-]{5,40}\/?(\?[A-Za-z0-9=&_-]{0,80})?$/;

export function verifierContenu(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error('contenu refusé');
  const boisson = d => {
    if (!d || typeof d !== 'object') throw new Error('boisson refusée');
    const o = { nom: texte(d.nom, 60, true), prix: prix(d.prix), detail: texte(d.detail, 120) };
    if (d.masque === true) o.masque = true;
    return o;
  };
  const k = c.carte || {};
  return {
    saison: c.saison === 'hiver' ? 'hiver' : 'normale',
    annonce: { afficher: c.annonce && c.annonce.afficher === true, texte: texte(c.annonce && c.annonce.texte, 90) },
    carte: {
      coffee: liste(k.coffee || [], 40, boisson),
      sans_cafe: liste(k.sans_cafe || [], 40, boisson),
      specials: liste(k.specials || [], 40, boisson),
      hiver: liste(k.hiver || [], 40, boisson),
      options: liste(k.options || [], 20, d => ({ ...boisson(d), en_hiver: d.en_hiver !== false }))
    },
    marches: liste(c.marches || [], 12, m => ({ nom: texte(m && m.nom, 80, true), quand: texte(m && m.quand, 80), adresse: texte(m && m.adresse, 140) })),
    instagram: liste(c.instagram || [], 6, x => {
      const lien = texte(x && x.lien, 200, true);
      if (!IG.test(lien)) throw new Error('lien Instagram refusé');
      return { lien };
    })
  };
}

/* ---------- Écriture du fichier sur GitHub ---------- */
export async function ecrireSurGithub(env, contenu, fetchFn = fetch) {
  const repo = env.GITHUB_REPO, branche = env.GITHUB_BRANCH, chemin = env.CONTENU_CHEMIN || 'buse/contenu.json';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !env.GITHUB_TOKEN) throw new Error('configuration GitHub manquante');
  const url = `https://api.github.com/repos/${repo}/contents/${chemin.split('/').map(encodeURIComponent).join('/')}`;
  const h = { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'buse-admin' };
  const r1 = await fetchFn(`${url}?ref=${encodeURIComponent(branche)}`, { headers: h });
  if (!r1.ok) throw new Error('lecture GitHub ' + r1.status);
  const { sha } = await r1.json();
  const r2 = await fetchFn(url, {
    method: 'PUT', headers: { ...h, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Admin Büse : mise à jour de la carte',
      content: Buffer.from(JSON.stringify(contenu, null, 2) + '\n').toString('base64'),
      sha, branch: branche
    })
  });
  if (!r2.ok) throw new Error('écriture GitHub ' + r2.status);
}
