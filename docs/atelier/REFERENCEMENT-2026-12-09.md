# Référencement · état au 9 décembre 2026 et marche à suivre

Rédigé après vérification en lecture seule du site en ligne (maisonmestier.fr) et du projet Vercel. **Rien n’a été soumis à Google, Bing ni OpenAI** : ces démarches demandent vos comptes personnels et, pour la plupart, un enregistrement DNS chez OVH.

## 1. Ce qui est vérifié

| Point | Constat |
| --- | --- |
| Domaine | `maisonmestier.fr` est relié au projet Vercel `maison-mestier` ; `www` redirige (308) vers le domaine nu. Les DNS sont chez **OVH** (dns17.ovh.net, ns17.ovh.net), pas chez Vercel. |
| robots.txt | Tout est autorisé, sauf `/kit/`. Sitemap déclaré : `https://maisonmestier.fr/sitemap.xml`. Les robots IA de recherche (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot…) et d’entraînement (GPTBot, ClaudeBot, Google-Extended…) sont tous autorisés. |
| sitemap.xml | 16 adresses : accueil, `/ateliers/`, Salons, Digital, Lieux, Lancements, Marque, Comment nous travaillons, les deux pages secteurs, les trois études, La Maison, Projet. Les quatre pages juridiques n’y figurent pas. |
| En-têtes | Aucun `X-Robots-Tag: noindex` sur maisonmestier.fr. L’adresse `maison-mestier.vercel.app` en envoie un : c’est voulu (pas de doublon). |
| Pare-feu Vercel | Aucune règle personnalisée : rien ne bloque les robots. |
| Variables Vercel | Aucune variable définie sur le projet (ni `NEXT_PUBLIC_SITE_URL`, ni jeton de vérification Google ou Bing). |
| Dans le dépôt | Titre et description uniques par page, canonique, Open Graph et cartes de partage, JSON-LD (Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage), sitemap avec images, garde `NEXT_PUBLIC_NOINDEX` pour les copies de test (`lib/seo.ts`, `app/robots.ts`, `app/sitemap.ts`). |

**Non vérifié** : l’indexation réelle (seule la Search Console la montre) et le `<head>` des pages en ligne (robots.txt et sitemap.xml ont été lus, pas les pages). Une recherche web sur « maisonmestier.fr » n’a rien renvoyé, ce qui ne prouve rien : l’outil de recherche utilisé est limité.

## 2. Ce qui bloque ou affaiblit aujourd’hui

1. **Identité légale absente** (`identity` dans `lib/seo.ts` : raison sociale, forme, SIREN, TVA, adresse, téléphone, directeur de la publication, profils sociaux). Conséquences : pages légales « À compléter » et en noindex ; fiche Organization du JSON-LD réduite au nom, au logo et à l’e-mail ; aucune base pour Google Business Profile ni pour Business Hub, qui vérifient nom, adresse et site. Les mentions légales sont aussi une obligation pour un site professionnel en France (loi LCEN) : à faire relire avant publication, comme le dit le brief. Ces faits viennent de la Maison, jamais d’une supposition.
2. **La version en ligne n’est pas sur GitHub.** La production contient des pages (`/marque/`, `/ateliers/salons/`…) qu’aucune branche du dépôt n’a ; `main` date du 2 décembre. Les déploiements de production n’ont pas de lien Git (publiés depuis une machine). Les commits de la branche `claude/lucid-feynman-a75693` ne sont donc **pas** sur maisonmestier.fr : ils n’existent que sur des adresses de prévisualisation Vercel (en noindex).
3. **Adresse par défaut du code.** Dans le dépôt, `siteOrigin` vaut `https://maison-mestier.vercel.app` quand `NEXT_PUBLIC_SITE_URL` n’est pas défini, et Vercel n’en définit aucune. Un déploiement construit depuis GitHub annoncerait la mauvaise adresse canonique. À corriger avant que la production passe par Git : une ligne dans `lib/seo.ts`, ou la variable dans Vercel (Production).
4. **Aucune présence déclarée** : Search Console, Bing Webmaster Tools, Business Hub, fiches d’entreprise.

## 3. À faire par vous (comptes personnels)

### A. Google Search Console (d’abord)
1. search.google.com/search-console → Ajouter une propriété → **Domaine** → `maisonmestier.fr`.
2. Google donne un enregistrement **TXT** (`google-site-verification=…`). Espace client OVHcloud → Noms de domaine → maisonmestier.fr → **Zone DNS** → Ajouter une entrée → TXT (sous-domaine vide) → coller la valeur → Valider (de quelques minutes à quelques heures).
3. Sitemaps → saisir `sitemap.xml` → Envoyer.
4. Inspection d’URL → pour chaque adresse → **Demander une indexation** : `/`, `/ateliers/`, les quatre ateliers, `/marque/`, `/comment-nous-travaillons/`, `/la-maison/`. Le quota quotidien est limité. Il n’existe pas de « push » vers Google : il décide ensuite, de quelques jours à quelques semaines.
5. Pendant le premier mois, chaque semaine : rapport « Pages » (pourquoi une page n’est pas indexée) et « Performances » (requêtes).

