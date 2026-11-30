import { routeMetadata } from "../../lib/seo";
import Maison from "./Maison";

// /la-maison/ « La Maison » (owner: finesse-pages · direction §9.3 P1, §9.6): built only from facts the Maison
// already states. The URL is the one of the binding §9.6 table, the menu (destinations.ts), the header’s
// built() check, the sitemap, the JSON-LD (AboutPage) and the « la-maison » social card.
export const metadata = routeMetadata("/la-maison/");

export default function Page() {
  return <Maison />;
}
