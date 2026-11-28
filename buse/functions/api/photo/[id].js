// Cloudflare Pages Function : GET /api/photo/<id> (afficher une photo envoyée depuis l'admin)
import { photo } from '../../../serveur/handlers.mjs';
import { stockageD1 } from '../../../serveur/stockage-d1.mjs';
export function onRequest({ request, env }) {
  return photo({ env, store: stockageD1(env.ADMIN_DB) })(request);
}
