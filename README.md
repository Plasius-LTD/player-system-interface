# @plasius/player-system-interface

[![npm version](https://img.shields.io/npm/v/@plasius/player-system-interface.svg)](https://www.npmjs.com/package/@plasius/player-system-interface)
[![Build Status](https://img.shields.io/github/actions/workflow/status/Plasius-LTD/player-system-interface/ci.yml?branch=main&label=build&style=flat)](https://github.com/Plasius-LTD/player-system-interface/actions/workflows/ci.yml)
[![coverage](https://img.shields.io/codecov/c/github/Plasius-LTD/player-system-interface)](https://codecov.io/gh/Plasius-LTD/player-system-interface)
[![License](https://img.shields.io/github/license/Plasius-LTD/player-system-interface)](./LICENSE)
[![Code of Conduct](https://img.shields.io/badge/code%20of%20conduct-yes-blue.svg)](./CODE_OF_CONDUCT.md)
[![Security Policy](https://img.shields.io/badge/security%20policy-yes-orange.svg)](./SECURITY.md)
[![Changelog](https://img.shields.io/badge/changelog-md-blue.svg)](./CHANGELOG.md)

World-space Player System overlays, focus panes, and target-surface contracts for Plasius game experiences.

Apache-2.0. ESM + CJS builds. TypeScript types included.

## Installation

```bash
npm install @plasius/player-system-interface
```

## Scope

`@plasius/player-system-interface` owns the reusable interface boundary for:

- focus panes and combat-safe reductions
- world-space overlay panel definitions
- target popup anchors and alert markers
- self-state and line-of-sight identity projection overlays
- overlay accessibility contracts for keyboard, focus restoration, and announcements
- frame-budget assumptions for diegetic panel updates
- Party/System composition metadata
- portable host-adapter seams and multi-overlay scale expectations

It does not own gameplay orchestration or world authority.

### Companion surfaces

`createCompanionPresentation()` projects Guide, Quests, Tools and Spellbook
into the same model for an in-world surface or a semantic HUD. Pass the host's
explicit rollout decision, its available action IDs, a current preview, and
the game receipt or voice state. Missing or false admission returns `null`.
Theme overrides are data only; invalid tokens or insufficient text contrast
use the standard folio. See the
[companion presentation ADR](docs/adrs/adr-0006-companion-presentation.md)
for the renderer handoff and host responsibilities.

### Passive native-world companion critical cue

`createCompanionCriticalCue()` optionally projects an existing admitted companion
critical episode into bounded text geometry, an explicit current world anchor,
fixed physical metres, scene depth and no input capture. Use the exported
`companionCriticalCueStyle.fontSize` in the synchronous text-measurement port.
The static original blue-glass palette retains readable contrast over bright
or dark scenes and has no motion. Keep the complete assertive semantic text
available (and deduplicate by the stable episode) even when geometry is
occluded. The caller maps the cue to its own renderer-valid stable panel ID
and monotonic image revision; the semantic episode ID is not a native texture
ID. An unfit/long cue returns `requires-full-pane`: present its complete text in
the existing in-world pane, never silently truncate or create screen-space UI.
No new rollout capability, renderer/voice dependency or action authorization.
See [design](docs/design/companion-critical-world-cue.md), [ADR](docs/adrs/adr-0010-companion-critical-cue.md), and the [native visual fixture](tests/fixtures/critical-cue-native/README.md).

### Measured speech bubbles (since1.2.0)

The optional `speech-bubbles` entry adds actual bounded text wrapping and tight
rounded-body/tail geometry. Version1.2.0 is published and independently
qualified through its approved production CD and actual registry consumers.

```ts
import { createSpeechBubbleLayout, type SpeechBubbleMeasure } from
  "@plasius/player-system-interface/speech-bubbles";

const layout = createSpeechBubbleLayout({
  maxTextUnits: 512, maxLines: 8, maxMeasurements: 2048,
  maxContentWidth: 360, maxBodyWidth: 420, minContentWidth: 24,
  paddingX: 16, paddingY: 12, headerHeight: 20, lineHeight: 24,
  radius: 18, radiusInset: 2, tailLength: 12, topInset: 4,
});
export function layoutCaption(text: string, measureFont: SpeechBubbleMeasure) {
  return layout(text, 0, measureFont);
}
```

Supply a fast, consistent synchronous font-width callback. Native
`Intl.Segmenter` keeps combining marks, joined emoji and flags intact when long
tokens wrap. Input/line/callback budgets and invalid or changed measurements
produce fixed Input/Limit/Measurement errors; words are not silently clipped.
Accidentally returned native Promises are observed and rejected as invalid
measurements without awaiting them or invoking arbitrary thenables.
Returned lines and geometry are frozen. `tailTipY` is a local geometry coordinate,
not a screen position. The optional entry has no runtime imports or DOM/renderer
dependency; existing root exports stay separate.

The host owns approved text, currently spoken fragments, full accessible speech,
playback timing/expiry, actual world anchors, fonts, rendering and theme. The
callback cannot be interrupted if it does not return. See the
[design](docs/design/measured-speech-bubbles.md) and
[ADR0007](docs/adrs/adr-0007-measured-speech-bubbles.md) for budgets, trust and
qualification. This calculation does not establish voice or hosted readiness.

## Demo

```bash
npm run build
node demo/example.mjs
```

## Usage

```ts
import {
  createFocusPaneShellDefinition,
  createInterfaceShellDefinition,
  createInterfaceShellSurfaceDefinition,
  createLineOfSightTargetPopupDefinition,
  createPlayerSystemInterfaceContract,
  createPlayerSystemInterfacePortabilityContract,
  packageDescriptor,
} from "@plasius/player-system-interface";

const shell = createInterfaceShellDefinition({
  surfaces: [
    createInterfaceShellSurfaceDefinition({
      surfaceId: "mission-focus-surface",
      owner: "player-system",
      kind: "focus-pane",
      anchorId: "focus-pane-anchor",
      interactive: true,
      priority: 10,
      combatBehavior: "reduce",
    }),
  ],
  focusPane: createFocusPaneShellDefinition({
    panelId: "mission-focus",
    owner: "player-system",
    pane: "missions",
    anchorId: "focus-pane-anchor",
    heading: "Mission focus",
    interactive: true,
    combatBehavior: "reduce",
  }),
  targetPopups: [
    createLineOfSightTargetPopupDefinition({
      popupId: "nearby-threat",
      owner: "player-system",
      anchorId: "target-anchor",
      targetId: "forest-wolf",
      summary: "Hostile target in range",
      requiresLineOfSight: true,
    }),
  ],
});

console.log(packageDescriptor.packageName, shell.focusPane?.pane);
console.log(createPlayerSystemInterfaceContract().frameBudget.maxFrameMs);
console.log(
  createPlayerSystemInterfacePortabilityContract().hostAdapters.supportedHosts
);
```

## Interface NFR Contract

The inherited feature flag for this work is `harmony.player-system.interface.enabled`.

`defaultPlayerSystemInterfaceContract` and `createPlayerSystemInterfaceContract()` make these host expectations explicit:

- sequential or direct-hotkey keyboard access for overlay activation
- focus restoration to the trigger, pane heading, or nearest anchor
- live-region behavior for assistive announcements
- per-frame interaction budgets for world-space panels
- partial nested overrides for accessibility and frame-budget values

## Interface Portability Contract

The inherited feature flag for this work is `harmony.player-system.interface.enabled`.

`defaultPlayerSystemInterfacePortabilityContract`,
`createPlayerSystemInterfacePortabilityContract()`, and
`assessPlayerSystemInterfaceComposition()` make these expectations explicit:

- supported overlay hosts stay portable across DOM, native, and snapshot harnesses
- required adapter capabilities are documented instead of assumed implicitly
- multi-pane and multi-overlay compositions stay within bounded panel, alert, and focus budgets

## Interface Shell Contracts

`createInterfaceShellDefinition()`, `createFocusPaneShellDefinition()`,
`createLineOfSightTargetPopupDefinition()`, and
`assessInterfaceShellDefinition()` cover the reusable shell surface for Story
`#417`:

- focused panes and line-of-sight target popups are first-class contracts
- Party and Player System surfaces can coexist in one shell definition
- reduced-combat behavior is explicit per surface and bounded by the shell policy

## Identity Status Overlays

`createIdentityStatusOverlayDefinition()` represents the Identity System's
self-state and explicit external target projections. The inherited feature
flag is `harmony.player-system.identity.enabled`.

- Self-state overlays use the `self-state` invocation and never require line of
  sight.
- External overlays require an explicit `identity-sweep` or `spell-targeting`
  invocation and line of sight.
- `allied`, `neutral`, `unknown`, and `unfriendly` are operational targeting
  categories, not absolute moral truth labels.
- `readableFacts` must be a subset of `perceivableFacts`; use `partial`,
  `fuzzy`, or `withheld` confidence when identity truth is incomplete.
- Add identity overlays to a shell with an `identity-overlay` surface and use
  `assessIdentityStatusOverlayDefinition()` / `assessInterfaceShellDefinition()`
  before rendering.

## Project Harmony namespace migration

The Project Harmony cutover is a breaking public-contract change. Consumers
moving to the next major release must replace these rollout values before
enabling `harmony.namespace-cutover.enabled`:

| Previous key | Harmony key |
| --- | --- |
| `isekai.player-system.interface.enabled` | `harmony.player-system.interface.enabled` |
| `isekai.player-system.identity.enabled` | `harmony.player-system.identity.enabled` |
| `isekai.player-system.packages.enabled` | `harmony.player-system.packages.enabled` |
| `isekai.player-system.runtime-nfr.enabled` | `harmony.player-system.runtime-nfr.enabled` |
| `isekai.player-system.runtime-portability.enabled` | `harmony.player-system.runtime-portability.enabled` |

The package publishes only Harmony values. It provides no aliases, dual-read
parsing, environment fallback, or runtime translation for the previous product
namespace. Caller-supplied interface overrides must also use `harmony.*` keys.

## Shell State, 3D Panes, and Ambient Alerts

`createInterfaceShellState()` represents ambient, focused, and combat-safe
visibility without coupling the package to a renderer. Combat-safe state keeps
only retained surface kinds and never exposes suspended surfaces. Use
`applyInterfaceShellFocusShift()` for keyboard, direct-hotkey, restore, or
system focus changes; shifts to hidden surfaces are rejected.

`createThreeDPaneHostDefinition()` associates a pane with a shell surface,
world anchor, and supported host adapters. It describes the host boundary but
does not own rendering or scene orchestration.

`createLocalizedAmbientAlertDefinition()` stores an allowlisted locale-to-copy
map with an explicit live-region mode. Resolve the best available copy with
`resolveLocalizedAmbientAlertMessage()` and validate pane/alert composition with
`assessInterfaceShellDefinition()`.

## Governance

- ADRs: [docs/adrs](./docs/adrs)
- TDRs: [docs/tdrs](./docs/tdrs)
- Design notes: [docs/design](./docs/design)
- Parent feature flag: `harmony.player-system.interface.enabled`
- Capability: not required for package bootstrap; interface adoption remains feature-flag led
- Rollback: disable `harmony.player-system.interface.enabled` to halt package-family adoption without changing package code
- Identity rollback: disable `harmony.player-system.identity.enabled` to stop identity projection adoption without changing package code
- Namespace rollback: disable `harmony.namespace-cutover.enabled`, restore the previous coordinated package majors, and complete the approved reverse stored-value migration before re-enabling consumers

<!-- BEGIN PLASIUS RELEASE INTEGRITY -->
## Release integrity

CI keeps the administrative contributor registry outside Git and npm package
artifacts using exact, case-normalised path checks. CI runs on approved
GitHub-hosted runners for same-repository pull requests and `main`, with
package-manager cache finalization disabled; fork PR code is denied.
Publication uses the GitHub-hosted `production` job with Node 24 and a pinned
npm 11.6.2 client. It is token-free and proceeds only while the prepared SHA
is the exact `main` head after successful push-triggered CI. Do not dispatch CD
until the npm trusted-publisher binding is verified.
<!-- END PLASIUS RELEASE INTEGRITY -->

Verified1.2.0 source, production CD, sealed/registry byte identity, provenance and
independent installed ESM/CJS/types/browser results are recorded in
[release evidence](docs/design/measured-speech-bubbles.md#verified120-release-26-december-2026).
No physical mobile audio or complete hosted-game qualification is implied.


## Speech caption presentation (1.3.0)

The optional `@plasius/player-system-interface/speech-captions` entry implements
bounded renderer-independent visibility and expiry beside speech-bubble layout.
Version1.3.0 is published and independently qualified. Use released artifacts,
never source or candidate aliases. Audio adapters supply actual graph events and progress; hosts
supply approved text, world anchors, accessible full history and lifecycle.

Create a timeline with explicit speaker/text/name/cue/lifetime/tail budgets and
an optional trusted synchronous monotonic clock. Prepare an approved line with
explicit untimed, estimated-known-duration or supplied-cue timing. Forward actual
started/ended/failed/cancelled events and graph position. Timed snapshots show
rolling fragments and remove each word within the configured tail (at most2s).
Leading silence stays empty; trailing silence cannot retain old words. Estimates
are approximate, not forced alignment. Cancel paused/interrupted media.

Concurrent slots, stale callbacks, transcript/transient notices and disposal are
bounded. No media, DOM, React, timer, provider, network, storage, logging or
authorization is introduced. See [the contract](docs/design/speech-caption-presentation.md),
[ADR0008](docs/adrs/adr-0008-playback-caption-presentation.md) and
[qualification](docs/tdrs/0004-speech-caption-qualification.md).

The owning production [CD51934323708](https://github.com/Plasius-LTD/player-system-interface/actions/runs/51934323708)
and exact-main CI51934234838 succeeded at9ccf5630. The21-file registry archive
matches sealed bytes/SHA512/signed source-workflow provenance. Fresh archive and
registry each pass10 ESM/CJS consumers, strict no-DOM/no-Node-ambient .mts/.cts,
audit0 and20 native synthetic checks per Chromium/WebKit.2 registry signatures/
2 attestations verify.114 captured original untimed traces/798 snapshots per
format match in each install within the explicit comparison domain.
See [sanitized release evidence](docs/evidence/release-verification.json).

127 source tests pass; changed module80/80lines,44/44functions,211/212branches;
whole96.91%lines. Review-derived stale-progress/completion/capacity/fractional-
duration regressions failed first. No gate was lowered. These checks qualify
presentation, not physical microphone, acoustic alignment, iPhone, media-provider
or hosted-game/cost admission. Host timing/approved text/lifetime wiring and
separate companion/readiness/historical work remain their owners' responsibility.

### Spatial focus

Create one `createSpatialFocus(reach)` per viewport. Register open surfaces with `present(id, revision, decisionId?)`, submit the current ray intersections via `gaze(hits)` every presentation, including misses, and use `contacts(count)` for input ownership. Call `cancel()` on interruption. IDs “all” and “current” are reserved. A hidden surface requires explicit restoration. `close(id)` forgets scroll.

Call `const resolve = session.listen()` **before** transcription. Pass one already classified command to that function. Reject stale results without world fallback. Hide and restore update local presentation only. Recheck any proposed decision at the authoritative action boundary, including replay protection. See [spatial focus](docs/design/spatial-focus.md).

## Explicitly addressed spatial System speech (opt-in)

`createSpatialVoiceVocabulary([{ id, aliases }])` captures exact host-reviewed
panel labels. `parseSpatialVoiceIntent(vocabulary, checkedText, recipient)`
proposes only bounded explicit navigation/visibility/named expansion or compaction, or exact yes/no. Host
recipient must be the literal trusted `system` route; NPC speech remains
`not-system` and ambiguous/unresolved cannot be relabelled from transcript
words, even a System-looking phrase. The reviewed grammar supports short
open/show/bring-up requests, hide/restore named/current/all and show-current/all;
`expand <named panel>` is distinct from opening; `compact <named panel>`
and `collapse <named panel>` are distinct from hiding. These verbs are
reserved in aliases. Panel aliases remain explicit data. Negation, compounds, questions and unsupported
confirmation paraphrases fail closed. Exact legacy System leave commands remain
leave proposals, not an inferred hidden panel.

To use focus authority, call `captureSpatialVoiceIntent(focus,vocabulary)` at
speech onset, where `focus` is the existing `createSpatialFocus` controller.
Call the returned one-shot function once with final checked text and the host's
recipient decision. The existing focus ticket rejects stale/ambiguous/camera
ownership, and yes/no requires an actual current focused decision. Named opening
produces navigation with captured world/panel focus; hide/restore follows the
existing local visibility resolver. Expansion and compaction are non-mutating
`{kind: 'expansion', id, revision}` or `{kind: 'compaction', id, revision}`
proposals for one already-presented, non-hidden named pane only. It cannot select or resize another pane, open a
hidden pane, or substitute current/all for the target. Revalidate that exact
native presented revision and actual expanded/compact layout state before
changing the one pane. A compact proposal never hides it or another pane;
touch may use the same host size-change path. A duplicate or inapplicable
proposal is a host no-op/rejection, not a successful layout change. Hosts still validate current content access,
recipient, focus/decision revision and any resulting action; this is not an
STT/Analyst, permission or confirmation grant. No automatic layout or input behavior changes.
See [ADR 0011](docs/adrs/adr-0011-explicit-focused-spatial-voice.md).

### Captured visibility

A named, current, or all-pane hide or restore is a presentation-only operation on an existing surface identity. It may survive a text/decision revision refresh of that same identity, while the current gesture, gaze/focus, surface membership, visibility and capture sequence remain unchanged. An actual new/closed/replaced identity, changed visibility, movement of focus, captured pointer replacement, scroll, cancellation or newer listener still invalidates it. All commands, actions, answers and expand/compact proposals remain bound to the strict content revision. Hosts continue to validate actual presentation and gameplay authority separately.
