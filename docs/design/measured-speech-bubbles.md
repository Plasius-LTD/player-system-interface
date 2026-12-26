# Measured speech bubbles

Task73 belongs to the hosted-game package extraction Story2661 / Feature2637.
It inherits the host's registered, disabled `hearthward.family-playtest.enabled`
rollout control. The package stays world-neutral and never evaluates that flag
or grants a capability. Disabling the host flag prevents new game admission;
unrelated consumers of the optional library retain their own access policy.

`@plasius/player-system-interface/speech-bubbles` implements actual text wrapping
and rounded-body/tail geometry. Existing root panels and companion presentation
do not own this algorithm. Keep the optional entry independent of DOM, React,
Three.js, graphics engines and speech/provider packages; it loads no runtime
dependency and does not alter old root exports. A fast, consistent synchronous
measurement callback supplies font-specific width. Native `Intl.Segmenter` owns
Unicode grapheme boundaries, with fixed failure if unavailable.

Capture an explicit plain own-data policy before work. Text is limited to4096
UTF-16 units,32 lines,32768 measurement invocations and finite bounded geometry.
Policy may choose smaller bounds. Reject unknown/accessor/symbol policy fields,
unsupported prototypes, non-finite values, impossible width/height constraints
and bad callbacks. The host supplies currently spoken caption fragments, not a
transcript. Collapse whitespace, wrap words, split long tokens only at grapheme
boundaries and measure final lines again. Fail on an indivisible oversized
grapheme, changed measurements, exhausted line/call budgets or invalid results;
never silently remove words or return a partial layout. Errors contain fixed
text without producer exceptions, speech or causes. No logs, caches or I/O.

Check the policy key count before reading individual property descriptors.
Reject asynchronous measurements immediately; observe native Promise rejection
through the native Promise brand operation, without awaiting a result or
assimilating arbitrary thenables. A programmer error must not leak a later
producer rejection outside the fixed measurement failure.

Return frozen detached lines and dimensions. Width is the outward-rounded max
of line/header/minimum content widths plus horizontal padding; height is the
outward-rounded vertical padding plus header and actual line count. Clamp the
corner radius inside the body, and place the tail tip at topInset + height +
tailLength. The tail coordinate describes local geometry, not screen pixels or
camera placement. The renderer owns its world anchor, billboarding, depth, fonts,
draw/picking, theme and texture dimensions. The host retains full accessible
speech/history, approved content, word playback timing and caption expiry.

Synchronous work is bounded by text/line/call budgets. JavaScript cannot abort a
measurement callback that does not return; supply only a fast trusted local
port. The calculation is synchronous, with rejection observation only for an
invalid native Promise result. It has no retries/shared queue and needs no
timers/network authorization of its own. It neither approves
speech nor establishes mobile microphone/audio quality or hosted capacity.

Requirements-derived unit tests precede source. Preserve old APIs and add actual
archive/registry ESM, CJS and strict NodeNext types, fresh installs with every
packed file byte-checked, an independent neutral consumer and native Chromium/
WebKit canvas probes. Require changed-source LCOV >=80%, all existing tests,
lint/types/build/pack checks and full audit. Source/main CI and approved
main/cd.yml/production OIDC publication, immutable archive/registry/provenance
and real-consumer qualification precede adoption. Do not claim readiness or
resolve other assigned/historical release tasks from this additive source work.


## Verified1.2.0 release (26 December 2026)

Version1.2.0 is published from `a06b18ab669510edd9cb9bae25aaea9782162edf` through the normal
[main CI](https://github.com/Plasius-LTD/player-system-interface/actions/runs/51916173652) and
[production CD](https://github.com/Plasius-LTD/player-system-interface/actions/runs/51916260548).
The 15-file sealed archive equals the anonymous registry bytes
(SHA256 `260d6254485dd487ceea416eaa7c99277873ea52334a5f4512b89ffd6dd4e581`). The tag dereferences that source.
2 registry signatures and2 attestations verify; signed provenance
binds the archive, source, main ref and owning cd.yml. Independent fresh archive
and registry installations pass14 ESM/CJS cases each, strict NodeNext ESM/CJS
types with skipLibCheck:false and full audit0. Native Chromium and WebKit load
the 5301-byte optional ESM under restrictive CSP with zero external requests.

This qualifies the public SDK entry, not host adoption, physical phone audio or
a complete hosted game. The host retains admission, authentication, accessibility
and its applicable rollout controls. See [sanitized evidence](../release-evidence/interface-1.2.0.json).
