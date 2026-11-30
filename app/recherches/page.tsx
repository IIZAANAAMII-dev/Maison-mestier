import { routeMetadata } from "../../lib/seo";
import EtudesHub from "./EtudesHub";

// /recherches/ « Trois études. » (owner: finesse-pages · direction §9.3 P1): the parent of the three study
// pages. The JSON-LD (CollectionPage, ItemList) comes from lib/seo.
export const metadata = routeMetadata("/recherches/");

export default function Page() {
  return <EtudesHub />;
}
