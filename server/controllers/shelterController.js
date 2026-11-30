const { Shelter } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildGeoPoint, haversineDistanceKm } = require('../utils/geoUtils');
const { logAudit } = require('../services/auditService');

const listShelters = asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm = 50, verificationStatus, status } = req.query;
  const filter = {};

  if (req.user.role !== 'admin') {
    filter.verificationStatus = 'approved';
  } else if (verificationStatus) {
    filter.verificationStatus = verificationStatus;
  }
  if (status) filter.status = status;

  let shelters;
  if (lat !== undefined && lng !== undefined) {
    const pt = buildGeoPoint(lng, lat);
    if (pt) {
      try {
        shelters = await Shelter.aggregate([
          {
            $geoNear: {
              near: pt,
              distanceField: 'distanceMeters',
              maxDistance: Math.max(1000, Number(radiusKm) * 1000),
              spherical: true,
              query: filter,
            },
          },
          { $limit: 50 },
        ]);
        shelters = shelters.map((s) => ({
          ...s,
          distanceKm: Number(((s.distanceMeters || 0) / 1000).toFixed(2)),
        }));
      } catch {
        const list = await Shelter.find(filter).lean();
        shelters = list.map((s) => ({
          ...s,
          distanceKm: haversineDistanceKm(pt.coordinates, s.location?.coordinates),
        }));
      }
      return res.json({ success: true, data: shelters });
    }
  }

  shelters = await Shelter.find(filter)
    .populate('userId', 'fullName email phone')
    .sort({ createdAt: -1 });

  res.json({ success: true, data: shelters });
});

const getMyShelter = asyncHandler(async (req, res, next) => {
  const shelter = await Shelter.findOne({ userId: req.user._id });
  if (!shelter) return next(new AppError('Relief camp profile not found for this account.', 404));
  res.json({ success: true, data: shelter });
});

const updateShelter = asyncHandler(async (req, res, next) => {
  const shelter =
    req.user.role === 'admin' && req.params.id !== 'me'
      ? await Shelter.findById(req.params.id)
      : await Shelter.findOne({ userId: req.user._id });

  if (!shelter) return next(new AppError('Relief camp not found.', 404));

  const fields = [
    'name',
    'address',
    'contactName',
    'contactPhone',
    'totalCapacity',
    'currentOccupancy',
    'foodStatus',
    'drinkingWaterStatus',
    'medicalFacilitiesAvailable',
    'facilities',
    'status',
  ];

  let capacityChanged = false;
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      shelter[field] = req.body[field];
      if (
        [
          'totalCapacity',
          'currentOccupancy',
          'foodStatus',
          'drinkingWaterStatus',
          'medicalFacilitiesAvailable',
          'status',
        ].includes(field)
      ) {
        capacityChanged = true;
      }
    }
  }

  if (req.body.lat !== undefined && req.body.lng !== undefined) {
    const pt = buildGeoPoint(req.body.lng, req.body.lat);
    if (pt) shelter.location = pt;
  }

  if (req.user.role === 'admin' && req.body.verificationStatus) {
    shelter.verificationStatus = req.body.verificationStatus;
  }

  if (capacityChanged) {
    shelter.lastCapacityUpdatedAt = new Date();
  }

  await shelter.save();

  await logAudit({
    req,
    action: 'SHELTER_UPDATED',
    entityType: 'Shelter',
    entityId: shelter._id,
    description: `Updated shelter ${shelter.name} (occupancy: ${shelter.currentOccupancy}/${shelter.totalCapacity})`,
  });

  res.json({ success: true, message: 'Relief camp details updated.', data: shelter });
});

module.exports = { listShelters, getMyShelter, updateShelter };
