// Cloudflare Pages Function : POST /api/photo (envoyer une photo depuis l'admin, connecté seulement)
import { photo } from '../../serveur/handlers.mjs';
import { stockageD1 } from '../../serveur/stockage-d1.mjs';
export function onRequest({ request, env }) {
  return photo({ env, store: stockageD1(env.ADMIN_DB) })(request);
}
