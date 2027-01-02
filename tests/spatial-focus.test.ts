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

it.each(["current", "map", "all"])("restores %s through a text-only hidden revision without granting old actions", target => {
  const s = setup();
  s.scroll(40, 100);
  s.hide(target === "all" ? "all" : "current");
  const restore = s.listen();
  s.present("map", 3, "offer-new");
  s.present("journal", 2);
  expect(restore({ action: "restore", target })).toEqual({
    kind: "visibility", action: "restore", ids: target === "all" ? ["journal", "map"] : ["map"]
  });
  expect(s.inspect("map")).toEqual({ status: "visible", scroll: 40 });
  expect(restore({ action: "restore", target })).toEqual({ kind: "reject" });
  s.gaze([map]);
  for (const kind of ["yes", "no", "command", {action:"expand",target:"map"}, {action:"compact",target:"map"}] as const) {
    const action = s.listen();
    s.present("map", 4, "another");
    expect(action(kind)).toEqual({ kind: "reject" });
    s.present("map", 3, "offer-new");
  }
});

it("keeps explicit restore stale after real ownership, membership, visibility, gaze or newer-turn changes",()=>{
  for (const change of [
    (s:ReturnType<typeof setup>)=>s.gaze([journal]),
    (s:ReturnType<typeof setup>)=>s.gaze([{...journal,distance:1},{...journal,id:"other",distance:1}]),
    (s:ReturnType<typeof setup>)=>s.present("new",1),
    (s:ReturnType<typeof setup>)=>{s.close("map");s.present("map",3);s.hide("map");},
    (s:ReturnType<typeof setup>)=>s.hide("journal"),
    (s:ReturnType<typeof setup>)=>{s.restore("map");s.hide("map");},
    (s:ReturnType<typeof setup>)=>{s.contacts(2);s.contacts(0);},
    (s:ReturnType<typeof setup>)=>{s.contacts(1);s.contacts(0);},
    (s:ReturnType<typeof setup>)=>s.cancel(),
    (s:ReturnType<typeof setup>)=>s.listen(),
  ]) {
    const s=setup();s.present("other",1);s.hide("map");
    const restore=s.listen();
    change(s);
    expect(restore({action:"restore",target:"map"})).toEqual({kind:"reject"});
    expect(s.inspect("map")?.status).toBe("hidden");
  }
  const scrolled=setup();scrolled.hide("map");scrolled.gaze([journal]);
  const beforeScroll=scrolled.listen();scrolled.scroll(10,100);
  expect(beforeScroll({action:"restore",target:"map"})).toEqual({kind:"reject"});
  const s=setup();s.hide("journal");
  s.contacts(1);
  const restore=s.listen();
  s.present("map",3,"offer-new"); // changes the actual captured pointer owner
  expect(restore({action:"restore",target:"journal"})).toEqual({kind:"reject"});
  expect(s.inspect("journal")?.status).toBe("hidden");
});

it("keeps a restore fresh through genuine no-op close, repaint, scroll and release",()=>{
  const s=setup();s.hide("map");s.gaze([journal]);
  const restore=s.listen();
  s.close("missing");
  s.present("journal",1);
  expect(s.scroll(0,100)).toBe(0);
  expect(s.contacts(0)).toBeUndefined();
  expect(restore({action:"restore",target:"map"})).toEqual({kind:"visibility",action:"restore",ids:["map"]});
});

it("rejects a restore begun during a repeated two-finger camera contact, then accepts a new turn after release",()=>{
  const s=setup();s.hide("map");
  expect(s.contacts(2)).toBe("camera");
  const blocked=s.listen();
  expect(s.contacts(2)).toBe("camera");
  expect(blocked({action:"restore",target:"map"})).toEqual({kind:"reject"});
  expect(s.inspect("map")?.status).toBe("hidden");
  expect(s.contacts(0)).toBeUndefined();
  expect(s.listen()({action:"restore",target:"map"})).toEqual({kind:"visibility",action:"restore",ids:["map"]});
});

it.each(["current","map","all"])("hides %s through only a live same-identity text repaint",target=>{
  const s=setup();
  s.scroll(20,100);
  const hide=s.listen();
  s.present("map",3,"live-text");
  s.present("journal",2);
  expect(hide({action:"hide",target})).toEqual({
    kind:"visibility",action:"hide",ids:target==="all"?["journal","map"]:["map"]
  });
  expect(s.inspect("map")).toEqual({status:"hidden",scroll:20});
  expect(hide({action:"hide",target})).toEqual({kind:"reject"});
});

it("rejects a hide after actual focus, visibility, captured pointer, gesture or newer-listener changes",()=>{
  for(const change of [
    (s:ReturnType<typeof setup>)=>s.gaze([journal]),
    (s:ReturnType<typeof setup>)=>s.hide("journal"),
    (s:ReturnType<typeof setup>)=>s.present("new",1),
    (s:ReturnType<typeof setup>)=>{s.close("map");s.present("map",3);},
    (s:ReturnType<typeof setup>)=>{s.contacts(2);s.contacts(0);},
    (s:ReturnType<typeof setup>)=>{s.contacts(1);s.contacts(0);},
    (s:ReturnType<typeof setup>)=>s.cancel(),
    (s:ReturnType<typeof setup>)=>s.listen(),
  ]){
    const s=setup(),hide=s.listen();change(s);
    expect(hide({action:"hide",target:"map"})).toEqual({kind:"reject"});
    expect(s.inspect("map")?.status).not.toBe("hidden");
  }
  const held=setup();held.contacts(1);const hide=held.listen();held.present("map",3);
  expect(hide({action:"hide",target:"map"})).toEqual({kind:"reject"});
  expect(held.inspect("map")?.status).not.toBe("hidden");
});
