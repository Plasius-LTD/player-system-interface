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
      action: "hide" | "restore" | "expand" | "compact";
      target: string;
    };
export type SpatialProposal =
  | { kind: "visibility"; action: "hide" | "restore"; ids: readonly string[] }
  | { kind: "expansion"; id: string; revision: number }
  | { kind: "compaction"; id: string; revision: number }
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
    generation = 0,
    visibilityGeneration = 0;
  // Hide and restore only change visibility of already-known surface identities. A
  // live text/decision repaint is not a new identity or visibility change.
  // Every other captured intent still uses the strict content generation.
  const invalidate = () => { generation++; visibilityGeneration++; };
  let owner: "camera" | "panel" | "cancel" | "world" | undefined;
  let captured: Surface | undefined;
  function release(entry?: Surface) {
    if (entry && captured === entry) {
      captured = undefined;
      owner = "cancel";
      visibilityGeneration++;
    }
  }
  function shift(next?: string, tie = false) {
    if (next !== focus || ambiguous !== tie) invalidate();
    focus = next;
    ambiguous = tie;
    if (next) last = next;
  }
  function visibility(which: string, hidden: boolean) {
    const changed: string[] = [];
    const target = which === "current" ? (hidden ? focus : last) : which;
    for (const [id, entry] of surfaces) {
      if ((which === "all" || id === target) && entry.hidden !== hidden) {
        release(entry);
        entry.hidden = hidden;
        changed.push(id);
        if (focus === id) shift();
      }
    }
    if (changed.length) invalidate();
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
      release(old);
      surfaces.set(id, {
        revision,
        decision,
        scroll: old?.scroll ?? 0,
        hidden: old?.hidden ?? false,
      });
      if (old) generation++;
      else invalidate();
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
      release(surfaces.get(id));
      if (surfaces.delete(id)) invalidate();
      if (focus === id) shift();
      if (last === id) last = undefined;
    },
    gaze(hits: readonly SpatialIntersection[]) {
      const eligible = hits.filter(
        (hit) =>
          surfaces.get(hit.id)?.hidden === false &&
          hit.occluded === false &&
          hit.distance > 0 &&
          hit.distance <= reach,
      );
      const nearest = eligible.reduce<SpatialIntersection | undefined>(
        (best, hit) => (!best || hit.distance < best.distance ? hit : best),
        undefined,
      );
      const id = nearest?.id;
      const tie =
        !!nearest &&
        eligible.some(
          (hit) => hit.id !== id && hit.distance - nearest.distance <= 1e-6,
        );
      shift(tie ? undefined : id, tie);
    },
    scroll(delta: number, limit: number) {
      const entry = owner
        ? owner === "panel"
          ? captured
          : undefined
        : focus && surfaces.get(focus);
      if (
        !entry ||
        !Number.isFinite(delta) ||
        !Number.isFinite(limit) ||
        limit < 0
      )
        return;
      const next = Math.min(limit, Math.max(0, entry.scroll + delta));
      if (next !== entry.scroll) invalidate();
      entry.scroll = next;
      return next;
    },
    contacts(count: number) {
      if (count !== 1) captured = undefined;
      if (count === 0) {
        if (owner) visibilityGeneration++;
        return (owner = undefined);
      }
      if (count === 2) {
        if (owner !== "camera") invalidate();
        return (owner = "camera");
      }
      if (count !== 1 || owner === "camera") {
        invalidate();
        return (owner = "cancel");
      }
      if (!owner) {
        visibilityGeneration++;
        if (focus) captured = surfaces.get(focus);
      }
      return (owner ??= ambiguous ? "cancel" : focus ? "panel" : "world");
    },
    cancel() {
      captured = undefined;
      owner = undefined;
      invalidate();
    },
    listen() {
      const ticket = ++generation, visibilityTicket = ++visibilityGeneration;
      const id = focus;
      const blocked = ambiguous || owner === "camera" || owner === "cancel";
      return (kind: SpatialCommand): SpatialProposal => {
        const visibilityOnly = typeof kind === "object" && kind !== null && (kind.action === "restore" || kind.action === "hide");
        if (blocked || (visibilityOnly ? visibilityTicket !== visibilityGeneration : ticket !== generation)) return { kind: "reject" };
        invalidate();
        if (kind && typeof kind === "object") {
          if (kind.action === "expand" || kind.action === "compact") {
            // Named size changes are proposals for one current visible surface,
            // not permission to change size, focus or another surface.
            const entry = surfaces.get(kind.target);
            return entry && !entry.hidden
              ? { kind: kind.action === "expand" ? "expansion" : "compaction", id: kind.target, revision: entry.revision }
              : { kind: "reject" };
          }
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
