/**
 * Feeds often hand out a thumbnail where the full photo is one URL away. These rewrites ask the
 * publisher's own image service for the large version, and drop "images" that are really icons.
 */

/** Social buttons, logos and avatars that end up as a story's first <img> are not photographs. */
const NOT_A_PHOTO = /(?:^|[/_.-])(facebook|twitter|instagram|whatsapp|telegram|linkedin|social|logo|icon|favicon|avatar|emoji|gravatar|placeholder|spacer|pixel)(?:[/_.-]|$)/i;

/** "WhatsApp Image 2026-12-29 at…": a photo a reader or the fire brigade sent in, not the WhatsApp icon. */
const WHATSAPP_PHOTO = /whatsapp(?:[ _-]|%20)+(?:image|bild|immagine)|(?:image|bild|immagine)(?:[ _-]|%20)+whatsapp/i;

/** WordPress resized copy: name-300x200.jpg next to the uploaded original name.jpg */
const WORDPRESS_SIZE_SUFFIX = /-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp|gif))$/i;

const ACE_IMAGE_HOSTS = new Set(["images.altoadige.it", "images.ladige.it"]);
const ACE_FULL_WIDTH = "1280";

export function upgradeImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  // Only the file name: paths like /styles/facebook/public/photo.jpg are real share-sized photos
  const fileName = url.pathname.split("/").pop() ?? "";
  if (NOT_A_PHOTO.test(fileName) && !WHATSAPP_PHOTO.test(fileName)) return null;

  if (url.pathname.includes("/wp-content/uploads/")) {
    url.pathname = url.pathname.replace(WORDPRESS_SIZE_SUFFIX, "$1");
  }

  // Athesia's image service (Alto Adige, l'Adige) serves ?w=384 in feeds; it scales on request
  if (ACE_IMAGE_HOSTS.has(url.hostname) && url.searchParams.has("w")) {
    url.searchParams.set("w", ACE_FULL_WIDTH);
  }

  return url.toString();
}
