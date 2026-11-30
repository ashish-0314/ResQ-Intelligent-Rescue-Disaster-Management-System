const { Hospital } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildGeoPoint, haversineDistanceKm } = require('../utils/geoUtils');
const { logAudit } = require('../services/auditService');

const listHospitals = asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm = 50, verificationStatus, acceptingPatients } = req.query;
  const filter = {};

  if (req.user.role !== 'admin') {
    filter.verificationStatus = 'approved';
  } else if (verificationStatus) {
    filter.verificationStatus = verificationStatus;
  }
  if (acceptingPatients !== undefined) {
    filter.acceptingPatients = acceptingPatients === 'true';
  }

  let hospitals;
  if (lat !== undefined && lng !== undefined) {
    const pt = buildGeoPoint(lng, lat);
    if (pt) {
      try {
        hospitals = await Hospital.aggregate([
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
        hospitals = hospitals.map((h) => ({
          ...h,
          distanceKm: Number(((h.distanceMeters || 0) / 1000).toFixed(2)),
        }));
      } catch {
        const list = await Hospital.find(filter).lean();
        hospitals = list.map((h) => ({
          ...h,
          distanceKm: haversineDistanceKm(pt.coordinates, h.location?.coordinates),
        }));
      }
      return res.json({ success: true, data: hospitals });
    }
  }

  hospitals = await Hospital.find(filter)
    .populate('userId', 'fullName email phone')
    .sort({ availableBeds: -1 });

  res.json({ success: true, data: hospitals });
});

const getMyHospital = asyncHandler(async (req, res, next) => {
  const hospital = await Hospital.findOne({ userId: req.user._id });
  if (!hospital) return next(new AppError('Hospital profile not found for this account.', 404));
  res.json({ success: true, data: hospital });
});

const updateHospital = asyncHandler(async (req, res, next) => {
  const hospital =
    req.user.role === 'admin' && req.params.id !== 'me'
      ? await Hospital.findById(req.params.id)
      : await Hospital.findOne({ userId: req.user._id });

  if (!hospital) return next(new AppError('Hospital not found.', 404));

  const fields = [
    'name',
    'address',
    'contactPhone',
    'emergencyPhone',
    'totalBeds',
    'availableBeds',
    'icuBedsAvailable',
    'emergencyCapacity',
    'ambulancesTotal',
    'ambulancesAvailable',
    'facilities',
    'acceptingPatients',
  ];

  let capacityChanged = false;
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      hospital[field] = req.body[field];
      if (
        [
          'totalBeds',
          'availableBeds',
          'icuBedsAvailable',
          'emergencyCapacity',
          'ambulancesAvailable',
          'acceptingPatients',
        ].includes(field)
      ) {
        capacityChanged = true;
      }
    }
  }

  if (req.body.lat !== undefined && req.body.lng !== undefined) {
    const pt = buildGeoPoint(req.body.lng, req.body.lat);
    if (pt) hospital.location = pt;
  }

  if (req.user.role === 'admin' && req.body.verificationStatus) {
    hospital.verificationStatus = req.body.verificationStatus;
  }

  if (capacityChanged) {
    hospital.lastCapacityUpdatedAt = new Date();
  }

  await hospital.save();

  await logAudit({
    req,
    action: 'HOSPITAL_UPDATED',
    entityType: 'Hospital',
    entityId: hospital._id,
    description: `Updated hospital ${hospital.name} (beds: ${hospital.availableBeds}/${hospital.totalBeds}, ambulances: ${hospital.ambulancesAvailable})`,
  });

  res.json({ success: true, message: 'Hospital details updated.', data: hospital });
});

module.exports = { listHospitals, getMyHospital, updateHospital };
