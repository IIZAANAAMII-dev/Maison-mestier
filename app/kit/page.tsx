import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Kit from "../../components/global/kit/Kit";

// The dev-only kit (direction §6.1): every control in every state on light, dark and red. Never shipped:
// notFound() in production builds, noindex, and not listed in app/sitemap.ts.
export const metadata: Metadata = { title: "Les composants", robots: { index: false, follow: false } };

export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Kit />;
}
