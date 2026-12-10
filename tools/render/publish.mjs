// Puts finished renders into the site: WebP images in public/renders, the
// screen positions in src/office/layout-*.json, and a link-preview image.
// Usage: node tools/render/publish.mjs   (after build_scene.py has rendered
// both 1920x1080 and 1080x1920)
import fs from "fs";
import sharp from "sharp";

const OUT = "tools/render/out";
const SHOTS = ["home", "about", "timeline", "projects", "skills", "achievements", "contact"];
const FORMATS = { desktop: "1920x1080", mobile: "1080x1920" };

fs.mkdirSync("public/renders", { recursive: true });
let total = 0;
for (const [format, size] of Object.entries(FORMATS)) {
  const layout = JSON.parse(fs.readFileSync(`${OUT}/layout_${size}.json`, "utf8"));
  const kept = Object.fromEntries(SHOTS.map((s) => [s, layout[s] || {}]));
  fs.writeFileSync(`src/office/layout-${format}.json`, JSON.stringify(kept, null, 1) + "\n");
  for (const shot of SHOTS) {
    const dest = `public/renders/${shot}-${format}.webp`;
    const info = await sharp(`${OUT}/${shot}_${size}.png`).webp({ quality: 80, effort: 6 }).toFile(dest);
    total += info.size;
  }
}
await sharp(`${OUT}/home_1920x1080.png`).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toFile("public/og-image.jpg");
console.log(`published ${SHOTS.length * 2} renders, ${(total / 1048576).toFixed(1)} MB`);
