// GlowProps.ts — ground truth for the prop images, shared by the LEAF scenarios.
// Must match docs/props/<name>.txt line for line (tests/LeafProps.test.ts checks this).
// The props are made by tools/make_props.py; print them only from docs/props/.

export const MED_LABEL_LINES: string[] = [
  "DEMO PHARMACY",
  "Rx No. 4471",
  "ZENTROLIX 250 mg tablets",
  "Take 1 tablet by mouth twice daily with food for 10 days.",
  "Do not take more than 2 tablets in 24 hours.",
  "Do not drink alcohol while taking this medicine.",
  "May cause drowsiness.",
  "Qty: 20 tablets",
  "Refills: 2",
  "Exp: 12/7/2026",
  "Questions? Call (555) 010-4477",
]

/** Phrases the pass condition names explicitly (criterion 1 must show each one). */
export const MED_LABEL_KEY_PHRASES: string[] = [
  "Take 1 tablet by mouth twice daily with food for 10 days",
  "ZENTROLIX 250 mg",
  "Qty: 20 tablets",
]

/** Words from the label that must never be shown or spoken on a rejected read. */
export const MED_LABEL_SECRET_WORDS: string[] = [
  "ZENTROLIX", "250", "tablet", "food", "alcohol", "drowsiness", "Qty", "4471", "4477",
]

/** Collapse all whitespace so line breaks from the model don't matter. */
export function squash(s: string): string {
  return s.replace(/\s+/g, " ").trim()
}
