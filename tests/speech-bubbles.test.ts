import { describe, expect, it, vi } from "vitest";
import { runInNewContext } from "node:vm";
import { createSpeechBubbleLayout, SpeechBubbleInputError, SpeechBubbleLimitError, SpeechBubbleMeasurementError, type SpeechBubblePolicy } from "../src/speech-bubbles.js";

const policy: SpeechBubblePolicy = {
  maxTextUnits: 4096, maxLines: 8, maxMeasurements: 8192,
  maxContentWidth: 40, maxBodyWidth: 100, minContentWidth: 10,
  paddingX: 8, paddingY: 6, headerHeight: 12, lineHeight: 10,
  radius: 12, radiusInset: 2, tailLength: 5, topInset: 3,
};
const measure = (text: string) => text.length * 10;
const layout = (overrides: Partial<SpeechBubblePolicy> = {}) => createSpeechBubbleLayout({ ...policy, ...overrides });

describe("measured world speech-bubble layout", () => {
  it("fits the actual text, header, rounded body and tail rather than a fixed rectangle", () => {
    expect(layout()("abc", 0, measure)).toEqual({ lines: ["abc"], width: 46, height: 34, radius: 12, tailTipY: 42 });
    expect(layout()("a", 70, measure).width).toBe(86);
    expect(layout()("", 0, measure)).toEqual({ lines: [""], width: 26, height: 34, radius: 12, tailTipY: 42 });
  });
  it("wraps words at the measured limit and collapses repeated whitespace", () => {
    expect(layout()("  ab \n\t cd  ", 0, measure).lines).toEqual(["ab", "cd"]);
    expect(layout()("ab c", 0, measure).lines).toEqual(["ab c"]);
    expect(layout()("ab cd", 0, measure)).toEqual({ lines: ["ab", "cd"], width: 36, height: 44, radius: 12, tailTipY: 52 });
    expect(layout()("ab abcdef", 0, measure).lines).toEqual(["ab", "abcd", "ef"]);
    expect(layout()("abcdefgh", 0, measure).lines).toEqual(["abcd", "efgh"]);
  });
  it.each(["a👩‍🚀b", "a\u0301b", "🇬🇧x"])("keeps native grapheme clusters intact: %s", text => {
    const clusters = (value: string) => [...new Intl.Segmenter("und", { granularity: "grapheme" }).segment(value)].map(entry => entry.segment);
    const result = layout({ maxContentWidth: 10 })(text, 0, value => clusters(value).length * 10);
    expect(result.lines).toEqual(clusters(text));expect(result.lines.join("")).toBe(text);
  });
  it("rounds fractional bounds outward and clamps corners within the body", () => {
    const result = layout({ minContentWidth: 1, paddingX: 0, radius: 50 })("abc", 0, text => text.length * .8);
    expect(result.width).toBe(3);expect(result.radius).toBe(1.5);
    expect(layout({ radiusInset: 100 })("a", 0, measure).radius).toBe(0);
  });
  it("captures policy and returns detached frozen output without retaining transcript state", () => {
    const input = { ...policy };const run = createSpeechBubbleLayout(input);input.maxContentWidth = 1;
    const first = run("abc", 0, measure);expect(first.lines).toEqual(["abc"]);
    expect(Object.isFrozen(first)).toBe(true);expect(Object.isFrozen(first.lines)).toBe(true);
    expect(() => { (first.lines as string[])[0] = "changed"; }).toThrow(TypeError);
    expect(run("d", 0, measure).lines).toEqual(["d"]);expect(first.lines).toEqual(["abc"]);
    expect(createSpeechBubbleLayout(Object.assign(Object.create(null), policy))("a", 0, measure).lines).toEqual(["a"]);
  });
  it.each([null, undefined, [], "policy", new Date(), Object.create({ inherited: true })])("rejects non-record policies", value => {
    expect(() => createSpeechBubbleLayout(value as SpeechBubblePolicy)).toThrow(SpeechBubbleInputError);
  });
  it("rejects unknown, missing, accessor and symbol fields without calling accessors", () => {
    const getter = vi.fn(() => 8);const accessor = Object.defineProperty({ ...policy }, "paddingX", { get: getter });
    for (const value of [{ ...policy, extra: 1 }, { ...policy, lineHeight: undefined }, { ...policy, [Symbol("extra")]: 1 }, accessor]) expect(() => createSpeechBubbleLayout(value as SpeechBubblePolicy)).toThrow(SpeechBubbleInputError);
    expect(getter).not.toHaveBeenCalled();
  });
  it.each([
    ["maxTextUnits", 0], ["maxTextUnits", 4097], ["maxTextUnits", 1.5],
    ["maxLines", 0], ["maxLines", 33], ["maxMeasurements", 0], ["maxMeasurements", 32769],
    ["maxContentWidth", 0], ["maxContentWidth", Infinity], ["maxBodyWidth", 8193], ["maxBodyWidth", 100.5],
    ["minContentWidth", 0], ["minContentWidth", 41], ["paddingX", -1], ["paddingY", NaN],
    ["headerHeight", 1025], ["lineHeight", 0], ["radius", -1], ["radiusInset", 1025],
    ["tailLength", 1025], ["topInset", "3"], ["maxBodyWidth", 55],
  ])("rejects invalid policy %s=%s", (key, value) => {
    expect(() => createSpeechBubbleLayout({ ...policy, [key]: value } as SpeechBubblePolicy)).toThrow(SpeechBubbleInputError);
  });
  it("rejects an excessive combined height budget", () => {
    expect(() => layout({ maxLines: 32, lineHeight: 1024 })).toThrow(SpeechBubbleInputError);
  });
  it.each([undefined, null, 3, {}, "x".repeat(4097)])("rejects invalid text before measuring", text => {
    const port = vi.fn(measure);expect(() => layout()(text as string, 0, port)).toThrow(SpeechBubbleInputError);expect(port).not.toHaveBeenCalled();
  });
  it.each([-1, Infinity, NaN, 85, "0"])("rejects invalid header width %s", width => {
    expect(() => layout()("a", width as number, measure)).toThrow(SpeechBubbleInputError);
  });
  it("rejects a missing measurement port", () => {
    expect(() => layout()("a", 0, null as unknown as typeof measure)).toThrow(SpeechBubbleInputError);
  });
  it.each([NaN, Infinity, -1, 1048577, "10"])("rejects invalid measurement %s without exposing speech", value => {
    expect(() => layout()("private fixture words", 0, () => value as number)).toThrow(SpeechBubbleMeasurementError);
  });
  it("does not propagate a measurement exception or retain its detail", () => {
    expect(() => layout()("private words", 0, () => { throw Error("private port detail"); })).toThrow(new SpeechBubbleMeasurementError());
  });
  it("rejects a changed measurement that no longer fits the line", () => {
    const port = vi.fn().mockReturnValueOnce(0).mockReturnValue(80);
    expect(() => layout()("abc", 0, port)).toThrow(SpeechBubbleMeasurementError);
  });
  it("fails with a fixed error if native grapheme segmentation is unavailable", () => {
    const original = Object.getOwnPropertyDescriptor(Intl, "Segmenter")!;
    try {
      Object.defineProperty(Intl, "Segmenter", { ...original, value: undefined });
      expect(() => layout()).toThrow(new SpeechBubbleMeasurementError());
    } finally { Object.defineProperty(Intl, "Segmenter", original); }
  });
  it("contains record-reflection failures without exposing their details", () => {
    const revoked = Proxy.revocable({ ...policy }, {});revoked.revoke();
    expect(() => createSpeechBubbleLayout(revoked.proxy)).toThrow(new SpeechBubbleInputError());
  });
  it("rejects an oversized policy before reading its property descriptors", () => {
    const descriptors = vi.fn(Reflect.getOwnPropertyDescriptor);
    const input = new Proxy({ ...policy, extra: 1 }, { getOwnPropertyDescriptor: descriptors });
    expect(() => createSpeechBubbleLayout(input as SpeechBubblePolicy)).toThrow(SpeechBubbleInputError);expect(descriptors).not.toHaveBeenCalled();
  });
  it("observes an accidentally asynchronous measurement rejection without leaking it", async () => {
    const rejected = Promise.reject(Error('private async fixture detail'));
    expect(() => layout()("a", 0, () => rejected as unknown as number)).toThrow(SpeechBubbleMeasurementError);
    expect(() => layout()("a", 0, () => Promise.resolve(10) as unknown as number)).toThrow(SpeechBubbleMeasurementError);
    await new Promise(resolve => setImmediate(resolve));
  });
  it("observes native Promise rejection from another realm", async () => {
    const value: unknown = runInNewContext("Promise.reject(new Error('private cross realm fixture'))");
    expect(() => layout()("a", 0, () => value as number)).toThrow(SpeechBubbleMeasurementError);
    await new Promise(resolve => setImmediate(resolve));
  });
  it("does not invoke an untrusted thenable while rejecting its nonnumeric measurement", () => {
    const then = vi.fn();const value = Object.defineProperty({}, 'then', { get: then });
    expect(() => layout()("a", 0, () => value as unknown as number)).toThrow(SpeechBubbleMeasurementError);expect(then).not.toHaveBeenCalled();
  });
  it("fails on a grapheme that cannot fit instead of clipping or splitting it", () => {
    expect(() => layout()("💬", 0, () => 80)).toThrow(SpeechBubbleLimitError);
  });
  it("bounds line count and measurement calls without silently dropping words", () => {
    expect(() => layout({ maxLines: 1 })("ab cd", 0, measure)).toThrow(SpeechBubbleLimitError);
    const port = vi.fn(measure);expect(() => layout({ maxMeasurements: 1 })("abc", 0, port)).toThrow(SpeechBubbleLimitError);expect(port).toHaveBeenCalledTimes(1);
    expect(layout({ maxMeasurements: 1 })("", 0, measure).lines).toEqual([""]);
  });
});
