// Cloudflare Pages Function : POST /api/commande (le client commande ; le prix est recalculé ici, puis paiement Mollie)
import { creer } from '../../../serveur/commandes.mjs';
import { deps } from '../../../serveur/commandes-deps.mjs';
export function onRequest(ctx) { return creer(deps(ctx))(ctx.request); }
