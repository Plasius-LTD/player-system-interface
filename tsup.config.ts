import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/speech-bubbles.ts"],
  splitting: false,
  dts: true,
  sourcemap: true,
  clean: true,
  format: ["esm", "cjs"],
  target: "es2022",
});
