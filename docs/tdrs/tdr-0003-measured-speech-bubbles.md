# TDR 0003: Measured text layout port

Use a native Intl.Segmenter per captured layouter and a per-invocation width
callback. Segment only overlong tokens; ordinary words retain normal font
kerning through whole-line measurements. Re-measure returned lines and reject
an unstable result that no longer fits. Count callback invocations before
dispatch, and enforce the line budget before storing another line.

Keep numeric policy values detached from caller mutation, and freeze returned
lines/geometry. No transcript, width cache, global state, fonts, DOM, timers or
provider port is retained. Bound UTF-16 input before splitting and native
segmentation. Fixed Input/Limit/Measurement errors preserve useful categories
without carrying untrusted text or exception causes. Synchronous callbacks
cannot be preempted and must be trusted fast local operations.

Validate the own-key budget before reading the fixed policy descriptors.
Nonnumeric results remain invalid, including native Promises. Observe their
fulfilment/rejection using Promise.prototype.then's native brand operation;
do not await or assimilate arbitrary thenables and never propagate the producer
exception. Test native rejections from another realm as well as the local realm.

Build a self-contained optional ESM/CJS entry without root re-export. Give each
module format its own NodeNext declaration branch. Verify actual packed bytes,
root compatibility, neutral consumers/types and native browser canvas execution
before approving a registry release for use. See ADR0007 and the design for
host responsibilities and rollout/cost limitations.

The1.2.0 archive/registry/signature/provenance and independent ESM/CJS/types/native
browser checks now pass; see the [release record](../design/measured-speech-bubbles.md).
Physical phone, host adoption and product rollout remain host qualifications.
