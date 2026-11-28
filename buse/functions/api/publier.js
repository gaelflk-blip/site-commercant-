// Cloudflare Pages Function : /api/publier (vérifie la session et le contenu, puis l'enregistre dans la base)
import { publier } from '../../serveur/handlers.mjs';
import { stockageD1 } from '../../serveur/stockage-d1.mjs';
export function onRequest({ request, env }) {
  return publier({ env, store: stockageD1(env.ADMIN_DB) })(request);
}
