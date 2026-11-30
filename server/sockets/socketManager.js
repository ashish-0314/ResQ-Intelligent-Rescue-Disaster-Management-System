const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Incident, RescueTeam } = require('../models');
const { buildGeoPoint } = require('../utils/geoUtils');
const { setSocketIO } = require('../services/notificationService');

/**
 * Configures Socket.IO with JWT authentication, strict room authorization,
 * and privacy-preserving real-time rescue team GPS tracking.
 */
function initializeSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true,
    },
  });

  // 1. Handshake JWT verification
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) {
        return next(new Error('Socket authentication token missing'));
      }
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub);
      if (!user || !user.isActive) {
        return next(new Error('Socket account invalid or deactivated'));
      }
      socket.user = user;
      next();
    } catch {
      next(new Error('Socket authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    const userRoom = `user:${user._id.toString()}`;
    const roleRoom = `role:${user.role}`;

    socket.join(userRoom);
    socket.join(roleRoom);

    if (user.role === 'admin') {
      socket.join('admin:tracking');
    }

    socket.emit('connection:acknowledged', {
      userId: user._id.toString(),
      role: user.role,
      connectedAt: new Date().toISOString(),
    });

    // 2. Authorized subscription to an incident room
    socket.on('incident:join', async ({ incidentId } = {}, ack) => {
      try {
        if (!incidentId) {
          return ack?.({ ok: false, error: 'incidentId is required' });
        }
        const incident = await Incident.findById(incidentId);
        if (!incident) {
          return ack?.({ ok: false, error: 'Incident not found' });
        }

        let allowed = false;
        if (user.role === 'admin') {
          allowed = true;
        } else if (
          user.role === 'citizen' &&
          incident.reporterId.toString() === user._id.toString()
        ) {
          allowed = true;
        } else if (user.role === 'rescue_team') {
          const team = await RescueTeam.findOne({ userId: user._id });
          if (
            team &&
            incident.assignedTeamId &&
            incident.assignedTeamId.toString() === team._id.toString()
          ) {
            allowed = true;
          }
        }

        if (!allowed) {
          return ack?.({
            ok: false,
            error: 'Access denied: you are not authorized to subscribe to this incident.',
          });
        }

        socket.join(`incident:${incident._id.toString()}`);
        ack?.({ ok: true, room: `incident:${incident._id.toString()}` });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('incident:leave', ({ incidentId } = {}) => {
      if (incidentId) {
        socket.leave(`incident:${incidentId}`);
      }
    });

    // 3. Rescue team periodic GPS coordinate broadcast
    socket.on('team:location:update', async ({ lat, lng, isSimulated = false } = {}, ack) => {
      try {
        if (user.role !== 'rescue_team' || user.verificationStatus !== 'approved') {
          return ack?.({
            ok: false,
            error: 'Only approved rescue teams may broadcast tracking coordinates.',
          });
        }

        const pt = buildGeoPoint(lng, lat);
        if (!pt) {
          return ack?.({ ok: false, error: 'Invalid GPS coordinates.' });
        }

        const team = await RescueTeam.findOne({ userId: user._id });
        if (!team) {
          return ack?.({ ok: false, error: 'Rescue team profile not found.' });
        }

        team.currentLocation = pt;
        team.lastLocationUpdate = new Date();
        await team.save();

        const payload = {
          teamId: team._id.toString(),
          teamCode: team.teamCode,
          teamName: team.name,
          specialization: team.specialization,
          availabilityStatus: team.availabilityStatus,
          coordinates: pt.coordinates,
          lat: pt.coordinates[1],
          lng: pt.coordinates[0],
          isSimulated: Boolean(isSimulated),
          lastLocationUpdate: team.lastLocationUpdate.toISOString(),
          activeIncidentId: team.activeIncidentId ? team.activeIncidentId.toString() : null,
        };

        // Always update administrators
        io.to('admin:tracking').emit('team:location:broadcast', payload);

        // Relay to incident room ONLY while mission is active
        let broadcastToIncident = false;
        if (team.activeIncidentId) {
          const incident = await Incident.findById(team.activeIncidentId).select('status');
          if (
            incident &&
            !['resolved', 'rejected', 'cancelled'].includes(incident.status)
          ) {
            io.to(`incident:${team.activeIncidentId.toString()}`).emit(
              'team:location:broadcast',
              payload
            );
            broadcastToIncident = true;
          }
        }

        ack?.({
          ok: true,
          broadcastToIncident,
          lastLocationUpdate: payload.lastLocationUpdate,
        });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });
  });

  setSocketIO(io);
  return io;
}

module.exports = { initializeSocket };
