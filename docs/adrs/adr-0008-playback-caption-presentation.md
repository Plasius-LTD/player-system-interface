# ADR0008: Playback-timed caption presentation

Status: accepted for implementation; publication/adoption pending.
Task77 / package Story2661 / speech Story2644 / Feature2637 / Epic2636.
The consuming host inherits disabled hearthward.family-playtest.enabled and
its speech/play capabilities. This neutral library grants no access.

Caption visibility, rolling fragments and transient notices are presentation
beside speech-bubble geometry in this interface package. Audio/provider packages
retain media execution, voice/queue policy and actual playback/progress/cue
production. This refines the initial broad game-audio inventory assignment; no
audio transport or authority moves into UI. Add an optional speech-captions leaf
without changing root/companion/layout APIs, dependencies or default imports.

Capture explicit numeric budgets and a synchronous monotonic clock. Prepared
lines stay hidden until playback; cancellation clears immediately, completion/
fallback tails cannot exceed2000ms, and late events cannot extend/resurrect text.
Concurrent speaker slots and pending/playing lifetimes are bounded. Expired
records are pruned on clocked operations; clear/dispose drop retained references.
No timer, DOM, React, renderer, microphone, model, network, storage or logging.

Explicit timing modes separate untimed compatibility/fallback, supplied cues
and estimates from known duration. Timed output shows only begun cues whose
spoken end is less than2000ms old, including leading/trailing silence and the
post-playback tail. Estimate weighting is not acoustic alignment. Hosts must
supply actual graph events/progress, cancel interrupted/paused media, retain full
accessible history separately and pass only text approved by their checker.
World anchors/fonts/theme/rasterization and final restore/authorization stay out.

Validate closed own-data records/arrays, capture cue cardinality once before
allocation, and enforce Unicode grapheme boundaries and complete text coverage.
Clock faults clear presentation and fail closed with a fixed error, observing
native rejected Promise results without assimilating arbitrary thenables.
No error reflects caption/producer data. Synchronous host ports cannot be
preempted; they must be fast and side-effect free.

Requirements-derived reds precede source. All changed runtime in LCOV>=80%,
full existing tests/types/lint/build/pack/privacy/audit, actual packed ESM/CJS/
strict declarations/native browser fixtures and original prototype conformance
precede source/main CI and normal main/cd.yml/production OIDC. Exact registry/
artifacts/signatures/provenance/consumers precede adoption. Preserve companion69,
readiness36/58 and historical evidence70; do not claim their scope. No alternate
publisher, stage/token, runner/settings/gate bypass or hosted rollout.
