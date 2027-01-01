# ADR 0009 — Spatial attention is presentation state

Proposed for task #81 under Plasius-LTD/plasius-ltd-site#2661. The existing Hearthward feature gate and capability checks stay in the host. Extend the interface with an opt-in viewport session. It owns scroll, visibility, gesture ownership and utterance invalidation. It accepts already checked intents and host-supplied ray hits, never raw media or permissions. The renderer owns visibility and the host owns settlement. See [design](../design/spatial-focus.md).
