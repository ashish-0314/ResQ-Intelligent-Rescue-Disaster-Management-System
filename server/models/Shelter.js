const mongoose = require('mongoose');

const shelterSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    campCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Relief camp name is required'],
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
    contactName: {
      type: String,
      trim: true,
      default: '',
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    totalCapacity: {
      type: Number,
      min: 1,
      default: 150,
    },
    currentOccupancy: {
      type: Number,
      min: 0,
      default: 0,
    },
    foodStatus: {
      type: String,
      enum: ['sufficient', 'limited', 'critical'],
      default: 'sufficient',
    },
    drinkingWaterStatus: {
      type: String,
      enum: ['sufficient', 'limited', 'critical'],
      default: 'sufficient',
    },
    medicalFacilitiesAvailable: {
      type: Boolean,
      default: true,
    },
    facilities: [{ type: String, trim: true }],
    status: {
      type: String,
      enum: ['open', 'full', 'closed'],
      default: 'open',
    },
    lastCapacityUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

shelterSchema.index({ location: '2dsphere' });
shelterSchema.index({ verificationStatus: 1, status: 1 });

shelterSchema.pre('save', function (next) {
  if (this.status !== 'closed') {
    this.status = this.currentOccupancy >= this.totalCapacity ? 'full' : 'open';
  }
  next();
});

const Shelter = mongoose.model('Shelter', shelterSchema);
module.exports = { Shelter };
