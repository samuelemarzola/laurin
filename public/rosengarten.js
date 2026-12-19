/**
 * Easter egg: King Laurin's rose garden.
 *
 * The legend behind the site's name: Laurin cursed his rose garden so that no one would see it bloom,
 * by day or by night. He forgot the dusk, and that is why the Rosengarten / Catinaccio still glows pink
 * at sunset (the enrosadira). Typing "laurin" anywhere on the page, or tapping the panorama three times
 * in a row, makes the mountains bloom for a few seconds: the ridge turns rose, petals fall over the sky
 * and the legend appears in two lines.
 *
 * Decisions:
 * - Hidden on purpose: nothing points to it. Finding it is the reward, and telling someone else about it
 *   is how it spreads.
 * - Never in the way: keys typed into a field are ignored, and the effect undoes itself.
 * - prefers-reduced-motion: the mountains still turn pink and the legend still shows, but no petals fall.
 * - The legend goes into a polite live region, so a screen reader hears it too.
 */

const SECRET = "laurin";
const TAPS_NEEDED = 3;
const TAP_WINDOW_MS = 900;
const BLOOM_MS = 7000;
const PETALS = 28;

const LEGEND = {
  it: {
    title: "Il giardino di re Laurin",
    text: "Laurin maledisse le sue rose: nessuno doveva vederle fiorire, né di giorno né di notte. Dimenticò il tramonto. Per questo, ogni sera, il Catinaccio diventa rosa.",
  },
  de: {
    title: "König Laurins Rosengarten",
    text: "Laurin verfluchte seine Rosen: Niemand sollte sie blühen sehen, weder bei Tag noch bei Nacht. Die Dämmerung vergaß er. Darum glüht der Rosengarten jeden Abend rot.",
  },
};

/** Mounts the easter egg on the panorama section; does nothing if there is no panorama on the page. */
export function mountRosengarten(panorama, { language = "it" } = {}) {
  if (!panorama) return;
  const legend = LEGEND[language] ?? LEGEND.it;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const card = document.createElement("div");
  card.className = "rosengarten";
  card.setAttribute("role", "status");
  card.setAttribute("aria-live", "polite");
  panorama.append(card);

  let blooming = false;

  function bloom() {
    if (blooming) return;
    blooming = true;
    panorama.dataset.enrosadira = "";
    const title = document.createElement("strong");
    title.textContent = legend.title;
    const text = document.createElement("p");
    text.textContent = legend.text;
    card.replaceChildren(title, text);
    if (!reducedMotion.matches) scatterPetals();
    window.setTimeout(fade, BLOOM_MS);
  }

  function fade() {
    delete panorama.dataset.enrosadira;
    card.replaceChildren();
    blooming = false;
  }

  /** Petals are plain spans with randomised position, drift and timing; each removes itself when it lands. */
  function scatterPetals() {
    for (let index = 0; index < PETALS; index += 1) {
      const petal = document.createElement("span");
      petal.className = "rosengarten__petal";
      petal.setAttribute("aria-hidden", "true");
      petal.style.setProperty("--x", `${Math.random() * 100}%`);
      petal.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
      petal.style.setProperty("--spin", `${Math.round((Math.random() - 0.5) * 720)}deg`);
      petal.style.setProperty("--size", `${8 + Math.random() * 10}px`);
      petal.style.animationDelay = `${Math.random() * 1.6}s`;
      petal.style.animationDuration = `${3.2 + Math.random() * 2.4}s`;
      petal.addEventListener("animationend", () => petal.remove(), { once: true });
      panorama.append(petal);
    }
  }

  // Trigger 1: the word typed anywhere outside a text field
  let typed = "";
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-SECRET.length);
    if (typed === SECRET) {
      typed = "";
      bloom();
    }
  });

  // Trigger 2: three quick taps on the sky (for phones, where there is no keyboard). Links are left alone.
  let taps = [];
  panorama.addEventListener("pointerup", (event) => {
    if (event.target.closest("a, button")) return;
    const now = performance.now();
    taps = [...taps.filter((time) => now - time < TAP_WINDOW_MS), now];
    if (taps.length >= TAPS_NEEDED) {
      taps = [];
      bloom();
    }
  });
}
