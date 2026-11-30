import { path } from "../../lib/maison";
import { routeMetadata } from "../../lib/seo";
import { ACompleter } from "../../components/graphics";
import { LegalPage } from "../../components/legal/LegalPage";
import type { LegalArticle } from "../../components/legal/cahier";

// « Conditions générales de vente » (direction §4.17, §8 G-1). Owner: cahier.
// A professional draft for a house of communication, events, stands and digital work. Every value proper to
// the Maison (durations, amounts, percentages, insurer, court) is an « À compléter »; the legal references are
// the law’s own (Code de commerce, Code civil, Code de la propriété intellectuelle). To be reviewed by a lawyer.
const LEAD = "Les conditions de nos prestations.";

export const metadata = routeMetadata("/cgv/"); // noindex until identityComplete() (lib/seo)

const articles: LegalArticle[] = [
  {
    id: "objet", title: "Objet et champ d’application", short: "Objet",
    body: <>
      <p>Les présentes conditions générales de vente (CGV) s’appliquent à toutes les prestations de Maison Mestier&#8239;: conception
        et fabrication de stands, événements et scénographie, espaces éphémères, intendance, identité visuelle, photographie et film,
        sites web et applications, visibilité en ligne.</p>
      <p>Elles s’adressent aux clients professionnels et prévalent sur tout autre document du client, sauf accord écrit contraire.
        Les conditions propres à chaque projet figurent au devis.</p>
      <p>Clients non professionnels&#8239;: <ACompleter field="Conditions applicables aux particuliers, le cas échéant"/>.</p>
    </>,
  },
  {
    id: "devis-commande", title: "Devis et commande",
    body: <>
      <p>Chaque prestation fait l’objet d’un devis détaillé. Le devis est valable <ACompleter field="Durée de validité du devis"/> à
        compter de sa date d’émission.</p>
      <p>La commande est ferme à réception du devis daté et signé, revêtu de la mention «&#8239;Bon pour accord&#8239;», et de
        l’acompte prévu à l’article&#8239;4.</p>
      <p>Toute modification demandée après la commande fait l’objet d’un avenant ou d’un devis complémentaire.</p>
    </>,
  },
  {
    id: "prix", title: "Prix",
    body: <>
      <p>Les prix sont exprimés en euros hors taxes. La TVA est appliquée au taux en vigueur à la date de facturation.</p>
      <p>Frais non compris dans le prix, sauf mention au devis&#8239;: <ACompleter field="Frais exclus du prix"/>.</p>
    </>,
  },
  {
    id: "paiement", title: "Conditions de paiement", short: "Paiement",
    body: <>
      <p>Un acompte de <ACompleter field="Pourcentage de l’acompte"/> du montant toutes taxes comprises est versé à la commande. Le
        solde est payable <ACompleter field="Échéancier et délai de paiement du solde"/>.</p>
      <p>Tout retard de paiement entraîne de plein droit des pénalités au taux de <ACompleter field="Taux des pénalités de retard (au moins trois fois le taux d’intérêt légal)"/>,
        ainsi qu’une indemnité forfaitaire de 40&#8239;euros pour frais de recouvrement (articles L.&#8239;441-10 et D.&#8239;441-5 du Code de commerce).</p>
      <p>Escompte pour paiement anticipé&#8239;: <ACompleter field="Conditions d’escompte"/>.</p>
    </>,
  },
  {
    id: "conception", title: "Conception et validations",
    body: <>
      <p>Maison Mestier conçoit le projet à partir du cahier des charges et des éléments fournis par le client&#8239;: croquis, plan 3D,
        maquettes graphiques ou prototypes, selon la prestation.</p>
      <p>Chaque étape est soumise à la validation écrite du client. Une étape validée vaut acceptation&#8239;; une reprise demandée
        ensuite peut être facturée. Le nombre d’allers-retours compris dans le prix est fixé au devis.</p>
      <p>Le client garantit disposer des droits sur les éléments qu’il fournit (logos, textes, images, marques) et en répond.</p>
    </>,
  },
  {
    id: "stands-evenements", title: "Stands, événements et montage", short: "Stands et événements",
    body: <>
      <p>Pour un stand ou un espace éphémère, le client transmet en temps utile le règlement du salon ou du lieu, les plans de
        l’emplacement et ses contraintes techniques. Le dossier exposant est préparé avec lui.</p>
      <p>Le montage et le démontage ont lieu aux dates et heures fixées par l’organisateur. Le client, ou son représentant, assiste
        à la réception du stand&#8239;; ses éventuelles réserves sont consignées par écrit à ce moment.</p>
      <p>Les éléments fabriqués restent la propriété de Maison Mestier jusqu’au paiement intégral du prix (réserve de propriété). Le
        mobilier et le matériel loués restent la propriété de Maison Mestier ou de ses fournisseurs.</p>
      <p>Stockage et réemploi des éléments entre deux événements&#8239;: <ACompleter field="Conditions de stockage et de réemploi"/>.</p>
    </>,
  },
  {
    id: "numerique", title: "Sites web et applications", short: "Sites et applications",
    body: <>
      <p>Le site ou l’application est livré sur un environnement de recette, que le client teste et valide avant la mise en ligne.
        La mise en ligne vaut réception.</p>
      <p>L’hébergement, les noms de domaine, la maintenance et les évolutions font l’objet d’un devis distinct.</p>
      <p>Les anomalies signalées pendant <ACompleter field="Durée de la garantie après mise en ligne"/> après la mise en ligne sont
        corrigées sans frais. Les logiciels libres intégrés restent soumis à leur propre licence.</p>
    </>,
  },
  {
    id: "delais", title: "Délais",
    body: <>
      <p>Les délais figurent au devis. Ils courent à compter de la réception de l’acompte et de tous les éléments nécessaires. Un
        retard du client dans la remise de ces éléments ou dans ses validations décale d’autant les délais.</p>
      <p>Pour un salon ou un événement, les dates de l’organisateur s’imposent&#8239;: leur respect suppose que le client tienne le
        calendrier de validation fixé au devis.</p>
    </>,
  },
  {
    id: "propriete-intellectuelle", title: "Propriété intellectuelle",
    body: <>
      <p>Les créations de Maison Mestier (dessins, plans, maquettes, identités, photographies, films, code) restent sa propriété
        jusqu’au paiement intégral du prix.</p>
      <p>Les droits cédés au client sont précisés au devis&#8239;: supports, durée, territoire et étendue, conformément à l’article
        L.&#8239;131-3 du Code de la propriété intellectuelle. À défaut, seuls les droits nécessaires à l’usage prévu au devis sont cédés.</p>
      <p>Les études, recherches et propositions non retenues restent la propriété de Maison Mestier. Sauf refus écrit du client,
        Maison Mestier peut présenter la réalisation parmi ses références.</p>
    </>,
  },
  {
    id: "annulation", title: "Annulation et report",
    body: <>
      <p>En cas d’annulation par le client après la commande, l’acompte reste acquis à Maison Mestier et les frais engagés à la
        date de l’annulation (études, matériaux, fabrication, réservations) sont facturés.</p>
      <p>Barème d’annulation&#8239;: <ACompleter field="Barème selon la date d’annulation"/>.</p>
      <p>Report&#8239;: <ACompleter field="Conditions de report d’un salon ou d’un événement"/>.</p>
    </>,
  },
  {
    id: "responsabilite", title: "Responsabilité et assurances", short: "Responsabilité",
    body: <>
      <p>Maison Mestier est tenue d’une obligation de moyens. Sa responsabilité est limitée aux dommages directs et prouvés,
        dans la limite de <ACompleter field="Plafond de responsabilité"/>.</p>
      <p>Le client assure le stand et les biens exposés pendant la durée du salon ou de l’événement, sauf mention contraire au devis.</p>
      <p>Assurance responsabilité civile professionnelle&#8239;: <ACompleter field="Assureur et numéro de contrat"/>.</p>
    </>,
  },
  {
    id: "force-majeure", title: "Force majeure",
    body: <p>Aucune partie n’est responsable d’un manquement dû à un cas de force majeure au sens de l’article 1218 du Code civil.
      Les prestations déjà exécutées à la date de l’événement restent dues.</p>,
  },
  {
    id: "donnees", title: "Données personnelles",
    body: <p>Les données échangées pour préparer et suivre le projet sont traitées comme l’indique la
      page <a href={path("/confidentialite/")}>Confidentialité</a>.</p>,
  },
  {
    id: "litiges", title: "Droit applicable et litiges", short: "Litiges",
    body: <>
      <p>Les présentes conditions sont soumises au droit français. En cas de différend, les parties recherchent d’abord une
        solution amiable.</p>
      <p>À défaut d’accord, le litige est porté devant <ACompleter field="Tribunal compétent (ville)"/>.</p>
      <p>Médiation de la consommation, si des particuliers sont clients&#8239;: <ACompleter field="Médiateur de la consommation"/>.</p>
    </>,
  },
];

export default function Page() {
  return <LegalPage slug="cgv" title="Conditions générales de vente" lead={LEAD} articles={articles}
    draft={<p><strong>Projet de conditions générales.</strong> À adapter à chaque métier de la Maison et à faire valider par un avocat
      avant toute utilisation. Les valeurs propres à Maison Mestier (délais, montants, pourcentages) sont signalées{" "}
      <span className="nh">«&#8239;À compléter&#8239;»</span>.</p>}/>;
}
