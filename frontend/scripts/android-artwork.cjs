// Rebuild only when changing artwork. Run with sharp@0.34.5 available:
// node scripts/android-artwork.cjs pack <output-dir>
// Publish the files under /assets/android-art/ without deleting old hashes.
// Normal Metro/CI builds consume the checked-in manifest, never a network service.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const root = path.resolve(__dirname, "..");
const manifestFile = path.join(__dirname, "android-artwork.json");
const prefix = "https://logic-coin.online/assets/android-art/";
const offline = "assets/illustrations/connection-lost.webp";
const pixelData = "src/lib/home-gift-pixels.json";
const logo = "assets/brand/logo-mark-native.inline.json";
const hash = data => createHash("sha256").update(data).digest("hex");
const keyOf = p => path.relative(root, p).split(path.sep).join("/");
const isImage = key => key.startsWith("assets/") && /\.(?:png|webp|jpe?g|gif|avif)$/i.test(key);

function referencedSources() {
  const sources = new Set([logo, pixelData]);
  const src = path.join(root, "src");
  for (const name of fs.readdirSync(src, { recursive: true })) {
    if (!/\.[jt]sx?$/.test(name) || /\.(web|ios)\./.test(name)) continue;
    const file = path.join(src, name);
    for (const match of fs.readFileSync(file, "utf8").matchAll(/require\(\s*["'](\.[^"']+)["']\s*\)/g)) {
      const key = keyOf(path.resolve(path.dirname(file), match[1]));
      if (isImage(key) && key !== offline) sources.add(key);
    }
  }
  return [...sources].sort();
}

async function pack(output) {
  const sharp = require("sharp");
  const manifest = {};
  fs.mkdirSync(output, { recursive: true });
  let originalBytes = 0, servedBytes = 0;
  for (const key of referencedSources()) {
    const input = fs.readFileSync(path.join(root, key));
    let data = input, ext = path.extname(key);
    if (key === logo) {
      data = Buffer.from(JSON.parse(input).uri.split(",")[1], "base64");
      ext = ".webp";
    }
    if (key === pixelData) {
      // JSON is checked out as CRLF on some workstations.
      data = Buffer.from(JSON.stringify(JSON.parse(input)));
    }
    const entry = { source: hash(ext === ".json" || key === logo ? data : input) };
    if (key !== pixelData) {
      const { width, height } = await sharp(data).metadata();
      Object.assign(entry, { width, height });
      if (data.length > 45000 && ext === ".webp") {
        const edge = key.includes("/covers/") ? 640 : key.includes("/scene/") ? 896 : 1280;
        const mobile = await sharp(data).resize(edge, edge, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 87, alphaQuality: 95, effort: 5 }).toBuffer();
        if (mobile.length < data.length) data = mobile;
      }
    }
    entry.file = hash(data) + ext;
    manifest[key] = entry;
    fs.writeFileSync(path.join(output, entry.file), data);
    originalBytes += input.length;
    servedBytes += data.length;
  }
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
  console.log({ count: Object.keys(manifest).length, originalBytes, servedBytes });
}

// Generate before Metro crawls the tree. Each require remains lazy, resolves to
// an RN ImageSource on Android and still resolves to the original on web/iOS.
function prepareModules() {
  const dir = path.join(root, "generated-android-art");
  fs.mkdirSync(dir, { recursive: true });
  const sources = new Map();
  for (const [key, entry] of Object.entries(JSON.parse(fs.readFileSync(manifestFile)))) {
    if (!/^[a-f0-9]{64}\.(?:png|webp|jpe?g|gif|avif|json)$/.test(entry.file)) throw Error("Invalid asset " + key);
    const modulePath = path.join(dir, entry.file + ".js");
    const source = { uri: prefix + entry.file };
    if (entry.width) Object.assign(source, { width: entry.width, height: entry.height, scale: 1 });
    const body = "module.exports = " + JSON.stringify(source) + ";\n";
    if (!fs.existsSync(modulePath) || fs.readFileSync(modulePath, "utf8") !== body) fs.writeFileSync(modulePath, body);
    sources.set(path.join(root, key), modulePath);
  }
  return file => {
    const modulePath = sources.get(file);
    if (modulePath) return modulePath;
    if (file.startsWith(path.join(root, "assets") + path.sep)) {
      const key = keyOf(file);
      if (isImage(key) && key !== offline) throw Error("Publish Android artwork first: " + key);
    }
    return null;
  };
}

function verifySources() {
  const manifest = JSON.parse(fs.readFileSync(manifestFile));
  for (const key of referencedSources()) {
    let bytes = fs.readFileSync(path.join(root, key));
    if (key === logo) bytes = Buffer.from(JSON.parse(bytes).uri.split(",")[1], "base64");
    if (key === pixelData) bytes = Buffer.from(JSON.stringify(JSON.parse(bytes)));
    if (manifest[key]?.source !== hash(bytes)) throw Error("Update Android artwork: " + key);
  }
  if (manifest[offline]) throw Error("Offline illustration must be bundled");
  console.log("Verified Android image sources and offline exception");
}
function verifyExport(directory) {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, "metadata.json"))).fileMetadata.android;
  const bundle = fs.readFileSync(path.join(directory, metadata.bundle)).toString("latin1");
  const manifest = JSON.parse(fs.readFileSync(manifestFile));
  const expected = new Set(Object.values(manifest).map(entry => entry.file));
  if (!bundle.includes(prefix) || [...expected].some(name => !bundle.includes(name))) {
    throw Error("Android export is missing remote artwork references");
  }
  const offlineDigest = hash(fs.readFileSync(path.join(root, offline)));
  const photos = metadata.assets.filter(item => item.ext === "webp");
  if (photos.length !== 1 || hash(fs.readFileSync(path.join(directory, photos[0].path))) !== offlineDigest) {
    throw Error("Android must retain only the offline WebP");
  }
  if (metadata.assets.filter(a => a.ext === "mp3").length < 24) throw Error("Missing tutorial audio");
  console.log("Verified Android export:", expected.size, "remote files and local offline art");
}
module.exports = { prepareModules, verifySources };
if (require.main === module) {
  if (process.argv[2] === "pack" && process.argv[3]) {
    pack(path.resolve(process.argv[3])).catch(error => { console.error(error); process.exitCode = 1; });
  } else if (process.argv[2] === "verify-export" && process.argv[3]) {
    verifyExport(process.argv[3]);
  } else verifySources();
}
