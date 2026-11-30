/**
 * Configurable Emergency Priority Recommendation Scoring Rules
 *
 * Assumptions & Design Notes:
 * 1. Scores are bounded to [0, 100] and mapped to four actionable priority tiers:
 *    Critical (>= 75), High (50–74), Medium (25–49), Low (< 25).
 * 2. Every factor contributes a transparent weight with human-readable reasons so
 *    command-center operators can audit the score before taking action.
 * 3. The algorithm NEVER automatically rejects or deprioritizes an emergency.
 *    Authorized administrators may override any recommended level with a reason.
 */

const priorityConfig = {
  maxScore: 100,
  thresholds: {
    critical: 75,
    high: 50,
    medium: 25,
    low: 0,
  },
  severityWeights: {
    critical: 35,
    high: 25,
    medium: 15,
    low: 6,
  },
  categoryBaselineBonus: {
    flood: 8,
    earthquake: 10,
    fire: 10,
    building_collapse: 12,
    medical: 9,
    road_accident: 7,
    missing_person: 6,
    other: 4,
  },
  trappedBonus: 20,
  immediateLifeThreatBonus: 18,
  sosBonus: 6,
  affectedPeopleTiers: [
    { min: 20, points: 15, label: '20+ affected individuals' },
    { min: 10, points: 12, label: '10–19 affected individuals' },
    { min: 5, points: 8, label: '5–9 affected individuals' },
    { min: 2, points: 4, label: '2–4 affected individuals' },
    { min: 1, points: 1, label: '1 affected individual' },
  ],
  injuredPeopleTiers: [
    { min: 10, points: 18, label: '10+ injured persons' },
    { min: 4, points: 14, label: '4–9 injured persons' },
    { min: 1, points: 9, label: '1–3 injured persons' },
  ],
  vulnerableGroupWeightPerGroup: 4,
  vulnerableGroupMaxBonus: 12,
  waitingTimePointsPer15Min: 2,
  waitingTimeMaxBonus: 10,
};

module.exports = priorityConfig;
