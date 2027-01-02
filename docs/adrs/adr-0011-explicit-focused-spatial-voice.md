# ADR 0011: Explicitly addressed focused System speech

Task #86 / site Story #2661 / Feature #2637 / Epic #2636. Optional package-owned candidate only. Existing `spatial-focus` task#81 and speech Model/Analyst qualification are independent.

## Context and decision

The host must determine who is being spoken to before interpreting System commands: the same words can be a player talking to an NPC, an ambiguous ambient utterance, or a focused System request. A package must not turn a generic literal into a System command simply because it resembles a panel alias. The existing focus resolver already has a one-shot capture, gaze/panel revision and decision identity checks, and blocks stale, ambiguous, occluded or camera-owned focus. Preserve those semantics; do not invent a second focus engine or accept a nonliteral confirmation.

`createSpatialVoiceVocabulary` captures bounded host-reviewed neutral panel IDs and exact lower-case English aliases. Reject malformed/duplicate/reserved/compound aliases and forged handles. `parseSpatialVoiceIntent` requires a trusted host recipient result of `system`: `npc` produces `not-system` even for an exact System-looking phrase; ambiguous/unknown/unresolved produces `reject`. Prefixes in the transcript never override that decision. A closed optional grammar proposes short explicit navigation, leave, hide/restore named/current/all (including show-current/all), and reviewed natural navigation forms such as open the panel, show me the panel, bring up the panel. No substring inference, semantic repair, productive grammar, generic command execution, translated vocabulary, or learnt aliases. Only literal yes/no with existing case and one ordinary terminal period/exclamation normalization may produce an answer proposal; a polite/nonliteral confirmation, negation, compound/order, question, extra punctuation or unknown input cannot. Host supplies panel names/aliases and checked speech/recipient evidence separately.

`captureSpatialVoiceIntent(focus,vocabulary)` takes the existing `focus.listen()` ticket at **speech onset**. The host later supplies the final checked utterance and proven recipient. Consume at most one final candidate, including invalid/non-System turns; never recreate a focus ticket after recognition. Use the existing resolver for visibility, literal decision and navigation: stale/hidden/ambiguous/camera focus rejects, answer requires the exact current focused decision; navigation includes the captured world/panel revision for host validation. Visibility uses the existing focus controller's local UI mutation; gameplay and content access are still host-owned. The host must check the returned focus/decision identity, permissions and current input ownership before performing navigation or any checked decision. No raw audio, provider, model accuracy claim, remote feature, site route or production activation.

### Named compaction parity

`compact <named panel>` and `collapse <named panel>` yield a distinct
`compaction` candidate, not hide/restore, leave, expansion or navigation.
As for expansion, only exact reviewed non-special targets are admitted; the
existing onset-bound resolver proposes the current visible registered target
ID and revision without mutating visibility, focus, scroll, mode or decision.
Both verbs are reserved in vocabulary aliases to prevent an ambiguous competing
bare name. Unknown, current/all, negated, compound, interrogative, NPC,
ambiguous or stale turns remain rejected. Hosts must independently verify the
exact submitted target revision, native presentation, current expanded state
and permission, then invoke the existing scoped compact action affecting only
that pane. No automatic close, layout, action or confirmation is granted.

## Evidence and future host adoption

Neutral test configuration uses site-like panel labels (atlas/map, journal, inventory, crafting, spells) as synthetic known examples, not training, held-out corpora or language inference. Site's existing `localWords`, `prepareCommandDecision`, `focus-glass.capture` provide legacy literal “system”, “open system”, atlas/journal/inventory/spells/crafting, “close system”, “return to world”, exact yes/no, and hide/restore current/all/map/journal/inventory/System; newly proposed bounded phrases remain opt-in. Existing host literal command handling before NPC recipient resolution is a separate integration risk; package candidate only admits after trusted recipient classification, never supplies a routing bypass. Preserve original leave behavior for “close system” and “return to world”. Existing actual focus resolver tests plus installed package consumer and ordinary source CI required before package adoption. Host route must preserve checked recipient decision and focus token; no claim actual open-mic calibration, speech coverage or delivery until separate real integration.
