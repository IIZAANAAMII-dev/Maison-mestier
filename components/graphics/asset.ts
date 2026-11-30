// Files of public/graphics/ (today only monogramme.svg, the mask of the intro’s window),
// base-path aware so the site keeps working under NEXT_PUBLIC_BASE_PATH.
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

/** Absolute URL of a file in public/graphics/. */
export const graphicsUrl = (file: string) => `${BASE}/graphics/${file.replace(/^\//, "")}`;
