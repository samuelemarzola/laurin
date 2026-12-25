/**
 * Draws the launch screens of the installed app on iPhone and writes their <link> tags into index.html.
 *
 * Android builds its launch screen from the manifest; iPhone wants one image per screen size, matched
 * to the pixel, and shows a blank screen when none fits. The sizes are too many to draw or list by hand:
 * to support a new iPhone, add its screen to SCREENS and run `npm run splash:generate`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const SPLASH_DIR = path.join(PUBLIC_DIR, "icons", "splash");
const INDEX_FILE = path.join(PUBLIC_DIR, "index.html");
/** The tags go between these two comments in index.html; whatever was there is replaced. */
const START_MARK = "<!-- splash:start -->";
const END_MARK = "<!-- splash:end -->";

/** The logo's side as a share of the screen width: the size iOS gives a centred launch logo. */
const LOGO_SHARE = 0.28;
/** Pixel width of logo.svg's viewBox at the default density, needed to render it sharp at any size. */
const LOGO_VIEWBOX = 48;
const SVG_DEFAULT_DENSITY = 72;

/** Portrait screens in CSS pixels, with their pixel ratio. */
const SCREENS = [
  { width: 375, height: 667, ratio: 2 }, // SE 2nd and 3rd generation, 8
  { width: 375, height: 812, ratio: 3 }, // X, XS, 11 Pro, 12 mini, 13 mini
  { width: 414, height: 896, ratio: 2 }, // XR, 11
  { width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { width: 390, height: 844, ratio: 3 }, // 12, 13, 14, 16e
  { width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 16
  { width: 402, height: 874, ratio: 3 }, // 16 Pro, 17
  { width: 420, height: 912, ratio: 3 }, // Air
  { width: 428, height: 926, ratio: 3 }, // 12 Pro Max, 13 Pro Max, 14 Plus
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 Plus, 16 Plus
  { width: 440, height: 956, ratio: 3 }, // 16 Pro Max, 17 Pro Max
];

/** --paper of each theme in styles.css, so the launch screen turns into the page without a jump. */
const THEMES = { light: "#F3F0E8", dark: "#0F0F0E" };

type Screen = (typeof SCREENS)[number];

async function drawSplash(logo: Buffer, screen: Screen, background: string, file: string): Promise<void> {
  const width = screen.width * screen.ratio;
  const height = screen.height * screen.ratio;
  const side = Math.round(width * LOGO_SHARE);
  const mark = await sharp(logo, { density: (SVG_DEFAULT_DENSITY * side) / LOGO_VIEWBOX }).resize(side, side).png().toBuffer();
  await sharp({ create: { width, height, channels: 3, background } })
    .composite([{ input: mark, gravity: "centre" }])
    .png({ palette: true, compressionLevel: 9 })
    .toFile(file);
}

function splashTag(screen: Screen, theme: string, fileName: string): string {
  const media = [
    `(device-width: ${screen.width}px)`,
    `(device-height: ${screen.height}px)`,
    `(-webkit-device-pixel-ratio: ${screen.ratio})`,
    "(orientation: portrait)",
    `(prefers-color-scheme: ${theme})`,
  ].join(" and ");
  return `  <link rel="apple-touch-startup-image" media="${media}" href="/icons/splash/${fileName}">`;
}

async function writeTags(tags: string[]): Promise<void> {
  const html = await readFile(INDEX_FILE, "utf8");
  const start = html.indexOf(START_MARK);
  const end = html.indexOf(END_MARK);
  if (start === -1 || end < start) throw new Error(`${START_MARK} … ${END_MARK} not found in index.html`);
  await writeFile(INDEX_FILE, `${html.slice(0, start + START_MARK.length)}\n${tags.join("\n")}\n  ${html.slice(end)}`);
}

const logo = await readFile(path.join(PUBLIC_DIR, "logo.svg"));
await mkdir(SPLASH_DIR, { recursive: true });
const tags: string[] = [];
for (const screen of SCREENS) {
  for (const [theme, background] of Object.entries(THEMES)) {
    const fileName = `${screen.width}x${screen.height}@${screen.ratio}-${theme}.png`;
    await drawSplash(logo, screen, background, path.join(SPLASH_DIR, fileName));
    tags.push(splashTag(screen, theme, fileName));
  }
}
await writeTags(tags);
console.log(`${tags.length} launch screens written to ${path.relative(process.cwd(), SPLASH_DIR)}`);
