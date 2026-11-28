// Cloudflare Pages Function : /api/connexion (code par e-mail, Face ID, session)
import { connexion } from '../../serveur/handlers.mjs';
import { stockageD1 } from '../../serveur/stockage-d1.mjs';
export function onRequest({ request, env }) {
  return connexion({ env, store: stockageD1(env.ADMIN_DB) })(request, { ip: request.headers.get('cf-connecting-ip') });
}
