/* global window, document, getComputedStyle, OffscreenCanvas, createImageBitmap */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const origin = "http://127.0.0.1:52591";
await mkdir("evidence", { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  headless: true,
  args: [
    "--enable-unsafe-webgpu",
    "--disable-gpu-watchdog",
    ...(process.platform === "darwin" ? ["--use-angle=metal"] : []),
  ],
});
try {
  const context = await browser.newContext({
    viewport: { width: 900, height: 600 },
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage(),
    errors = [];
  await page.route("**/*", (r) => {
    if (new URL(r.request().url()).origin === origin) return r.continue();
    errors.push("outside fixture request");
    return r.abort();
  });
  page.on("pageerror", (e) => {
    errors.push(String(e));
    console.log("pageerror", e.message, e.stack);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.nativeCueReady, undefined, {
    timeout: 30000,
  });
  const rows = [];
  async function record(name, action) {
    const result = await page.evaluate(action);
    const png = await page.screenshot({ path: "evidence/" + name + ".png" });
    let control = png;
    if (result.visibleCue) {
      await page.evaluate(() => window.nativeCue.blank());
      control = await page.screenshot();
      await page.evaluate(() => window.nativeCue.restore());
    }
    // Compare identical native camera/geometry frames, with/without only the passive cue.
    const changed = await page.evaluate(
      async ({ withCue, withoutCue }) => {
        async function pixels(b64) {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
            bitmap = await createImageBitmap(
              new Blob([bytes], { type: "image/png" }),
            ),
            canvas = new OffscreenCanvas(bitmap.width, bitmap.height),
            ctx = canvas.getContext("2d");
          ctx.drawImage(bitmap, 0, 0);
          const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
          bitmap.close();
          return data;
        }
        const a = await pixels(withCue),
          b = await pixels(withoutCue);
        let count = 0,
          x0 = a.width,
          y0 = a.height,
          x1 = -1,
          y1 = -1;
        for (let y = 0; y < a.height; y++)
          for (let x = 0; x < a.width; x++) {
            const i = (x + y * a.width) * 4;
            if (
              Math.abs(a.data[i] - b.data[i]) +
                Math.abs(a.data[i + 1] - b.data[i + 1]) +
                Math.abs(a.data[i + 2] - b.data[i + 2]) >
              24
            ) {
              count++;
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              y0 = Math.min(y0, y);
              y1 = Math.max(y1, y);
            }
          }
        return {
          count,
          x0,
          y0,
          x1,
          y1,
          width: Math.max(0, x1 - x0 + 1),
          height: Math.max(0, y1 - y0 + 1),
        };
      },
      {
        withCue: png.toString("base64"),
        withoutCue: control.toString("base64"),
      },
    );
    const invisible = await page.evaluate(() =>
      Array.from(document.body.querySelectorAll("*")).every(
        (e) =>
          e.tagName === "CANVAS" ||
          e.tagName === "SCRIPT" ||
          getComputedStyle(e).clipPath === "inset(50%)" ||
          getComputedStyle(e).display === "none",
      ),
    );
    rows.push({
      name,
      ...result,
      changed,
      onlyNativePixels: invisible,
      pngSha256: createHash("sha256").update(png).digest("hex"),
    });
    console.log(
      name,
      JSON.stringify({ ...result, changed, onlyNativePixels: invisible }),
    );
    return rows.at(-1);
  }
  const near = await record("01-near", () => window.nativeCue.near());
  const far = await record("02-far", () => window.nativeCue.far());
  assert(near.changed.count > 100 && far.changed.count > 50);
  assert(
    far.changed.width < near.changed.width * 0.8 &&
      far.changed.height < near.changed.height * 0.8,
  );
  assert.deepEqual(near.cueAnchor, far.cueAnchor);
  assert.deepEqual(near.cueSize, far.cueSize);
  await page.evaluate(() => window.nativeCue.near());
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const confirm = await record("03-keyboard-quest", () =>
    window.nativeCue.draw(),
  );
  assert.equal(confirm.acknowledged, 1);
  assert.equal(confirm.focus, "quest");
  assert(confirm.activeElement);
  const cdp = await context.newCDPSession(page);
  const a = { x: 380, y: 340, id: 1 },
    b = { x: 440, y: 410, id: 2 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [a],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [a, b],
  });
  for (const dx of [16, 32, 48, 60]) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [a, b].map((p) => ({ ...p, x: p.x + dx })),
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
  const look = await record("04-gesture-camera", () => window.nativeCue.wait());
  assert(look.owners.includes("camera"));
  assert(look.camera.eye[0] > 0.2);
  assert.equal(look.focus, undefined);
  assert.deepEqual(look.cueAnchor, near.cueAnchor);
  assert(Math.abs(look.changed.x0 - near.changed.x0) > 4);
  assert.equal(look.acknowledged, 1);
  const occluded = await record("05-occluded", () =>
    window.nativeCue.occluded(),
  );
  const blank = await record("06-occlusion-control", () =>
    window.nativeCue.blank(),
  );
  assert.equal(occluded.changed.count, blank.changed.count);
  assert(occluded.changed.count < near.changed.count * 0.05);
  assert.equal(occluded.accessible, near.accessible);
  assert.equal(occluded.aria, "assertive");
  assert(
    rows.every(
      (r) =>
        r.onlyNativePixels &&
        r.receipt.available &&
        r.receipt.backend === "webgpu-raster",
    ),
  );
  assert.equal(errors.length, 0);
  const projection = await page.evaluate(() => window.nativeCue.projection),
    adapter = await page.evaluate(() => window.nativeCue.adapter);
  const built = await readFile("../../../dist/index.js");
  const files = [
    "../../../src/companion-critical-cue.ts",
    "../../../src/companion.ts",
    "../../../src/speech-bubbles.ts",
    "../../../src/spatial-focus.ts",
    "../../../src/index.ts",
    "scene.mjs",
    "capture.mjs",
    "package-lock.json",
    "index.html",
  ];
  const inputs = Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [
        file,
        createHash("sha256")
          .update(await readFile(file))
          .digest("hex"),
      ]),
    ),
  );
  const report = {
    inputs,
    adapter,
    projection,
    rows,
    builtSha256: createHash("sha256").update(built).digest("hex"),
    externalRequests: 0,
    errors,
  };
  await writeFile(
    "evidence/report.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  await page.evaluate(() => window.nativeCue.dispose());
  console.log(
    "PASS native perspective, depth occlusion, unchanged anchor, accessibility alternative, camera gesture and keyboard focus, zero outside requests",
  );
} finally {
  await browser.close();
}
