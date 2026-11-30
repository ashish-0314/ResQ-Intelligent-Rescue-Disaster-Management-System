const env = require('../config/env');
const { haversineDistanceKm } = require('../utils/geoUtils');

const ROUTE_SAFETY_WARNING =
  'ESTIMATED ROUTE ONLY — NOT A VERIFIED SAFE ROUTE. During active floods, fires, or structural disasters, road conditions may be submerged, blocked, or hazardous. Field teams must verify passability before proceeding.';

/**
 * Fetches driving routes between origin [lng, lat] and destination [lng, lat] via OSRM.
 * Supports alternative routes when returned by OSRM and gracefully falls back to
 * straight-line Haversine estimation when OSRM is unreachable.
 */
async function calculateRoute(originCoords, destinationCoords, { alternatives = true } = {}) {
  const [oLng, oLat] = originCoords;
  const [dLng, dLat] = destinationCoords;
  const straightLineKm = haversineDistanceKm(originCoords, destinationCoords) || 0;

  const url = `${env.osrmBaseUrl}/route/v1/driving/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson&alternatives=${alternatives ? 'true' : 'false'}&steps=false`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
      throw new Error('OSRM returned no route');
    }

    const routes = data.routes.map((route, idx) => ({
      index: idx,
      label: idx === 0 ? 'Primary Estimated Route' : `Alternative Route ${idx}`,
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
      // Convert GeoJSON [lng, lat] coordinates to Leaflet-friendly [lat, lng] as well
      geometryGeoJSON: route.geometry,
      polylineLatLng: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    }));

    return {
      source: 'osrm',
      routeStatus: 'ESTIMATED_UNVERIFIED',
      isVerifiedSafeRoute: false,
      safetyWarning: ROUTE_SAFETY_WARNING,
      straightLineDistanceKm: straightLineKm,
      primaryRoute: routes[0],
      alternatives: routes.slice(1),
      allRoutes: routes,
    };
  } catch (err) {
    // Graceful fallback: linear estimate assuming ~28 km/h average disaster-zone speed
    const estimatedRoadKm = Number((straightLineKm * 1.25).toFixed(2));
    const durationMinutes = Math.max(2, Math.round((estimatedRoadKm / 28) * 60));

    // Create 6 interpolated waypoints for clean map rendering and GPS simulation
    const pointsLatLng = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pointsLatLng.push([
        Number((oLat + (dLat - oLat) * t).toFixed(6)),
        Number((oLng + (dLng - oLng) * t).toFixed(6)),
      ]);
    }

    const fallbackRoute = {
      index: 0,
      label: 'Estimated Direct Corridor (OSRM Fallback)',
      distanceKm: estimatedRoadKm,
      durationMinutes,
      geometryGeoJSON: {
        type: 'LineString',
        coordinates: pointsLatLng.map(([lat, lng]) => [lng, lat]),
      },
      polylineLatLng: pointsLatLng,
    };

    return {
      source: 'haversine-fallback',
      fallbackReason: err.message,
      routeStatus: 'ESTIMATED_UNVERIFIED',
      isVerifiedSafeRoute: false,
      safetyWarning: ROUTE_SAFETY_WARNING,
      straightLineDistanceKm: straightLineKm,
      primaryRoute: fallbackRoute,
      alternatives: [],
      allRoutes: [fallbackRoute],
    };
  }
}

module.exports = { calculateRoute, ROUTE_SAFETY_WARNING };
