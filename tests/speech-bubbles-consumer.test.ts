import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("qualifies actual installed ESM/CJS bytes, neutral consumers and strict declarations", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const scratch = mkdtempSync(join(tmpdir(), "interface-bubble-consumer-"));
  const run = (command: string, args: string[], cwd = scratch) => execFileSync(command, args, { cwd, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  try {
    run("npm", ["run", "build"], root);
    const [archive] = JSON.parse(run("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", scratch], root)) as { filename: string; files: { path: string }[] }[];
    if (!archive) throw Error("Expected one package archive");
    const tarball = join(scratch, archive.filename);
    writeFileSync(join(scratch, "package.json"), JSON.stringify({ name: "neutral-bubble-consumer", private: true, type: "module" }));
    run("npm", ["install", "--ignore-scripts", "--no-audit", tarball]);
    for (const { path } of archive.files) {
      if (path.startsWith("/") || path.split("/").includes("..")) throw Error("Unsafe archive inventory");
      const packed = execFileSync("tar", ["-xOzf", tarball, "package/" + path], { maxBuffer: 4 * 1024 * 1024 });
      expect(readFileSync(join(scratch, "node_modules/@plasius/player-system-interface", path)).equals(packed), path).toBe(true);
    }
    const leaf = readFileSync(join(scratch, "node_modules/@plasius/player-system-interface/dist/speech-bubbles.js"), "utf8");
    expect(leaf).not.toMatch(/\b(?:import|require)\s*\(/u);expect(leaf).not.toMatch(/\bfrom\s*["']/u);
    copyFileSync(join(root, "tests/fixtures/speech-bubbles-conformance.cjs"), join(scratch, "conformance.cjs"));
    writeFileSync(join(scratch, "consumer.test.mjs"), 'import * as layout from "@plasius/player-system-interface/speech-bubbles";import * as root from "@plasius/player-system-interface";import qualify from "./conformance.cjs";qualify(layout,root,"ESM");');
    writeFileSync(join(scratch, "consumer.test.cjs"), 'require("./conformance.cjs")(require("@plasius/player-system-interface/speech-bubbles"),require("@plasius/player-system-interface"),"CJS");');
    const output = run(process.execPath, ["--test", "--test-reporter=tap", "consumer.test.mjs", "consumer.test.cjs"]);
    expect(output).toMatch(/# pass 12\b/u);expect(output).toMatch(/# fail 0\b/u);
    const typeSource = 'import {createSpeechBubbleLayout,type SpeechBubblePolicy} from "@plasius/player-system-interface/speech-bubbles";declare const policy:SpeechBubblePolicy;const lines:readonly string[]=createSpeechBubbleLayout(policy)("hi",0,text=>text.length).lines;\n// @ts-expect-error readonly output\nlines.push("changed");\n// @ts-expect-error incomplete policy\ncreateSpeechBubbleLayout({maxLines:3});\n';
    for (const extension of ["mts", "cts"]) writeFileSync(join(scratch, "consumer." + extension), typeSource);
    writeFileSync(join(scratch, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", types: [], lib: ["ES2022"], skipLibCheck: false }, files: ["consumer.mts", "consumer.cts"] }));
    run(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "--project", "tsconfig.json"]);
    const audit = JSON.parse(run("npm", ["audit", "--json"]));expect(audit.metadata.vulnerabilities.total).toBe(0);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}, 60000);
