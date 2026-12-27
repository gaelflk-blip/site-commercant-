// Ce que les fonctions de la commande en ligne reçoivent (base D1, réglages, lecture de contenu.json)
export function deps({ request, env }) {
  return {
    env, db: env.ADMIN_DB,
    assets: async (chemin) => { const r = await env.ASSETS.fetch(new URL(chemin, request.url)); if (!r.ok) throw new Error(r.status); return r.json(); }
  };
}
