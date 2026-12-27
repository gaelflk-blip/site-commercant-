// Cloudflare Pages Function : /api/commande-reglages (Arnaud connecté : horaires, prix, communes, ruptures…)
import { reglages } from '../../serveur/commandes.mjs';
import { deps } from '../../serveur/commandes-deps.mjs';
export function onRequest(ctx) { return reglages(deps(ctx))(ctx.request); }
