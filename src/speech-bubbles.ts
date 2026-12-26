/** Host-selected dimensions in one consistent local coordinate system. */
export interface SpeechBubblePolicy {
  readonly maxTextUnits: number;
  readonly maxLines: number;
  readonly maxMeasurements: number;
  readonly maxContentWidth: number;
  readonly maxBodyWidth: number;
  readonly minContentWidth: number;
  readonly paddingX: number;
  readonly paddingY: number;
  readonly headerHeight: number;
  readonly lineHeight: number;
  readonly radius: number;
  readonly radiusInset: number;
  readonly tailLength: number;
  readonly topInset: number;
}

export interface SpeechBubbleLayout {
  readonly lines: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly tailTipY: number;
}

/** A fast synchronous font-measurement port; it must not retain or log text. */
export type SpeechBubbleMeasure = (text: string) => number;
export type SpeechBubbleLayouter = (text: string, headerWidth: number, measure: SpeechBubbleMeasure) => SpeechBubbleLayout;

export class SpeechBubbleInputError extends TypeError {
  constructor() { super("Invalid speech bubble input");this.name = "SpeechBubbleInputError"; }
}
export class SpeechBubbleLimitError extends RangeError {
  constructor() { super("Speech bubble layout limit exceeded");this.name = "SpeechBubbleLimitError"; }
}
export class SpeechBubbleMeasurementError extends Error {
  constructor() { super("Speech bubble measurement unavailable");this.name = "SpeechBubbleMeasurementError"; }
}

const fields = ["maxTextUnits", "maxLines", "maxMeasurements", "maxContentWidth", "maxBodyWidth", "minContentWidth", "paddingX", "paddingY", "headerHeight", "lineHeight", "radius", "radiusInset", "tailLength", "topInset"] as const;
function capturePolicy(input: SpeechBubblePolicy): SpeechBubblePolicy {
  try {
    if (!input || typeof input !== "object" || ![null, Object.prototype].includes(Object.getPrototypeOf(input))) throw new SpeechBubbleInputError();
    const keys = Reflect.ownKeys(input);
    if (keys.length !== fields.length || keys.some(key => typeof key !== "string" || !(fields as readonly string[]).includes(key))) throw new SpeechBubbleInputError();
    const copy = {} as Record<keyof SpeechBubblePolicy, number>;
    for (const key of fields) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !("value" in descriptor) || typeof descriptor.value !== "number" || !Number.isFinite(descriptor.value)) throw new SpeechBubbleInputError();
      copy[key] = descriptor.value;
    }
    const integer = (key: keyof SpeechBubblePolicy, min: number, max: number) => Number.isInteger(copy[key]) && copy[key] >= min && copy[key] <= max;
    const dimension = (key: keyof SpeechBubblePolicy, min: number, max: number) => copy[key] >= min && copy[key] <= max;
    if (!integer("maxTextUnits", 1, 4096) || !integer("maxLines", 1, 32) || !integer("maxMeasurements", 1, 32768) || !integer("maxBodyWidth", 1, 8192)
      || !dimension("maxContentWidth", 1, 4096) || !dimension("minContentWidth", 1, copy.maxContentWidth) || !dimension("lineHeight", 1, 1024)
      || ["paddingX", "paddingY", "headerHeight", "radius", "radiusInset", "tailLength", "topInset"].some(key => !dimension(key as keyof SpeechBubblePolicy, 0, 1024))
      || copy.maxContentWidth + 2 * copy.paddingX > copy.maxBodyWidth || 2 * copy.paddingY + copy.headerHeight + copy.maxLines * copy.lineHeight > 32768) throw new SpeechBubbleInputError();
    return Object.freeze(copy);
  } catch { throw new SpeechBubbleInputError(); }
}

/**
 * Capture explicit limits once; lay out a currently spoken fragment without DOM,
 * renderer or speech-state ownership. Requires native Intl.Segmenter support.
 * Callbacks cannot be interrupted; the host must supply a fast synchronous port.
 */
export function createSpeechBubbleLayout(input: SpeechBubblePolicy): SpeechBubbleLayouter {
  const policy = capturePolicy(input);
  let segmenter: Intl.Segmenter;
  try { segmenter = new Intl.Segmenter("und", { granularity: "grapheme" }); }
  catch { throw new SpeechBubbleMeasurementError(); }
  return (text, headerWidth, port) => {
    if (typeof text !== "string" || text.length > policy.maxTextUnits || typeof headerWidth !== "number" || !Number.isFinite(headerWidth) || headerWidth < 0 || headerWidth > policy.maxBodyWidth - 2 * policy.paddingX || typeof port !== "function") throw new SpeechBubbleInputError();
    let calls = 0;
    const measure = (value: string) => {
      if (++calls > policy.maxMeasurements) throw new SpeechBubbleLimitError();
      let width: unknown;
      try { width = port(value); } catch { throw new SpeechBubbleMeasurementError(); }
      if (typeof width !== "number") {
        // Observe native Promise rejection without assimilating arbitrary thenables.
        try { void Promise.prototype.then.call(width, () => undefined, () => undefined); }
        catch { /* A non-Promise result has no native rejection to observe. */ }
        throw new SpeechBubbleMeasurementError();
      }
      if (!Number.isFinite(width) || width < 0 || width > 1048576) throw new SpeechBubbleMeasurementError();
      return width;
    };
    const lines: string[] = [];
    const append = (line: string) => {
      if (lines.length >= policy.maxLines) throw new SpeechBubbleLimitError();
      lines.push(line);
    };
    let line = "";
    const normalized = text.trim();
    for (const word of normalized ? normalized.split(/\s+/u) : []) {
      if (line) {
        const candidate = `${line} ${word}`;
        if (measure(candidate) <= policy.maxContentWidth) { line = candidate;continue; }
        append(line);line = "";
      }
      if (measure(word) <= policy.maxContentWidth) { line = word;continue; }
      for (const { segment } of segmenter.segment(word)) {
        if (measure(segment) > policy.maxContentWidth) throw new SpeechBubbleLimitError();
        if (line && measure(line + segment) > policy.maxContentWidth) { append(line);line = ""; }
        line += segment;
      }
    }
    if (line || !lines.length) append(line);
    const widths = lines.map(value => {
      const width = measure(value);
      if (width > policy.maxContentWidth) throw new SpeechBubbleMeasurementError();
      return width;
    });
    const width = Math.ceil(Math.max(policy.minContentWidth, headerWidth, ...widths) + 2 * policy.paddingX);
    const height = Math.ceil(2 * policy.paddingY + policy.headerHeight + lines.length * policy.lineHeight);
    return Object.freeze({ lines: Object.freeze(lines), width, height, radius: Math.max(0, Math.min(policy.radius, width / 2, height / 2 - policy.radiusInset)), tailTipY: policy.topInset + height + policy.tailLength });
  };
}
