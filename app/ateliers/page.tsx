import { routeMetadata } from "../../lib/seo";
import AteliersHub from "./AteliersHub";

// /ateliers/ « Huit ateliers. » (owner: finesse-pages · direction §9.3 P0): the parent of every atelier page,
// with « Huit ateliers. » as its h1. The JSON-LD (CollectionPage, ItemList, Services) comes from lib/seo.
export const metadata = routeMetadata("/ateliers/");

export default function Page() {
  return <AteliersHub />;
}
