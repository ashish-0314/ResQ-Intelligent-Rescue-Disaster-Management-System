const crypto = require('crypto');
const { User, RescueTeam, Volunteer, Hospital, Shelter } = require('../models');
const { signToken } = require('../middleware/auth');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateCode } = require('../utils/idGenerator');
const { buildGeoPoint } = require('../utils/geoUtils');
const { logAudit } = require('../services/auditService');
const { notifyRoles } = require('../services/notificationService');

async function getRoleProfile(user) {
  if (user.role === 'rescue_team') {
    return RescueTeam.findOne({ userId: user._id });
  }
  if (user.role === 'volunteer') {
    return Volunteer.findOne({ userId: user._id });
  }
  if (user.role === 'hospital_admin') {
    return Hospital.findOne({ userId: user._id });
  }
  if (user.role === 'relief_camp_admin') {
    return Shelter.findOne({ userId: user._id });
  }
  return null;
}

const register = asyncHandler(async (req, res, next) => {
  const {
    fullName,
    email,
    password,
    phone,
    role = 'citizen',
    address = '',
    location,
    profileDetails = {},
  } = req.body;

  if (role === 'admin') {
    return next(new AppError('Administrator accounts cannot be self-registered.', 403));
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  const passwordHash = await User.hashPassword(password);
  const verificationStatus = role === 'citizen' ? 'approved' : 'pending';

  const geoPoint =
    location && location.lng !== undefined && location.lat !== undefined
      ? buildGeoPoint(location.lng, location.lat)
      : buildGeoPoint(76.2673, 9.9312);

  const user = await User.create({
    fullName,
    email: email.toLowerCase(),
    passwordHash,
    phone,
    role,
    verificationStatus,
    address,
    location: geoPoint,
  });

  // Auto-provision role-specific operational profile
  let roleProfile = null;
  if (role === 'rescue_team') {
    roleProfile = await RescueTeam.create({
      userId: user._id,
      teamCode: generateCode('TEAM'),
      name: profileDetails.teamName || `${fullName} Rescue Unit`,
      leaderName: profileDetails.leaderName || fullName,
      leaderPhone: profileDetails.leaderPhone || phone,
      specialization: profileDetails.specialization || 'flood_rescue',
      capacity: Number(profileDetails.capacity) || 12,
      verificationStatus: 'pending',
      baseAddress: address || 'District Response Depot',
      currentLocation: geoPoint,
      vehicleDetails: {
        vehicleType: profileDetails.vehicleType || 'Rescue Utility Vehicle',
        registrationNumber: profileDetails.registrationNumber || 'PENDING-REG',
        passengerCapacity: Number(profileDetails.passengerCapacity) || 10,
        operational: true,
      },
    });
  } else if (role === 'volunteer') {
    roleProfile = await Volunteer.create({
      userId: user._id,
      volunteerCode: generateCode('VOL'),
      verificationStatus: 'pending',
      idProofType: profileDetails.idProofType || 'Government ID',
      idProofLast4: (profileDetails.idProofLast4 || '0000').slice(-4),
      skills: Array.isArray(profileDetails.skills) ? profileDetails.skills : ['First Aid', 'Relief Support'],
      trainingCertified: Boolean(profileDetails.trainingCertified),
      experienceYears: Number(profileDetails.experienceYears) || 0,
      preferredServiceArea: profileDetails.preferredServiceArea || address || 'City Center',
      location: geoPoint,
      emergencyContactName: profileDetails.emergencyContactName || '',
      emergencyContactPhone: profileDetails.emergencyContactPhone || '',
    });
  } else if (role === 'hospital_admin') {
    roleProfile = await Hospital.create({
      userId: user._id,
      hospitalCode: generateCode('HOSP'),
      name: profileDetails.hospitalName || `${fullName} Medical Center`,
      registrationNumber: profileDetails.registrationNumber || `MED-${Date.now().toString().slice(-6)}`,
      verificationStatus: 'pending',
      address: profileDetails.address || address || 'Hospital Road',
      location: geoPoint,
      contactPhone: phone,
      emergencyPhone: profileDetails.emergencyPhone || phone,
      totalBeds: Number(profileDetails.totalBeds) || 50,
      availableBeds: Number(profileDetails.availableBeds) || 20,
      icuBedsAvailable: Number(profileDetails.icuBedsAvailable) || 5,
      emergencyCapacity: Number(profileDetails.emergencyCapacity) || 15,
      ambulancesTotal: Number(profileDetails.ambulancesTotal) || 3,
      ambulancesAvailable: Number(profileDetails.ambulancesAvailable) || 2,
      facilities: Array.isArray(profileDetails.facilities)
        ? profileDetails.facilities
        : ['Emergency Ward', 'Trauma Care'],
    });
  } else if (role === 'relief_camp_admin') {
    roleProfile = await Shelter.create({
      userId: user._id,
      campCode: generateCode('CAMP'),
      name: profileDetails.campName || `${fullName} Relief Camp`,
      verificationStatus: 'pending',
      address: profileDetails.address || address || 'Community Relief Center',
      location: geoPoint,
      contactName: fullName,
      contactPhone: phone,
      totalCapacity: Number(profileDetails.totalCapacity) || 150,
      currentOccupancy: Number(profileDetails.currentOccupancy) || 0,
      medicalFacilitiesAvailable: Boolean(profileDetails.medicalFacilitiesAvailable),
    });
  }

  if (verificationStatus === 'pending') {
    await notifyRoles({
      roles: ['admin'],
      type: 'account_status',
      severity: 'info',
      title: `New ${role.replace(/_/g, ' ')} registration pending approval`,
      message: `${fullName} (${email}) registered as ${role.replace(/_/g, ' ')} and awaits verification.`,
      relatedEntityType: 'User',
      relatedEntityId: user._id,
    });
  }

  await logAudit({
    req,
    actor: user,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    description: `User registered with role '${role}' (status: ${verificationStatus})`,
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message:
      verificationStatus === 'approved'
        ? 'Registration successful.'
        : 'Registration submitted. Your account awaits administrator verification for operational actions.',
    token,
    user: user.toSafeObject(),
    profile: roleProfile,
  });
});

const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    return next(new AppError('Invalid email or password.', 401));
  }
  if (!user.isActive) {
    return next(new AppError('Your account has been deactivated. Contact an administrator.', 403));
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return next(new AppError('Invalid email or password.', 401));
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const profile = await getRoleProfile(user);
  const token = signToken(user);

  await logAudit({
    req,
    actor: user,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    description: `User logged in (${user.role})`,
  });

  res.json({
    success: true,
    message: 'Login successful.',
    token,
    user: user.toSafeObject(),
    profile,
  });
});

