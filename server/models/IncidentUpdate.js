const mongoose = require('mongoose');

const incidentUpdateSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    previousStatus: {
      type: String,
      default: '',
    },
    newStatus: {
      type: String,
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedByRole: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    locationSnapshot: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
      },
    },
    isPublicToCitizen: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

incidentUpdateSchema.index({ incidentId: 1, createdAt: 1 });

const IncidentUpdate = mongoose.model('IncidentUpdate', incidentUpdateSchema);
module.exports = { IncidentUpdate };
