const mongoose = require('mongoose');

const highRiskZoneSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hazard zone name is required'],
      trim: true,
    },
    disasterType: {
      type: String,
      enum: ['flood', 'earthquake', 'fire', 'landslide', 'cyclone', 'industrial', 'other'],
      default: 'flood',
    },
    riskLevel: {
      type: String,
      enum: ['critical', 'high', 'moderate'],
      default: 'high',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    center: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
      },
    },
    radiusMeters: {
      type: Number,
      min: 50,
      max: 50000,
      default: 1200,
    },
    advisoryMessage: {
      type: String,
      trim: true,
      default: 'Avoid low-lying roads and follow official evacuation advisories.',
    },
    active: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

highRiskZoneSchema.index({ center: '2dsphere' });
highRiskZoneSchema.index({ active: 1, riskLevel: 1 });

const HighRiskZone = mongoose.model('HighRiskZone', highRiskZoneSchema);
module.exports = { HighRiskZone };
