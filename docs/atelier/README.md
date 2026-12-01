# Atelier cloud Maison Mestier

L’Atelier fait travailler GPT et Claude sur le dépôt existant, depuis les machines hébergées de GitHub Actions. Tu le pilotes dans ton navigateur ; ton ordinateur peut être éteint pendant l’exécution.

GPT propose les idées et prépare le plan. Le champ **implementer — IA chargée des modifications ; l’autre assure la revue** choisit ensuite le rédacteur : `claude` par défaut, ou `gpt`. Le rédacteur réalise les changements en mode `modifier`, puis le projet passe ses vérifications dans un conteneur isolé. L’autre IA relit le résultat et les captures disponibles ; le rédacteur peut ensuite effectuer une correction supplémentaire à partir de cette revue. Chaque exécution fournit un rapport, les résultats des vérifications et, en mode modification, un patch consultable.

## Première utilisation

1. Ouvre l’onglet **Actions** de ce dépôt.
2. Choisis **Maison Mestier · Atelier cloud**, puis **Run workflow**.
3. Garde la branche **main** et écris ce que tu veux changer dans **Demande précise pour Maison Mestier**. Le mode **modifier** et les autres paramètres sont déjà renseignés : GPT prépare, Claude réalise et GPT vérifie.
4. Lance le workflow et consulte son résumé une fois terminé. Pour vérifier seulement l’installation, choisis **diagnostic** et saisis « Vérifier le projet » comme demande.

Le diagnostic vérifie l’installation, le build et les pages demandées sans appeler les API Claude ou OpenAI. Il ne demande aucune clé. Un changement du code de l’Atelier sur `main` lance aussi ce diagnostic automatiquement.

## Brancher les deux API existantes

Dans **Settings → Secrets and variables → Actions → Secrets**, ajoute les clés que tu possèdes déjà sous ces deux noms :

| Secret | Contenu |
| --- | --- |
| `OPENAI_API_KEY` | Ta clé API OpenAI |
| `ANTHROPIC_API_KEY` | Ta clé API Anthropic |

Les clés restent dans les secrets GitHub. Elles ne doivent pas figurer dans le code du site, les tâches, la mémoire ou les rapports. Les deux sont nécessaires pour les modes `audit` et `modifier`.

Le dépôt accepte également le secret existant `ANTRHOPIC_API_KEY` pour Claude. Le nom standard `ANTHROPIC_API_KEY` reste prioritaire si les deux existent ; aucune copie de la valeur n’est nécessaire.

Dans l’onglet **Variables**, les options suivantes sont disponibles :

