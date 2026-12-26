import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("qualifies actual installed ESM/CJS bubble/caption bytes, neutral consumers and strict declarations", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const scratch = mkdtempSync(join(tmpdir(), "interface-bubble-consumer-"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toLowerCase().startsWith("npm_") && key.toLowerCase() !== "node_auth_token"));
  for (const name of ["user.npmrc", "global.npmrc"]) writeFileSync(join(scratch, name), "");
  Object.assign(env, { NPM_CONFIG_USERCONFIG: join(scratch, "user.npmrc"), NPM_CONFIG_GLOBALCONFIG: join(scratch, "global.npmrc"), NPM_CONFIG_CACHE: join(scratch, "npm-cache"), NPM_CONFIG_REGISTRY: "https://registry.npmjs.org" });
  const run = (command: string, args: string[], cwd = scratch) => execFileSync(command, args, { cwd, env, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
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
    copyFileSync(join(root, "fixtures/speech-captions/conformance.cjs"), join(scratch, "caption-conformance.cjs"));
    for (const extension of ["mjs", "cjs"]) writeFileSync(join(scratch, "caption-consumer." + extension), readFileSync(join(root, "fixtures/speech-captions/consumer." + extension), "utf8").replace("./conformance.cjs", "./caption-conformance.cjs"));
    const captions = readFileSync(join(scratch, "node_modules/@plasius/player-system-interface/dist/speech-captions.js"), "utf8");
    expect(captions).not.toMatch(/\b(?:import|require)\s*\(/u);expect(captions).not.toMatch(/\bfrom\s*["']/u);
    const output = run(process.execPath, ["--test", "--test-reporter=tap", "consumer.test.mjs", "consumer.test.cjs", "caption-consumer.mjs", "caption-consumer.cjs"]);
    expect(output).toMatch(/# pass 22\b/u);expect(output).toMatch(/# fail 0\b/u);
    const typeSource = 'import {createSpeechBubbleLayout,type SpeechBubblePolicy} from "@plasius/player-system-interface/speech-bubbles";declare const policy:SpeechBubblePolicy;const lines:readonly string[]=createSpeechBubbleLayout(policy)("hi",0,text=>text.length).lines;\n// @ts-expect-error readonly output\nlines.push("changed");\n// @ts-expect-error incomplete policy\ncreateSpeechBubbleLayout({maxLines:3});\n';
    for (const extension of ["mts", "cts"]) writeFileSync(join(scratch, "consumer." + extension), typeSource);
    for (const extension of ["mts", "cts"]) copyFileSync(join(root, "fixtures/speech-captions/consumer.mts"), join(scratch, "captions." + extension));
    writeFileSync(join(scratch, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", types: [], lib: ["ES2022"], skipLibCheck: false }, files: ["consumer.mts", "consumer.cts", "captions.mts", "captions.cts"] }));
    run(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "--project", "tsconfig.json"]);
    const audit = JSON.parse(run("npm", ["audit", "--json"]));expect(audit.metadata.vulnerabilities.total).toBe(0);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}, 60000);
