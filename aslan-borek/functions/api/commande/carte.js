// Cloudflare Pages Function : GET /api/commande/carte (produits, prix, créneaux du jour, ouvert ou fermé)
import { carte } from '../../../serveur/commandes.mjs';
import { deps } from '../../../serveur/commandes-deps.mjs';
export function onRequest(ctx) { return carte(deps(ctx))(ctx.request); }
