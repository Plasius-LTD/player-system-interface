import { describe, expect, it, vi } from "vitest";
import {
  createCompanionPresentation,
  createCompanionCriticalCue,
  createSpatialFocus,
} from "../src/index.js";
import type {
  CompanionPaneId,
  CompanionPresentationInput,
} from "../src/index.js";

const panes = Object.fromEntries(
  ["guide", "quests", "tools", "spellbook"].map((id) => [
    id,
    { title: id, lines: [], actions: [] },
  ]),
) as unknown as CompanionPresentationInput<"continue">["panes"];
const snapshot = (
  critical?: { episodeId: string; message: string },
  enabled = true,
  pane: CompanionPaneId = "guide",
) =>
  createCompanionPresentation({
    enabled,
    pane,
    panes,
    voice: "ready",
    ...(critical ? { critical } : {}),
    theme: { motion: false },
  });
const caption = {
  episodeId: "hazard-9",
  message: "Danger: the river is rising. Move to higher ground.",
};
const place = { anchor: [1, 2.3, -4] as [number, number, number], revision: 7 };
const measure = (text: string) => [...text].length * 15;

describe("passive compact critical cue", () => {
  it("honours the existing explicit companion gate and absence of critical episode", () => {
    const port = vi.fn(measure);
    expect(
      createCompanionCriticalCue(snapshot(caption, false), place, port),
    ).toBeNull();
    expect(createCompanionCriticalCue(snapshot(), place, port)).toBeNull();
    expect(port).not.toHaveBeenCalled();
  });
  it("preserves full semantic text and stable identity, measures fixed physical scene geometry, and never captures focus", () => {
    const proposed = createCompanionCriticalCue(
      snapshot(caption),
      place,
      measure,
    );
    expect(proposed?.kind).toBe("projected");
    if (proposed?.kind !== "projected") throw Error("expected cue");
    const cue = proposed.cue;
    expect(cue.anchor).toEqual(place.anchor);
    expect(cue.anchorUv).toEqual([0.5, 1]);
    expect(cue.size).toEqual([
      cue.layout.width / 420,
      cue.layout.tailTipY / 420,
    ]);
    expect(cue.depth).toBe("scene");
    expect(cue.interaction).toBe("none");
    expect(cue.motion).toBe("static");
    expect(cue.revision).toBe(7);
    expect(cue.episodeId).toBe(caption.episodeId);
    expect(cue.accessible).toEqual({
      message: caption.message,
      episodeId: caption.episodeId,
      liveRegion: "assertive",
      focus: "preserve",
    });
    expect(cue.layout.lines.join(" ")).toBe(caption.message);
    expect(cue.layout.lines.length).toBeLessThanOrEqual(4);
    expect(cue.layout.width).toBeLessThanOrEqual(512);
    expect(Object.isFrozen(cue)).toBe(true);
    expect(Object.isFrozen(cue.anchor)).toBe(true);
    expect(Object.isFrozen(cue.accessible)).toBe(true);
    const focus = createSpatialFocus(6);
    focus.present("quest", 1, "decision");
    focus.gaze([{ id: "quest", distance: 2, occluded: false }]);
    const turn = focus.listen();
    expect(cue.interaction).toBe("none");
    expect(turn("yes")).toEqual({
      kind: "answer",
      id: "quest",
      revision: 1,
      decision: "decision",
      accepted: true,
    });
  });
  it("does not silently truncate long or unfit text; provides complete semantic full-pane fallback", () => {
    const long = {
      ...caption,
      message: "Stay on the marked world path. ".repeat(15),
    };
    const port = vi.fn(measure);
    expect(createCompanionCriticalCue(snapshot(long), place, port)).toEqual({
      kind: "requires-full-pane",
      accessible: {
        message: long.message,
        episodeId: long.episodeId,
        liveRegion: "assertive",
        focus: "preserve",
      },
    });
    expect(port).not.toHaveBeenCalled();
    const tooWide = { ...caption, message: "Unfit" };
    expect(
      createCompanionCriticalCue(snapshot(tooWide), place, () => 2000),
    ).toEqual({
      kind: "requires-full-pane",
      accessible: {
        message: tooWide.message,
        episodeId: tooWide.episodeId,
        liveRegion: "assertive",
        focus: "preserve",
      },
    });
  });
  it("rejects invalid placement and content with bounded input diagnostics; failed measure is not relabelled as success", () => {
    for (const bad of [
      { anchor: [1, NaN, 2], revision: 7 },
      { anchor: [1, 2, 3, 4], revision: 7 },
      { anchor: [1, 2, 3], revision: -1 },
      { anchor: [1, 2, Infinity], revision: 1 },
      { anchor: [1, 2, 1_000_001], revision: 1 },
    ])
      expect(() =>
        createCompanionCriticalCue(
          snapshot(caption),
          bad as typeof place,
          measure,
        ),
      ).toThrow("Invalid companion critical cue input");
    for (const bad of [
      { episodeId: "", message: "hello" },
      { episodeId: "x", message: "" },
      { episodeId: "x", message: "x".repeat(1025) },
      { episodeId: "x\n", message: "hello" },
    ])
      expect(() =>
        createCompanionCriticalCue(snapshot(bad), place, measure),
      ).toThrow("Invalid companion critical cue input");
    expect(() =>
      createCompanionCriticalCue(snapshot(caption), place, () => NaN),
    ).toThrow("Speech bubble measurement unavailable");
  });
  it("blue glass tokens retain text contrast against worst light or dark scenery", () => {
    const candidate = createCompanionCriticalCue(
      snapshot(caption),
      place,
      measure,
    );
    if (candidate?.kind !== "projected") throw Error("expected cue");
    const style = candidate.cue.style;
    const rgb = (hex: string) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lum = (x: number[]) =>
      x
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
    for (const scene of [0, 1]) {
      const fill = rgb(style.paper).map(
        (c) => style.paperOpacity * c + (1 - style.paperOpacity) * scene,
      );
      for (const ink of [style.ink, style.accent])
        expect(
          (lum(rgb(ink)) + 0.05) / (lum(fill) + 0.05),
        ).toBeGreaterThanOrEqual(4.5);
    }
    expect(style.paperOpacity).toBeLessThan(1);
  });
});