Variante sans DNS : variable Vercel `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` puis redéploiement (le code affiche déjà la balise). Le DNS reste préférable : aucun redéploiement, et il couvre `www`.

### B. Bing Webmaster Tools
bing.com/webmasters → **Importer depuis Google Search Console** (une fois A validée) → vérifier que le sitemap est repris. Bing alimente notamment Copilot, en partie DuckDuckGo, et d’après plusieurs analyses une partie de ChatGPT Search (OpenAI ne le garantit pas). Option : IndexNow, qui prévient Bing d’un changement de page ; une clé et un petit script à ajouter, après accord.

### C. ChatGPT Business Hub (bêta, lancé en novembre 2026)
- Accès : chatgpt.com/business-hub (barre latérale de ChatGPT), avec votre compte. Gratuit selon les sources.
- Principe : revendiquer la fiche de l’entreprise, la compléter (site, description, catégorie, logo), suivre les mentions et les clics sur 28 jours.
- Vérification : e-mail professionnel (code), **ou** enregistrement TXT sur le domaine (même zone DNS OVH qu’au point A), puis contrôle d’identité Persona avant de publier des modifications.
- **Éligibilité incertaine.** Les articles parlent d’abord des États-Unis (fiches de magasins existantes, e-commerce et services en ligne) ; l’un mentionne une liste d’attente. Les pages d’OpenAI n’ont pas pu être lues depuis cet environnement (réseau bloqué) : ces informations viennent de résumés et d’articles de presse. Le test est simple : ouvrir la page et chercher « Maison Mestier ». Si la France n’est pas éligible, l’écran le dit ; à refaire dans quelques semaines.
- Une fiche revendiquée ne garantit pas d’apparaître dans les réponses. Le robot OAI-SearchBot est un autre sujet : il est déjà autorisé.

### D. Fiches d’entreprise (une fois l’identité légale confirmée)
Google Business Profile (adresse, ou zone d’intervention ; vérification par vidéo ou courrier), Bing Places, Apple Business Connect, page entreprise LinkedIn, Instagram. Même nom, même description, même adresse, lien vers `https://maisonmestier.fr` partout. Les profils créés vont ensuite dans `identity.sameAs` (`lib/seo.ts`).

### E. Annuaires et mentions (la qualité avant le nombre)
Annuaires professionnels reconnus (Pages Jaunes, Kompass, Europages, Sortlist, Clutch), annuaires des salons et des lieux où la Maison intervient, presse du secteur, partenaires qui citent la Maison sur leur site avec leur accord. Avis : uniquement de vrais clients, qui les écrivent eux-mêmes. Pas de liens achetés ni d’inscriptions en masse : risque de pénalité.

## 4. Textes prêts à coller (à faire valider par Anne-Laure)

- Nom : Maison Mestier
- Site : https://maisonmestier.fr
- E-mail public : discutons@maisonmestier.fr
- Description courte (≈ 150 caractères) : « Maison de marketing et d’événementiel : stands de salon sur mesure, sites et applications, ouvertures de lieux et lancements, de la conception au jour J. »
- Description longue : « Maison Mestier conçoit et réalise vos stands de salon sur mesure (plans 3D avant fabrication, dossier exposant, montage, suivi des contacts), vos sites et applications (design, développement, référencement), l’ouverture de vos boutiques, showrooms et pop-up, et vos lancements et soirées. Un seul interlocuteur, du premier croquis au jour J. »
- Catégories, à choisir dans la liste proposée par chaque plateforme : agence de communication ; agence événementielle ; conception de stands ; création de sites web.
- Logo : `public/og/logo-512.png` (le logo officiel pour la recherche reste à confirmer par la Maison).

Rien d’autre : ni adresse, ni téléphone, ni SIREN, ni avis, tant que la Maison ne les a pas fournis.

## 5. À décider

- **Robots d’entraînement** (GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended, meta-externalagent) : autorisés aujourd’hui. Les bloquer ne retire le site ni de Google ni de ChatGPT Search (les robots de recherche sont distincts) ; cela empêche seulement l’entraînement. Un changement d’une ligne dans `app/robots.ts`.
- **Titres** : la production devrait reprendre ceux du brief du 1er décembre (ex. Digital : « Création de sites, applications, SEO et GEO · Maison Mestier »). Ceux du dépôt sont encore ceux des huit ateliers.

## 6. Vérifier après chaque mise en ligne

- `https://maisonmestier.fr/robots.txt` et `/sitemap.xml` répondent 200, et aucune adresse du sitemap ne mène à `vercel.app`.
- Code source d’une page : `<link rel="canonical" href="https://maisonmestier.fr/…">`, un seul `<h1>`, aucun `noindex` dans `<meta name="robots">`.
- Test des résultats enrichis (search.google.com/test/rich-results) sur une page d’atelier.
- Dans Google : `site:maisonmestier.fr` (les pages n’apparaissent qu’après indexation).
- Aucun classement n’est promis, ni à Anne-Laure ni aux clients.
