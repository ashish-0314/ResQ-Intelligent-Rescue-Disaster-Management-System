/**
 * Geospatial utilities using WGS84 coordinates.
 * GeoJSON Point stores coordinates as [longitude, latitude].
 */

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates great-circle distance between two [lng, lat] points in kilometers.
 */
function haversineDistanceKm(coordsA, coordsB) {
  if (!Array.isArray(coordsA) || !Array.isArray(coordsB)) return null;
  const [lng1, lat1] = coordsA;
  const [lng2, lat2] = coordsB;
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }

  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function isValidCoordinates(lng, lat) {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    !Number.isNaN(lng) &&
    !Number.isNaN(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

function buildGeoPoint(lng, lat) {
  const numLng = Number(lng);
  const numLat = Number(lat);
  if (!isValidCoordinates(numLng, numLat)) {
    return null;
  }
  return {
    type: 'Point',
    coordinates: [numLng, numLat],
  };
}

module.exports = {
  haversineDistanceKm,
  isValidCoordinates,
  buildGeoPoint,
};
