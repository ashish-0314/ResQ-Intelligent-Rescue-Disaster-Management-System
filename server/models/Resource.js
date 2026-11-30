const mongoose = require('mongoose');

const RESOURCE_CATEGORIES = [
  'food_packets',
  'drinking_water',
  'medicines',
  'first_aid_kits',
  'rescue_boats',
  'ambulances',
  'tents',
  'blankets',
  'rescue_equipment',
];

const resourceSchema = new mongoose.Schema(
  {
    resourceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Resource name is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: RESOURCE_CATEGORIES,
      required: true,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      default: 'units',
    },
    totalQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    availableQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    allocatedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    reorderThreshold: {
      type: Number,
      default: 15,
      min: 0,
    },
    status: {
      type: String,
      enum: ['in_stock', 'low_stock', 'out_of_stock'],
      default: 'in_stock',
    },
    managedByShelterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shelter',
      default: null,
      index: true,
    },
    storageLocationName: {
      type: String,
      trim: true,
      default: 'Central Relief Depot',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [76.2673, 9.9312],
      },
    },
    lastRestockedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

resourceSchema.index({ category: 1, status: 1 });
resourceSchema.index({ location: '2dsphere' });

resourceSchema.pre('save', function (next) {
  if (this.availableQuantity <= 0) {
    this.status = 'out_of_stock';
  } else if (this.availableQuantity <= this.reorderThreshold) {
    this.status = 'low_stock';
  } else {
    this.status = 'in_stock';
  }
  next();
});

const Resource = mongoose.model('Resource', resourceSchema);
module.exports = { Resource, RESOURCE_CATEGORIES };
