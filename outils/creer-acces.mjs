/* Prépare la configuration de l'admin d'un commerçant sur Netlify.
   node outils/creer-acces.mjs "Büse" adresse@du-commercant.be
   → affiche les valeurs à coller dans Netlify (Site configuration > Environment variables).
   Ne jamais mettre ces valeurs dans le dépôt (il est public). */
import crypto from 'node:crypto';

const nom = process.argv[2] || 'Commerçant', email = (process.argv[3] || 'adresse@du-commercant.be').toLowerCase();
console.log(`
=== À coller dans Netlify : Site configuration > Environment variables ===
ADMIN_EMAILS     = ${email}            (plusieurs adresses : séparées par des virgules)
SESSION_SECRET   = ${crypto.randomBytes(32).toString('base64url')}
NOM_SITE         = Admin ${nom}
EMAIL_API_KEY    = (clé du service d'e-mails Resend, gratuit jusqu'à 3 000 e-mails/mois)
EMAIL_FROM       = ${nom} <admin@le-domaine-du-site.be>   (domaine vérifié dans Resend)
GITHUB_REPO      = (ex. gaelflk-blip/site-buse)
GITHUB_BRANCH    = (ex. main)
CONTENU_CHEMIN   = (ex. contenu.json)
GITHUB_TOKEN     = (jeton GitHub « fine-grained » : ce dépôt seulement, Contents: Read and write)

=== Pour le commerçant ===
1. Ouvrir https://le-domaine-du-site.be/admin/ sur son téléphone, l'ajouter à l'écran d'accueil.
2. Taper son adresse ${email}, recopier le code reçu par e-mail.
3. Appuyer sur « Activer Face ID ». Ensuite : un geste pour entrer.
`);
