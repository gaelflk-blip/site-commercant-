/* Petit stockage clé → valeur dans la base Cloudflare D1 (gratuite).
   D1 a une seule base principale : un code utilisé ou un essai raté est vu tout de suite partout
   (contrairement à Cloudflare KV qui peut mettre une minute à se propager). La table se crée toute seule. */
let pret = null, pretP = null;
export function stockageD1(db) {
  const initP = () => (pretP ||= db.prepare('CREATE TABLE IF NOT EXISTS admin_photos (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, cree INTEGER NOT NULL)').run());
  const init = () => (pret ||= db.prepare('CREATE TABLE IF NOT EXISTS admin_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run());
  return {
    async get(k) { await init(); const r = await db.prepare('SELECT v FROM admin_kv WHERE k = ?').bind(k).first(); return r ? JSON.parse(r.v) : null; },
    async setJSON(k, v) { await init(); await db.prepare('INSERT INTO admin_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run(); },
    async delete(k) { await init(); await db.prepare('DELETE FROM admin_kv WHERE k = ?').bind(k).run(); },
    // photos envoyées depuis l'admin (gardées en binaire, jamais modifiées : une nouvelle photo = un nouvel identifiant)
    async putPhoto(id, type, octets) { await initP(); await db.prepare('INSERT INTO admin_photos (id, type, data, cree) VALUES (?, ?, ?, ?)').bind(id, type, octets, Date.now()).run(); },
    async getPhoto(id) { await initP(); const r = await db.prepare('SELECT type, data FROM admin_photos WHERE id = ?').bind(id).first(); return r ? { type: r.type, data: r.data instanceof ArrayBuffer ? new Uint8Array(r.data) : new Uint8Array(r.data) } : null; }, // D1 rend un BLOB sous forme de liste de nombres
    async nbPhotos() { await initP(); const r = await db.prepare('SELECT COUNT(*) AS n FROM admin_photos').first(); return r ? r.n : 0; }
  };
}
