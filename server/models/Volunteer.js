const mongoose = require('mongoose');

const volunteerTaskSchema = new mongoose.Schema(
  {
    taskCode: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
    shelterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shelter', default: null },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['assigned', 'accepted', 'completed', 'declined'],
      default: 'assigned',
    },
    assignedAt: { type: Date, default: Date.now },
    acceptedAt: { type: Date },
    completedAt: { type: Date },
    completionNotes: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const volunteerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    volunteerCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    idProofType: {
      type: String,
      trim: true,
      default: 'Government ID',
    },
    idProofLast4: {
      type: String,
      trim: true,
      maxlength: 4,
      default: '0000',
    },
    skills: [{ type: String, trim: true }],
    trainingCertified: {
      type: Boolean,
      default: false,
    },
    experienceYears: {
      type: Number,
      min: 0,
      default: 0,
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'on_task', 'unavailable'],
      default: 'available',
    },
    preferredServiceArea: {
      type: String,
      trim: true,
      default: '',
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
    emergencyContactName: {
      type: String,
      trim: true,
      default: '',
    },
    emergencyContactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    tasks: [volunteerTaskSchema],
    completedTasksCount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { timestamps: true }
);

volunteerSchema.index({ location: '2dsphere' });
volunteerSchema.index({ verificationStatus: 1, availabilityStatus: 1, trainingCertified: 1 });

const Volunteer = mongoose.model('Volunteer', volunteerSchema);
module.exports = { Volunteer };
