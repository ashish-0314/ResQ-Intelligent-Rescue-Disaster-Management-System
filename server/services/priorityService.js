const priorityConfig = require('../config/priorityConfig');

/**
 * Computes an explainable emergency priority recommendation.
 * Never automatically rejects or deprioritizes an incident; authorized admins
 * can override the resulting recommendation at any time.
 */
function calculatePriorityRecommendation(incidentData) {
  const breakdown = {};
  const reasons = [];
  let totalScore = 0;

  // 1. Reported severity baseline
  const severity = incidentData.severity || 'medium';
  const severityPoints = priorityConfig.severityWeights[severity] ?? 15;
  breakdown.severity = severityPoints;
  totalScore += severityPoints;
  reasons.push(`Reported severity '${severity}' contributed +${severityPoints} pts`);

  // 2. Category baseline
  const category = incidentData.category || 'other';
  const categoryPoints = priorityConfig.categoryBaselineBonus[category] ?? 4;
  breakdown.category = categoryPoints;
  totalScore += categoryPoints;
  reasons.push(`Incident category '${category.replace(/_/g, ' ')}' baseline +${categoryPoints} pts`);

  // 3. People trapped
  if (incidentData.peopleTrapped) {
    breakdown.peopleTrapped = priorityConfig.trappedBonus;
    totalScore += priorityConfig.trappedBonus;
    reasons.push(`People reported trapped (+${priorityConfig.trappedBonus} pts)`);
  } else {
    breakdown.peopleTrapped = 0;
  }

  // 4. Immediate threat to life
  if (incidentData.immediateLifeThreat) {
    breakdown.immediateLifeThreat = priorityConfig.immediateLifeThreatBonus;
    totalScore += priorityConfig.immediateLifeThreatBonus;
    reasons.push(`Immediate threat to life flagged (+${priorityConfig.immediateLifeThreatBonus} pts)`);
  } else {
    breakdown.immediateLifeThreat = 0;
  }

  // 5. SOS button indicator
  if (incidentData.isSOS) {
    breakdown.sosFlag = priorityConfig.sosBonus;
    totalScore += priorityConfig.sosBonus;
    reasons.push(`Triggered via urgent One-Tap SOS (+${priorityConfig.sosBonus} pts)`);
  } else {
    breakdown.sosFlag = 0;
  }

  // 6. Affected people count
  const affectedCount = Number(incidentData.affectedCount) || 1;
  const affectedTier = priorityConfig.affectedPeopleTiers.find((t) => affectedCount >= t.min);
  const affectedPoints = affectedTier ? affectedTier.points : 1;
  breakdown.affectedPeople = affectedPoints;
  totalScore += affectedPoints;
  if (affectedTier) {
    reasons.push(`${affectedCount} people affected (${affectedTier.label}, +${affectedPoints} pts)`);
  }

  // 7. Injured people count
  const injuredCount = Number(incidentData.injuredCount) || 0;
  const injuredTier = priorityConfig.injuredPeopleTiers.find((t) => injuredCount >= t.min);
  const injuredPoints = injuredTier ? injuredTier.points : 0;
  breakdown.injuredPeople = injuredPoints;
  totalScore += injuredPoints;
  if (injuredTier) {
    reasons.push(`${injuredCount} injured (${injuredTier.label}, +${injuredPoints} pts)`);
  }

  // 8. Vulnerable individuals
  const vulnerableGroups = Array.isArray(incidentData.vulnerableGroups)
    ? incidentData.vulnerableGroups
    : [];
  const vulnerablePoints = Math.min(
    vulnerableGroups.length * priorityConfig.vulnerableGroupWeightPerGroup,
    priorityConfig.vulnerableGroupMaxBonus
  );
  breakdown.vulnerableGroups = vulnerablePoints;
  totalScore += vulnerablePoints;
  if (vulnerablePoints > 0) {
    reasons.push(
      `Vulnerable groups present (${vulnerableGroups.join(', ')}, +${vulnerablePoints} pts)`
    );
  }

  // 9. Waiting time escalation
  let waitingPoints = 0;
  if (incidentData.createdAt) {
    const waitMs = Math.max(0, Date.now() - new Date(incidentData.createdAt).getTime());
    const intervals = Math.floor(waitMs / (15 * 60 * 1000));
    waitingPoints = Math.min(
      intervals * priorityConfig.waitingTimePointsPer15Min,
      priorityConfig.waitingTimeMaxBonus
    );
  }
  breakdown.waitingTime = waitingPoints;
  totalScore += waitingPoints;
  if (waitingPoints > 0) {
    reasons.push(`Waiting-time escalation (+${waitingPoints} pts)`);
  }

  const finalScore = Math.min(priorityConfig.maxScore, Math.round(totalScore));
  let level = 'low';
  if (finalScore >= priorityConfig.thresholds.critical) {
    level = 'critical';
  } else if (finalScore >= priorityConfig.thresholds.high) {
    level = 'high';
  } else if (finalScore >= priorityConfig.thresholds.medium) {
    level = 'medium';
  }

  return {
    level,
    score: finalScore,
    breakdown,
    reasons,
    calculatedAt: new Date(),
  };
}

module.exports = { calculatePriorityRecommendation };
