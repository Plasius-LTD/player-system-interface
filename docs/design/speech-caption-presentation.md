# Speech-caption presentation

The optional leaf exports createSpeechCaptionTimeline, createTransientCaption,
fixed input/limit/clock errors and their explicit policy/line/timing interfaces.
It does not execute or synthesize speech. See ADR0008 for ownership and controls.

The policy captures1..16 speakers,1..4096 text units,1..128 name units,1..512 cues,
pending1..60000ms, playback1..120000ms, tail/transcript1..2000ms. IDs are1..64
neutral ASCII token characters. Only own data properties on plain/null-prototype
records are accepted; unsafe/unknown/accessor fields fail before mutation.
Snapshots and captured lines/cues are detached/frozen. Local sequential tokens
are not credentials and are never recycled by clear/dispose.

prepare(line,timing,concurrent=false) validates/captures before replacing slots.
Focused preparation clears other replies; concurrent preparation preserves them
within the speaker ceiling. Same-speaker replacement makes old callbacks inert.
started shows text; failed gives a bounded full-text fallback; ended starts the
tail; cancelled removes it. Repeated finished events never extend expiry.
transcript and changed-key transient notices use their own bounded tails.
Expired state is pruned during operations; hosts dispose on account/route change.

Timing is explicit: untimed preserves existing full-caption playback; estimated
uses native Unicode word segmentation and proportional text weights over a known
buffer duration; cues use captured startMs/endMs/endUnit records. Cue ranges
partition the complete text at native grapheme boundaries, have finite ordered
nonoverlapping times within duration, and may follow leading silence. They can
cover punctuation/whitespace together with words. Timed presentation retains
only begun cues whose end has not reached the tail boundary. Trailing silence
never retains old words or consumes a speaker slot past its last word tail.

Native graph progress may refine the unit-rate clock between events; backward
positions are ignored. Cancel interrupted/paused media rather than treating wall
time as a paused audio clock. Estimates are approximate; actual provider cues
and physical-device qualification are needed for acoustic accuracy. A known
last-word/duration bound prevents late end events extending its tail. Untimed
media must emit correct completion/cancellation and has a bounded hard lifetime.

The default clock uses performance.now only during operations. A trusted injected
clock is captured once, must return finite monotonic safe timestamps, and cannot
be asynchronous. Invalid/backward/thrown/native-Promise faults clear state with
fixed SpeechCaptionClockError. Late callbacks after disposal are inert. No raw
text or producer errors enter logs/telemetry. Full conversation history and
screen-reader announcements are independently owned by the admitted host.

Completion before a start callback leaves pending text hidden; only an actual
start or explicit failed/muted fallback can reveal prepared speech. The
premature-completion regression failed before its guard was added.

Progress positions are compared against the current extrapolated unit-rate
position, including time since the prior callback. Delayed/equal-position
callbacks cannot move visible time backward or resurrect expired words. A
review-derived regression failed first, with and without an intervening read.

Completion derives the known-duration endpoint from the accepted progress/time
pair, preserving forward graph corrections instead of reverting to the original
start clock. A separate reviewed delayed-completion regression failed first.

Accepted forward progress also tightens slot expiry to its corrected last-word
tail. A silent expired caption no longer consumes concurrent capacity while a
completion callback is missing; this review-derived capacity regression failed
first. Callbacks after that exact expiry are ignored.

The final estimated cue endpoint equals the supplied duration exactly, avoiding
floating rounding above valid fractional native-buffer durations. A failed-first
regression spans21 frame/rate combinations; the installed/native fixtures use
48007 real rendered frames at48000Hz. Earlier timing/resource cases are retained.

## Qualified1.3.0
Exact-mainCI51934234838/productionCD51934323708 succeeded at9ccf5630.
21-file archive6419a62f302de343131876c3de902d656555c176173039e32eb798766a94506f
and dependency-free SBOM independently digest/source checked; anonymous registry
bytes/SHA512/tag/source-workflow SLSA provenance,2signatures/2attestations pass.
Fresh archive+registry each10 actual ESM/CJS cases, strict no-ambient types and
audit0; Chromium/WebKit each20 native synthetic checks per install,0external.
114 original valid untimed traces/798snapshots per format match in each install.
The domain excludes expired concurrent-slot reuse and premature completion without
start; new resource/clock/event hardening is tested separately. No acoustic or
physical microphone/phone qualification; host wiring/admission remain separate.
See ../evidence/release-verification.json.
