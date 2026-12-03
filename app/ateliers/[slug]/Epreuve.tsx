import { pic } from "./data";
import "./epreuves.css";

const plans = [
  { view: "trait", title: "Depuis l’allée", alt: "Plan coté du stand avec son portique et son comptoir.", text: "Sur le plan, on place la démonstration là où elle se voit depuis l’allée. On réserve un passage pour les visiteurs qui souhaitent simplement regarder." },
  { view: "jour", title: "À hauteur de visiteur", alt: "Vue de jour du comptoir, du portique rouge et du mur d’image.", text: "Dans la vue de jour, on vérifie ce que le portique laisse voir du produit et la place qu’il reste pour accueillir une deuxième personne." },
  { view: "rouge", title: "Une fois éclairé", alt: "Le même stand sous un éclairage rouge.", text: "La vue éclairée permet de décider ce qui doit attirer le regard de loin et ce qui doit rester lisible de près. Ces choix rejoignent le dossier de montage." },
];

const cues = [
  ["Ouverture des portes", "Accueil", "Repérer les invités attendus, orienter la presse et prévenir la régie de l’arrivée des intervenants."],
  ["Prise de parole", "Régie", "Attendre le signal de la présentation avant de lancer le son et de changer la lumière."],
  ["Présentation du produit", "Équipe produit", "Garder le produit accessible pour la démonstration et laisser un passage aux photographes."],
  ["Après le départ", "Relations presse", "Rassembler les questions et transmettre les demandes de visuels et d’entretien à la bonne personne."],
];

function Stand() {
  return <section className="epreuve epreuve--stand" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Étude de la Maison</p><h2 id="epreuve-titre">Lire le même stand à trois distances.</h2></header>
    <div className="epreuve-vues">{plans.map(({ view, title, alt, text }) => <figure key={view}>
      <picture><source type="image/avif" srcSet={pic("stands-salons", "-" + view + "-m", "avif") + " 1050w, " + pic("stands-salons", "-" + view, "avif") + " 1600w"} sizes="(min-width: 768px) 30vw, 92vw"/>
        <img src={pic("stands-salons", "-" + view + "-m")} alt={alt} width="1600" height="1067" loading="lazy" decoding="async"/></picture>
      <figcaption><h3>{title}</h3><p>{text}</p></figcaption>
    </figure>)}</div>
  </section>;
}

function Parcours() {
  return <section className="epreuve epreuve--lieux" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Exemple de parcours en showroom</p><h2 id="epreuve-titre">De la rue à la prise en main.</h2></header>
    <ol className="epreuve-parcours">
      <li><h3>La vitrine</h3><p>Depuis le trottoir, peut-on reconnaître le produit et trouver l’entrée quand la porte est ouverte&nbsp;?</p><span>À vérifier sur place avec l’équipe.</span></li>
      <li><h3>Le seuil</h3><p>Une personne s’arrête pour regarder pendant qu’une autre a rendez-vous. On prévoit où les accueillir sans bloquer la circulation.</p></li>
      <li><h3>La table d’essai</h3><p>On laisse de la place pour manipuler le produit de deux côtés. La personne qui conseille peut montrer un détail sans tourner le dos au visiteur.</p></li>
    </ol>
  </section>;
}

function Regie() {
  return <section className="epreuve epreuve--regie" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Extrait illustratif de régie</p><h2 id="epreuve-titre">Qui donne le départ&nbsp;?</h2></header>
    <table><caption className="sr-only">Exemple de conducteur pour une présentation de produit</caption>
      <thead><tr><th scope="col">Moment</th><th scope="col">Relais</th><th scope="col">Consigne</th></tr></thead>
      <tbody>{cues.map(([when, who, action]) => <tr key={when}><th scope="row">{when}</th><td>{who}</td><td>{action}</td></tr>)}</tbody>
    </table>
  </section>;
}

export default function Epreuve({ slug }: { slug: string }) {
  if (slug === "stands-salons") return <Stand/>;
  if (slug === "ephemere") return <Parcours/>;
  if (slug === "evenement") return <Regie/>;
  return null;
}
