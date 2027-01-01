/** Intersections of the presented panels on a single gaze or pointing ray. */
export interface SpatialIntersection {
  readonly id: string;
  readonly distance: number;
  readonly occluded: boolean;
}
type Surface = {
  revision: number;
  decision?: string;
  scroll: number;
  hidden: boolean;
};
export type SpatialCommand =
  | "command"
  | "yes"
  | "no"
  | {
      action: "hide" | "restore";
      target: string;
    };
export type SpatialProposal =
  | { kind: "visibility"; action: "hide" | "restore"; ids: readonly string[] }
  | { kind: "reject" | "world" }
  | { kind: "panel"; id: string; revision: number }
  | {
      kind: "answer";
      id: string;
      revision: number;
      decision: string;
      accepted: boolean;
    };

/** Per viewport. Proposals are never grants. Hosts must validate before acting. */
export function createSpatialFocus(reach: number) {
  if (!Number.isFinite(reach) || reach <= 0)
    throw new RangeError("Invalid reach");
  const surfaces = new Map<string, Surface>();
  let focus: string | undefined, last: string | undefined;
  let ambiguous = false,
    generation = 0;
  let owner: "camera" | "panel" | "cancel" | "world" | undefined;
  function shift(next?: string, tie = false) {
    if (next !== focus || ambiguous !== tie) generation++;
    focus = next;
    ambiguous = tie;
    if (next) last = next;
  }
  function visibility(which: string, hidden: boolean) {
    const changed: string[] = [];
    const target = which === "current" ? (hidden ? focus : last) : which;
    for (const [id, entry] of surfaces) {
      if ((which === "all" || id === target) && entry.hidden !== hidden) {
        entry.hidden = hidden;
        changed.push(id);
        if (focus === id) shift();
      }
    }
    if (changed.length) generation++;
    return changed;
  }
  return {
    get focus() {
      return focus;
    },
    present(id: string, revision: number, decision?: string) {
      if (
        !id.trim() ||
        id === "all" ||
        id === "current" ||
        !Number.isSafeInteger(revision) ||
        revision < 0
      )
        throw new RangeError("Invalid surface identity");
      const old = surfaces.get(id);
      if (old && old.revision === revision && old.decision === decision) return;
      surfaces.set(id, {
        revision,
        decision,
        scroll: old?.scroll ?? 0,
        hidden: old?.hidden ?? false,
      });
      generation++;
    },
    inspect(id: string) {
      const entry = surfaces.get(id);
      if (!entry) return;
      return {
        status: entry.hidden ? "hidden" : focus === id ? "focused" : "visible",
        scroll: entry.scroll,
      } as const;
    },
    hide: (which: string) => visibility(which, true),
    restore: (which: string) => visibility(which, false),
    close(id: string) {
      if (surfaces.delete(id)) generation++;
      if (focus === id) shift();
      if (last === id) last = undefined;
    },
    gaze(hits: readonly SpatialIntersection[]) {
      let nearest = Infinity,
        id: string | undefined,
        tie = false;
      for (const hit of hits) {
        const entry = surfaces.get(hit.id);
        if (
          !entry ||
          entry.hidden ||
          hit.occluded ||
          !(hit.distance > 0 && hit.distance <= reach)
        )
          continue;
        if (hit.distance < nearest - 1e-6) {
          nearest = hit.distance;
          id = hit.id;
          tie = false;
        } else if (Math.abs(hit.distance - nearest) <= 1e-6 && id !== hit.id)
          tie = true;
      }
      shift(tie ? undefined : id, tie);
    },
    scroll(delta: number, limit: number) {
      const entry = focus && surfaces.get(focus);
      if (
        !entry ||
        !Number.isFinite(delta) ||
        !Number.isFinite(limit) ||
        limit < 0
      )
        return;
      const next = Math.min(limit, Math.max(0, entry.scroll + delta));
      if (next !== entry.scroll) generation++;
      entry.scroll = next;
      return next;
    },
    contacts(count: number) {
      if (count === 0) return (owner = undefined);
      if (count === 2) {
        if (owner !== "camera") generation++;
        return (owner = "camera");
      }
      if (count !== 1 || owner === "camera") return (owner = "cancel");
      return (owner ??= ambiguous ? "cancel" : focus ? "panel" : "world");
    },
    cancel() {
      owner = undefined;
      generation++;
    },
    listen() {
      const ticket = ++generation;
      const id = focus;
      const blocked = ambiguous || owner === "camera" || owner === "cancel";
      return (kind: SpatialCommand): SpatialProposal => {
        if (ticket !== generation || blocked) return { kind: "reject" };
        generation++;
        if (kind && typeof kind === "object") {
          if (kind.action !== "restore" && kind.action !== "hide")
            return { kind: "reject" };
          const ids = visibility(kind.target, kind.action === "hide");
          return ids.length
            ? { kind: "visibility", action: kind.action, ids }
            : { kind: "reject" };
        }
        if (!id) return { kind: kind === "command" ? "world" : "reject" };
        const entry = surfaces.get(id);
        if (!entry || entry.hidden) return { kind: "reject" };
        const { revision, decision } = entry;
        if (kind === "command") return { kind: "panel", id, revision };
        if (!decision || (kind !== "yes" && kind !== "no"))
          return { kind: "reject" };
        return {
          kind: "answer",
          id,
          revision,
          decision,
          accepted: kind === "yes",
        };
      };
    },
  };
}