it("captures snapshots without invoking accessors or requiring a layout engine for disabled cues", () => {
  const active = snapshot(caption)!;
  const getters = vi.fn(() => caption.message);
  const accessor = {
    episodeId: caption.episodeId,
    get message() {
      return getters();
    },
  };
  expect(() =>
    createCompanionCriticalCue(
      { ...active, critical: accessor },
      place,
      measure,
    ),
  ).toThrow("Invalid companion critical cue input");
  expect(getters).not.toHaveBeenCalled();
  expect(() =>
    createCompanionCriticalCue(
      active,
      null as unknown as typeof place,
      measure,
    ),
  ).toThrow("Invalid companion critical cue input");
  expect(() =>
    createCompanionCriticalCue(
      active,
      place,
      undefined as unknown as typeof measure,
    ),
  ).toThrow("Invalid companion critical cue input");
  const mutable = {
    anchor: [1, 2, 3] as [number, number, number],
    revision: 1,
  };
  const r = createCompanionCriticalCue(active, mutable, measure);
  mutable.anchor[0] = 9;
  if (r?.kind !== "projected") throw Error("expected cue");
  expect(r.cue.anchor).toEqual([1, 2, 3]);
  const old = Intl.Segmenter;
  try {
    Object.defineProperty(Intl, "Segmenter", {
      configurable: true,
      writable: true,
      value: undefined,
    });
    expect(
      createCompanionCriticalCue(snapshot(caption, false), place, measure),
    ).toBeNull();
  } finally {
    Object.defineProperty(Intl, "Segmenter", {
      configurable: true,
      writable: true,
      value: old,
    });
  }
});
