/* global document, window, OffscreenCanvas */
import {
  createCompanionPresentation,
  createCompanionCriticalCue,
  companionCriticalCueStyle,
  createSpatialFocus,
} from "../../../dist/index.js";
import { createNativeSceneRenderer } from "@plasius/gpu-renderer";

const canvas = document.querySelector("canvas");
const accessibility = document.querySelector("#critical");
const questReader = document.querySelector("#quest");
const adapter = await navigator.gpu.requestAdapter();
if (!adapter || adapter.info.isFallbackAdapter)
  throw Error("Native non-fallback WebGPU required");
const renderer = await createNativeSceneRenderer({
  canvas,
  worldPanels: true,
  maxVertices: 6000,
});
const focus = createSpatialFocus(12);
const cueAnchor = [-0.64, 1.36, -2.2];
const questAnchor = [0.85, 1.63, -2.25];
const panes = Object.fromEntries(
  ["guide", "quests", "tools", "spellbook"].map((id) => [
    id,
    { title: id, lines: [], actions: [] },
  ]),
);
const caption = {
  episodeId: "river-rising-1",
  message: "River rising. Move to higher ground.",
};
const presentation = createCompanionPresentation({
  enabled: true,
  pane: "quests",
  panes,
  voice: "ready",
  critical: caption,
  theme: { motion: false },
});
const font = `600 ${companionCriticalCueStyle.fontSize}px system-ui`;
const measure = new OffscreenCanvas(1, 1).getContext("2d");
measure.font = font;
const projection = createCompanionCriticalCue(
  presentation,
  { anchor: cueAnchor, revision: 1 },
  (text) => measure.measureText(text).width,
);
if (projection?.kind !== "projected") throw Error("Compact cue should fit");
const cue = projection.cue;
accessibility.textContent = cue.accessible.message;
accessibility.dataset.episode = cue.accessible.episodeId;
const pic = new OffscreenCanvas(cue.layout.width, cue.layout.tailTipY),
  ctx = pic.getContext("2d");
const { style, layout } = cue,
  w = layout.width,
  h = layout.height,
  cut = 10;
ctx.beginPath();
ctx.moveTo(cut, 2);
ctx.lineTo(w - cut, 2);
ctx.lineTo(w - 2, cut);
ctx.lineTo(w - 2, h - cut);
ctx.lineTo(w - cut, h - 2);
ctx.lineTo(w / 2 + 13, h - 2);
ctx.lineTo(w / 2, layout.tailTipY - 1);
ctx.lineTo(w / 2 - 13, h - 2);
ctx.lineTo(cut, h - 2);
ctx.lineTo(2, h - cut);
ctx.lineTo(2, cut);
ctx.closePath();
ctx.fillStyle = style.paper;
ctx.globalAlpha = style.paperOpacity;
ctx.fill();
ctx.globalAlpha = 1;
ctx.strokeStyle = style.edge;
ctx.lineWidth = style.strokeWidth;
ctx.stroke();
ctx.fillStyle = style.accent;
ctx.beginPath();
ctx.moveTo(w / 2, 4);
ctx.lineTo(w / 2 + 7, 11);
ctx.lineTo(w / 2, 18);
ctx.lineTo(w / 2 - 7, 11);
ctx.closePath();
ctx.fill();
ctx.font = font;
ctx.fillStyle = style.ink;
ctx.textBaseline = "middle";
layout.lines.forEach((line, i) =>
  ctx.fillText(
    line,
    style.paddingX,
    style.paddingY + (i + 0.5) * style.lineHeight,
  ),
);
const visualCue = {
  id: "companion-critical",
  anchor: [...cue.anchor],
  anchorUv: [...cue.anchorUv],
  size: [...cue.size],
  depth: cue.depth,
  imageRevision: cue.revision,
  image: {
    width: pic.width,
    height: pic.height,
    data: ctx.getImageData(0, 0, pic.width, pic.height).data,
  },
};
const questPic = new OffscreenCanvas(440, 228),
  q = questPic.getContext("2d");
q.fillStyle = "rgba(13,30,39,.82)";
q.fillRect(2, 2, 436, 224);
q.strokeStyle = "#92B3A9";
q.lineWidth = 3;
q.strokeRect(2, 2, 436, 224);
q.fillStyle = "#F5FBFF";
q.font = "600 33px system-ui";
q.fillText("QUEST · Crossing", 24, 58);
q.font = "500 28px system-ui";
q.fillText("Enter to acknowledge", 24, 121);
q.fillText("Tab · focus quest", 24, 180);
const worldQuest = {
  id: "quest",
  anchor: questAnchor,
  size: [1.05, 0.544],
  depth: "scene",
  imageRevision: 1,
  image: {
    width: questPic.width,
    height: questPic.height,
    data: q.getImageData(0, 0, questPic.width, questPic.height).data,
  },
};
focus.present("quest", 1, "acknowledge-crossing");
focus.gaze([{ id: "quest", distance: 2.8, occluded: false }]);
let camera = { eye: [0, 1.55, 0.65], target: [0, 1.55, -2.2], fov: 54 };
let blocker = false,
  visibleCue = true,
  acknowledged = 0,
  owners = [],
  lastTouchX = 0;
