# Mémoire du projet : sites pour commerçants

Ce fichier est lu à chaque session. Il résume la méthode, les choix de design et les leçons apprises.
Mets-le à jour quand une décision change.

## Le projet

- Gaël crée des sites vitrines pour des commerçants (marchés, food trucks, cafés) en Belgique, surtout à Bruxelles.
- Il a déjà son statut d'indépendant et facture. Prix visé : 250 à 350 € (formule Essentiel ~250 €, Premium ~350-450 €, suivi optionnel 15-25 €/mois).
- Gaël écrit en français familier, souvent depuis son iPhone. Réponds en français simple, avec des captures ou des vidéos du rendu.
- Les sites sont prévisualisés sur GitHub Pages (branche `claude/amazing-noether-no3jhv`), puis hébergés ailleurs à la livraison. Le dépôt est public.
- Un dossier par commerçant : `aslan-borek/`, `buse/`. La page `index.html` à la racine liste les sites.
- Avant de publier pour de vrai, Gaël montre le site au commerçant et récupère les dernières infos.

## Sites réalisés

| Site | Univers | Signature |
|---|---|---|
| `aslan-borek/` (food truck börek, Citroën Type H) | Rouge du logo, doré, bleu « carreaux de ciment », crème. Police Bricolage Grotesque + Figtree. Lion du logo en sticker | Affiche rouge avec « ASLAN BÖREK » géant, badge doré fixe, 3 étoiles. Sections en cartes de couleur arrondies. Vidéos Gemini des étapes. Page `traiteur/` avec formulaire de devis |
| `buse/` (café ambulant, Piaggio Ape noir) | Noir, blanc, rouge, rose des gobelets. Lilita One (titres), Space Mono (style menu papier), Figtree | Les 3 grains du logo tombent dans le « U » qui sourit, puis le sourire se remplit de café. Carte façon menu papier imprimé. Boissons signature en cartes de couleur. Plan technique rouge du camion. Section événements privés |

**Büse, roue des boissons** (v17, idée de Gaël d'après une pub façon Starbucks ; remplace les 4 cartes « signature » dans `#carte`, prototype d'origine dans `buse/roue/`) : `roue.js` ; mot géant de la boisson, gobelets noirs à couvercle avec logo Büse blanc (comme ses vrais gobelets chauds, SVG + `img/logo-blanc.webp`) sur un grand cercle qui tourne (GSAP), fond de la couleur de la boisson, tourne seul toutes les 3,6 s seulement quand elle est visible et jusqu'au premier geste, flèches, glisser, clavier. Liste par saison (`ROUE.hiver` / `ROUE.ete`) ; **prix et disponibilité lus dans la carte** (contenu.json / admin, `masque` = retirée de la roue), description = champ « détail » de la carte s'il est rempli, sinon texte de `roue.js` (validé par Büse le 5/12/2026). `contenu.js` appelle `window.roueMaj(c)`. Photo `carte-boisson` retirée de l'admin. À faire : vrais gobelets détourés (Gemini), choix des boissons de la roue dans l'admin.

**Büse, infos reçues (1er décembre 2026)** : exploitant Burhan Köse, « Büse coffee », indépendant en personne physique, Rue Colonel Bourg 115 boîte A03, 1140 Evere, BCE/TVA BE 1041.199.087, buse.coffee@outlook.com, +32 478 52 05 48 (mentions légales, vie privée, formulaire événements, JSON-LD téléphone + e-mail) ; Ube = « patate douce violette, ube et vanille Bourbon de Madagascar » (détail de la carte) ; Extra shot +0,50 € confirmé ; marché : **Flagey, le week-end, 8 h – 14 h** (contenu.json + « Nous trouver ») ; nouvelles photos du camion aux étangs (`img/camion-flagey.webp`, `camion-flagey-2.webp` non utilisée, une 3e avec une personne de profil non utilisée) ; **vraie vidéo** (pas d'IA, donc pas de mention) du lever de soleil aux étangs dans « Nous trouver » (`video/flagey.mp4`, 22 s coupées, jouée seulement quand elle est visible).

**Büse, domaines (21/12/2026)** : Gaël a acheté par erreur **busecoffe.be** (un seul « e ») chez OVH ; il le garde comme **redirection** vers le vrai domaine **busecoffee.be** (à acheter). À faire au branchement : ajouter busecoffe.be dans Cloudflare et le rediriger (301) vers https://busecoffee.be.

**Büse, carte de saison** : `<html data-saison="hiver">` n'affiche que la carte d'hiver (classes `.hiver` / `.ete` sur la carte papier, les cartes boissons et le Sirop). Pour revenir à la carte normale : retirer l'attribut et remettre dans le JSON-LD les sections No beans, Specials et le Sirop (Coffee reste toute l'année) (voir le commit « carte d'hiver » v10 dans l'historique).

