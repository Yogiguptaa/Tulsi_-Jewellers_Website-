/**
 * scripts/check-media.mjs — the media integrity gate.
 *
 * The site's rule is stricter than "the images load": every photograph or clip
 * that a page can render is declared once in the manifest, carries a credit, and
 * exists on disk. This script fails (exit 1) when any of those stop being true,
 * so a duplicate hero image or an uncredited download cannot reach a deploy.
 *
 * Checks:
 *   1. no file is listed twice in the manifest (it would render twice),
 *   2. no key is listed twice, and every entry has alt text and a credit,
 *   3. every manifest entry points at a file that exists,
 *   4. every /media/... path referenced by src/ or content/ has a manifest entry.
 *
 * Files sitting in public/media but never referenced are reported as unused and
 * do not fail the run: they are not published anywhere, and inventing a credit
 * for an unused download would be worse than flagging it.
 *
 *   node scripts/check-media.mjs
 */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const mediaRoot = path.join(root, "public/media");
const manifestFile = path.join(mediaRoot, "manifest.json");

const problems = [];
const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
/** The site's neutral monogram tile, imported as the fallback rather than credited. */
const FALLBACK = "public/media/stock/placeholder.svg";

/** Manifest src is public-root absolute ("/media/x.webp"); the disk key is "public/media/x.webp". */
function diskKey(src) {
  return `public/${String(src).replace(/^\/+/, "")}`;
}

const byFile = new Map();
const byId = new Map();

for (const asset of assets) {
  if (!asset?.src) {
    problems.push(`manifest entry without a src: ${asset?.id ?? "(no id)"}`);
    continue;
  }
  const key = diskKey(asset.src);
  const label = asset.key ?? asset.id ?? "(no key)";
  if (byFile.has(key)) {
    problems.push(`duplicate file in manifest: ${asset.src} (${byFile.get(key)} and ${label})`);
  } else {
    byFile.set(key, label);
  }
  if (asset.key) {
    if (byId.has(asset.key)) problems.push(`duplicate key in manifest: ${asset.key}`);
    else byId.set(asset.key, asset.src);
  }
  if (!asset.alt?.en || !asset.alt?.hi) problems.push(`missing bilingual alt text: ${label}`);
  if (!asset.credit?.provider || !asset.credit?.license) {
    problems.push(`missing credit: ${label}`);
  }
  try {
    await stat(path.join(root, "public", asset.src));
  } catch {
    problems.push(`missing file: public${asset.src} (${label})`);
  }
}

/** Every /media/... path the app or the content CSV can render. */
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const referenced = new Set();
for (const dir of ["src", "content"]) {
  let files;
  try {
    files = await walk(path.join(root, dir));
  } catch {
    continue;
  }
  for (const file of files) {
    if (!/\.(tsx?|jsx?|mjs|json|csv|md)$/.test(file)) continue;
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(/\/media\/[A-Za-z0-9._/-]+\.(?:webp|jpe?g|png|avif|svg|gif|mp4|webm)/gi)) {
      referenced.add(diskKey(match[0]));
    }
  }
}

for (const key of [...referenced].sort()) {
  if (key === FALLBACK) continue;
  if (!byFile.has(key)) problems.push(`referenced but not in manifest: ${key}`);
}

const onDisk = (await walk(mediaRoot)).map((full) =>
  path.relative(root, full).split(path.sep).join("/"),
);
const unused = onDisk.filter(
  (key) =>
    !byFile.has(key) &&
    key !== FALLBACK &&
    path.basename(key) !== "manifest.json" &&
    !key.startsWith("public/media/REVIEW/"),
);

if (problems.length > 0) {
  console.error("Media check failed:");
  for (const problem of problems) console.error(`  • ${problem}`);
  console.error(`\n${problems.length} problem(s). Add a credit entry via npm run sync:media, or remove the reference.`);
  process.exit(1);
}

if (unused.length > 0) {
  console.warn(`Unused files in public/media (not published, no credit needed): ${unused.length}`);
  for (const key of unused.slice(0, 8)) console.warn(`  · ${key}`);
  if (unused.length > 8) console.warn(`  · …and ${unused.length - 8} more`);
}

console.log(
  `Media check passed: ${assets.length} credited assets, no duplicates, every referenced file present.`,
);
