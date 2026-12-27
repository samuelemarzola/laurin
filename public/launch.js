/* ============================================================
   The launch screen of the installed app, once the page has taken over from the phone.
   The phone shows its own still image first (icons/splash on iPhone, the manifest's icon on Android) and
   drops it at the page's first paint, when the stories are not there yet. This screen starts as a copy of
   that image and stays until the stories are on screen, so the reader goes from the icon to the news
   without passing through the grey placeholders.

   Who does what:
   - the inline script in index.html decides whether this is a launch, before the first paint, and puts
     `is-launching` on <html>;
   - styles.css ("Launch screen") draws and animates it, and hides it by itself if this file never runs;
   - this file takes it away.
   ============================================================ */

/** The sunrise in the logo plays to its end even when the stories come from a fast network. */
const MIN_VISIBLE_MS = 900;
/** Past this the reader is better off with the page as it is, placeholders included. */
const MAX_VISIBLE_MS = 3000;
/** Longer than the exit in styles.css, for browsers that never report its end. */
const EXIT_FALLBACK_MS = 500;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Keeps the launch screen until `firstPage` settles, within the two limits above, then fades it out.
 * Times count from the start of the navigation, which is when the reader began to wait. On any page load
 * that is not a launch this only drops the unused markup.
 *
 * The element is removed, not just hidden: iOS picks the colour of the status bar again when a fixed
 * element leaves the page, and that is what hands the bar from the paper back to the sky.
 */
export async function endLaunch(firstPage) {
  const screen = document.getElementById("launch");
  if (!screen) return;
  const root = document.documentElement;
  if (root.classList.contains("is-launching")) {
    const elapsed = performance.now();
    await Promise.race([
      Promise.all([Promise.allSettled([firstPage]), wait(MIN_VISIBLE_MS - elapsed)]),
      wait(MAX_VISIBLE_MS - elapsed),
    ]);
    const faded = new Promise((resolve) => {
      screen.addEventListener("transitionend", (event) => { if (event.target === screen) resolve(); });
    });
    screen.classList.add("is-leaving");
    await Promise.race([faded, wait(EXIT_FALLBACK_MS)]);
    root.classList.remove("is-launching");
  }
  screen.remove();
}
