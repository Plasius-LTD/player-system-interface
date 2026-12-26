const assert = require("node:assert/strict");
const { test } = require("node:test");
module.exports = function qualify(layout, root, format) {
  const policy = { maxTextUnits: 128, maxLines: 8, maxMeasurements: 512, maxContentWidth: 60, maxBodyWidth: 160, minContentWidth: 20, paddingX: 10, paddingY: 6, headerHeight: 12, lineHeight: 10, radius: 12, radiusInset: 2, tailLength: 5, topInset: 3 };
  const measure = text => text.length * 10;
  test(format + " neutral weather-radio consumer sizes actual lines", () => {
    const result = layout.createSpeechBubbleLayout(policy)("rain today", 0, measure);
    assert.deepEqual(result.lines, ["rain", "today"]);assert.equal(result.width, 70);assert.equal(result.height, 44);assert.equal(result.tailTipY, 52);
  });
  test(format + " native graphemes survive token wrapping", () => {
    const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });
    const result = layout.createSpeechBubbleLayout({ ...policy, maxContentWidth: 20 })("👩‍🚀🇬🇧á", 0, text => [...segmenter.segment(text)].length * 20);
    assert.deepEqual(result.lines, ["👩‍🚀", "🇬🇧", "á"]);
  });
  test(format + " policy and layout cannot be changed after capture", () => {
    const input = { ...policy };const run = layout.createSpeechBubbleLayout(input);input.maxContentWidth = 1;
    const result = run("hi", 0, measure);assert.equal(result.width, 40);assert.ok(Object.isFrozen(result));assert.ok(Object.isFrozen(result.lines));
  });
  test(format + " failure contains no producer or speech detail", () => {
    assert.throws(() => layout.createSpeechBubbleLayout(policy)("private fixture", 0, () => { throw Error("private producer"); }), error => error instanceof layout.SpeechBubbleMeasurementError && error.message === "Speech bubble measurement unavailable" && error.cause === undefined);
  });
  test(format + " old root remains separate and usable without DOM", () => {
    assert.equal(typeof document, "undefined");assert.equal(root.createSpeechBubbleLayout, undefined);
    const panel = root.createWorldSpacePanelDefinition({ panelId: "radio", pane: "identity", anchorId: "listener", interactive: false });assert.equal(panel.anchorId, "listener");assert.ok(Object.isFrozen(panel));
  });
  test(format + " line and callback budgets fail without partial output", () => {
    assert.throws(() => layout.createSpeechBubbleLayout({ ...policy, maxLines: 1 })("rain tomorrow", 0, measure), layout.SpeechBubbleLimitError);
    let calls = 0;assert.throws(() => layout.createSpeechBubbleLayout({ ...policy, maxMeasurements: 1 })("hi", 0, text => { calls++;return measure(text); }), layout.SpeechBubbleLimitError);assert.equal(calls, 1);
  });
  test(format + " asynchronous measurement mistakes cannot leak a rejected Promise", async () => {
    const run = layout.createSpeechBubbleLayout(policy), rejected = Promise.reject(Error('private async fixture'));
    assert.throws(() => run('hi', 0, () => rejected), layout.SpeechBubbleMeasurementError);
    assert.throws(() => run('hi', 0, () => Promise.resolve(10)), layout.SpeechBubbleMeasurementError);
    let reads = 0;const thenable = Object.defineProperty({}, 'then', { get() { reads++;throw Error('private thenable'); } });
    assert.throws(() => run('hi', 0, () => thenable), layout.SpeechBubbleMeasurementError);assert.equal(reads, 0);
    await new Promise(resolve => setImmediate(resolve));
  });
};
