import { describe, expect, it } from "vitest";
import {
  createCompanionPresentation,
  defaultCompanionTheme,
  resolveCompanionTheme,
  type CompanionPresentationInput,
} from "../src/index.js";

const guides = {
  guide: { title: "Guide", lines: ["Follow the lanterns."], actions: [] },
  quests: { title: "Quest", lines: ["Meet Mara."], actions: [] },
  tools: { title: "Tools", lines: [], actions: [{ id: "pin", label: "Pin forge" }] },
  spellbook: { title: "Spellbook", lines: [], actions: [] },
} as const;
const host: CompanionPresentationInput<"pin" | "confirm" | "cancel"> = {
  enabled: true, pane: "tools", panes: guides, voice: "ready",
};

describe("companion presentation", () => {
  it("fails closed without an explicit enabled gate", () => {
    expect(createCompanionPresentation({ ...host, enabled: false })).toBeNull();
    expect(createCompanionPresentation({ ...host, enabled: undefined })).toBeNull();
  });

  it("keeps action IDs, pane order, and feedback identical across themes", () => {
    const themed = createCompanionPresentation({
      ...host, theme: { id: "meridian", paper: "#081B2B", appearance: "terminal", motion: false },
      feedback: { kind: "applied", message: "Forge pinned." },
    });
    expect(themed?.theme).toMatchObject({ id: "meridian", appearance: "terminal", motion: false });
    expect(themed?.tabs.map(t => t.id)).toEqual(["guide", "quests", "tools", "spellbook"]);
    expect(themed?.content).toEqual(createCompanionPresentation(host)?.content);
    expect(themed?.feedback).toEqual({ kind: "applied", message: "Forge pinned." });
  });

  it("projects only the issued preview actions while confirmation is pending", () => {
    expect(createCompanionPresentation({
      ...host, voice: "interpreting", transcript: "Cast Identify Mark",
      preview: { title: "Identify Mark", lines: ["Cost: 31 reserve."], actions: [
        { id: "confirm", label: "Confirm cast" }, { id: "cancel", label: "Cancel" },
      ] },
    })).toMatchObject({
      voice: "interpreting", transcript: "Cast Identify Mark",
      content: { title: "Identify Mark", actions: [{ id: "confirm" }, { id: "cancel" }] },
      presentingPreview: true,
    });
  });

  it("delivers critical captions without advertising a stale preview", () => {
    const critical = { episodeId: "cold-1", message: "Rest until the core recovers." };
    expect(createCompanionPresentation({
      ...host, critical, preview: { title: "Old preview", lines: [], actions: [] },
    })).toMatchObject({ critical, presentingPreview: false, content: guides.tools });
  });

  it("rejects unreadable colors and unsupported theme values", () => {
    expect(resolveCompanionTheme({ ink: "#000000", paper: "#000000" })).toBe(defaultCompanionTheme);
    expect(resolveCompanionTheme({ ink: "url(https://example.com/ink)" })).toBe(defaultCompanionTheme);
    expect(resolveCompanionTheme({ id: "bad theme" })).toBe(defaultCompanionTheme);
    expect(resolveCompanionTheme({ accent: "#CCCCCC", muted: "#999999" })).not.toBe(defaultCompanionTheme);
  });
});
