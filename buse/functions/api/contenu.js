// Cloudflare Pages Function : /api/contenu (la carte publiée depuis l'admin)
import { lireContenu } from '../../serveur/handlers.mjs';
import { stockageD1 } from '../../serveur/stockage-d1.mjs';
export function onRequest({ request, env }) {
  return lireContenu({ store: stockageD1(env.ADMIN_DB) })(request);
}
