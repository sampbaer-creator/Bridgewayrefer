// Fails when a stylesheet leaves the spacing or type scale in app/tokens.css. See docs/design-rules.md.
// A deliberate exception needs a reason on the same line: /* off-scale: why */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SPACING = new Set([4, 8, 12, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, 104, 112, 128, 168]);
const NUDGE = 3; // borders and optical nudges of 1 to 3px
// Text inside drawings of a phone or a card is part of the picture, not reading text.
const PICTURE = /NfcCard\.module\.css$/;
const PICTURE_SELECTOR = /\.phone(Status|Kicker|Text|Button|Field|Screen|Mark)|\.bw-nfc-card-art/;

const spacingProperty = /^(?:padding|margin)(?:-(?:block|inline|top|right|bottom|left)(?:-(?:start|end))?)?$|^(?:row-|column-)?gap$/;
const toPx = (number, unit) => Math.abs(unit === "rem" ? number * 16 : number);

export function findOffScale(css, file = "") {
  if (PICTURE.test(file)) return [];
  const lines = css.split("\n");
  const problems = [];
  // Keep line numbers while hiding comments from the match below.
  const code = css.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, " "));
  const pattern = /([^{};]*)\{|(?<![\w-])(font-size|font|(?:padding|margin)(?:-[a-z-]+)?|(?:row-|column-)?gap)\s*:\s*([^;{}]+)/g;
  let selector = "";
  for (const match of code.matchAll(pattern)) {
    if (match[1] !== undefined) {
      if (!match[1].trim().startsWith("@")) selector = match[1];
      continue;
    }
    const [, , property, value] = match;
    const line = code.slice(0, match.index).split("\n").length;
    if (PICTURE_SELECTOR.test(selector) || lines[line - 1].includes("off-scale:")) continue;
    const report = why => problems.push(`${file}:${line}  ${property}: ${value.trim()}  (${why})`);
    if (property === "font-size" || property === "font") {
      const size = property === "font" ? value.split("/")[0] : value;
      if (/\d(?:px|rem|vw)/.test(size)) report("use a --text-* size");
    } else if (spacingProperty.test(property)) {
      const plain = value.replace(/calc\([^;]*\)|env\([^)]*\)/g, "");
      const off = [...plain.matchAll(/(\d*\.?\d+)(px|rem)\b/g)]
        .map(([, number, unit]) => toPx(Number(number), unit))
        .find(px => px > NUDGE && !SPACING.has(px));
      if (off) report(`${off}px is not on the spacing scale`);
    }
  }
  return problems;
}

function stylesheets(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return stylesheets(path);
    return entry.name.endsWith(".css") && entry.name !== "tokens.css" ? [path] : [];
  });
}

const problems = ["app", "components"].flatMap(folder => stylesheets(join(root, folder)))
  .flatMap(path => findOffScale(readFileSync(path, "utf8"), relative(root, path)));
if (problems.length) {
  console.error(`${problems.length} values are off the design scale (docs/design-rules.md):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("Every stylesheet is on the design scale.");
