# Maison Mestier · La Maison

Site de présentation Maison Mestier. Le parcours présente le stand de la Maison, huit ateliers, trois études de création, une maquette de stand à manipuler et le cahier des mentions. Le projet Vercel du site complet est `maison-mestier`.

## Atelier Claude + GPT dans le cloud

L’[Atelier cloud](https://github.com/IIZAANAAMII-dev/Maison-mestier/actions/workflows/mestier-atelier.yml) se lance depuis GitHub. Il propose un diagnostic sans API, un audit et des modifications relues, avec captures et rapport. Les propositions validées s’appliquent à `main` depuis un second workflow. Le [guide d’utilisation](docs/atelier/README.md) explique les secrets et les coûts ; les aperçus Vercel sont facultatifs et désactivés par défaut.

## Développement

Node.js 22 ou ultérieur.

```sh
npm ci
npm run dev
npm run typecheck
npm run build
```

Next.js exporte les pages statiques dans `out/`. La variable facultative `NEXT_PUBLIC_BASE_PATH` permet un montage sous préfixe. Le formulaire conserve la sélection d’ateliers dans la session et prépare un message dans la messagerie du visiteur. L’adresse peut être configurée via `NEXT_PUBLIC_CONTACT_EMAIL`.

## Le trait et le film du stand

À la première visite de la session, une plume rouge écrit le M, la lettre s’épaissit puis devient une fenêtre ouverte sur l’accueil (`components/trace/Impression.tsx`). Toute touche, tout clic ou le bouton « Passer » accélère la fin ; le lien « Revoir l’introduction » en pied de page la rejoue. La préférence de mouvement réduit donne directement accès au site.

Le stand est modélisé en code dans `components/trace/hero/stand-v4.ts`. Les scripts de `art/lookdev/` en tirent les plans pré-calculés du film d’accueil (trois éclairages, mise au point, dessin en traits cachés, cotes mesurées) et la séquence d’images « Replier », rangés dans `public/seuil/v4/`. Le même modèle est rendu en direct, avec three.js, dans le laboratoire (`components/trace/hero/stage.ts`).

Les huit fiches ateliers, les trois études et le laboratoire s’ouvrent depuis le sommaire. Le bureau de correspondance s’ouvre depuis chaque page. La page numérique présente des prototypes de boutique, de site vitrine et d’application. Les sources Blender des versions précédentes restent dans `art/portique/`, `art/trace/` et `art/empreinte/`.

## Typographie et crédits

Les deux familles sont libres et auto-hébergées en woff2 dans `app/fonts/maison/` : [Inter](https://github.com/rsms/inter) 4.1 et [Newsreader](https://github.com/productiontype/Newsreader). Leurs licences SIL Open Font License 1.1 sont dans `public/licences/` (`inter-OFL.txt`, `newsreader-OFL.txt`) et à côté des fichiers.

Les animations utilisent [GSAP](https://gsap.com/) et suivent les recommandations de ses [compétences de performance](https://github.com/greensock/gsap-skills/tree/main/skills/gsap-performance). La maquette 3D utilise [three.js](https://threejs.org/) (licence MIT). Les pictogrammes et le monogramme sont dessinés pour la Maison (`components/graphics/`).

## Références

Le carnet `/reperages/` documente les références du parcours, dont Lusion v3, Hearst Exhibit et Siena Film Foundation. Les textes des ateliers et le monogramme proviennent du [dossier de marque](https://www.notion.so/40bf46178928814f8801f51e1aa5c5ed) et des [pages ateliers](https://www.notion.so/41af46178928812496cece45434d7041).
