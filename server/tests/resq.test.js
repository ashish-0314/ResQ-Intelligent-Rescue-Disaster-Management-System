const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const mongoose = require('mongoose');
const request = require('supertest');
const { io: ioClient } = require('../../client/node_modules/socket.io-client');

process.env.NODE_ENV = 'test';
const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/resq_test_suite_db';

const { connectDB } = require('../config/db');
const { createApp } = require('../app');
const { initializeSocket } = require('../sockets/socketManager');
const { calculatePriorityRecommendation } = require('../services/priorityService');
const {
  User,
  Incident,
  RescueTeam,
  TeamMember,
  Assignment,
  Resource,
  ResourceAllocation,
  Hospital,
  Shelter,
  Volunteer,
  Notification,
  IncidentUpdate,
  AuditLog,
  HighRiskZone,
} = require('../models');

let app;
let server;
let baseUrl;
let adminToken;
let citizen1Token;
let citizen2Token;
let rescueToken;
let createdIncidentId;
let floodTeamId;
let createdAssignmentId;
let resourceId;
let shelter1Id;
let shelter2Id;

describe('ResQ Backend Integration, Security, Allocation & Real-Time Suite', () => {
  before(async () => {
    await connectDB(TEST_DB_URI);
    await Promise.all([
      User.deleteMany({}),
      Incident.deleteMany({}),
      RescueTeam.deleteMany({}),
      TeamMember.deleteMany({}),
      Assignment.deleteMany({}),
      Resource.deleteMany({}),
      ResourceAllocation.deleteMany({}),
      Hospital.deleteMany({}),
      Shelter.deleteMany({}),
      Volunteer.deleteMany({}),
      Notification.deleteMany({}),
      IncidentUpdate.deleteMany({}),
      AuditLog.deleteMany({}),
      HighRiskZone.deleteMany({}),
    ]);

    app = createApp();
    server = http.createServer(app);
    initializeSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    // Seed an admin directly in DB (admins cannot self-register)
    const adminHash = await User.hashPassword('AdminPass@123');
    await User.create({
      fullName: 'Test Commander',
      email: 'admin@test.local',
      passwordHash: adminHash,
      phone: '+91-00000-00001',
      role: 'admin',
      verificationStatus: 'approved',
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.local', password: 'AdminPass@123' });
    assert.equal(loginRes.status, 200);
    adminToken = loginRes.body.token;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('1. Unit: Priority engine scores trapped/injured/vulnerable flood SOS as CRITICAL with explainable reasons', () => {
    const critical = calculatePriorityRecommendation({
      severity: 'critical',
      category: 'flood',
      isSOS: true,
      peopleTrapped: true,
      immediateLifeThreat: true,
      affectedCount: 8,
      injuredCount: 2,
      vulnerableGroups: ['elderly', 'children'],
    });
    assert.equal(critical.level, 'critical');
    assert.ok(critical.score >= 75);
    assert.ok(critical.reasons.length >= 5);

    const low = calculatePriorityRecommendation({
      severity: 'low',
      category: 'other',
      affectedCount: 1,
      injuredCount: 0,
      peopleTrapped: false,
      immediateLifeThreat: false,
      vulnerableGroups: [],
    });
    assert.equal(low.level, 'low');
    assert.ok(low.score < 25);
  });

  it('2. Auth & RBAC: Prevents admin self-registration, registers citizens and pending rescue team', async () => {
    const blockedAdmin = await request(app).post('/api/auth/register').send({
      fullName: 'Rogue Admin',
      email: 'rogue@test.local',
      password: 'Password@123',
      phone: '+91-00000-99999',
      role: 'admin',
    });
    assert.equal(blockedAdmin.status, 400);

    const c1 = await request(app).post('/api/auth/register').send({
      fullName: 'Citizen One',
      email: 'citizen1@test.local',
      password: 'Password@123',
      phone: '+91-00000-11111',
      role: 'citizen',
    });
    assert.equal(c1.status, 201);
    assert.equal(c1.body.user.verificationStatus, 'approved');
    citizen1Token = c1.body.token;

    const c2 = await request(app).post('/api/auth/register').send({
      fullName: 'Citizen Two',
      email: 'citizen2@test.local',
      password: 'Password@123',
      phone: '+91-00000-22222',
      role: 'citizen',
    });
    assert.equal(c2.status, 201);
    citizen2Token = c2.body.token;

    const rt = await request(app).post('/api/auth/register').send({
      fullName: 'Flood Unit Leader',
      email: 'rescue1@test.local',
      password: 'Password@123',
      phone: '+91-00000-33333',
      role: 'rescue_team',
      location: { lat: 9.98, lng: 76.28 },
      profileDetails: {
        teamName: 'Alpha Flood Boat Team',
        specialization: 'flood_rescue',
        capacity: 15,
      },
    });
    assert.equal(rt.status, 201);
    assert.equal(rt.body.user.verificationStatus, 'pending');
    rescueToken = rt.body.token;
    floodTeamId = rt.body.profile._id;

    // Unapproved rescue team must be blocked from operational location updates
    const blockedOp = await request(app)
      .patch('/api/rescue-teams/me/location')
      .set('Authorization', `Bearer ${rescueToken}`)
      .send({ lat: 9.99, lng: 76.29 });
    assert.equal(blockedOp.status, 403);

    // Citizen must be blocked from admin user management endpoint
    const blockedCitizen = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${citizen1Token}`);
    assert.equal(blockedCitizen.status, 403);

    // Admin approves rescue team
    const approveRes = await request(app)
      .patch(`/api/users/${rt.body.user._id}/verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.user.verificationStatus, 'approved');
  });

  it('3. Emergency Reporting, Privacy Isolation, Verification, AI Analysis & Priority Override', async () => {
    const createRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${citizen1Token}`)
      .send({
        isSOS: true,
        category: 'flood',
        severity: 'critical',
        title: 'Water rising rapidly on ground floor, 6 people trapped',
        description: 'Periyar floodwaters entered street; 2 elderly residents and 1 injured child trapped on terrace.',
        lat: 10.02,
        lng: 76.31,
        address: 'Aluva Test Ward 5',
        affectedCount: 6,
        injuredCount: 1,
        peopleTrapped: true,
        immediateLifeThreat: true,
        vulnerableGroups: ['elderly', 'children'],
      });
    assert.equal(createRes.status, 201);
    assert.match(createRes.body.data.emergencyId, /^RESQ-/);
    assert.equal(createRes.body.data.priorityRecommendation.level, 'critical');
    createdIncidentId = createRes.body.data._id;

    // Citizen 2 cannot access Citizen 1's emergency report
    const forbiddenDetail = await request(app)
      .get(`/api/incidents/${createdIncidentId}`)
      .set('Authorization', `Bearer ${citizen2Token}`);
    assert.equal(forbiddenDetail.status, 403);

    // Admin verifies incident
    const verifyRes = await request(app)
      .patch(`/api/incidents/${createdIncidentId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'verify', note: 'Verified via flood gauge.' });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.status, 'awaiting_assignment');

    // Admin invokes advisory AI analysis (fallback works without API key)
    const aiRes = await request(app)
      .post(`/api/incidents/${createdIncidentId}/ai-analyze`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(aiRes.status, 200);
    assert.equal(aiRes.body.data.suggestedCategory, 'flood');

    // Admin overrides priority with reason
    const ovRes = await request(app)
      .patch(`/api/incidents/${createdIncidentId}/priority`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ level: 'critical', reason: 'Confirmed water rising rapidly.' });
    assert.equal(ovRes.status, 200);
    assert.equal(ovRes.body.data.priorityOverride.level, 'critical');
  });

  it('4. Intelligent Team Allocation, Double-Booking Guard & Live Socket.IO GPS Privacy', async () => {
    const recRes = await request(app)
      .get(`/api/assignments/recommend/${createdIncidentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(recRes.status, 200);
    assert.ok(recRes.body.data.length >= 1);
    assert.equal(recRes.body.data[0].specializationMatch, 'exact');

    const assignRes = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        incidentId: createdIncidentId,
        teamId: floodTeamId,
      });
    assert.equal(assignRes.status, 201);
    createdAssignmentId = assignRes.body.data._id;

    // Attempt double-booking the busy team without allowReassign -> 409 Conflict
    const doubleBook = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        incidentId: createdIncidentId,
        teamId: floodTeamId,
        allowReassign: false,
      });
    assert.equal(doubleBook.status, 409);

    // Socket.IO authentication, room authorization & live GPS relay
    const adminSocket = ioClient(baseUrl, { auth: { token: adminToken }, transports: ['websocket'] });
    const c1Socket = ioClient(baseUrl, { auth: { token: citizen1Token }, transports: ['websocket'] });
    const c2Socket = ioClient(baseUrl, { auth: { token: citizen2Token }, transports: ['websocket'] });
    const teamSocket = ioClient(baseUrl, { auth: { token: rescueToken }, transports: ['websocket'] });

    await Promise.all([
      new Promise((r) => adminSocket.on('connect', r)),
      new Promise((r) => c1Socket.on('connect', r)),
      new Promise((r) => c2Socket.on('connect', r)),
      new Promise((r) => teamSocket.on('connect', r)),
    ]);

    // Citizen 1 allowed to join own incident room; Citizen 2 denied
    const c1Join = await new Promise((resolve) =>
      c1Socket.emit('incident:join', { incidentId: createdIncidentId }, resolve)
    );
    assert.equal(c1Join.ok, true);

    const c2Join = await new Promise((resolve) =>
      c2Socket.emit('incident:join', { incidentId: createdIncidentId }, resolve)
    );
    assert.equal(c2Join.ok, false);

    // Rescue team emits GPS ping; Admin & Citizen 1 receive it, Citizen 2 does NOT
    let c2ReceivedGps = false;
    c2Socket.on('team:location:broadcast', () => {
      c2ReceivedGps = true;
    });

    const adminGpsPromise = new Promise((resolve) =>
      adminSocket.once('team:location:broadcast', resolve)
    );
    const c1GpsPromise = new Promise((resolve) =>
      c1Socket.once('team:location:broadcast', resolve)
    );

    const ack = await new Promise((resolve) =>
      teamSocket.emit('team:location:update', { lat: 10.005, lng: 76.295, isSimulated: true }, resolve)
    );
    assert.equal(ack.ok, true);
    assert.equal(ack.broadcastToIncident, true);

    const [adminPayload, c1Payload] = await Promise.all([adminGpsPromise, c1GpsPromise]);
    assert.equal(adminPayload.lat, 10.005);
    assert.equal(c1Payload.teamId, floodTeamId);
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(c2ReceivedGps, false);

    adminSocket.disconnect();
    c1Socket.disconnect();
    c2Socket.disconnect();
    teamSocket.disconnect();
  });

  it('5. Mission Lifecycle Progression to Completion & Release of Rescue Unit', async () => {
    const stages = ['accepted', 'en_route', 'arrived', 'rescue_in_progress', 'completed'];
    for (const status of stages) {
      const res = await request(app)
        .patch(`/api/assignments/${createdAssignmentId}/status`)
        .set('Authorization', `Bearer ${rescueToken}`)
        .send(
          status === 'completed'
            ? {
                status,
                completionReport: {
                  rescuedCount: 6,
                  injuredAssisted: 1,
                  summary: 'All 6 evacuated safely by motorized boat.',
                },
              }
            : { status }
        );
      assert.equal(res.status, 200);
      assert.equal(res.body.data.status, status);
    }

    // Team should now be available again and incident resolved
    const teamRes = await request(app)
      .get('/api/rescue-teams/me')
      .set('Authorization', `Bearer ${rescueToken}`);
    assert.equal(teamRes.body.data.team.availabilityStatus, 'available');
    assert.equal(teamRes.body.data.team.completedMissionsCount, 1);

    const incRes = await request(app)
      .get(`/api/incidents/${createdIncidentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(incRes.body.data.incident.status, 'resolved');
  });

  it('6. Resource Inventory, Over-Allocation Protection, Low-Stock Alert & Camp Transfer', async () => {
    // Create two shelters for transfer test
    const adminUser = await User.findOne({ email: 'admin@test.local' });
    const [s1, s2] = await Shelter.insertMany([
      {
        userId: adminUser._id,
        campCode: 'CAMP-T1',
        name: 'Camp Alpha',
        verificationStatus: 'approved',
        address: 'North Sector',
        location: { type: 'Point', coordinates: [76.29, 9.99] },
        contactPhone: '+91-00000-70001',
        totalCapacity: 200,
      },
      {
        userId: adminUser._id,
        campCode: 'CAMP-T2',
        name: 'Camp Beta',
        verificationStatus: 'approved',
        address: 'South Sector',
        location: { type: 'Point', coordinates: [76.32, 9.97] },
        contactPhone: '+91-00000-70002',
        totalCapacity: 200,
      },
    ]);
    shelter1Id = s1._id.toString();
    shelter2Id = s2._id.toString();

    const createRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Test Drinking Water Cans',
        category: 'drinking_water',
        unit: 'cans',
        totalQuantity: 30,
        reorderThreshold: 15,
        managedByShelterId: shelter1Id,
      });
    assert.equal(createRes.status, 201);
    resourceId = createRes.body.data._id;

    // Attempting to allocate more than available must fail with 409
    const overAlloc = await request(app)
      .post('/api/resources/allocate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        resourceId,
        type: 'distribution',
        quantity: 45,
      });
    assert.equal(overAlloc.status, 409);

    // Valid camp transfer of 20 cans drops Camp Alpha to 10 (low_stock) and credits Camp Beta
    const transferRes = await request(app)
      .post('/api/resources/allocate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        resourceId,
        type: 'camp_transfer',
        quantity: 20,
        targetShelterId: shelter2Id,
        notes: 'Emergency flood transfer',
      });
    assert.equal(transferRes.status, 201);
    assert.equal(transferRes.body.data.updatedResource.availableQuantity, 10);
    assert.equal(transferRes.body.data.updatedResource.status, 'low_stock');

    // Verify low-stock notification was delivered to admin
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.some((n) => n.type === 'resource_shortage'));
  });
});
