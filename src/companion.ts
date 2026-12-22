/** Shared projection only. The host supplies eligibility, previews and receipts. */
export const COMPANION_PANES = ["guide", "quests", "tools", "spellbook"] as const;
export type CompanionPaneId = typeof COMPANION_PANES[number];
export type CompanionVoicePhase = "ready" | "listening" | "interpreting" | "speaking" | "unavailable";

export interface CompanionTheme {
  readonly id: string;
  readonly appearance: "folio" | "terminal";
  readonly paper: string;
  readonly ink: string;
  readonly muted: string;
  readonly accent: string;
  readonly motion: boolean;
}

export const defaultCompanionTheme: CompanionTheme = Object.freeze({
  id: "arcane-folio", appearance: "folio", paper: "#152923",
  ink: "#FFF1CD", muted: "#DADCC1", accent: "#F9CC83", motion: true,
});

function luminance(hex: string): number {
  const channels = [1, 3, 5].map(index => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

export function resolveCompanionTheme(overrides?: Partial<CompanionTheme>): CompanionTheme {
  if (!overrides) return defaultCompanionTheme;
  const { id, appearance, paper, ink, muted, accent, motion } = { ...defaultCompanionTheme, ...overrides };
  if (
    typeof id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/u.test(id)
    || (appearance !== "folio" && appearance !== "terminal") || typeof motion !== "boolean"
    || [paper, ink, muted, accent].some(color => typeof color !== "string" || !/^#[a-f0-9]{6}$/iu.test(color))
  ) return defaultCompanionTheme;
  const background = luminance(paper);
  if ([ink, muted, accent].some(color => {
    const foreground = luminance(color);
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05) < 4.5;
  })) return defaultCompanionTheme;
  return Object.freeze({ id, appearance, paper, ink, muted, accent, motion });
}

export interface CompanionAction<T extends string> {
  readonly id: T;
  readonly label: string;
}

export interface CompanionCard<T extends string> {
  readonly title: string;
  readonly lines: readonly string[];
  readonly actions: readonly CompanionAction<T>[];
}

export interface CompanionFeedback {
  readonly kind: "info" | "clarification" | "applied" | "blocked" | "cancelled";
  readonly message: string;
}

export interface CompanionCriticalCaption {
  /** Stable across updates while the same host episode is active. */
  readonly episodeId: string;
  readonly message: string;
}

export interface CompanionPresentationInput<T extends string> {
  readonly enabled?: boolean;
  readonly pane: CompanionPaneId;
  readonly panes: Readonly<Record<CompanionPaneId, CompanionCard<T>>>;
  readonly theme?: Partial<CompanionTheme>;
  readonly voice: CompanionVoicePhase;
  readonly transcript?: string;
  readonly preview?: CompanionCard<T>;
  readonly feedback?: CompanionFeedback;
  readonly critical?: CompanionCriticalCaption;
}

export interface CompanionPresentation<T extends string> {
  readonly theme: CompanionTheme;
  readonly tabs: readonly { readonly id: CompanionPaneId; readonly selected: boolean }[];
  readonly content: CompanionCard<T>;
  readonly presentingPreview: boolean;
  readonly voice: CompanionVoicePhase;
  readonly transcript: string | undefined;
  readonly feedback: CompanionFeedback | undefined;
  readonly critical: CompanionCriticalCaption | undefined;
}

export function createCompanionPresentation<T extends string>(
  input: CompanionPresentationInput<T>,
): CompanionPresentation<T> | null {
  if (input.enabled !== true) return null;
  const preview = input.critical ? undefined : input.preview;
  return {
    theme: resolveCompanionTheme(input.theme),
    tabs: COMPANION_PANES.map(id => ({ id, selected: id === input.pane })),
    content: preview ?? input.panes[input.pane],
    presentingPreview: preview !== undefined,
    voice: input.voice,
    transcript: input.transcript,
    feedback: input.feedback,
    critical: input.critical,
  };
}
