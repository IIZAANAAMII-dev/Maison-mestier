import { pic } from "./data";

type Archive = "identite" | "contenu" | "visibilite" | "intendance";

function Plate({slug, name, alt}: {slug: Archive; name: "a" | "b"; alt: string}) {
  const size = name === "b" ? [720,540] : slug === "identite" || slug === "contenu" ? [560,700] : [520,650];
  return <picture><source type="image/avif" srcSet={pic(slug, "-" + name, "avif")}/>
    <img src={pic(slug, "-" + name)} width={size[0]} height={size[1]} alt={alt} loading="lazy" decoding="async" /></picture>;
}

export default function Archives({ slug }: { slug: string }) {
  if (slug === "identite") return <section className="epreuve archives archives--identite" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Identité · Épreuve de support</p><h2 id="epreuve-titre">Reconnaître le signe sans le lire.</h2></header>
    <div className="archives-identite">
      <figure className="archives-identite__pile" data-recit-frame>
        <div className="archives-identite__fond" aria-hidden="true"><Plate slug="identite" name="a" alt="" /></div>
        <div className="archives-identite__relief"><Plate slug="identite" name="b" alt="Gaufrage en relief visible sur la tranche d’une pile de cartes ivoire et rouge." /></div>
        <figcaption className="t-caption">Épreuve illustrative de matière</figcaption>
      </figure>
      <dl className="archives-texte">
        <div data-recit-beat><dt>01 · Le support</dt><dd>Sur un papier épais, le relief se lit au toucher. Sur un écran, il faut reconnaître la silhouette sans compter sur cette matière.</dd></div>
        <div data-recit-beat><dt>02 · La taille</dt><dd>On essaie le signe dans la place qu’il occupera vraiment : une carte tenue en main, une enseigne vue de loin, un avatar.</dd></div>
        <div data-recit-beat><dt>03 · La règle</dt><dd>On conserve les essais utiles et on fixe les tailles, couleurs et espacements qui évitent d’avoir à redessiner le signe à chaque usage.</dd></div>
      </dl>
    </div>
  </section>;
  if (slug === "contenu") return <section className="epreuve archives archives--contenu" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Contenu · Planche de prise de vue</p><h2 id="epreuve-titre">Du geste à l’image publiée.</h2></header>
    <figure className="archives-contenu" data-recit-frame>
      <div className="archives-contenu__film">
        <div><Plate slug="contenu" name="a" alt="Réglage de la caméra avant la prise de vue." /></div>
        <div><Plate slug="contenu" name="b" alt="Composition finale autour d’un vase, d’un support rouge et de papiers." />
          {/* « Le recadrage » : the two crops the shot must survive (« Dans le cadre »), both kept on the vase */}
          <span className="archives-contenu__cadre" aria-hidden="true"><i data-format="9:16" /><i data-format="1:1" /></span></div>
      </div>
      <figcaption className="t-caption">Planche illustrative · préparation et cadrage</figcaption>
    </figure>
    <ol className="archives-contenu__coupe">
      <li data-recit-beat><h3>Avant le plan</h3><p>On décide ce que l’image doit expliquer : la manière d’utiliser le produit, son échelle ou le geste de fabrication.</p></li>
      <li data-recit-beat><h3>Dans le cadre</h3><p>On vérifie que le détail qui compte restera visible quand on recadrera pour un écran vertical ou pour une fiche produit.</p></li>
      <li data-recit-beat><h3>À la livraison</h3><p>Les images sélectionnées sont préparées aux formats retenus. Les usages et le calendrier de publication se valident avant la prise de vue.</p></li>
    </ol>
  </section>;
  if (slug === "visibilite") return <section className="epreuve archives archives--visibilite" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Visibilité · Carnet de recherche</p><h2 id="epreuve-titre">Une question. Une page qui y répond.</h2></header>
    <div className="archives-visibilite" data-recit-frame>
      <ol aria-label="Exemple de chemin depuis une recherche">
        <li data-recit-beat><span className="t-caption">Question</span><h3>Que veut trouver la personne ?</h3><p>On part de la formulation qu’elle utiliserait, pas seulement du vocabulaire du catalogue.</p></li>
        <li data-recit-beat><span className="t-caption">Page</span><h3>Quelle page peut répondre ?</h3><p>On y place les informations concrètes, puis on la relie depuis les autres pages où elles peuvent manquer.</p></li>
        <li data-recit-beat><span className="t-caption">Suite</span><h3>Que peut-elle faire ensuite ?</h3><p>On vérifie le passage à l’étape suivante et les indicateurs qu’il est possible de lire avec les données disponibles.</p></li>
      </ol>
      <figure><Plate slug="visibilite" name="b" alt="Détail d’un carnet papier qui rapproche les intentions de recherche et les pages à consulter." /><figcaption className="t-caption">Carnet illustratif · intentions de recherche</figcaption></figure>
    </div>
  </section>;
  if (slug === "intendance") return <section className="epreuve archives archives--intendance" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Intendance · Feuille de route</p><h2 id="epreuve-titre">Chaque décision doit avoir une suite.</h2></header>
    <div className="archives-intendance">
      <figure data-recit-frame><Plate slug="intendance" name="b" alt="Feuille de route papier découpant une ouverture en préparation, production, présence sur place et suivi." /><figcaption className="t-caption">Feuille illustrative · préparation d’une ouverture</figcaption></figure>
      <ol className="archives-intendance__liste">
        <li data-recit-beat><h3>Décider</h3><p>On repère ce qui doit être tranché avant que le travail du partenaire suivant puisse commencer.</p></li>
        <li data-recit-beat><h3>Transmettre</h3><p>On précise qui reçoit les éléments validés et sous quelle forme : une date, un fichier ou un document de montage, selon le projet.</p></li>
        <li data-recit-beat><h3>Passer le relais</h3><p>Sur place, chacun sait qui joindre. Après l’ouverture, on rassemble les points qui restent à traiter avec l’équipe.</p></li>
      </ol>
    </div>
  </section>;
  return null;
}
