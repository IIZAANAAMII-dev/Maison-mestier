"use client";

// The brief dialog of every page, as the root layout's own client boundary (OPUS-POIDS-INITIAL.md).
// When the layout imported ProjectDesk straight from ./Project, the module was a client boundary of both the layout
// and the home (which imports Project); Next merged the two references with the home's chunk list, so every page
// but /projet linked and ran the home's entry chunk (app/page-*.js) and its split chunks. Same component, same props.
import { ProjectDesk } from "./Project";

export default ProjectDesk;
