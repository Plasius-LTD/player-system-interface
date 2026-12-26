# ADR 0007: Optional measured speech-bubble layout

Status: Accepted;1.2.0 publication and independent consumer qualification verified.

## Context

Panel and companion contracts do not implement speech wrapping or body/tail
geometry. Games need bounded, compact world bubbles without coupling the shared
interface package to a renderer or a speech provider. Generic layout must be
released publicly before a host adopts it.

## Decision

Add the optional `speech-bubbles` subpath with a captured explicit geometry/budget
policy and a synchronous native-font measurement port. Wrap complete words and
native Unicode graphemes, preserve all normalized words or fail, and return
frozen tight geometry. Validate policies and results with fixed errors and no
speech logging. Bound input, lines, callback count and dimensions. Keep the root
API/dependency graph unchanged; self-contained ESM/CJS and corresponding type
branches support headless, browser and native renderers.

The host retains approved text, captions/playback, world anchoring/rendering,
accessible full speech and theme. The registered host rollout flag remains
disabled through integration qualification. Package calculations grant no access.

## Consequences

Hosts must provide a fast consistent measurement callback and native grapheme
segmentation support. They must choose fragment and texture sizes that fit their
renderer, and handle budget failures without losing accessible speech. A pure
layout helper does not establish voice quality, moderation or hosted readiness.
Tests, archive/registry identity and approved CI/CD remain adoption prerequisites.

Release outcome: see the [qualified design record](../design/measured-speech-bubbles.md) and its source/CD/archive/registry/consumer evidence. No host rollout is implied.
