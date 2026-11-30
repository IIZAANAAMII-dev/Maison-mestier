"use client";
import { usePathname } from "next/navigation";
import { graphJson, routeGraph, type Routes } from "../../lib/seo";

/** The JSON-LD graph of the current route (prerendered into each page’s HTML; follows client navigations). */
export default function RouteGraph({ routes }: { routes: Routes }) {
  const pathname = usePathname() ?? "/";
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: graphJson(routeGraph(pathname, routes)) }}/>;
}
