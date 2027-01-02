import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

type Receipt = {
  inputs: Record<string, string>;
  adapter: { vendor: string; isFallbackAdapter: boolean };
  externalRequests: number;
  errors: unknown[];
  rows: {
    name: string;
    cueAnchor: number[];
    cueSize: number[];
    onlyNativePixels: boolean;
    accessible: string;
    aria: string;
    focus?: string;
    acknowledged: number;
    owners: (string | null)[];
    receipt: { backend: string; available: boolean };
    changed: { count: number; width: number; height: number };
    camera: { eye: number[] };
  }[];
};
it("records actual native cue perspective, depth and untouched semantic interaction evidence", () => {
  const root = resolve(import.meta.dirname, ".."),
    fixture = resolve(root, "tests/fixtures/critical-cue-native");
  const report = JSON.parse(
    readFileSync(
      resolve(root, "docs/evidence/companion-critical-native.json"),
      "utf8",
    ),
  ) as Receipt;
  for (const input of [
    "../../../src/companion-critical-cue.ts",
    "scene.mjs",
    "capture.mjs",
    "package-lock.json",
    "index.html",
  ])
    expect(report.inputs[input]).toBe(
      createHash("sha256")
        .update(readFileSync(resolve(fixture, input)))
        .digest("hex"),
    );
  expect(report.adapter.isFallbackAdapter).toBe(false);
  expect(report.externalRequests).toBe(0);
  expect(report.errors).toEqual([]);
  expect(report.rows).toHaveLength(6);
  const [near, far, keyboard, look, occluded, blank] = report.rows;
  if (!near || !far || !keyboard || !look || !occluded || !blank)
    throw Error("Missing native proof state");
  expect(near.cueAnchor).toEqual(far.cueAnchor);
  expect(near.cueSize).toEqual(far.cueSize);
  expect(far.changed.width).toBeLessThan(near.changed.width * 0.8);
  expect(near.changed.count).toBeGreaterThan(100);
  expect(far.changed.count).toBeGreaterThan(50);
  expect(keyboard.focus).toBe("quest");
  expect(keyboard.acknowledged).toBe(1);
  expect(look.owners).toContain("camera");
  expect(look.acknowledged).toBe(1);
  expect(look.camera.eye[0]).toBeGreaterThan(0.2);
  expect(look.cueAnchor).toEqual(near.cueAnchor);
  expect(occluded.changed.count).toBe(0);
  expect(blank.changed.count).toBe(0);
  expect(occluded.accessible).toBe(near.accessible);
  expect(occluded.aria).toBe("assertive");
  expect(
    report.rows.every(
      (r) =>
        r.onlyNativePixels &&
        r.receipt.backend === "webgpu-raster" &&
        r.receipt.available,
    ),
  ).toBe(true);
});
