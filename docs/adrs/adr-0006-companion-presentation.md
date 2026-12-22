# ADR 0006: Project one companion snapshot to both renderers

Status: accepted for the first local companion slice (#69).

The in-world panel and accessible HUD consume one serializable snapshot of
toolkit selection, host-issued actions, voice phase, transcript, preview,
receipt, and critical caption. Both use named action IDs. Renderer-owned
anchors, hit testing, keyboard focus and caption delivery stay in the host.
The renderer never authorizes gameplay effects. The host validates previews
and confirmation, applies its own rules, and supplies the resulting receipt.

Themes are limited to a named folio or terminal appearance, body/accent colors
with a 4.5:1 minimum contrast ratio against the panel, and a motion preference.
Invalid themes fall back to the standard folio. Host accessibility settings
can further reduce motion and control focus. No theme can create actions,
enable rollout, or request voice capture. A critical caption replaces the
visible preview until the host recovers; the host cancels the pending action.

This reuses the package's renderer-agnostic boundary and the existing companion
rollout flag. Only an explicit enabled decision returns content. Local speech
and intent providers remain adapter responsibilities; there is no runtime
telemetry or Langfuse dependency.
