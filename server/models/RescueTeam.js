const mongoose = require('mongoose');

const TEAM_SPECIALIZATIONS = [
  'flood_rescue',
  'fire_rescue',
  'medical_rescue',
  'search_and_rescue',
  'disaster_recovery',
];

const TEAM_AVAILABILITY_STATUSES = [
  'available',
  'busy',
  'on_mission',
  'offline',
  'maintenance',
];

const rescueTeamSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    teamCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Rescue team name is required'],
      trim: true,
    },
    leaderName: {
      type: String,
      required: [true, 'Team leader name is required'],
      trim: true,
    },
    leaderPhone: {
      type: String,
      required: [true, 'Team leader contact phone is required'],
      trim: true,
    },
    specialization: {
      type: String,
      enum: TEAM_SPECIALIZATIONS,
      required: true,
      default: 'flood_rescue',
    },
    secondarySpecializations: [
      {
        type: String,
        enum: TEAM_SPECIALIZATIONS,
      },
    ],
    capacity: {
      type: Number,
      min: 1,
      default: 15,
    },
    availabilityStatus: {
      type: String,
      enum: TEAM_AVAILABILITY_STATUSES,
      default: 'available',
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    vehicleDetails: {
      vehicleType: { type: String, default: 'Rescue Boat & 4x4 Truck' },
      registrationNumber: { type: String, default: '' },
      passengerCapacity: { type: Number, default: 12 },
      operational: { type: Boolean, default: true },
    },
    equipment: [
      {
        name: { type: String, required: true, trim: true },
        quantity: { type: Number, min: 0, default: 1 },
        status: {
          type: String,
          enum: ['ready', 'in_use', 'maintenance'],
          default: 'ready',
        },
      },
    ],
    baseAddress: {
      type: String,
      trim: true,
      default: '',
    },
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [76.2673, 9.9312],
      },
    },
    lastLocationUpdate: {
      type: Date,
      default: Date.now,
    },
    activeIncidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
    },
    completedMissionsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    averageResponseMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

rescueTeamSchema.index({ currentLocation: '2dsphere' });
rescueTeamSchema.index({ availabilityStatus: 1, verificationStatus: 1, specialization: 1 });

const RescueTeam = mongoose.model('RescueTeam', rescueTeamSchema);

module.exports = {
  RescueTeam,
  TEAM_SPECIALIZATIONS,
  TEAM_AVAILABILITY_STATUSES,
};