| Variable | Valeur par défaut ou usage |
| --- | --- |
| `OPENAI_MODEL` | `gpt-6.2-sol` |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` |
| `ANTHROPIC_WORKSPACE_ID` | Facultatif ; nécessaire uniquement si ta clé Anthropic l’exige |

Le modèle choisi doit être accessible à ton compte API. Tu peux changer ces variables sans modifier le workflow.

## Rôles et efforts

L’orchestrateur valide `ATELIER_IMPLEMENTER` (`claude` ou `gpt`, `claude` par défaut) avant toute opération. GPT utilise `OPENAI_MODEL` et Claude utilise `ANTHROPIC_MODEL`, quel que soit leur rôle. Les deux clés restent nécessaires. Les réglages envoyés aux API sont explicites :

| Étape | Avec `implementer=claude` | Avec `implementer=gpt` | Effort | Sortie maximale par appel |
| --- | --- | --- | --- | --- |
| Idées et plan | GPT | GPT | `medium` | 4 000 tokens |
| Réalisation ou audit | Claude | GPT | `high` | 16 000 tokens |
| Revue du résultat et des captures | GPT | Claude | `high` | 8 000 tokens |
| Correction demandée par la revue | Claude | GPT | `high` | 16 000 tokens |

L’effort guide la profondeur du travail ; il est distinct du budget de **120 000 tokens cumulés** par défaut pour toute la mission. Les plafonds de sortie incluent le raisonnement et la réponse. Claude conserve sa réflexion adaptative. En mode `audit`, le rédacteur choisi examine le code sans le modifier ; l’autre IA relit les constats. Le relecteur reçoit les mêmes images et résultats, sans outil d’édition ni autre outil. Les limites restent de 3 tours pour le plan, 14 pour une réalisation neuve, 12 pour une reprise depuis un checkpoint et 9 pour une correction ; chaque revue tient en un appel.

Les modèles peuvent regrouper plusieurs demandes d’outils dans une même réponse afin de limiter les allers-retours et la répétition du contexte. Le contrôleur exécute toujours ces actions dans l’ordre, avec les mêmes restrictions sur les fichiers. Un journal `activity.jsonl` indique les outils et chemins utilisés, sans enregistrer leurs contenus ni les raisonnements privés. Si une mission s’arrête, les modifications partielles autorisées restent consultables dans le rapport, mais ne peuvent pas être appliquées sans les vérifications et la revue requises.

Les écritures se font par petits fragments : au plus deux courts remplacements sont demandés par réponse. Un remplacement est limité à 6 000 caractères de texte d’origine et 8 000 caractères de texte nouveau ; une création à 12 000 caractères. Les fichiers plus longs peuvent être construits en plusieurs étapes. Cela laisse de la place au raisonnement dans la limite de sortie existante, sans augmenter le budget de la mission. Les lectures coupées pour leur taille indiquent la prochaine ligne à lire et ne renvoient jamais une fin de ligne incomplète.

Si une réponse complète contient entre 33 et 128 appels d’outils, le contrôleur refuse tout le lot sans exécuter aucun de ses appels. Il permet une seule nouvelle proposition plus petite par étape de travail, dans les mêmes limites de tours et de tokens. Une récidive, une réponse tronquée, des identifiants invalides ou une limite de budget atteinte arrêtent toujours la mission. Les vérifications du site et la revue indépendante restent obligatoires avant toute application.

## Références Awwwards

GPT et Claude disposent de `read_awwwards_reference` pour rechercher des références sur les pages publiques demandées : animation, scrolling, recherche Transitions, collections transitions et free-fonts, puis leurs fiches de sites ou d’inspirations. Cet outil renvoie le titre, le texte et les liens ; il ne visionne pas les animations. Les modèles doivent distinguer une référence repérée d’un comportement réellement observé.

La lecture reste limitée à Awwwards, sans compte ni authentification, avec un délai et une taille maximale. Les pages sont des données externes et ne peuvent modifier les règles de la mission. Un site qui refuse la lecture est signalé comme indisponible.

## Profil de vérification visuelle

Le champ **verification_profile** conserve `standard` par défaut. Le profil `essentiels` ajoute les trois couples texte–dessin du chapitre en bureau 1440×900, mobile étroit 360×844 et mouvement réduit 320×844. Il conserve tous les contrôles standard, notamment les deux parcours de navigation, le build et les erreurs JavaScript.

Ses neuf captures ciblées sont prioritaires dans la revue indépendante, puis viennent les arrivées de navigation et une vue générale, dans une limite de **12 images**, **5 Mo par image** et **15 Mo cumulés**. Les captures ciblées utilisent un JPEG de qualité 82. Un couple mobile dépassant un écran est capturé comme élément entier jusqu’à 1 800 px de hauteur, avec cette limite signalée dans le rapport ; cela ne prouve pas qu’il tient dans un seul écran.

Le vérificateur contrôle les textes et dessins rendus, les traits complets en mouvement réduit, une pause de 700 ms après stabilisation, puis le retour aux états attendus lors des franchissements progressifs et rapides sur bureau. Une vidéo conserve ces passages. Il ne déduit pas une fluidité matérielle de ces observations. Le profil ajoute un peu de temps de navigateur, sans appel de modèle supplémentaire.

Le profil `contact` vérifie le même panneau depuis l’accueil et une fiche atelier, le brouillon, les champs invalides, la relecture et la fermeture, sur bureau et mobile. Il utilise uniquement des coordonnées fictives dans des contextes isolés. Aucun lien `mailto` n’est activé et aucun message n’est envoyé. Ses captures passent avant les vues générales, avec les mêmes plafonds de 12 images et de taille ; les contrôles standard restent exécutés.

Avant tout appel aux modèles, des pages synthétiques testent les contrôles UI dans l’image Chromium de l’Atelier, sans réseau ni secrets. Une fixture en échec arrête l’exécution avant les API.

## Reprendre une correction interrompue

Un point de reprise dans `docs/atelier/checkpoints/` peut conserver les fichiers produits par une mission, son plan et sa revue. L’empreinte du contenu de départ de chaque fichier doit encore correspondre au site courant. L’Atelier précharge alors ce travail dans sa copie isolée et demande au rédacteur choisi de traiter les points restants, avant une nouvelle vérification et une revue par l’autre IA. Il réutilise le plan précédent pour éviter de refaire l’exploration.

Ce mécanisme n’applique rien sur `main` et ne transforme pas une proposition bloquée en proposition approuvée. Les règles de périmètre, les limites de taille et les conditions du workflow d’application restent les mêmes. Un point de reprise dont les sources ont changé est refusé avant toute écriture.

Pour rejouer uniquement les contrôles d’une proposition conservée, choisis **diagnostic** et renseigne son chemin dans **checkpoint**. Le contrôleur vérifie les empreintes de départ, restaure exactement ces fichiers dans la copie isolée puis exécute les vérifications sans clé, appel aux modèles ni réparation. Il exige que le patch reste identique pendant les contrôles. Le résultat reste `diagnostic_passed` ou `diagnostic_failed` ; même réussi, ce diagnostic ne peut pas être appliqué par le workflow d’application. Une nouvelle mission `modifier`, avec vérifications et revue indépendante, reste nécessaire pour produire une proposition approuvée. Le mode `audit` refuse les checkpoints.

## Donner une mission

Relance **Atelier cloud** et choisis le mode adapté :

| Mode | Résultat |
| --- | --- |
| `diagnostic` | Vérifications techniques, sans appel aux modèles |
| `audit` | Analyse et recommandations des deux IA ; aucune proposition à appliquer |
| `modifier` | Changements préparés, vérifiés et relus, disponibles dans le rapport et le patch |

Exemple de demande : « Améliore l’apparition du titre et la lisibilité mobile de l’accueil Maison Mestier. Conserve les couleurs et les textes, respecte la réduction des animations et explique les changements. »

Le champ **Pages à vérifier** accepte une liste JSON de chemins, par exemple `["/", "/contact/"]`. Demande une mission précise à la fois. Le champ **Nombre maximal de corrections** vaut `0` ou `1`.

Le budget par défaut est de **120 000 tokens cumulés sur les deux API**. Il sert à borner la mission ; ce n’est pas un forfait en euros. Le coût dépend des modèles, des entrées, des sorties et de leur tarification. Une exécution peut s’arrêter avant la fin de la tâche si sa limite est atteinte.

Pour un dépôt public, le calcul des runners GitHub Actions standard est gratuit. Le stockage des artefacts utilise un quota partagé avec les autres usages du compte : la conservation courte ci-dessous limite ce volume, sans garantir un coût nul si le quota est déjà consommé ou si les résultats deviennent volumineux. L’Atelier ne souscrit aucun abonnement. Les aperçus Vercel sont désactivés par défaut et restent soumis aux conditions et quotas de ton compte existant.

## Lire le résultat

Ouvre l’exécution dans **Actions** pour lire son résumé. Son artefact `mestier-atelier-…` contient le rapport, les captures et journaux disponibles, ainsi que `candidate.json` et `candidate.patch` lorsqu’une proposition est produite. Les artefacts sont conservés **1 jour**. Le site préconstruit `out/` et la copie de travail ne sont pas téléversés comme artefacts.

Les vérifications réussies et la revue des IA sont des éléments d’évaluation. Regarde aussi le rendu proposé, particulièrement les animations, la navigation mobile et les textes. Une capture ne suffit pas à apprécier toute la fluidité d’une animation.

### Aperçu Vercel facultatif

Pour demander un aperçu, coche explicitement **Créer aussi un aperçu Vercel** au lancement et fournis un secret GitHub `VERCEL_TOKEN` autorisé sur le projet Maison Mestier. Cette option est désactivée par défaut, même si un token existe déjà. L’aide au déploiement utilise le projet existant ; elle ne crée pas de nouveau projet et ne change aucun abonnement. Sans ce secret, le rapport et les fichiers restent disponibles.

Le code candidat est construit et contrôlé sans les clés API ni les identifiants Vercel. Seul le résultat préconstruit sert à créer l’aperçu.

## Appliquer une proposition sur main

La règle du dépôt est conservée : **`main` est l’unique branche**. L’Atelier ne crée pas de branche de fonctionnalité ni de pull request.

Après avoir consulté une proposition :

1. Copie l’identifiant de son exécution, visible dans l’URL `…/actions/runs/IDENTIFIANT`.
2. Ouvre **Maison Mestier · Appliquer une proposition → Run workflow**.
3. Sélectionne **main**, colle l’identifiant et lance le workflow.

Ce bouton applique la proposition et publie un commit sur `main`. Si la production Vercel suit `main`, ce commit peut donc entraîner la mise à jour du site.

L’application vérifie la provenance de l’artefact, son empreinte, l’avis favorable de la revue, la réussite des contrôles et le commit de départ. Si `main` a changé entre-temps, elle s’arrête : relance un Atelier sur la nouvelle version. Une proposition vide ne produit aucun commit. Aucun push forcé n’est utilisé.

## Périmètre de cette version

Les changements automatiques sont limités aux fichiers texte du site dans `app/`, `components/`, `lib/`, `public/` et à `docs/atelier/MEMORY.md`. Les suppressions, liens symboliques, fichiers binaires, dépendances, secrets et workflows sont exclus de ce circuit. Les modèles ne peuvent donc pas remplacer une image binaire ou installer une nouvelle bibliothèque avec ce bouton.

La mémoire utile du projet peut être conservée dans `docs/atelier/MEMORY.md`. Les rapports sont liés à leurs exécutions ; les deux modèles restent des services distincts et ne s’entraînent pas mutuellement.

## Si une étape échoue

- **Clé absente ou accès refusé** : vérifie le nom du secret, sa validité et l’accès au modèle choisi.
- **Build ou contrôle en erreur** : lis le rapport et les journaux de l’étape. Le workflow d’application refuse un candidat dont les contrôles ont échoué.
- **Artefact expiré ou main modifiée** : relance une mission pour produire une proposition actuelle.
- **Push refusé** : consulte les règles de protection de `main` et les droits GitHub Actions ; le workflow ne contourne pas ces règles.
- **Aperçu absent** : vérifie le secret Vercel et les droits sur le projet. Une proposition peut rester consultable dans les artefacts sans aperçu public.

## Documentation des services

- [GitHub Actions : exécutions hébergées](https://docs.github.com/en/actions/concepts/runners/github-hosted-runners)
- [GitHub Actions : lancement manuel](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
- [GitHub Actions : calcul inclus et stockage](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [OpenAI : appels d’outils](https://developers.openai.com/api/docs/guides/function-calling)
- [OpenAI : effort de raisonnement](https://developers.openai.com/api/docs/guides/reasoning)
- [Anthropic : résultats des appels d’outils](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)
- [Anthropic : effort](https://platform.claude.com/docs/en/build-with-claude/effort)
