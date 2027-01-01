import { expect, it } from "vitest";
import { createSpatialFocus } from "../src/index.js";

const map = { id: "map", distance: 1, occluded: false };
const journal = { ...map, id: "journal", distance: 1.5 };
function setup() {
  const s = createSpatialFocus(2);
  s.present("journal", 1);
  s.present("map", 2, "offer-a");
  s.gaze([journal, map]);
  return s;
}

it("retains hidden scroll, restores named and all, forgets closed", () => {
  const s = setup();
  expect(s.focus).toBe("map");
  s.scroll(110, 100);
  s.hide("current");
  expect(s.inspect("map")).toEqual({ status: "hidden", scroll: 100 });
  s.hide("all");
  expect(s.restore("map")).toEqual(["map"]);
  expect(s.inspect("map")).toEqual({ status: "visible", scroll: 100 });
  s.gaze([map]);
  s.hide("current");
  expect(s.restore("current")).toEqual(["map"]);
  expect(s.restore("all")).toEqual(["journal"]);
  s.close("map");
  expect(s.restore("map")).toEqual([]);
  expect(s.inspect("map")).toBeUndefined();
});

it("routes one answer only to its exact proposal, never authorizes a world action", () => {
  const s = setup();
  const answer = s.listen();
  expect(answer("no")).toEqual({
    kind: "answer",
    id: "map",
    revision: 2,
    decision: "offer-a",
    accepted: false,
  });
  expect(answer("yes")).toEqual({ kind: "reject" });
  expect(s.listen()("yes")).toEqual({
    kind: "answer",
    id: "map",
    revision: 2,
    decision: "offer-a",
    accepted: true,
  });
  expect(s.listen()("command")).toEqual({
    kind: "panel",
    id: "map",
    revision: 2,
  });
  s.gaze([journal]);
  expect(s.listen()("yes")).toEqual({ kind: "reject" });
  s.gaze([]);
  expect(s.listen()("command")).toEqual({ kind: "world" });
  expect(s.listen()("no")).toEqual({ kind: "reject" });
});

it("rejects stale, ambiguous, occluded and out of reach offers, including leave and return", () => {
  for (const change of [
    (s: ReturnType<typeof setup>) => s.present("map", 3, "offer-a"),
    (s: ReturnType<typeof setup>) => s.present("map", 2, "offer-b"),
    (s: ReturnType<typeof setup>) => s.hide("all"),
    (s: ReturnType<typeof setup>) =>
      s.gaze([journal, { ...map, distance: 1.5 }]),
    (s: ReturnType<typeof setup>) => s.gaze([{ ...map, occluded: true }]),
    (s: ReturnType<typeof setup>) => s.gaze([{ ...map, distance: 3 }]),
    (s: ReturnType<typeof setup>) => {
      s.gaze([]);
      s.gaze([map]);
    },
    (s: ReturnType<typeof setup>) => s.listen(),
  ]) {
    const s = setup(),
      answer = s.listen();
    change(s);
    expect(answer("yes")).toEqual({ kind: "reject" });
  }
  const s = setup();
  s.gaze([journal, { ...map, distance: 1.5 }]);
  expect(s.listen()("command")).toEqual({ kind: "reject" });
});

it("captures scroll, transfers two-finger look, suppresses the leftover finger until release", () => {
  const s = setup();
  expect(s.contacts(1)).toBe("panel");
  s.gaze([]);
  expect(s.contacts(1)).toBe("panel");
  expect(s.contacts(2)).toBe("camera");
  expect(s.contacts(1)).toBe("cancel");
  s.contacts(0);
  expect(s.contacts(1)).toBe("world");
  s.contacts(0);
  s.gaze([map]);
  expect(s.contacts(1)).toBe("panel");
});

it("binds named visibility commands to a fresh turn even with no active screen", () => {
  const s = setup();
  const stale = s.listen();
  expect(s.listen()({ action: "hide", target: "all" })).toEqual({
    kind: "visibility",
    action: "hide",
    ids: ["journal", "map"],
  });
  expect(stale({ action: "restore", target: "all" })).toEqual({
    kind: "reject",
  });
  expect(s.listen()({ action: "restore", target: "map" })).toEqual({
    kind: "visibility",
    action: "restore",
    ids: ["map"],
  });
  expect(s.listen()({ action: "restore", target: "missing" })).toEqual({
    kind: "reject",
  });
  expect(s.inspect("journal")?.status).toBe("hidden");
  s.gaze([map]);
  const turn = s.listen();
  s.cancel();
  expect(turn("yes")).toEqual({ kind: "reject" });
  expect(s.contacts(3)).toBe("cancel");
  expect(() => s.present("current", 1)).toThrow();
  expect(() => createSpatialFocus(Infinity)).toThrow();
});

it("keeps scroll on the captured pane, drops it on replacement and look transfer", () => {
  const s = setup();
  s.contacts(1);
  s.gaze([journal]);
  expect(s.scroll(20, 100)).toBe(20);
  s.gaze([]);
  expect(s.scroll(10, 100)).toBe(30);
  expect(s.inspect("map")?.scroll).toBe(30);
  expect(s.inspect("journal")?.scroll).toBe(0);
  s.present("map", 3);
  s.gaze([map]);
  expect(s.scroll(1, 100)).toBeUndefined();
  s.contacts(2);
  expect(s.scroll(1, 100)).toBeUndefined();
});
it("rejects ties relative to the actual minimum in either order", () => {
  const s = setup();
  s.present("third", 1);
  const hits = [
    map,
    { ...journal, distance: 0.9999995 },
    { ...map, id: "third", distance: 0.9999988 },
  ];
  for (const list of [hits, [...hits].reverse()]) {
    s.gaze(list);
    expect(s.listen()("command")).toEqual({ kind: "reject" });
  }
});
it("invalidates the recorded offer on cancelled input", () => {
  const s = setup();
  const answer = s.listen();
  s.contacts(3);
  s.contacts(0);
  expect(answer("yes")).toEqual({ kind: "reject" });
});
