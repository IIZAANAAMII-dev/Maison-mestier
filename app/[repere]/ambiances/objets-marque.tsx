/*
 * Marque · « L'empreinte »: the page's two objects, decorative (aria-hidden), drawn in HTML and CSS
 * (ambiances/marque.css), moved by ambiances/marque.ts.
 *   GaufrageM    the house M dry-embossed in the paper, beside the title: a logo recognised without its ink, as the
 *                card's first line asks of an identity (« un logo qu'on reconnaît hors contexte »). A raking light
 *                follows the pointer (the scroll on touch screens).
 *   Epreuves     the identity tried where it will live, the four supports of the card in its order: a stand
 *                partition seen from afar, a phone, an invitation card, an embroidered garment. The same name and
 *                the same short red rule on each (the identity's constant), laid on the table one after the other.
 */
import { Monogram } from "../../../components/graphics/Monogram";

export function GaufrageM() {
  return <span className="marque-gaufrage"><Monogram state="gaufrage" size="100%" /></span>;
}

const Nom = () => <span className="marque-nom">Votre marque</span>;

export function Epreuves() {
  return <div className="marque-epreuves" aria-hidden="true">
    <div className="marque-table">
      <div className="marque-epreuve" data-support="cloison">
        <div className="marque-support">
          <span className="marque-panneau"><Nom /></span>
          <span className="marque-comptoir" />
        </div>
      </div>
      <div className="marque-epreuve" data-support="telephone">
        <div className="marque-support">
          <span className="marque-ecran">
            <span className="marque-barre"><Nom /></span>
            <span className="marque-visuel" />
            <span className="marque-lignes"><i /><i /><i /></span>
          </span>
        </div>
      </div>
      <div className="marque-epreuve" data-support="carton">
        <div className="marque-support">
          <Nom />
          <span className="marque-lignes"><i /><i /></span>
        </div>
      </div>
      <div className="marque-epreuve" data-support="broderie">
        <div className="marque-support">
          <span className="marque-ecusson"><Nom /></span>
        </div>
      </div>
    </div>
    <p className="marque-compte"><span className="marque-compte__n">04</span> / 04</p>
  </div>;
}
