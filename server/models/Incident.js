const mongoose = require('mongoose');

const INCIDENT_CATEGORIES = [
  'flood',
  'earthquake',
  'fire',
  'road_accident',
  'medical',
  'building_collapse',
  'missing_person',
  'other',
];

const INCIDENT_STATUSES = [
  'submitted',
  'under_verification',
  'verified',
  'awaiting_assignment',
  'team_assigned',
  'team_en_route',
  'team_arrived',
  'rescue_in_progress',
  'resolved',
  'rejected',
  'cancelled',
];

const SEVERITY_LEVELS = ['critical', 'high', 'medium', 'low'];

const VULNERABLE_GROUPS = [
  'children',
  'elderly',
  'pregnant',
  'disabled',
  'chronically_ill',
];

const incidentSchema = new mongoose.Schema(
  {
    emergencyId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    isSOS: {
      type: Boolean,
      default: false,
    },
    category: {
      type: String,
      enum: INCIDENT_CATEGORIES,
      required: true,
      default: 'flood',
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      maxlength: 180,
    },
    description: {
      type: String,
      required: [true, 'Emergency description is required'],
      trim: true,
      maxlength: 3000,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator: (val) =>
            Array.isArray(val) &&
            val.length === 2 &&
            val[0] >= -180 &&
            val[0] <= 180 &&
            val[1] >= -90 &&
            val[1] <= 90,
          message: 'Location coordinates must be valid [longitude, latitude]',
        },
      },
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    images: [
      {
        url: { type: String, required: true },
        filename: { type: String },
        mimeType: { type: String },
        size: { type: Number },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    affectedCount: {
      type: Number,
      min: 1,
      default: 1,
    },
    injuredCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    peopleTrapped: {
      type: Boolean,
      default: false,
    },
    immediateLifeThreat: {
      type: Boolean,
      default: false,
    },
    vulnerableGroups: [
      {
        type: String,
        enum: VULNERABLE_GROUPS,
      },
    ],
    contactName: {
      type: String,
      trim: true,
      required: true,
    },
    contactPhone: {
      type: String,
      trim: true,
      required: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'submitted',
      index: true,
    },
    severity: {
      type: String,
      enum: SEVERITY_LEVELS,
      default: 'high',
    },
    priorityRecommendation: {
      level: { type: String, enum: SEVERITY_LEVELS, default: 'medium' },
      score: { type: Number, min: 0, max: 100, default: 0 },
      breakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
      reasons: [{ type: String }],
      calculatedAt: { type: Date, default: Date.now },
    },
    priorityOverride: {
      level: { type: String, enum: SEVERITY_LEVELS },
      reason: { type: String, trim: true },
      overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      overriddenAt: { type: Date },
    },
    aiAnalysis: {
      suggestedCategory: { type: String },
      suggestedSeverity: { type: String },
      summary: { type: String },
      extractedInfo: { type: mongoose.Schema.Types.Mixed },
      confidence: { type: Number },
      source: { type: String, enum: ['gemini-ai', 'rule-based-fallback'] },
      advisoryNotice: {
        type: String,
        default: 'Advisory AI suggestion only. Must be reviewed by an authorized coordinator.',
      },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      reviewedAt: { type: Date },
      analyzedAt: { type: Date },
    },
    assignedTeamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RescueTeam',
      default: null,
    },
    activeAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

incidentSchema.index({ location: '2dsphere' });
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ category: 1, createdAt: -1 });

incidentSchema.virtual('effectivePriority').get(function () {
  if (this.priorityOverride && this.priorityOverride.level) {
    return this.priorityOverride.level;
  }
  return this.priorityRecommendation?.level || this.severity;
});

incidentSchema.set('toJSON', { virtuals: true });
incidentSchema.set('toObject', { virtuals: true });

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = {
  Incident,
  INCIDENT_CATEGORIES,
  INCIDENT_STATUSES,
  SEVERITY_LEVELS,
  VULNERABLE_GROUPS,
};
