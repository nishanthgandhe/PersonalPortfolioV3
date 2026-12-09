/**
 * Similarity cutoffs, measured with bge-small-en-v1.5 (see tests/unit/owner/thresholds.test.ts).
 *
 * NEVER_SHARE_THRESHOLD: visitor question (query-embedded) vs never-share topics (passage-embedded).
 *   Lowest private question measured: 0.889 ("How much do you want to be paid?", "Who did you vote for?").
 *   Highest question that must still be answered: 0.729 ("Where are you based?" vs the home-address seed).
 *   Set midway: 0.81 (margin ≈ 0.08 each side).
 */
export const NEVER_SHARE_THRESHOLD = 0.81;

/**
 * GROUP_THRESHOLD: a new question vs the closest open one (both query-embedded).
 *   Lowest pair that should group: 0.811 ("favorite movie" / "ur favourite film").
 *   Highest pair that must stay separate: 0.741 ("pets" / "siblings").
 *   Set midway: 0.78 (margin ≈ 0.035 each side; a miss costs one extra ping, not a wrong answer).
 */
export const GROUP_THRESHOLD = 0.78;
