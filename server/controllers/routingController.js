const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidCoordinates } = require('../utils/geoUtils');
const { calculateRoute } = require('../services/routingService');

const getRoute = asyncHandler(async (req, res, next) => {
  const originLat = Number(req.query.originLat);
  const originLng = Number(req.query.originLng);
  const destLat = Number(req.query.destLat);
  const destLng = Number(req.query.destLng);
  const alternatives = req.query.alternatives !== 'false';

  if (
    !isValidCoordinates(originLng, originLat) ||
    !isValidCoordinates(destLng, destLat)
  ) {
    return next(
      new AppError('Valid originLat, originLng, destLat, and destLng query parameters are required.', 400)
    );
  }

  const routeData = await calculateRoute([originLng, originLat], [destLng, destLat], {
    alternatives,
  });

  res.json({ success: true, data: routeData });
});

module.exports = { getRoute };
