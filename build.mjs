// The site ships ready to serve. Recover omitted files without fetching or overwriting local edits.
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  statSync,
  rmSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync, gunzipSync } from "node:zlib";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const list = [
  "index.html",
  "account.js",
  "motion.js",
  "styles.css",
  "font.css",
  "mark.svg",
  "before.png",
  "scene.png",
  "ar400.ttf",
  "ar700.ttf",
  "OFL.txt",
  "Alexandria-OFL.txt",
];
const name = "public-backup.gz";
const read = (path) => readFileSync("public/" + path);
if (process.argv.includes("--pack")) {
  const archive = Object.fromEntries(
    list.map((path) => [path, read(path).toString("base64")]),
  );
  writeFileSync(name, gzipSync(JSON.stringify(archive), { level: 8 }));
}
mkdirSync("public", { recursive: true });
const missing = list.filter((file) => !existsSync("public/" + file));
if (missing.length) {
  if (!existsSync(name))
    throw Error(
      "Missing public files and public-backup.gz. Extract the Cloudflare package in the Worker root.",
    );
  const archive = JSON.parse(gunzipSync(readFileSync(name)));
  for (const p of missing)
    writeFileSync("public/" + p, Buffer.from(archive[p], "base64"), {
      flag: "wx",
    });
  console.log("Restored", missing.length, "omitted files from", name);
}
for (const file of list)
  if (!statSync("public/" + file).size) throw new Error("Empty file " + file);
const html = read("index.html").toString();
if (!html.includes("FRAME Studio") || !existsSync("worker.mjs"))
  throw Error("Check the build root and worker.mjs");
// Optional high-resolution artwork can be supplied next to wrangler.jsonc.
// Only copy a named image with a matching file signature. Never re-encode it.
let ready = html;
for (const stem of ["cover", "before"]) {
  const candidates = ["jpg", "jpeg", "png", "webp"].map(
    (ext) => stem + "." + ext,
  );
  const supplied = candidates.filter((path) => existsSync(path));
  if (supplied.length > 1)
    throw Error("ضع ملف غلاف واحدًا فقط بجانب wrangler.jsonc");
  let asset = stem === "cover" ? "scene.png" : "before.png";
  if (supplied.length) {
    const source = supplied[0];
    if (statSync(source).size > 25 * 1024 * 1024)
      throw Error("الحد الأقصى للغلاف في ملفات النشر 25 ميغابايت");
    const bytes = readFileSync(source);
    const sig = bytes.subarray(0, 12).toString("hex");
    const valid = source.endsWith(".png")
      ? sig.startsWith("89504e470d0a1a0a")
      : source.endsWith(".webp")
        ? /^52494646.{8}57454250$/.test(sig)
        : sig.startsWith("ffd8ff");
    if (!valid) throw Error("تأكد أن صيغة الصورة تطابق امتداد الملف");
    asset = "frame-" + source;
    writeFileSync("public/" + asset, bytes);
  }
  for (const name of candidates)
    if ("frame-" + name !== asset)
      rmSync("public/frame-" + name, { force: true });
  ready = ready.replace(
    stem === "before"
      ? /src="(?:before\.png|frame-before\.(?:jpe?g|png|webp))"/
      : /src="(?:scene\.png|frame-cover\.(?:jpe?g|png|webp))"/,
    'src="' + asset + '"',
  );
}
if (ready !== html) writeFileSync("public/index.html", ready);
console.log("FRAME landing and account assets ready in ./public");
