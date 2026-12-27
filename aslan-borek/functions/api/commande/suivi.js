// Cloudflare Pages Function : GET /api/commande/suivi?t=… (le client suit sa commande)
import { suivi } from '../../../serveur/commandes.mjs';
import { deps } from '../../../serveur/commandes-deps.mjs';
export function onRequest(ctx) { return suivi(deps(ctx))(ctx.request); }