const points = [];
function triangle(a, b, c, n, color) {
  for (const p of [a, b, c]) points.push(...p, ...n, ...color, 0.85, 0, 0.4);
}
function quad(a, b, c, d, n, color) {
  triangle(a, b, c, n, color);
  triangle(a, c, d, n, color);
}
function box(x, y, z, sx, sy, sz, color) {
  const a = x - sx,
    b = x + sx,
    c = y - sy,
    d = y + sy,
    e = z - sz,
    f = z + sz;
  quad([a, c, f], [b, c, f], [b, d, f], [a, d, f], [0, 0, 1], color);
  quad([b, c, e], [a, c, e], [a, d, e], [b, d, e], [0, 0, -1], color);
  quad([a, c, e], [a, c, f], [a, d, f], [a, d, e], [-1, 0, 0], color);
  quad([b, c, f], [b, c, e], [b, d, e], [b, d, f], [1, 0, 0], color);
  quad([a, d, f], [b, d, f], [b, d, e], [a, d, e], [0, 1, 0], color);
  quad([a, c, e], [b, c, e], [b, c, f], [a, c, f], [0, -1, 0], color);
}
function geometry() {
  points.length = 0;
  quad(
    [-8, 0, 6],
    [8, 0, 6],
    [8, 0, -12],
    [-8, 0, -12],
    [0, 1, 0],
    [0.17, 0.29, 0.13],
  );
  box(0, 0.35, -4.8, 3.8, 0.35, 0.6, [0.29, 0.24, 0.19]);
  box(cueAnchor[0], 0.68, cueAnchor[2], 0.06, 0.68, 0.06, [0.8, 0.31, 0.04]);
  box(
    questAnchor[0],
    0.62,
    questAnchor[2],
    0.07,
    0.62,
    0.07,
    [0.26, 0.34, 0.26],
  );
  box(-2, 0.65, -3.6, 0.35, 0.65, 0.4, [0.38, 0.32, 0.25]);
  if (blocker) box(-0.64, 1.65, -1.07, 0.8, 1.4, 0.1, [0.34, 0.22, 0.18]);
  return new Float32Array(points);
}
async function draw() {
  const receipt = await renderer.renderAsync(
    {
      vertices: geometry(),
      camera,
      water: false,
      time: 0,
      worldPanels: visibleCue ? [worldQuest, visualCue] : [worldQuest],
    },
    { timeoutMs: 8000 },
  );
  return {
    receipt,
    camera,
    blocker,
    visibleCue,
    focus: focus.focus,
    acknowledged,
    owners: [...owners],
    cueAnchor: cue.anchor,
    cueSize: cue.size,
    accessible: accessibility.textContent,
    aria: accessibility.getAttribute("aria-live"),
    activeElement: document.activeElement === canvas,
  };
}
const inputContacts = new Map();
let pending = Promise.resolve();
const requestDraw = () => {
  pending = pending.then(() => draw());
  return pending;
};
canvas.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    focus.gaze([{ id: "quest", distance: 2.8, occluded: false }]);
    questReader.textContent = "Quest focused";
  }
  if (e.key === "Enter") {
    e.preventDefault();
    const p = focus.listen()("yes");
    if (p.kind === "answer" && p.id === "quest" && p.accepted) {
      acknowledged++;
      questReader.textContent = "Quest acknowledged";
    }
  }
});
canvas.addEventListener("pointerdown", (e) => {
  inputContacts.set(e.pointerId, e.clientX);
  lastTouchX =
    [...inputContacts.values()].reduce((a, b) => a + b, 0) / inputContacts.size;
  owners.push(focus.contacts(inputContacts.size));
});
canvas.addEventListener("pointermove", (e) => {
  if (!inputContacts.has(e.pointerId)) return;
  inputContacts.set(e.pointerId, e.clientX);
  if (inputContacts.size === 2) {
    const centroid =
      [...inputContacts.values()].reduce((a, b) => a + b, 0) /
      inputContacts.size;
    const dx = centroid - lastTouchX;
    camera = {
      eye: [camera.eye[0] + dx * 0.016, camera.eye[1], camera.eye[2]],
      target: [0, 1.55, -2.2],
      fov: 54,
    };
    lastTouchX = centroid;
    focus.gaze([]);
  }
});
function finish(e) {
  inputContacts.delete(e.pointerId);
  owners.push(focus.contacts(inputContacts.size));
  if (inputContacts.size === 0) requestDraw();
}
canvas.addEventListener("pointerup", finish);
canvas.addEventListener("pointercancel", finish);
window.nativeCue = {
  adapter: {
    vendor: adapter.info.vendor,
    architecture: adapter.info.architecture,
    isFallbackAdapter: adapter.info.isFallbackAdapter,
  },
  projection: cue,
  draw,
  wait: () => pending,
  near: () => {
    camera = { eye: [0, 1.55, 0.65], target: [0, 1.55, -2.2], fov: 54 };
    blocker = false;
    visibleCue = true;
    return requestDraw();
  },
  far: () => {
    camera = { eye: [0, 1.55, 3.8], target: [0, 1.55, -2.2], fov: 54 };
    return requestDraw();
  },
  occluded: () => {
    camera = { eye: [0, 1.55, 0.65], target: [0, 1.55, -2.2], fov: 54 };
    blocker = true;
    return requestDraw();
  },
  blank: () => {
    visibleCue = false;
    return requestDraw();
  },
  restore: () => {
    visibleCue = true;
    return requestDraw();
  },
  dispose: () => renderer.destroy(),
};
canvas.focus({ preventScroll: true });
await draw();
window.nativeCueReady = true;
