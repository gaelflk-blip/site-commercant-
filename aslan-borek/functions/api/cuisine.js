// Cloudflare Pages Function : /api/cuisine (Arnaud connecté : voir, accepter, refuser, livrer les commandes ; pause)
import { cuisine } from '../../serveur/commandes.mjs';
import { deps } from '../../serveur/commandes-deps.mjs';
export function onRequest(ctx) { return cuisine(deps(ctx))(ctx.request); }
