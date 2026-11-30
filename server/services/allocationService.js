const { RescueTeam } = require('../models');
const { haversineDistanceKm } = require('../utils/geoUtils');
const { calculateRoute } = require('./routingService');

/**
 * Maps emergency categories to primary and secondary rescue team specializations.
 */
const CATEGORY_SPECIALIZATION_MAP = {
  flood: { primary: 'flood_rescue', secondary: ['search_and_rescue', 'disaster_recovery'] },
  earthquake: { primary: 'search_and_rescue', secondary: ['medical_rescue', 'disaster_recovery'] },
  fire: { primary: 'fire_rescue', secondary: ['medical_rescue', 'search_and_rescue'] },
  road_accident: { primary: 'medical_rescue', secondary: ['fire_rescue', 'search_and_rescue'] },
  medical: { primary: 'medical_rescue', secondary: ['disaster_recovery'] },
  building_collapse: { primary: 'search_and_rescue', secondary: ['fire_rescue', 'medical_rescue'] },
  missing_person: { primary: 'search_and_rescue', secondary: ['flood_rescue', 'disaster_recovery'] },
  other: { primary: 'disaster_recovery', secondary: ['search_and_rescue', 'medical_rescue'] },
};

/**
 * Intelligent Rescue Team Allocation Engine
 * Uses MongoDB geospatial $geoNear query to find approved nearby rescue teams,
 * ranks them across distance, availability, specialization, capacity, equipment,
 * and incident priority, and optionally enriches top candidates with OSRM ETA.
 */
async function recommendRescueTeams(incident, { includeUnavailable = false, maxDistanceMeters = 100000 } = {}) {
  const coords = incident.location?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) {
    return [];
  }

  const matchQuery = { verificationStatus: 'approved' };
  if (!includeUnavailable) {
    matchQuery.availabilityStatus = 'available';
  }

  let nearbyTeams = [];
  try {
    nearbyTeams = await RescueTeam.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: coords },
          distanceField: 'distanceMeters',
          maxDistance: maxDistanceMeters,
          spherical: true,
          query: matchQuery,
        },
      },
      { $limit: 20 },
    ]);
  } catch {
    // Fallback if geospatial index is not ready yet
    const teams = await RescueTeam.find(matchQuery).lean();
    nearbyTeams = teams.map((t) => ({
      ...t,
      distanceMeters: (haversineDistanceKm(coords, t.currentLocation?.coordinates) || 50) * 1000,
    }));
  }

  const specPref = CATEGORY_SPECIALIZATION_MAP[incident.category] || CATEGORY_SPECIALIZATION_MAP.other;
  const effectivePriority =
    incident.priorityOverride?.level ||
    incident.priorityRecommendation?.level ||
    incident.severity ||
    'medium';

  const scored = nearbyTeams.map((team) => {
    const distanceKm = Number(((team.distanceMeters || 0) / 1000).toFixed(2));
    const reasons = [];
    let score = 0;

    // 1. Proximity score (0–35 pts, weighted higher for critical incidents)
    const proximityWeight = effectivePriority === 'critical' ? 40 : 35;
    const proximityScore = Math.max(0, Math.round(proximityWeight * Math.exp(-distanceKm / 12)));
    score += proximityScore;
    reasons.push(`Distance ${distanceKm} km (+${proximityScore} pts)`);

    // 2. Specialization match (0–30 pts)
    let specializationMatch = 'general';
    let specScore = 8;
    if (team.specialization === specPref.primary) {
      specializationMatch = 'exact';
      specScore = 30;
      reasons.push(`Exact specialization match: ${team.specialization.replace(/_/g, ' ')} (+30 pts)`);
    } else if (
      specPref.secondary.includes(team.specialization) ||
      (team.secondarySpecializations || []).includes(specPref.primary)
    ) {
      specializationMatch = 'secondary';
      specScore = 18;
      reasons.push(`Secondary specialization compatibility (+18 pts)`);
    } else {
      reasons.push(`General rescue unit capability (+8 pts)`);
    }
    score += specScore;

    // 3. Availability (0–15 pts)
    let availScore = 0;
    if (team.availabilityStatus === 'available') {
      availScore = 15;
      reasons.push('Immediately available (+15 pts)');
    } else {
      reasons.push(`Currently '${team.availabilityStatus}' (0 pts — requires authorized reassignment)`);
    }
    score += availScore;

    // 4. Capacity fit (0–10 pts)
    const affected = Number(incident.affectedCount) || 1;
    const teamCapacity = Number(team.capacity) || 10;
    let capacityScore = 5;
    if (teamCapacity >= affected) {
      capacityScore = 10;
      reasons.push(`Capacity (${teamCapacity}) covers ${affected} affected (+10 pts)`);
    } else {
      reasons.push(`Partial capacity (${teamCapacity} vs ${affected} affected, +5 pts)`);
    }
    score += capacityScore;

    // 5. Vehicle & Equipment readiness (0–10 pts)
    const readyEquipment = (team.equipment || []).filter((e) => e.status === 'ready' && e.quantity > 0).length;
    const vehicleOperational = team.vehicleDetails?.operational !== false;
    let readinessScore = 0;
    if (vehicleOperational) readinessScore += 5;
    if (readyEquipment >= 2) readinessScore += 5;
    else if (readyEquipment === 1) readinessScore += 3;
    score += readinessScore;
    reasons.push(
      `Vehicle ${vehicleOperational ? 'operational' : 'unavailable'}, ${readyEquipment} ready equipment sets (+${readinessScore} pts)`
    );

    return {
      team,
      score: Math.min(100, score),
      distanceKm,
      estimatedMinutes: Math.max(3, Math.round((distanceKm * 1.25 / 30) * 60)),
      routeSource: 'haversine-estimate',
      specializationMatch,
      availabilityStatus: team.availabilityStatus,
      reasons,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Enrich top 3 recommendations with OSRM travel time if reachable (best effort, bounded latency)
  const topN = Math.min(3, scored.length);
  await Promise.all(
    scored.slice(0, topN).map(async (item) => {
      const teamCoords = item.team.currentLocation?.coordinates;
      if (Array.isArray(teamCoords) && teamCoords.length === 2) {
        const routeData = await calculateRoute(teamCoords, coords, { alternatives: false });
        if (routeData?.primaryRoute) {
          item.estimatedMinutes = routeData.primaryRoute.durationMinutes;
          item.roadDistanceKm = routeData.primaryRoute.distanceKm;
          item.routeSource = routeData.source;
          item.routeSafetyWarning = routeData.safetyWarning;
        }
      }
    })
  );

  return scored;
}

module.exports = { recommendRescueTeams, CATEGORY_SPECIALIZATION_MAP };
