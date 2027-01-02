# Compact companion critical cue — isolated native WebGPU consumer

This disposable local fixture imports the built package candidate directly. The only additional dependencies are exact released `@plasius/gpu-renderer@0.3.1`, Playwright and Vite in this isolated lock; the public package has no new dependencies. The fixture lock preserves all dependency versions/resolved URLs/integrities and excludes only optional registry funding metadata; normal public-package privacy checks remain unchanged. It builds a simple native scene with two world-space panes, ground and source marker. The proposed cue's tail is attached to the amber source marker in world coordinates, not pixel offsets. The host maps the semantic episode to a renderer-valid `companion-critical` panel ID and uses monotonic image revision. A paired same-camera/same-geometry comparison removes only the cue to measure actual changed pixels. Distance must shrink the rendered footprint while physical size/anchor remain unchanged. Real two-finger touch rotates the view via fixture-owned camera input and package spatial-focus ownership; keyboard Tab/Enter addresses the quest, not the passive cue. An opaque world blocker must hide the cue pixels while its full assertive semantic text remains available. Clipped accessible elements and native canvas are the only DOM content. No provider/account/saves/rollout changes; this is not a site integration or handset qualification.

From package root using Node24+, npm and an installed full Chromium channel:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
cd tests/fixtures/critical-cue-native
npm ci --ignore-scripts --no-audit --no-fund
npm run serve
```

In another shell in that directory run `npm run capture`. The loopback-only fixture rejects external origins and requires a nonfallback WebGPU adapter. Outputs (six native PNGs and machine receipt) are ignored under `evidence/`; no generated images are checked in. The checked-in [machine receipt](../../../docs/evidence/companion-critical-native.json) records built/source hashes, real native viewport, focus, anchor, texture and paired-pixel evidence. Render times are not game-wide performance evidence.
