// Cloudflare Pages Function : POST /api/mollie (Mollie prévient qu'un paiement a changé ; on redemande le statut à Mollie)
import { webhookMollie } from '../../serveur/commandes.mjs';
import { deps } from '../../serveur/commandes-deps.mjs';
export function onRequest(ctx) { return webhookMollie(deps(ctx))(ctx.request); }
