// Renders two framed-certificate images for the awards wall in the office
// renders. Usage: node tools/render/make-certificates.mjs
import fs from "fs";
import { chromium } from "playwright-core";

const out = "tools/render/screens";
fs.mkdirSync(out, { recursive: true });
const cert = (title, accent) => `<!doctype html><html><body style="margin:0">
<div style="width:1188px;height:840px;box-sizing:border-box;padding:46px;background:#fbf8f1;font-family:Georgia,serif;color:#2b2a27">
 <div style="height:100%;box-sizing:border-box;border:3px double ${accent};padding:60px 80px;text-align:center;display:flex;flex-direction:column;justify-content:center">
  <div style="letter-spacing:.35em;font-size:22px;color:${accent}">CERTIFICATE</div>
  <div style="font-size:54px;margin-top:18px">${title}</div>
  <div style="font-size:22px;margin-top:40px;color:#6b665c">is presented to</div>
  <div style="font-size:64px;font-style:italic;margin-top:12px">Kushal Sri Rangam</div>
  <div style="margin:46px auto 0;width:520px;border-top:1px solid #b9b2a3"></div>
  <div style="display:flex;justify-content:space-between;margin-top:70px;font-size:18px;color:#6b665c">
   <div style="border-top:1px solid #8d8677;width:260px;padding-top:8px">Signature</div>
   <div style="width:110px;height:110px;border-radius:50%;background:radial-gradient(circle,#e6c46a,#b8892c);margin-top:-60px"></div>
   <div style="border-top:1px solid #8d8677;width:260px;padding-top:8px">Date</div>
  </div>
 </div></div></body></html>`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1188, height: 840 } });
for (const [name, title, accent] of [["cert_1", "of Achievement", "#7a5b2e"], ["cert_2", "of Recognition", "#2e4a6b"]]) {
  await page.setContent(cert(title, accent));
  await page.screenshot({ path: `${out}/${name}.png` });
}
await browser.close();
console.log("certificates written");
