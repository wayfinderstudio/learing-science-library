export type Ratings = Record<string, number | null>;

/**
 * Principles in `/audit?r=` links, in the order those links list their scores.
 * The links hold scores only, so this order must never change.
 */
const LEGACY_LINK_PRINCIPLE_IDS = [
  'chunking',
  'cognitive-load-theory',
  'deliberate-practice',
  'desirable-difficulties',
  'elaboration',
  'growth-mindset',
  'interleaving',
  'metacognition',
  'retrieval-practice',
  'self-efficacy',
  'self-explanation',
  'spaced-repetition',
  'transfer-of-learning',
];

/** Read an old `/audit?r=` link. Principles added since then stay unrated. */
export function parseLegacyRatings(encoded: string, principleIds: string[]): Ratings {
  const scores = encoded.split(',').map((score) => parseInt(score, 10));
  return Object.fromEntries(
    principleIds.map((id) => {
      const score = scores[LEGACY_LINK_PRINCIPLE_IDS.indexOf(id)];
      return [id, score > 0 ? score : null];
    })
  );
}

/**
 * How many principles an audit covered when it was saved. Saved ratings include
 * unrated principles as null, so later additions don't count against old audits.
 */
export function countAuditedPrinciples(ratings: Ratings): number {
  return Object.keys(ratings).length;
}