const getMe = asyncHandler(async (req, res) => {
  const profile = await getRoleProfile(req.user);
  res.json({
    success: true,
    user: req.user.toSafeObject(),
    profile,
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, address, location, notificationPreferences } = req.body;
  const updates = {};
  if (fullName !== undefined) updates.fullName = fullName.trim();
  if (phone !== undefined) updates.phone = phone.trim();
  if (address !== undefined) updates.address = address.trim();
  if (notificationPreferences !== undefined) {
    updates.notificationPreferences = {
      ...req.user.notificationPreferences,
      ...notificationPreferences,
    };
  }
  if (location && location.lng !== undefined && location.lat !== undefined) {
    const pt = buildGeoPoint(location.lng, location.lat);
    if (pt) updates.location = pt;
  }

  const updated = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  await logAudit({
    req,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: updated._id,
    description: 'User updated profile details',
  });

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    user: updated.toSafeObject(),
  });
});

const changePassword = asyncHandler(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    return next(new AppError('Current password is incorrect.', 400));
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();

  await logAudit({
    req,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user._id,
    description: 'User changed account password',
  });

  res.json({
    success: true,
    message: 'Password changed successfully.',
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  // Always return generic response to prevent account enumeration
  let demoResetToken = null;
  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 min
    await user.save({ validateBeforeSave: false });

    // In non-production prototype mode (no SMTP configured), return token for verification
    if (process.env.NODE_ENV !== 'production') {
      demoResetToken = rawToken;
    }

    await logAudit({
      req,
      actor: user,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user._id,
      description: 'Password reset token generated',
    });
  }

  res.json({
    success: true,
    message:
      'If an account exists for that email, password reset instructions have been issued.',
    ...(demoResetToken
      ? {
          demoResetToken,
          prototypeNote:
            'SMTP email delivery is optional in this academic prototype; use demoResetToken to complete password reset.',
        }
      : {}),
  });
});

const resetPassword = asyncHandler(async (req, res, next) => {
  const { token, newPassword } = req.body;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpires');

  if (!user) {
    return next(new AppError('Reset token is invalid or has expired.', 400));
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  await logAudit({
    req,
    actor: user,
    action: 'PASSWORD_RESET_COMPLETED',
    entityType: 'User',
    entityId: user._id,
    description: 'Password reset completed via token',
  });

  res.json({
    success: true,
    message: 'Password has been reset successfully. You may now log in.',
  });
});

const logout = asyncHandler(async (req, res) => {
  await logAudit({
    req,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
    description: 'User logged out',
  });
  res.json({ success: true, message: 'Logged out successfully.' });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  logout,
};
