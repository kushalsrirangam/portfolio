// Photographs each office screen's app at that screen's shape, for the
// Blender renders (tools/render/build_scene.py puts them on the screens).
// Usage (site running): node tools/render/capture-screens.mjs [siteUrl]
import fs from "fs";
import { chromium } from "playwright-core";

const url = process.argv[2] || "http://localhost:5173";
const out = "tools/render/screens";
// Pixel sizes match each screen's real aspect ratio.
const SCREENS = {
  projects: [1400, 800],
  terminal: [1200, 680],
  mail: [1220, 1000],
  presentation: [1600, 900],
};

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const [id, [width, height]] of Object.entries(SCREENS)) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.goto(`${url}/?screen-only=${id}`, { waitUntil: "networkidle" });
  if (id === "terminal") {
    for (const c of ["about", "interests"]) {
      await page.keyboard.type(c);
      await page.keyboard.press("Enter");
    }
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${id}.png` });
  console.log("captured", id);
  await page.close();
}
await browser.close();
