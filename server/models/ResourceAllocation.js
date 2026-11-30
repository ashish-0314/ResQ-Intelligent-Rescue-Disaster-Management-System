const mongoose = require('mongoose');

const resourceAllocationSchema = new mongoose.Schema(
  {
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['mission_allocation', 'camp_transfer', 'distribution', 'restock'],
      required: true,
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true,
    },
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },
    sourceShelterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shelter',
      default: null,
    },
    targetShelterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shelter',
      default: null,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['allocated', 'in_transit', 'distributed', 'returned', 'completed'],
      default: 'allocated',
    },
    allocatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

resourceAllocationSchema.index({ resourceId: 1, createdAt: -1 });
resourceAllocationSchema.index({ sourceShelterId: 1, targetShelterId: 1 });

const ResourceAllocation = mongoose.model('ResourceAllocation', resourceAllocationSchema);
module.exports = { ResourceAllocation };
