/** Storage keys read by more than one module, in one place so a rename cannot leave a reader behind. */

/** sessionStorage: the sky last painted, which index.html and app-shell.js put back before the first paint. */
export const SKY_KEY = "laurin-sky";

/** Slug of the municipality or zone chosen in "Il tuo paese". */
export const PLACE_KEY = "laurin-place";
