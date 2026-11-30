const mongoose = require('mongoose');

const teamMemberSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RescueTeam',
      required: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Member full name is required'],
      trim: true,
    },
    role: {
      type: String,
      required: [true, 'Member role is required'],
      trim: true,
      default: 'Rescue Specialist',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    certification: {
      type: String,
      trim: true,
      default: 'Basic Rescue Certified',
    },
    bloodGroup: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'standby', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

teamMemberSchema.index({ teamId: 1, status: 1 });

const TeamMember = mongoose.model('TeamMember', teamMemberSchema);
module.exports = { TeamMember };
