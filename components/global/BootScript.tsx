"use client";

// An inline boot script that runs only from the server-rendered document (before hydration).
// On a client render (a soft navigation back to the page), React would create an inert <script> and log
// « Encountered a script tag… »; there the element becomes a data block instead, which React accepts and the
// browser never executes (the page's motion layer then does the same work after hydration).
export default function BootScript({ code }: { code: string }) {
  const client = typeof window !== "undefined";
  return <script type={client ? "text/plain" : undefined} data-boot="" suppressHydrationWarning
    dangerouslySetInnerHTML={{ __html: code }}/>;
}
