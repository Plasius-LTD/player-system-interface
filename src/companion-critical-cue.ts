import type { CompanionPresentation } from "./companion.js";
import {
  createSpeechBubbleLayout,
  SpeechBubbleLimitError,
  type SpeechBubbleLayout,
  type SpeechBubbleMeasure,
} from "./speech-bubbles.js";

/** Host-owned world anchor, in metres. Revision binds the host's current episode pixels. */
export interface CompanionCriticalCuePlacement {
  readonly anchor: readonly [number, number, number];
  readonly revision: number;
}

export interface CompanionCriticalCueAccessibility {
  readonly episodeId: string;
  /** Complete original admitted text, even when compact visual layout is unavailable. */
  readonly message: string;
  readonly liveRegion: "assertive";
  readonly focus: "preserve";
}

export interface CompanionCriticalCueStyle {
  readonly paper: string;
  readonly paperOpacity: number;
  readonly ink: string;
  readonly edge: string;
  readonly accent: string;
  readonly strokeWidth: number;
  readonly paddingX: number;
  readonly paddingY: number;
  readonly lineHeight: number;
  readonly fontSize: number;
}

/** Plain renderer-neutral projection. Do not register this passive cue as a focus surface. */
export interface CompanionCriticalCue {
  readonly episodeId: string;
  readonly revision: number;
  readonly anchor: readonly [number, number, number];
  readonly anchorUv: readonly [0.5, 1];
  /** Fixed physical width/height. Never scale with camera range or viewport. */
  readonly size: readonly [number, number];
  readonly depth: "scene";
  readonly interaction: "none";
  readonly motion: "static";
  readonly layout: SpeechBubbleLayout;
  readonly style: CompanionCriticalCueStyle;
  readonly accessible: CompanionCriticalCueAccessibility;
}

export type CompanionCriticalCueResult =
  | { readonly kind: "projected"; readonly cue: CompanionCriticalCue }
  /** The complete text belongs in the existing world pane and accessible semantics, not a screen banner. */
  | {
      readonly kind: "requires-full-pane";
      readonly accessible: CompanionCriticalCueAccessibility;
    };

export class CompanionCriticalCueInputError extends TypeError {
  constructor() {
    super("Invalid companion critical cue input");
    this.name = "CompanionCriticalCueInputError";
  }
}

// Original, restrained visual tokens; the opaque-enough body preserves text
// contrast over both dark and bright scenery without a screen-wide scrim.
export const companionCriticalCueStyle: CompanionCriticalCueStyle =
  Object.freeze({
    paper: "#071B35",
    paperOpacity: 0.84,
    ink: "#F5FBFF",
    edge: "#73E5FF",
    accent: "#FFE19C",
    strokeWidth: 2,
    paddingX: 20,
    paddingY: 16,
    lineHeight: 42,
    fontSize: 32,
  });
const scale = 420;
const compactTextUnits = 240;
const layoutPolicy = Object.freeze({
  maxTextUnits: compactTextUnits,
  maxLines: 4,
  maxMeasurements: 2048,
  maxContentWidth: 472,
  maxBodyWidth: 512,
  minContentWidth: 300,
  paddingX: companionCriticalCueStyle.paddingX,
  paddingY: companionCriticalCueStyle.paddingY,
  headerHeight: 0,
  lineHeight: companionCriticalCueStyle.lineHeight,
  radius: 12,
  radiusInset: 2,
  tailLength: 18,
  topInset: 0,
});

function ownData(value: unknown, key: PropertyKey): unknown {
  if (typeof value !== "object" || value === null)
    throw new CompanionCriticalCueInputError();
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !("value" in descriptor))
    throw new CompanionCriticalCueInputError();
  return descriptor.value;
}

function capture(critical: unknown, placement: CompanionCriticalCuePlacement) {
  try {
    const episodeId = ownData(critical, "episodeId"),
      message = ownData(critical, "message");
    const revision = ownData(placement, "revision"),
      anchor = ownData(placement, "anchor");
    if (
      typeof episodeId !== "string" ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(episodeId) ||
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 1024 ||
      typeof revision !== "number" ||
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      !Array.isArray(anchor) ||
      anchor.length !== 3
    )
      throw new CompanionCriticalCueInputError();
    const coordinates = [0, 1, 2].map((i) => ownData(anchor, String(i)));
    if (
      !coordinates.every(
        (v): v is number =>
          typeof v === "number" &&
          Number.isFinite(v) &&
          Math.abs(v) <= 1_000_000,
      )
    )
      throw new CompanionCriticalCueInputError();
    const [x, y, z] = coordinates as [number, number, number];
    return {
      episodeId,
      message,
      revision,
      anchor: Object.freeze([x, y, z] as const),
    };
  } catch {
    throw new CompanionCriticalCueInputError();
  }
}

/** Project an already-admitted companion's compact critical episode. The host
 * supplies a fast synchronous body-font measure for the declared font size.
 * No audio, DOM, visibility gate, focus ownership, rendering or game action is
 * opened here; callers must keep the accessible alternative even when world
 * depth occludes the visible cue. An overlong/unfit text is never clipped.
 */
export function createCompanionCriticalCue<T extends string>(
  presentation: CompanionPresentation<T> | null,
  placement: CompanionCriticalCuePlacement,
  measure: SpeechBubbleMeasure,
): CompanionCriticalCueResult | null {
  const critical = presentation?.critical;
  if (!critical) return null;
  const { episodeId, message, revision, anchor } = capture(critical, placement);
  if (typeof measure !== "function") throw new CompanionCriticalCueInputError();
  const accessible: CompanionCriticalCueAccessibility = Object.freeze({
    episodeId,
    message,
    liveRegion: "assertive",
    focus: "preserve",
  });
  const fullPane = () =>
    Object.freeze({ kind: "requires-full-pane" as const, accessible });
  if (message.length > compactTextUnits) return fullPane();
  let measured: SpeechBubbleLayout;
  try {
    measured = createSpeechBubbleLayout(layoutPolicy)(message, 0, measure);
  } catch (error) {
    if (error instanceof SpeechBubbleLimitError) return fullPane();
    throw error;
  }
  const cue: CompanionCriticalCue = Object.freeze({
    episodeId,
    revision,
    anchor,
    anchorUv: Object.freeze([0.5, 1] as const),
    size: Object.freeze([
      measured.width / scale,
      measured.tailTipY / scale,
    ] as const),
    depth: "scene",
    interaction: "none",
    motion: "static",
    layout: measured,
    style: companionCriticalCueStyle,
    accessible,
  });
  return Object.freeze({ kind: "projected", cue });
}