**Aslan Börek, infos reçues d'Arnaud** : exploitant Arnaud Charpentier, indépendant en personne physique, BCE BE 0703.878.619 (dans les mentions légales) ; marchés : Place des Chasseurs Ardennais, Place Dumon, Place Flagey, Place du Luxembourg, Place du Châtelain (dans `contenu.json`, horaires reçus, **jours encore inconnus**) ; siège Avenue des Lièvres 6, 1970 Wezembeek-Oppem ; assujetti TVA ; traiteur : minimum 30 invités, se déplace partout ; nouvelle photo (Type H dans une salle, table dressée « Bon appétit », camion un peu flou) recadrée en `img/traiteur-table.webp` dans la partie Traiteur, à la place de `comptoir-evenement.webp` (choix de Gaël).

**Aslan, mise en ligne (21/12/2026)** : domaines achetés chez OVH par Gaël, au nom d'Arnaud : **aslanborek.be** (principal) + aslanborek.com (à rediriger vers le .be). Site préparé : URLs github.io → https://aslanborek.be/ (canonical, og, JSON-LD), `noindex` retiré des pages publiques (gardé sur mentions/vie privée/admin), `robots.txt` + `sitemap.xml` dans `aslan-borek/`, `_headers` met `noindex` sur `*.pages.dev`, hébergeur = Cloudflare dans mentions et vie privée. Base D1 `aslan-borek-admin` créée (ID dans `wrangler.toml`). **22/12 : en ligne** — aslanborek.be actif sur Cloudflare (DNSSEC OVH désactivé, serveurs katja/nico.ns.cloudflare.com), domaines personnalisés aslanborek.be + www ajoutés. Leçon : avec un `wrangler.toml`, le tableau de bord n'accepte que des **secrets** ; une `[vars]` poussée efface les variables du même nom → `ADMIN_ORIGINE`, `NOM_SITE`, `NOM_COMMERCE` dans `[vars]`, et en secrets `ADMIN_EMAILS`, `EMAIL_FROM` (e-mails, dépôt public), `SESSION_SECRET`, `EMAIL_API_KEY`. **aslanborek.com** : dans Cloudflare (mêmes serveurs katja/nico), A `@` et `www` → 192.0.2.1 proxifiés, règle de redirection 301 « vers aslanborek.be » (`concat("https://aslanborek.be", http.request.uri.path)`, chaîne de requête conservée). Admin : `ADMIN_EMAILS` = Gaël + aslan.borek.bxl@gmail.com. QR codes dans `livraison/`. Reste : supprimer le projet Pages « site-commercant » créé par erreur, fiche Google, expéditeur Brevo @aslanborek.be. Ancien reste : projet Pages (racine `aslan-borek`, build `npm install`, sortie `.`), variables (ADMIN_ORIGINE=https://aslanborek.be, ADMIN_EMAILS, SESSION_SECRET, EMAIL_API_KEY, EMAIL_FROM, NOM_SITE, NOM_COMMERCE), domaine personnalisé, fiche Google. L'aperçu GitHub Pages n'a plus de noindex : le canonical pointe vers aslanborek.be.

**Aslan, critique Impeccable (v27, choix de Gaël « plus sobre »)** : bloc « Où est le camion » avec bouton Instagram « Voir où on est cette semaine » + Appeler, barre mobile à 2 boutons ; 3 étoiles, badge fixe, plus de petits titres « ★ », de numéros dans la carte, de barre de progression ni de curseur perso ; faïence bleue en filigrane sur `#camion` et `.events` ; marchés = « La tournée du lion » (v30, Gaël voulait « plus moderne » que les carreaux de travers) : liste éditoriale, une ligne par place (nom géant crème, heures dorées, commune, rond avec flèche), la ligne se remplit de rouge au survol/toucher et la carte Google s'ouvre dans la ligne (après accord cookies ; la place touchée avant d'accepter s'ouvre ensuite) ; `format-detection` pour éviter les soulignés automatiques de l'iPhone ; page `traiteur/` au même style (affiche rouge arrondie, cartes, section faïence) avec confirmation « Votre message est prêt » + « Copier le message ».

**Aslan, demandes d'Arnaud (29/11)** : petite photo du camion (`camion-profil`, `camion-2`) retirée, il reste vidéo + photo du marché côte à côte ; « Ils nous ont fait confiance » sous Événements, mis en avant (v34) : grand titre en capitales + deux bandeaux croisés (bleu et rouge) qui défilent en sens inverse (noms en texte, pas les logos : Hangar Bruxelles, Festival Art Rock, Fête de la Musique Bruxelles, La Friche Gourmande, Water Lantern Festival, Festival du Chant de Marin, Hellfest, Festival Bobital, Brussels Food Festival, British School of Brussels). Leçon : une `transition` CSS sur `transform` bloque les animations GSAP (photo restée décalée) → utiliser la propriété `scale` pour le survol.

Infos encore manquantes : voir les champs `[entre crochets]` surlignés en jaune dans les `mentions-legales.html`, et les commentaires `À COMPLÉTER` dans le code.

## Méthode de design (ce qui marche)

1. **Partir de l'univers réel du commerçant** : couleurs du logo, du camion, des gobelets, de son menu papier. Chaque site doit être reconnaissable et différent des autres. Ne pas copier les sites de référence.
2. **Références** que Gaël aime (Awwwards) : TÒPAS, Burrito Madre, Délice. Leur secret, c'est la personnalité, pas le nombre d'animations : typo géante, couleurs franches, produit ou mascotte en héros, bandeau penché, sections en cartes arrondies.
3. **Une seule signature forte en haut de page**, le reste sobre. Gaël veut « beau, fluide, moderne, pas surchargé ».
4. **Le logo est un matériau** : le découper (sticker, grains séparés, masque du sourire) pour l'animer.
5. **Une couleur par section**, deux sections voisines jamais de la même couleur.
6. **Textes courts et percutants** (« On étale. On garnit. On dore. », « Cherchez le lion rouge. »). Jamais de fait inventé : prix, lieux, avis, années, ingrédients doivent venir du commerçant ou de ses photos.
7. **Pas de photo où un visage est reconnaissable** sans accord.
9. **Les vidéos IA d'Aslan, Gaël les trouve magnifiques : on les garde** (avec la pastille « Animé par IA »). Ne pas juger un site en le comparant à l'autre : chaque produit a son univers (Büse = photos téléphone et objets ; Aslan = vidéos de cuisson soignées).
8. Gaël a trouvé le börek détouré géant « trop » : éviter les détourages IA en très grand, ils manquent de netteté.

## Technique (stack et règles)

- HTML + CSS inline + JS, sans framework. **GSAP 3.15.1** (ScrollTrigger, SplitText) et **Lenis 1.3.27**, copiés dans `vendor/` depuis npm (jsDelivr et unpkg sont bloqués ici, npm fonctionne).
- **Polices hébergées sur le site** (`fonts/`, téléchargées depuis Google Fonts) : aucun appel à Google, donc pas de cookie.
- **Numéros de version `?v=N`** sur tous les fichiers. À augmenter à chaque mise à jour, sinon Chrome sur iPhone garde l'ancienne version (GitHub Pages met en cache 10 minutes). Donner à Gaël le lien avec `?v=N`.
- Tester avec Playwright (`python3 -m http.server 8765` à la racine du dépôt) : ordinateur 1440×860 et `devices['iPhone 13']`, processeur ralenti ×4 (`Emulation.setCPUThrottlingRate`). Vérifier : pas d'erreur console, `scrollWidth` = largeur d'écran, aucun élément resté caché après défilement, contrastes, focus clavier, `reducedMotion:'reduce'`.
- Les commandes avec `rm -rf` sur des variables ou des sous-shells complexes sont bloquées par la sécurité : écrire les scripts dans des fichiers et utiliser des chemins explicites.

## Leçons apprises (bugs déjà rencontrés)

- **Vidéo pilotée par le défilement** (scrub) : Gaël ne l'aime pas (« elle recule quand je remonte ») et ça saccade sur iPhone. Utiliser une **vraie vidéo** `<video muted playsinline>` en lecture automatique, jouée une fois, mise en pause hors écran, jamais rembobinée au défilement.
- **Une seule vidéo à la fois** (la plus visible). Plusieurs vidéos décodées ensemble = saccades.
- **Mode Économie d'énergie iPhone** : la lecture automatique est bloquée. Prévoir un bouton « Voir la vidéo » et lancer la vidéo au premier contact avec l'écran.
- **Ne jamais cacher le titre ou l'image principale en attendant le JavaScript** (`visibility:hidden`) : écran vide de 2 à 3 s en 4G. Animer depuis un état visible.
- **GSAP et les transformations CSS** : si un élément a déjà un `transform` en CSS, GSAP l'additionne. Positionner avec GSAP (`xPercent`, `yPercent`) ou mettre un conteneur.
- **SplitText avec `mask`** coupe les accents (trémas du Ö) : `revert()` après l'intro, et un interligne d'au moins 0.9 sur les titres géants.
- `html{scroll-behavior:smooth}` + Lenis = conflit : ajouter `html.lenis{scroll-behavior:auto}`. Lenis désactivé sur écran tactile.
- `overflow-x:clip` n'existe pas avant iOS 16 : mettre `overflow-x:hidden` avant.
- **WebGL** (photo en relief) : ne redessiner que si quelque chose bouge, résolution 1× sur téléphone, gérer `webglcontextlost`.
- La barre fixe « Appeler » sur mobile ne doit pas cacher les boutons du haut : l'afficher seulement après le haut de page.
- Une image en niveaux de gris sans canal alpha ne marche pas comme masque CSS : la convertir en PNG avec transparence.
- Contenu qui apparaît au défilement (`.reveal` à opacité 0) : l'afficher tout de suite s'il reçoit le focus **au clavier** (`:focus-visible`), pas au clic souris (sinon l'élément bouge pendant le clic et le clic est perdu).
- **Apparitions au défilement : animer `opacity`, pas `autoAlpha`** (qui met `visibility:hidden` : liens et champs deviennent inatteignables au clavier). Et ne pas relancer l'animation d'un élément déjà affiché par le focus (`data-shown`).
- **Réseau lent (vrai site, 4G)** : si les scripts arrivent après 2,5 s, la classe `.anim` est retirée ; tout doit rester beau sans elle (le bandeau défile alors en CSS sur une ligne, au lieu de passer sur 3 lignes). Tester avec les scripts retardés de 3,5 s. Styles du bandeau sur les enfants directs seulement (`.marquee-track > span`).
- Formulaires : vérifier les valeurs (date à venir, minimum, e-mail ou téléphone), message sous chaque champ avec `aria-invalid` et `aria-describedby`, confirmation en `role="status"`. Ouvrir un lien externe pendant le clic, pas après une promesse (Safari bloque).

## Médias et IA

- **Higgsfield** : compte gratuit (10 crédits), les vidéos exigent un abonnement payant. Gaël ne veut pas dépenser de crédits pour des tests. Toujours donner le prix et attendre son accord.
- Gaël paie **Gemini** et **ChatGPT** : on génère les vidéos (Veo) et les images (Nano Banana) dans **son appli Gemini**. Je prépare les photos et les prompts, il génère, il dépose sur son **Google Drive (gaelflk@gmail.com)** et je récupère avec le connecteur Drive.
- Prompts vidéo stricts : « Utilise cette photo exactement comme première image… Ne change rien… N'ajoute aucun ingrédient, aucune personne… Seul mouvement : … Pas de fumée, pas de texte, pas de musique. » **Une nouvelle discussion Gemini par vidéo**, sinon il mélange les photos. Vérifier chaque vidéo : Gemini invente parfois des ingrédients ou un faux logo (recadrer si besoin).
- Nano Banana : détourage sur **fond vert #00FF00** (je découpe moi-même), cartes de profondeur pour l'effet relief.

## Skills installés dans `.claude/skills/`

Installés après une revue de sécurité (novembre 2026), seulement les parties sûres, sans hook ni changement de réglages :
- `frontend-design`, `webapp-testing` (Anthropic).
- `hallmark` (Nutlope/hallmark) : anti « look IA ». Scripts d'installation, de hook et de génération d'images retirés. `scripts/sloplint.mjs` (mode statique) peut servir à vérifier une page. Utiliser le mode « brand-truth » : l'univers du commerçant, pas ses thèmes au hasard.
- `impeccable` (pbakaus/impeccable) : seulement `SKILL.md` + `reference/` (relecture façon graphiste : critique, audit, polish, typo, mise en page, animation). Le dossier `scripts/` est volontairement absent (binaire fermé + télémétrie) : prendre le chemin « launcher unavailable » et ne jamais télécharger ce binaire.
- SEO (AgriciDaniel/claude-seo) : `seo-local`, `seo-schema` (+ `schema-templates.json`), `seo-page`, `seo-technical`, `seo-sitemap`, `seo-images`, `seo-hreflang`, utilisés comme listes de contrôle. Leurs scripts Python ne sont pas installés. Ne pas installer `install.sh`, les hooks, les agents, les extensions ni `seo-flow`. Ne jamais reprendre leurs « statistiques » comme des faits.
- Refusé : `agent-browser` (Vercel) — il veut remplacer Playwright et pré-autorise toutes ses commandes.

**En cas de conflit, ce fichier gagne sur les skills** : garder `overflow-x:hidden` avant `clip` (iOS < 16), les petits titres en capitales espacées sont autorisés quand ils viennent de la marque (ex. menu papier de Büse), et jamais de fait inventé.

## Admin pour les commerçants (Büse et Aslan Börek)

- **Même admin pour tous les commerçants** : `admin/admin.js`, `admin/vendor/`, `serveur/securite.mjs`, `serveur/handlers.mjs`, `serveur/stockage-d1.mjs` et `functions/api/*.js` sont **identiques** dans chaque dossier de site (chaque site est un projet Cloudflare Pages séparé). Ce qui change par commerçant : `admin/config.js` (sections, prix oui/non, saisons, mot « boisson »/« garniture »), `admin/index.html` (couleurs, polices, logo, idées d'annonces), `serveur/schema.mjs` (ce qu'on a le droit de publier), `contenu.json` + `contenu.js` (comment la page applique le contenu), `wrangler.toml`. **Une correction dans un fichier commun = la copier dans tous les sites.**
- **Photos et textes modifiables** (Gaël : « modifier le plus possible, changer les photos aussi ») : onglets **Photos** (remplacer depuis le téléphone, photo réduite à 1600 px en WebP/JPEG avant envoi, **cadrage** en touchant le point important → `object-position`, reprendre une photo déjà sur le site, remettre l'originale, description pour l'`alt`) et **Textes** (titres et phrases ; retour à la ligne = `<br>` dans un titre). Dans la page : `data-photo="…"` sur les `<img>`, `data-texte="…"` sur les textes ; la liste autorisée est dans `serveur/schema.mjs` (`PHOTOS`, `TEXTES` avec longueur max) et les noms affichés dans `admin/config.js`. Les originaux sont lus dans la page elle-même par l'admin. Pas modifiables exprès : logos, grand titre de marque, plan du camion, vidéos et photo en relief d'Aslan (carte de profondeur). Photos envoyées gardées dans D1 (table `admin_photos`, BLOB ; **D1 rend un BLOB en liste de nombres → `new Uint8Array`**), servies par `/api/photo/<id>` (cache 1 an, `nosniff`, CSP `default-src 'none'`), type reconnu par les premiers octets (JPEG/PNG/WebP seulement, pas de SVG), 2,5 Mo max, 300 photos max. Les titres modifiables attendent le texte publié avant SplitText (`busePret` / `contenuPret`). 13 attaques photos/textes testées et bloquées.
- **Mode démo** (pour que Gaël et les commerçants essaient sans serveur) : automatique sur `*.github.io` (et `localhost` avec `?demo=1`). Bandeau « Démo », code toujours 123456, pas de Face ID, la « publication » reste dans le navigateur (`<id>-admin-demo-publie`). Jamais actif sur le vrai domaine. Liens : `…/buse/admin/` et `…/aslan-borek/admin/`.
- **Aslan Börek** : garnitures Végétariens / Viandes (nom, « ce qu'il y a dedans », disponible, ordre ; `badge:false` pour le Mix), pas de prix (affichés au camion), pas de saisons ; annonce = pastille dorée sur l'affiche rouge ; « Onze façons de craquer » suit le nombre de garnitures (`[data-compte]`, `animations.js` attend `window.contenuPret` avant de découper ce titre avec SplitText, sinon le mot est dupliqué) ; les garnitures déjà dans la page sont réutilisées (photo/vidéo au survol gardées). Test local sur le port 8092 (`aslan-borek/.dev.vars`). Un seul `wrangler pages dev` à la fois.


- Le contenu qui change souvent est dans `buse/contenu.json` (saison hiver/normale, carte et prix, `masque` = boisson indisponible, options, annonce du moment, marchés, liens Instagram). `contenu.js` l'applique à la page au chargement (`fetch` en `no-cache`) ; la carte écrite dans le HTML sert de secours. `consent.js` lit marchés et Instagram depuis ce fichier.
- **Admin maison** `buse/admin/index.html` (Decap a été essayé puis abandonné : fait pour ordinateur, peu lisible sur iPhone). Pensé téléphone, inspiré des meilleurs éditeurs : toucher une ligne pour la modifier (Shopify), prix avec −/+, interrupteur « Disponible » (rupture), choix de saison en un geste, annonce avec idées de messages, onglet **Aperçu** en direct (iframe `?apercu=1` + `postMessage`, même origine), brouillon gardé dans le navigateur (rien n'est perdu), **liste des changements avant de publier** (« Espresso : 2,50 € → 2,80 € »), « Tout annuler ».
- **Connexion la plus simple possible, mais sûre** (Gaël : « le plus facile mais sécurité », « juste le code par mail, accès 30 jours sauf s'il change de téléphone », pas de clé GitHub) :
  - Son **e-mail → code à 6 chiffres** (empreinte HMAC seulement, 10 min, 5 essais, une seule utilisation, 3 e-mails max en 15 min, seulement les adresses de `ADMIN_EMAILS`, même réponse pour une adresse inconnue) → **connecté 30 jours sur ce téléphone** (cookie). Nouveau téléphone : nouveau code. E-mails par **Brevo** (compte que Gaël a déjà ; `EMAIL_API_KEY` = clé API Brevo, `EMAIL_FROM` = « Nom <adresse validée dans Brevo> » ; Resend reste possible avec `EMAIL_SERVICE=resend`) ; en test sur localhost sans clé, le code s'affiche dans le terminal.
  - **Face ID en bonus** (Gaël : « remets Face ID en bonus ») : proposé juste après la 1re connexion par code (« Activer Face ID » / « Plus tard »), ensuite connexion en un geste ; « Recevoir plutôt un code par e-mail » toujours disponible. Passkeys WebAuthn (`@simplewebauthn/server` 13 côté serveur, `admin/vendor/simplewebauthn-browser-13.3.0.min.js` côté page), 5 appareils max, gardées dans D1 (clé `passkeys`). Une passkey iCloud suit Büse sur son nouvel iPhone.
  - Essayé puis retiré à la demande de Gaël : mot de passe + appli d'authentification (trop compliqué), écriture sur GitHub avec un jeton (trop de démarches).
  - **La carte publiée est gardée dans la base Cloudflare D1** (clé `contenu`, + `historique` des 10 versions précédentes pour revenir en arrière). Le site et l'admin lisent `api/contenu`, et `contenu.json` si rien n'est encore publié (ou sur l'aperçu GitHub Pages). Publication visible tout de suite.
  - Blocage : 5 échecs par IP en 15 min, 20 au total en 1 h. Session signée HMAC, cookie `__Host-` HttpOnly Secure SameSite=Strict, 30 jours (« Quitter » pour sortir). Origin vérifiée (anti-CSRF). Contenu vérifié champ par champ (seuls les champs prévus, longueurs, prix 0–100, pas de `<` ni `>`, liens Instagram seulement).
  - **Hébergement : Cloudflare Pages** (choisi par Gaël). Le commerçant ne crée aucun compte ; Gaël : un compte Cloudflare (à créer) + son compte Brevo (déjà existant) pour tous ses clients. Une dépendance npm (`buse/package.json` : `@simplewebauthn/server`) : dans Cloudflare Pages, commande de build `npm install`, dossier de sortie `.`.
  - Fichiers : `buse/serveur/{securite,handlers,stockage-d1}.mjs`, `buse/functions/api/{connexion,publier,contenu}.js`, `buse/wrangler.toml` (`nodejs_compat`, base D1 `ADMIN_DB`), `buse/_headers` (CSP stricte sur `/admin/*`). Ignorés : `.dev.vars`, `.wrangler/`.
  - Tests : `wrangler pages dev . --port 8091` dans `buse/` (vrai moteur Cloudflare + D1 local ; `buse/.dev.vars` avec `ADMIN_EMAILS=test@exemple.be`, `SESSION_SECRET`, `ADMIN_ORIGINE=http://localhost:8091`) ou `node outils/admin-local.mjs` (Node, port 8090) ; 26 attaques testées et bloquées (dont Face ID sans connexion, faux Face ID, Face ID depuis un faux site) ; Face ID testé avec l'authentificateur virtuel de Chromium (`WebAuthn.addVirtualAuthenticator`). Réglages : `node outils/creer-acces.mjs "Büse" adresse@commercant.be`.
  - Limites : quelqu'un qui spamme des essais peut fermer l'admin 1 h (jamais l'ouvrir) ; la sécurité dépend de la boîte e-mail du commerçant.

## SEO et mise en ligne

- **Aperçu GitHub Pages = `noindex`** (balise `robots` dans le `<head>`), pour que l'adresse github.io ne concurrence pas le futur domaine.
- Chaque page publique a : titre et description avec la ville (« à Bruxelles »), `canonical`, Open Graph et Twitter en URL absolues (image de partage 1200×630 `img/partage.jpg`), icônes (`favicon-48/96.png`, `apple-touch-icon.png`), JSON-LD (Büse : `CafeOrCoffeeShop` sans adresse, `areaServed` Bruxelles, carte et prix). Le h1 image a un vrai `alt`.
- Ne jamais mettre de téléphone, e-mail, horaires, adresse ou avis dans le JSON-LD tant qu'ils ne sont pas confirmés.
- **Checklist le jour du lancement sur le domaine** : retirer le `noindex` ; remplacer `https://gaelflk-blip.github.io/site-commercant-/<site>/` par le domaine partout (canonical, og:url, og:image, JSON-LD) ; ajouter `robots.txt` et `sitemap.xml` à la racine du domaine (pages légales exclues) ; mettre à jour l'hébergeur dans `mentions-legales.html` et `confidentialite.html` ; créer la fiche Google Business Profile (entreprise de zone de service) avec les mêmes nom, téléphone et infos que le site et Instagram.
- Pas de version NL pour l'instant ; si un jour : `/nl/` + hreflang `fr`/`nl`/`x-default` (jamais `be`, c'est le biélorusse).

## Légal (Belgique)

- Pages `mentions-legales.html` (Code de droit économique art. III.74 et XII.6 : nom, BCE, TVA, adresse, autorisation ambulante) et `confidentialite.html`. Le numéro AFSCA n'est pas obligatoire sur un site vitrine ; le numéro d'autorisation ambulante est en théorie demandé (III.74) mais rarement affiché : pas de numéros pour Aslan : XII.6 demande seulement les **coordonnées de l'autorité compétente** quand l'activité est soumise à autorisation → ligne « Autorités compétentes : SPF Économie (ambulant), AFSCA ». TVA = « BE » + numéro BCE (même en franchise TVA on garde un numéro). Adresse : obligatoire, le domicile pour une personne physique ; (RGPD, Autorité de protection des données).
- **Par défaut aucun cookie** : polices locales, pas de statistiques. Si on intègre Instagram ou Google Maps, bannière de consentement (Accepter / Refuser de même taille), rien chargé avant l'accord (voir `aslan-borek/consent.js` et `buse/consent.js` : listes `INSTAGRAM_POSTS` et `MARCHES` à remplir, bannière seulement si elles ne sont pas vides).
- Allergènes : mention sous la carte (règlement UE 1169/2011).
- **Mentions légales qui protègent le commerçant** (Gaël, novembre 2026) : sections « Devis, réservations et événements » (le formulaire n'est pas une réservation ; date réservée seulement après devis écrit accepté ; prix/acompte/annulation = ceux du devis ; accès au lieu et autorisations à charge du client ; force majeure → rien dû pour une prestation non faite), « Responsabilité » (infos indicatives, présence sur les marchés peut changer, photos illustratives, liens externes, disponibilité du site ; Aslan : mention des images/vidéos faites avec l'IA), allergènes (« signalez toute allergie avant de commander », traces possibles), Büse : « le prix affiché au camion fait foi », « Litiges » (droit belge, amiable d'abord, Service de médiation pour le consommateur, tribunaux du siège). Hébergeur à changer pour Cloudflare au lancement (commentaire dans le fichier).
- **Vérifications légales (novembre 2026)** :
  - **IA** : règlement (UE) 2024/1689 art. 50.4, en vigueur depuis le 2 août 2026 → une vidéo/image réaliste générée ou animée par IA doit être signalée **dès qu'on la voit** (pas seulement dans les mentions légales). Aslan : simple mot « IA » minuscule (texte blanc, sans fond) dans un coin de chaque vidéo (`.ia`, choix de Gaël « le plus discret possible » ; il aurait voulu seulement les mentions légales, mais ça ne suffit pas pour l'art. 50) + section dédiée dans les mentions légales (phrase sous les étapes retirée). Toute nouvelle vidéo Gemini/Veo doit avoir sa pastille.
  - **Pas de droit de rétractation** pour un traiteur à date fixe (art. VI.53, 12° CDE = art. 16 l) directive 2011/83) : écrit dans « Devis, réservations ».
  - **Prix** : toutes taxes comprises, en euros (Büse : sous la carte et dans les mentions).
  - **Conservation** : factures 10 ans (TVA, fiscal), autres documents comptables 7 ans (III.88) ; demande de devis sans suite effacée après 1 an.
  - **Cookies** : art. 10/2 de la loi du 30 juillet 2018 (ancien art. 129 LCE) + RGPD 6.1.a.
  - **Accessibilité (European Accessibility Act)** : ne vise que les services de commerce en ligne ; nos sites vitrines n'en font pas, et les micro-entreprises (< 10 personnes, ≤ 2 M€) sont exemptées pour les services. On garde quand même de bonnes pratiques (contrastes, clavier, alt).
- Les formulaires de devis préparent un e-mail, un message WhatsApp ou Instagram, et ne stockent rien.
- Rappeler à Gaël de faire valider par son comptable, et la facturation électronique Peppol obligatoire en Belgique depuis 2026.

## Ajouter un commerçant

1. Demander : type de commerce, photos, logo (PDF ou PNG), infos (nom, ville, horaires, contacts, réseaux, carte), formule.
2. Créer un dossier, copier `vendor/`, télécharger les polices choisies dans `fonts/`, préparer les images en WebP (largeur ~700 px pour les photos).
3. Construire un univers propre au commerce (voir Méthode de design), tester, publier, envoyer captures et vidéo à Gaël.
4. Ajouter le site dans `index.html` à la racine et dans le `README.md`.
