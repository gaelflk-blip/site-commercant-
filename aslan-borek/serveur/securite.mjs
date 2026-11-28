/* Sécurité de l'admin d'un commerçant (fonctions serveur Cloudflare Pages, dossier functions/).
   Ce fichier est le même pour tous les sites ; seul schema.mjs (ce qu'on a le droit de publier) change.
   Rien ici n'est secret : les secrets sont dans les variables d'environnement de Cloudflare.

   Protections :
   1. Pas de mot de passe à retenir : un code à 6 chiffres envoyé par e-mail
      (10 minutes, 5 essais, une seule utilisation, seulement aux adresses autorisées),
      et en bonus Face ID / empreinte (passkey : impossible à voler ou à deviner, inutilisable sur un faux site).
   2. Blocage après trop d'essais ratés (par adresse IP et au total).
   3. Session signée (HMAC), cookie HttpOnly + Secure + SameSite=Strict, 30 jours maximum.
   4. Requêtes acceptées seulement depuis le site lui-même (en-tête Origin).
   5. Contenu vérifié champ par champ : seuls les champs prévus, types et longueurs limités,
      liens Instagram seulement, aucun caractère < ou >.
   6. La carte est gardée dans la base Cloudflare, avec ses 10 versions précédentes (retour en arrière possible). */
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
  const sujet = `Votre code ${env.NOM_COMMERCE || ''} : ${code}`.replace('  ', ' ');
  const texte = `Votre code pour modifier le site ${env.NOM_COMMERCE || ''} : ${code}\n\nIl est valable ${CODE_MINUTES} minutes.\nSi vous n'avez rien demandé, ignorez cet e-mail : personne ne peut entrer sans ce code.`;
  let r;
  if ((env.EMAIL_SERVICE || 'brevo') === 'brevo') {
    // Brevo (compte de Gaël, gratuit jusqu'à 300 e-mails par jour). EMAIL_FROM : une adresse validée dans Brevo (Expéditeurs).
    const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(env.EMAIL_FROM || '');
    r = await fetchFn('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.EMAIL_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: m ? { name: m[1] || env.NOM_COMMERCE || 'Admin', email: m[2] } : { name: env.NOM_COMMERCE || 'Admin', email: env.EMAIL_FROM },
        to: [{ email }], subject: sujet, textContent: texte
      })
    });
  } else {
    // Resend, si un jour on préfère ce service (EMAIL_SERVICE=resend)
    r = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.EMAIL_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [email], subject: sujet, text: texte })
    });
  }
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
export const COOKIE = '__Host-admin';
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
export function texte(v, max, obligatoire) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') throw new Error('texte attendu');
  v = v.trim();
  if (obligatoire && !v) throw new Error('texte vide');
  if (v.length > max || !TEXTE_OK.test(v)) throw new Error('texte refusé');
  return v;
}
export function prix(v) {
  if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 100) throw new Error('prix refusé');
  return Math.round(v * 100) / 100;
}
export function liste(v, max, fn) {
  if (!Array.isArray(v) || v.length > max) throw new Error('liste refusée');
  return v.map(fn);
}
export const IG = /^https:\/\/(www\.)?instagram\.com\/(p|reel)\/[A-Za-z0-9_-]{5,40}\/?(\?[A-Za-z0-9=&_-]{0,80})?$/;

/* Photos et textes modifiables depuis l'admin */
export const SRC_PHOTO = /^(img\/[\w.-]{1,80}\.(webp|jpe?g|png)|api\/photo\/[A-Za-z0-9_-]{20,40})$/;
const TEXTE_LIGNES = /^[^<>\u0000-\u0009\u000b-\u001f\u007f]*$/; // comme texte(), mais les retours à la ligne sont permis
function entier(v, min, max, defaut) { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut; }
export function photos(v, slots) {
  if (v === undefined || v === null) return {};
  if (typeof v !== 'object' || Array.isArray(v)) throw new Error('photos refusées');
  const o = {};
  for (const k of Object.keys(v)) {
    if (!slots.includes(k)) continue; // emplacement inconnu : ignoré
    const p = v[k];
    if (!p || typeof p !== 'object') throw new Error('photo refusée');
    const src = texte(p.src, 120, true);
    if (!SRC_PHOTO.test(src)) throw new Error('photo refusée');
    o[k] = { src, x: entier(p.x, 0, 100, 50), y: entier(p.y, 0, 100, 50) };
    if (p.alt) o[k].alt = texte(p.alt, 160);
  }
  return o;
}
export function textes(v, specs) { // specs : { identifiant: longueur maximale }
  if (v === undefined || v === null) return {};
  if (typeof v !== 'object' || Array.isArray(v)) throw new Error('textes refusés');
  const o = {};
  for (const k of Object.keys(v)) {
    if (!(k in specs)) continue;
    if (typeof v[k] !== 'string') throw new Error('texte refusé');
    const t = v[k].replace(/\r/g, '').trim();
    if (!t || t.length > specs[k] || !TEXTE_LIGNES.test(t) || (t.match(/\n/g) || []).length > 3) throw new Error('texte refusé');
    o[k] = t;
  }
  return o;
}
export function bibliotheque(v) {
  return liste(v || [], 80, x => { const s = texte(x, 120, true); if (!/^api\/photo\/[A-Za-z0-9_-]{20,40}$/.test(s)) throw new Error('photo refusée'); return s; });
}

/* Reconnaître une vraie image à ses premiers octets (on ne croit jamais le nom ni le type annoncé) */
export function typeImage(u8) {
  if (u8.length > 3 && u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return 'image/jpeg';
  if (u8.length > 8 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return 'image/png';
  if (u8.length > 12 && String.fromCharCode(...u8.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...u8.subarray(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
