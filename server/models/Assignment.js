const mongoose = require('mongoose');

const ASSIGNMENT_STATUSES = [
  'assigned',
  'accepted',
  'en_route',
  'arrived',
  'rescue_in_progress',
  'completed',
  'rejected',
  'reassigned',
  'cancelled',
];

const assignmentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RescueTeam',
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ASSIGNMENT_STATUSES,
      default: 'assigned',
      index: true,
    },
    recommendationSnapshot: {
      score: { type: Number },
      distanceKm: { type: Number },
      estimatedMinutes: { type: Number },
      specializationMatch: { type: String },
      reasons: [{ type: String }],
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    acceptedAt: { type: Date },
    enRouteAt: { type: Date },
    arrivedAt: { type: Date },
    rescueStartedAt: { type: Date },
    completedAt: { type: Date },
    missionNotes: [
      {
        note: { type: String, required: true, trim: true },
        authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        authorName: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    completionReport: {
      rescuedCount: { type: Number, min: 0 },
      injuredAssisted: { type: Number, min: 0 },
      summary: { type: String, trim: true },
      followUpRequired: { type: Boolean, default: false },
      submittedAt: { type: Date },
    },
  },
  { timestamps: true }
);

assignmentSchema.index({ incidentId: 1, status: 1 });
assignmentSchema.index({ teamId: 1, status: 1, createdAt: -1 });

const Assignment = mongoose.model('Assignment', assignmentSchema);
module.exports = { Assignment, ASSIGNMENT_STATUSES };
