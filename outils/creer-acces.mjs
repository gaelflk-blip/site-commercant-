/* Prépare la configuration de l'admin d'un commerçant sur Cloudflare Pages.
   node outils/creer-acces.mjs "Büse" adresse@du-commercant.be
   → affiche les valeurs à coller dans Cloudflare (Workers & Pages > le site > Settings > Variables and Secrets).
   Ne jamais mettre ces valeurs dans le dépôt (il est public). */
import crypto from 'node:crypto';

const nom = process.argv[2] || 'Commerçant', email = (process.argv[3] || 'adresse@du-commercant.be').toLowerCase();
console.log(`
=== À coller dans Cloudflare : Workers & Pages > le site > Settings > Variables and Secrets (type « Secret ») ===
ADMIN_ORIGINE    = https://le-domaine-du-site.be   (l'adresse exacte du site, sans / à la fin)
ADMIN_EMAILS     = ${email}            (plusieurs adresses : séparées par des virgules)
SESSION_SECRET   = ${crypto.randomBytes(32).toString('base64url')}
NOM_SITE         = Admin ${nom}
NOM_COMMERCE     = ${nom}               (dans l'objet de l'e-mail : « Votre code ${nom} : 123456 »)
EMAIL_API_KEY    = (clé API de ton compte Brevo : Brevo > SMTP & API > Clés API > Générer)
EMAIL_FROM       = ${nom} <une-adresse@validee-dans-brevo.be>   (Brevo > Expéditeurs : adresse ou domaine validé)

=== Une fois dans Cloudflare ===
Storage & Databases > D1 > créer la base « buse-admin », puis la relier au site sous le nom ADMIN_DB
(Settings > Bindings > D1 database). La table se crée toute seule.

=== Pour le commerçant ===
1. Ouvrir https://le-domaine-du-site.be/admin/ sur son téléphone, l'ajouter à l'écran d'accueil.
2. Taper son adresse ${email}, recopier le code reçu par e-mail.
3. C'est tout : il reste connecté 30 jours sur ce téléphone. Nouveau téléphone : nouveau code.
`);
