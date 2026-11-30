const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    hospitalCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Hospital name is required'],
      trim: true,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Medical registration number is required'],
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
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
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    emergencyPhone: {
      type: String,
      trim: true,
      default: '',
    },
    totalBeds: {
      type: Number,
      min: 0,
      default: 50,
    },
    availableBeds: {
      type: Number,
      min: 0,
      default: 20,
    },
    icuBedsAvailable: {
      type: Number,
      min: 0,
      default: 5,
    },
    emergencyCapacity: {
      type: Number,
      min: 0,
      default: 15,
    },
    ambulancesTotal: {
      type: Number,
      min: 0,
      default: 4,
    },
    ambulancesAvailable: {
      type: Number,
      min: 0,
      default: 3,
    },
    facilities: [{ type: String, trim: true }],
    acceptingPatients: {
      type: Boolean,
      default: true,
    },
    lastCapacityUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

hospitalSchema.index({ location: '2dsphere' });
hospitalSchema.index({ verificationStatus: 1, acceptingPatients: 1 });

const Hospital = mongoose.model('Hospital', hospitalSchema);
module.exports = { Hospital };
