/* Petit stockage clé → valeur dans la base Cloudflare D1 (gratuite).
   D1 a une seule base principale : un code utilisé ou un essai raté est vu tout de suite partout
   (contrairement à Cloudflare KV qui peut mettre une minute à se propager). La table se crée toute seule. */
let pret = null;
export function stockageD1(db) {
  const init = () => (pret ||= db.prepare('CREATE TABLE IF NOT EXISTS admin_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run());
  return {
    async get(k) { await init(); const r = await db.prepare('SELECT v FROM admin_kv WHERE k = ?').bind(k).first(); return r ? JSON.parse(r.v) : null; },
    async setJSON(k, v) { await init(); await db.prepare('INSERT INTO admin_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run(); },
    async delete(k) { await init(); await db.prepare('DELETE FROM admin_kv WHERE k = ?').bind(k).run(); }
  };
}
