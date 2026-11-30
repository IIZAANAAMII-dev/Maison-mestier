import { routeMetadata } from "../../lib/seo";
import Reperages from "./Reperages";
import "./reperages.css";

export const metadata = routeMetadata("/reperages/"); // « Crédits et références », never indexed (lib/seo)

// « Le carnet des références » (direction §4.16). A calm contact sheet; each reference opens in a sheet.
export default function Page() {
  return <Reperages />;
}
