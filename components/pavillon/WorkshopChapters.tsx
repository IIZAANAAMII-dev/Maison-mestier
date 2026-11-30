import type { ReactNode } from "react";

/*
 * « Comment ça se passe » (owner: intérieurs · direction §4.13, §9.7, path9 #16): the chapters of ateliers.json as
 * real steps. A step is a numeral (Newsreader 300 tabular, the house’s one numeral style: 01 · 02 · 03), a title
 * (.t-title) and its text (.t-body). One 1 px rail runs along the numerals; Atelier.tsx fills it with a 2 px ink
 * line under the scroll and marks the step on the reading line (data-active). `after(i)` slots a picture under a
 * step (phones only: on larger screens the window beside the steps shows them). Each step keeps its v3 anchor
 * (#geste-n). The numerals are decoration for sighted readers: the list itself is ordered.
 */
export default function WorkshopChapters({ steps, after }: {
  steps: { title: string; body: string }[];
  after?: (index: number) => ReactNode;
}) {
  return <div className="ws-steps__list">
    <span className="ws-steps__rail" aria-hidden="true"><i /></span>
    <ol className="ws-steps__ol">
      {steps.map((step, i) => <li key={step.title} className="ws-step" id={"geste-" + (i + 1)} data-step={i}>
        <span className="t-index tnum ws-step__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        <h3 className="t-title ws-step__title">{step.title}</h3>
        <p className="t-body ws-step__body">{step.body}</p>
        {after?.(i)}
      </li>)}
    </ol>
  </div>;
}
