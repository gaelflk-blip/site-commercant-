// Cloudflare Pages Function : /api/publier (vérifie la session et le contenu, puis écrit contenu.json sur GitHub)
import { publier } from '../../serveur/handlers.mjs';
export function onRequest({ request, env }) {
  return publier({ env })(request);
}
