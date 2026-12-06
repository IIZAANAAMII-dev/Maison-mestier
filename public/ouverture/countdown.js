const poster = document.getElementById("poster");
const signature = document.getElementById("signature");
const signatureWrap = document.getElementById("signature-wrap");
const paperLight = document.getElementById("paper-light");
const countdown = document.getElementById("count");
const done = document.getElementById("done");
const target = Date.parse(document.getElementById("date").dateTime);
const numbers = ["d", "h", "m", "s"].map(id => document.getElementById(id));
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const openingDuration = 2040;

let nextTick;
let openingEndsAt = openingDuration;
let firstTick = true;
let pointerFrame = 0;
let lastFrameTime = 0;
const pointer = { x: 0, y: 0 };
const drift = { x: 0, y: 0 };

function tick() {
  clearTimeout(nextTick);
  const remaining = target - Date.now();
  const late = firstTick;
  firstTick = false;

  countdown.hidden = remaining <= 0;
  done.hidden = !countdown.hidden;
  if (countdown.hidden) {
    ouvrir(late);
    return;
  }

  const seconds = Math.ceil(remaining / 1000);
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds % 86400 / 3600),
    Math.floor(seconds % 3600 / 60),
    seconds % 60,
  ];

  numbers.forEach((number, index) => {
    const value = String(values[index]).padStart(2, "0");
    if (number.textContent === value) return;

    number.textContent = value;
    if (motion.matches && performance.now() > openingEndsAt && !document.hidden) {
      number.animate(
        [{ opacity: .62, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
        { duration: 280, easing: "cubic-bezier(.16, 1, .3, 1)" },
      );
    }
  });

  if (!document.hidden) {
    const untilNextSecond = (remaining - 1) % 1000 + 1;
    nextTick = setTimeout(tick, untilNextSecond + 8);
  }
}

// The countdown now stands inside the site (7 Dec. 2026, lib/ouverture.ts there): at the hour it opens the page that
// was asked for, kept in the address bar meanwhile (index.html), on every screen at once. « L’heure est venue. » is
// read for a moment, then the poster lifts off like a sheet onto the paper of the site, and the page arrives (at once
// for a page opened after the hour, in a hidden tab, or with reduced motion after a short beat). The same device clock
// decides here and in the site, so the page opened never sends the visitor back.
const vers = typeof window.__vers === "string" ? window.__vers : "/";
let opening = 0;
function ouvrir(late) {
  if (opening) return;
  // never a loop: a tab sent back here three times within a minute stays on « L’heure est venue. » (a reload opens)
  let tries = [];
  try { tries = JSON.parse(sessionStorage.getItem("mm-ouverture") || "[]").filter(t => Math.abs(Date.now() - t) < 60000); } catch {}
  if (tries.length >= 3) return;
  try { sessionStorage.setItem("mm-ouverture", JSON.stringify([...tries, Date.now()])); } catch {}
  // the bar already shows the page asked for: it is loaded again (going to the very same address with a #hash would
  // only scroll), at its own place rather than this poster's scroll; should the bar still show this countdown, the
  // page is gone to
  const go = () => {
    const here = location.pathname + location.search + location.hash;
    if (here === vers && !/^\/ouverture(\/|$)/.test(location.pathname)) {
      try { history.scrollRestoration = "manual"; } catch {}
      location.reload();
    } else location.replace(vers);
  };
  if (late || document.hidden) { opening = setTimeout(go, 0); return; }
  if (!motion.matches) { opening = setTimeout(go, 900); return; }
  opening = setTimeout(() => {
    document.documentElement.classList.add("is-opening");
    opening = setTimeout(go, 1050);
  }, 1100);
}

function moveWithPointer(time) {
  const elapsed = lastFrameTime ? Math.min(time - lastFrameTime, 32) : 16;
  const blend = 1 - Math.exp(-elapsed / 115);
  lastFrameTime = time;
  drift.x += (pointer.x - drift.x) * blend;
  drift.y += (pointer.y - drift.y) * blend;

  const settled = Math.abs(pointer.x - drift.x) + Math.abs(pointer.y - drift.y) < .003;
  if (settled) {
    drift.x = pointer.x;
    drift.y = pointer.y;
    lastFrameTime = 0;
  }

  signatureWrap.style.transform = `translate3d(${drift.x * 18}px, ${drift.y * 13}px, 0)`;
  paperLight.style.transform = `translate3d(${drift.x * 37}px, ${drift.y * 27}px, 0)`;
  pointerFrame = settled ? 0 : requestAnimationFrame(moveWithPointer);
}

function centerPointer() {
  if (!motion.matches || (pointer.x === 0 && pointer.y === 0)) return;

  pointer.x = 0;
  pointer.y = 0;
  pointerFrame ||= requestAnimationFrame(moveWithPointer);
}

function clearPointer() {
  cancelAnimationFrame(pointerFrame);
  pointerFrame = 0;
  lastFrameTime = 0;
  pointer.x = drift.x = 0;
  pointer.y = drift.y = 0;
  signatureWrap.style.removeProperty("transform");
  paperLight.style.removeProperty("transform");
}

signature.disabled = !motion.matches;
signature.addEventListener("click", () => {
  if (!motion.matches) return;

  poster.classList.remove("is-playing");
  // Commit the reset before restarting the CSS timeline.
  void poster.offsetWidth;
  poster.classList.add("is-playing");
  openingEndsAt = performance.now() + openingDuration;
});

motion.addEventListener("change", () => {
  signature.disabled = !motion.matches;
  poster.classList.remove("is-playing");
  clearPointer();
});
finePointer.addEventListener("change", clearPointer);

poster.addEventListener("pointermove", event => {
  if (!motion.matches || !finePointer.matches || event.pointerType === "touch") return;

  const bounds = poster.getBoundingClientRect();
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
  pointerFrame ||= requestAnimationFrame(moveWithPointer);
}, { passive: true });
poster.addEventListener("pointerleave", centerPointer);
window.addEventListener("blur", centerPointer);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearPointer();
  tick();
});
tick();
