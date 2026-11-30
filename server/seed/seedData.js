/**
 * ResQ Development Seed Script
 *
 * Creates realistic academic demonstration records centered on a primary
 * Flood Rescue scenario in Kochi / Ernakulam basin alongside additional
 * disaster categories (fire, road accident, medical, building collapse, earthquake).
 *
 * IMPORTANT: All accounts, phone numbers, and contact details are synthetic
 * placeholder demo data and do not belong to real individuals or real dispatch centers.
 */

const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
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
const { calculatePriorityRecommendation } = require('../services/priorityService');

const DEMO_PASSWORD = 'Password@123';

async function seedDatabase({ silent = false } = {}) {
  await connectDB();

  // Clear collections cleanly for deterministic demo seed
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

  const passwordHash = await User.hashPassword(DEMO_PASSWORD);

  // 1. Seed Users across all 6 roles
  const users = await User.insertMany([
    {
      fullName: 'Commander Arjun Menon (Demo)',
      email: 'admin@resq-demo.local',
      passwordHash,
      phone: '+91-00000-10001',
      role: 'admin',
      verificationStatus: 'approved',
      address: 'District Emergency Operations Center, Ernakulam',
      location: { type: 'Point', coordinates: [76.2865, 9.9816] },
    },
    {
      fullName: 'Ananya Nair (Demo Citizen)',
      email: 'citizen@resq-demo.local',
      passwordHash,
      phone: '+91-00000-20001',
      role: 'citizen',
      verificationStatus: 'approved',
      address: 'Aluva Riverside Colony, Ward 14',
      location: { type: 'Point', coordinates: [76.3518, 10.1076] },
    },
    {
      fullName: 'Rohan Varma (Demo Citizen)',
      email: 'citizen2@resq-demo.local',
      passwordHash,
      phone: '+91-00000-20002',
      role: 'citizen',
      verificationStatus: 'approved',
      address: 'Kalamassery South Junction',
      location: { type: 'Point', coordinates: [76.3182, 10.0531] },
    },
    {
      fullName: 'Capt. Vikram Das (Demo Flood Unit)',
      email: 'rescue.flood@resq-demo.local',
      passwordHash,
      phone: '+91-00000-30001',
      role: 'rescue_team',
      verificationStatus: 'approved',
      address: 'Marine Drive Rescue Pier, Kochi',
      location: { type: 'Point', coordinates: [76.2755, 9.9789] },
    },
    {
      fullName: 'Lt. Meera Pillai (Demo Medical Unit)',
      email: 'rescue.medical@resq-demo.local',
      passwordHash,
      phone: '+91-00000-30002',
      role: 'rescue_team',
      verificationStatus: 'approved',
      address: 'Edappally Rapid Trauma Base',
      location: { type: 'Point', coordinates: [76.3083, 10.0261] },
    },
    {
      fullName: 'Insp. Karthik Rao (Demo Fire/SAR Unit)',
      email: 'rescue.sar@resq-demo.local',
      passwordHash,
      phone: '+91-00000-30003',
      role: 'rescue_team',
      verificationStatus: 'approved',
      address: 'Kakkanad Fire & Rescue Station',
      location: { type: 'Point', coordinates: [76.3419, 10.0159] },
    },
    {
      fullName: 'Devika Sen (Demo Volunteer)',
      email: 'volunteer@resq-demo.local',
      passwordHash,
      phone: '+91-00000-40001',
      role: 'volunteer',
      verificationStatus: 'approved',
      address: 'Vyttila Mobility Hub Sector',
      location: { type: 'Point', coordinates: [76.3186, 9.9673] },
    },
    {
      fullName: 'Siddharth Kurian (Pending Volunteer)',
      email: 'volunteer.pending@resq-demo.local',
      passwordHash,
      phone: '+91-00000-40002',
      role: 'volunteer',
      verificationStatus: 'pending',
      address: 'Tripunithura East',
      location: { type: 'Point', coordinates: [76.3484, 9.9486] },
    },
    {
      fullName: 'Dr. Kavitha Iyer (Demo Hospital Admin)',
      email: 'hospital@resq-demo.local',
      passwordHash,
      phone: '+91-00000-50001',
      role: 'hospital_admin',
      verificationStatus: 'approved',
      address: 'General District Hospital Complex',
      location: { type: 'Point', coordinates: [76.2831, 9.9742] },
    },
    {
      fullName: 'Dr. Mathew Joseph (Demo Hospital Admin 2)',
      email: 'hospital2@resq-demo.local',
      passwordHash,
      phone: '+91-00000-50002',
      role: 'hospital_admin',
      verificationStatus: 'approved',
      address: 'Aluva Regional Medical Center',
      location: { type: 'Point', coordinates: [76.3562, 10.1004] },
    },
    {
      fullName: 'Priya Krishnan (Demo Relief Camp Admin)',
      email: 'shelter@resq-demo.local',
      passwordHash,
      phone: '+91-00000-60001',
      role: 'relief_camp_admin',
      verificationStatus: 'approved',
      address: 'Town Hall Flood Relief Camp',
      location: { type: 'Point', coordinates: [76.2877, 9.9896] },
    },
    {
      fullName: 'Nikhil George (Demo Relief Camp Admin 2)',
      email: 'shelter2@resq-demo.local',
      passwordHash,
      phone: '+91-00000-60002',
      role: 'relief_camp_admin',
      verificationStatus: 'approved',
      address: 'Aluva Polytechnic Relief Camp',
      location: { type: 'Point', coordinates: [76.3442, 10.0958] },
    },
  ]);

  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const admin = byEmail['admin@resq-demo.local'];
  const citizen1 = byEmail['citizen@resq-demo.local'];
  const citizen2 = byEmail['citizen2@resq-demo.local'];

  // 2. Seed Rescue Teams & Team Members
  const [floodTeam, medTeam, sarTeam] = await RescueTeam.insertMany([
    {
      userId: byEmail['rescue.flood@resq-demo.local']._id,
      teamCode: 'TEAM-FL-01',
      name: 'Alpha Swift-Water Flood Unit',
      leaderName: 'Capt. Vikram Das',
      leaderPhone: '+91-00000-30001',
      specialization: 'flood_rescue',
      secondarySpecializations: ['search_and_rescue'],
      capacity: 18,
      availabilityStatus: 'available',
      verificationStatus: 'approved',
      vehicleDetails: {
        vehicleType: 'Motorized Inflatable Rescue Boat + 4x4 Carrier',
        registrationNumber: 'KL-07-DEMO-101',
        passengerCapacity: 14,
        operational: true,
      },
      equipment: [
        { name: 'Inflatable Motorized Boats', quantity: 2, status: 'ready' },
        { name: 'Life Jackets', quantity: 25, status: 'ready' },
        { name: 'Throw Bags & Climbing Ropes', quantity: 10, status: 'ready' },
        { name: 'Waterproof First-Aid Trauma Kit', quantity: 4, status: 'ready' },
      ],
      baseAddress: 'Marine Drive Rescue Pier, Kochi',
      currentLocation: { type: 'Point', coordinates: [76.2755, 9.9789] },
      completedMissionsCount: 14,
      averageResponseMinutes: 16,
    },
    {
      userId: byEmail['rescue.medical@resq-demo.local']._id,
      teamCode: 'TEAM-MED-02',
      name: 'Bravo Rapid Medical Response',
      leaderName: 'Lt. Meera Pillai',
      leaderPhone: '+91-00000-30002',
      specialization: 'medical_rescue',
      secondarySpecializations: ['disaster_recovery'],
      capacity: 10,
      availabilityStatus: 'on_mission',
      verificationStatus: 'approved',
      vehicleDetails: {
        vehicleType: 'ALS Emergency Ambulance (High-Clearance)',
        registrationNumber: 'KL-07-DEMO-202',
        passengerCapacity: 8,
        operational: true,
      },
      equipment: [
        { name: 'Portable Defibrillator (AED)', quantity: 2, status: 'ready' },
        { name: 'Oxygen Cylinders', quantity: 6, status: 'ready' },
        { name: 'Spinal Immobilization Boards', quantity: 4, status: 'ready' },
      ],
      baseAddress: 'Edappally Rapid Trauma Base',
      currentLocation: { type: 'Point', coordinates: [76.3145, 10.0385] },
      completedMissionsCount: 11,
      averageResponseMinutes: 13,
    },
    {
      userId: byEmail['rescue.sar@resq-demo.local']._id,
      teamCode: 'TEAM-SAR-03',
      name: 'Charlie Urban Search & Fire Unit',
      leaderName: 'Insp. Karthik Rao',
      leaderPhone: '+91-00000-30003',
      specialization: 'search_and_rescue',
      secondarySpecializations: ['fire_rescue', 'flood_rescue'],
      capacity: 15,
      availabilityStatus: 'available',
      verificationStatus: 'approved',
      vehicleDetails: {
        vehicleType: 'Heavy Rescue Tender & Hydraulic Cutter Truck',
        registrationNumber: 'KL-07-DEMO-303',
        passengerCapacity: 12,
        operational: true,
      },
      equipment: [
        { name: 'Hydraulic Rescue Spreaders', quantity: 2, status: 'ready' },
        { name: 'Thermal Imaging Camera', quantity: 2, status: 'ready' },
        { name: 'High-Power Floodlights', quantity: 6, status: 'ready' },
      ],
      baseAddress: 'Kakkanad Fire & Rescue Station',
      currentLocation: { type: 'Point', coordinates: [76.3419, 10.0159] },
      completedMissionsCount: 9,
      averageResponseMinutes: 19,
    },
  ]);

  await TeamMember.insertMany([
    { teamId: floodTeam._id, fullName: 'Suresh Kumar', role: 'Boat Coxswain', phone: '+91-00000-31001', certification: 'Swift-Water Rescue L2', bloodGroup: 'O+' },
    { teamId: floodTeam._id, fullName: 'Deepa Thomas', role: 'Paramedic & Triage', phone: '+91-00000-31002', certification: 'EMT-Advanced', bloodGroup: 'A+' },
    { teamId: floodTeam._id, fullName: 'Aravind Raj', role: 'Rescue Diver', phone: '+91-00000-31003', certification: 'PADI Rescue Diver', bloodGroup: 'B+' },
    { teamId: medTeam._id, fullName: 'Lakshmi Menon', role: 'Trauma Nurse', phone: '+91-00000-32001', certification: 'ACLS Certified', bloodGroup: 'AB+' },
    { teamId: medTeam._id, fullName: 'Faisal Rahman', role: 'ALS Driver & Medic', phone: '+91-00000-32002', certification: 'EMT-Basic', bloodGroup: 'O-' },
    { teamId: sarTeam._id, fullName: 'Gokul Nath', role: 'Structural Extraction Lead', phone: '+91-00000-33001', certification: 'USAR Level 2', bloodGroup: 'A-' },
  ]);

  // 3. Seed Hospitals
  await Hospital.insertMany([
    {
      userId: byEmail['hospital@resq-demo.local']._id,
      hospitalCode: 'HOSP-ERN-01',
      name: 'Ernakulam District Emergency Medical Center (Demo)',
      registrationNumber: 'MED-KL-DEMO-001',
      verificationStatus: 'approved',
      address: 'Hospital Road, Ernakulam South, Kochi',
      location: { type: 'Point', coordinates: [76.2831, 9.9742] },
      contactPhone: '+91-00000-50001',
      emergencyPhone: '+91-00000-50111',
      totalBeds: 180,
      availableBeds: 46,
      icuBedsAvailable: 11,
      emergencyCapacity: 32,
      ambulancesTotal: 8,
      ambulancesAvailable: 5,
      facilities: ['24x7 Trauma Care', 'ICU & Ventilators', 'Blood Bank', 'Flood-Borne Infection Ward', 'Helipad'],
      acceptingPatients: true,
    },
    {
      userId: byEmail['hospital2@resq-demo.local']._id,
      hospitalCode: 'HOSP-ALU-02',
      name: 'Aluva Riverside Regional Hospital (Demo)',
      registrationNumber: 'MED-KL-DEMO-002',
      verificationStatus: 'approved',
      address: 'Periyar Bank Road, Aluva',
      location: { type: 'Point', coordinates: [76.3562, 10.1004] },
      contactPhone: '+91-00000-50002',
      emergencyPhone: '+91-00000-50222',
      totalBeds: 120,
      availableBeds: 28,
      icuBedsAvailable: 6,
      emergencyCapacity: 20,
      ambulancesTotal: 5,
      ambulancesAvailable: 3,
      facilities: ['Emergency Triage', 'Pediatric Care', 'Dialysis Support', 'Ambulance Dispatch'],
      acceptingPatients: true,
    },
  ]);

  // 4. Seed Relief Camps / Shelters
  const [shelter1, shelter2] = await Shelter.insertMany([
    {
      userId: byEmail['shelter@resq-demo.local']._id,
      campCode: 'CAMP-KOC-01',
      name: 'Ernakulam Town Hall Flood Relief Camp (Demo)',
      verificationStatus: 'approved',
      address: 'Banerji Road, Ernakulam North, Kochi',
      location: { type: 'Point', coordinates: [76.2877, 9.9896] },
      contactName: 'Priya Krishnan',
      contactPhone: '+91-00000-60001',
      totalCapacity: 300,
      currentOccupancy: 165,
      foodStatus: 'sufficient',
      drinkingWaterStatus: 'sufficient',
      medicalFacilitiesAvailable: true,
      facilities: ['Community Kitchen', 'RO Drinking Water', 'First-Aid Clinic', 'Charging Station', 'Sanitation Blocks'],
      status: 'open',
    },
    {
      userId: byEmail['shelter2@resq-demo.local']._id,
      campCode: 'CAMP-ALU-02',
      name: 'Aluva Polytechnic Elevated Relief Shelter (Demo)',
      verificationStatus: 'approved',
      address: 'Kalamassery–Aluva High Ground, Aluva',
      location: { type: 'Point', coordinates: [76.3442, 10.0958] },
      contactName: 'Nikhil George',
      contactPhone: '+91-00000-60002',
      totalCapacity: 250,
      currentOccupancy: 210,
      foodStatus: 'limited',
      drinkingWaterStatus: 'sufficient',
      medicalFacilitiesAvailable: true,
      facilities: ['Elevated Dry Halls', 'Baby Food Desk', 'Solar Backup Power', 'Medical Volunteer Desk'],
      status: 'open',
    },
  ]);

  // 5. Seed Volunteers
  await Volunteer.insertMany([
    {
      userId: byEmail['volunteer@resq-demo.local']._id,
      volunteerCode: 'VOL-2026-001',
      verificationStatus: 'approved',
      idProofType: 'Demo Civic ID',
      idProofLast4: '4821',
      skills: ['First Aid', 'Boat Support', 'Shelter Coordination', 'Multilingual Communication'],
      trainingCertified: true,
      experienceYears: 3,
      availabilityStatus: 'available',
      preferredServiceArea: 'Aluva & Ernakulam Central',
      location: { type: 'Point', coordinates: [76.3186, 9.9673] },
      emergencyContactName: 'Ramesh Sen (Demo)',
      emergencyContactPhone: '+91-00000-49901',
      completedTasksCount: 4,
      tasks: [
        {
          taskCode: 'TASK-2026-001',
          title: 'Register incoming flood evacuees at Town Hall Camp',
          description: 'Coordinate family check-ins and identify elderly residents needing medicine.',
          shelterId: shelter1._id,
          assignedBy: admin._id,
          status: 'completed',
          assignedAt: new Date(Date.now() - 48 * 3600 * 1000),
          acceptedAt: new Date(Date.now() - 47 * 3600 * 1000),
          completedAt: new Date(Date.now() - 42 * 3600 * 1000),
          completionNotes: 'Checked in 42 evacuees; flagged 3 diabetic patients to camp nurse.',
        },
      ],
    },
    {
      userId: byEmail['volunteer.pending@resq-demo.local']._id,
      volunteerCode: 'VOL-2026-002',
      verificationStatus: 'pending',
      idProofType: 'Demo Civic ID',
      idProofLast4: '9134',
      skills: ['Logistics', 'Food Distribution'],
      trainingCertified: false,
      experienceYears: 1,
      availabilityStatus: 'available',
      preferredServiceArea: 'Tripunithura',
      location: { type: 'Point', coordinates: [76.3484, 9.9486] },
    },
  ]);

  // 6. Seed Resources & Allocations
  const resources = await Resource.insertMany([
    {
      resourceCode: 'RES-FOOD-01',
      name: 'Ready-to-Eat Flood Relief Food Packets',
      category: 'food_packets',
      unit: 'packets',
      totalQuantity: 1200,
      availableQuantity: 850,
      allocatedQuantity: 350,
      reorderThreshold: 200,
      managedByShelterId: shelter1._id,
      storageLocationName: shelter1.name,
      location: shelter1.location,
    },
    {
      resourceCode: 'RES-WTR-02',
      name: 'Purified Drinking Water Cans (20L)',
      category: 'drinking_water',
      unit: 'cans',
      totalQuantity: 400,
      availableQuantity: 280,
      allocatedQuantity: 120,
      reorderThreshold: 80,
      managedByShelterId: shelter1._id,
      storageLocationName: shelter1.name,
      location: shelter1.location,
    },
    {
      resourceCode: 'RES-MED-03',
      name: 'Emergency Essential Medicine & ORS Kits',
      category: 'medicines',
      unit: 'kits',
      totalQuantity: 150,
      availableQuantity: 18,
      allocatedQuantity: 132,
      reorderThreshold: 25,
      managedByShelterId: shelter2._id,
      storageLocationName: shelter2.name,
      location: shelter2.location,
    },
    {
      resourceCode: 'RES-BOAT-04',
      name: 'Inflatable Rescue Boats (8-Seater)',
      category: 'rescue_boats',
      unit: 'boats',
      totalQuantity: 10,
      availableQuantity: 6,
      allocatedQuantity: 4,
      reorderThreshold: 3,
      storageLocationName: 'Central Marine Rescue Depot',
      location: { type: 'Point', coordinates: [76.2755, 9.9789] },
    },
    {
      resourceCode: 'RES-BLK-05',
      name: 'Thermal Relief Blankets',
      category: 'blankets',
      unit: 'pieces',
      totalQuantity: 600,
      availableQuantity: 420,
      allocatedQuantity: 180,
      reorderThreshold: 100,
      managedByShelterId: shelter1._id,
      storageLocationName: shelter1.name,
      location: shelter1.location,
    },
    {
      resourceCode: 'RES-FAK-06',
      name: 'Waterproof Trauma First-Aid Kits',
      category: 'first_aid_kits',
      unit: 'kits',
      totalQuantity: 90,
      availableQuantity: 12,
      allocatedQuantity: 78,
      reorderThreshold: 20,
      storageLocationName: 'Central District Command Store',
      location: { type: 'Point', coordinates: [76.2865, 9.9816] },
    },
    {
      resourceCode: 'RES-TNT-07',
      name: 'Waterproof Family Relief Tents',
      category: 'tents',
      unit: 'tents',
      totalQuantity: 80,
      availableQuantity: 54,
      allocatedQuantity: 26,
      reorderThreshold: 15,
      managedByShelterId: shelter2._id,
      storageLocationName: shelter2.name,
      location: shelter2.location,
    },
  ]);

  // 7. Seed High-Risk Zones (Flood demonstration scenario)
  await HighRiskZone.insertMany([
    {
      name: 'Periyar Riverbank Severe Flood Basin – Aluva',
      disasterType: 'flood',
      riskLevel: 'critical',
      description: 'Water levels 2.4m above danger mark following upstream dam shutter release. Low-lying residential streets submerged.',
      center: { type: 'Point', coordinates: [76.3518, 10.1076] },
      radiusMeters: 1800,
      advisoryMessage: 'Evacuate ground floors immediately. Do not attempt to drive across flooded bridge approaches.',
      active: true,
      createdBy: admin._id,
    },
    {
      name: 'Kalamassery Low-Lying Canal Backflow Zone',
      disasterType: 'flood',
      riskLevel: 'high',
      description: 'Storm-water canal backflow causing knee-to-waist-deep waterlogging on feeder roads.',
      center: { type: 'Point', coordinates: [76.3182, 10.0531] },
      radiusMeters: 1300,
      advisoryMessage: 'Avoid feeder roads near canal culverts; seek elevated relief camps if water rises.',
      active: true,
      createdBy: admin._id,
    },
    {
      name: 'Fort Kochi Coastal Surge Advisory Belt',
      disasterType: 'cyclone',
      riskLevel: 'moderate',
      description: 'High tide combined with monsoon gusting creating localized coastal inundation.',
      center: { type: 'Point', coordinates: [76.2421, 9.9658] },
      radiusMeters: 1500,
      advisoryMessage: 'Fishing vessels advised to remain moored; stay clear of seawall promenades.',
      active: true,
      createdBy: admin._id,
    },
  ]);

  // 8. Seed Incidents across flood (primary) + multi-disaster categories & multiple months for charts
  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 24 * 3600 * 1000);
  const minsAgo = (m) => new Date(now - m * 60 * 1000);

  const rawIncidents = [
    {
      emergencyId: 'RESQ-2026-1001',
      reporterId: citizen1._id,
      isSOS: true,
      category: 'flood',
      title: 'Family of 7 trapped on rooftop as Periyar floodwater rises',
      description:
        'Rapid water rise in Aluva Ward 14. Ground floor completely submerged; 7 residents including 2 elderly and 2 children stranded on terrace waiting for boat evacuation.',
      location: { type: 'Point', coordinates: [76.3522, 10.1084] },
      address: 'Riverside Lane 4, Aluva Ward 14',
      affectedCount: 7,
      injuredCount: 1,
      peopleTrapped: true,
      immediateLifeThreat: true,
      vulnerableGroups: ['elderly', 'children'],
      contactName: citizen1.fullName,
      contactPhone: citizen1.phone,
      status: 'awaiting_assignment',
      severity: 'critical',
      verifiedBy: admin._id,
      verifiedAt: minsAgo(25),
      createdAt: minsAgo(38),
    },
    {
      emergencyId: 'RESQ-2026-1002',
      reporterId: citizen2._id,
      isSOS: false,
      category: 'medical',
      title: 'Elderly flood evacuee experiencing acute chest pain near Kalamassery',
      description:
        'Road access partially waterlogged near Kalamassery South. A 68-year-old evacuee is experiencing severe chest pain and breathlessness; high-clearance medical unit needed.',
      location: { type: 'Point', coordinates: [76.3195, 10.0544] },
      address: 'Kalamassery South Junction, Block B',
      affectedCount: 2,
      injuredCount: 1,
      peopleTrapped: false,
      immediateLifeThreat: true,
      vulnerableGroups: ['elderly', 'chronically_ill'],
      contactName: citizen2.fullName,
      contactPhone: citizen2.phone,
      status: 'team_en_route',
      severity: 'critical',
      assignedTeamId: medTeam._id,
      verifiedBy: admin._id,
      verifiedAt: minsAgo(40),
      createdAt: minsAgo(52),
    },
    {
      emergencyId: 'RESQ-2026-1003',
      reporterId: citizen1._id,
      isSOS: false,
      category: 'flood',
      title: 'Community hostel waterlogged with 18 students stranded',
      description:
        'Power supply cut off and ground floor inundated up to 4 feet at Kaloor Cross Road hostel. Drinking water running low; safe boat evacuation requested.',
      location: { type: 'Point', coordinates: [76.2988, 9.9942] },
      address: 'Kaloor Cross Road, Ernakulam',
      affectedCount: 18,
      injuredCount: 0,
      peopleTrapped: true,
      immediateLifeThreat: false,
      vulnerableGroups: ['children'],
      contactName: citizen1.fullName,
      contactPhone: citizen1.phone,
      status: 'submitted',
      severity: 'high',
      createdAt: minsAgo(15),
    },
    {
      emergencyId: 'RESQ-2026-1004',
      reporterId: citizen2._id,
      isSOS: false,
      category: 'fire',
      title: 'Electrical transformer short-circuit fire near warehouse',
      description:
        'Heavy smoke reported from water-damaged transformer room adjacent to storage depot in Kakkanad Industrial Sector.',
      location: { type: 'Point', coordinates: [76.3465, 10.0121] },
      address: 'Kakkanad Industrial Sector 2',
      affectedCount: 4,
      injuredCount: 1,
      peopleTrapped: false,
      immediateLifeThreat: false,
      vulnerableGroups: [],
      contactName: citizen2.fullName,
      contactPhone: citizen2.phone,
      status: 'awaiting_assignment',
      severity: 'high',
      verifiedBy: admin._id,
      verifiedAt: minsAgo(60),
      createdAt: minsAgo(75),
    },
    {
      emergencyId: 'RESQ-2026-1005',
      reporterId: citizen1._id,
      isSOS: false,
      category: 'flood',
      title: 'Resolved: 12 residents evacuated from Eloor Ferry Road',
      description: 'Successful flood boat evacuation completed to Town Hall Relief Camp.',
      location: { type: 'Point', coordinates: [76.3012, 10.0725] },
      address: 'Eloor Ferry Road, Ernakulam',
      affectedCount: 12,
      injuredCount: 0,
      peopleTrapped: true,
      immediateLifeThreat: false,
      vulnerableGroups: ['elderly'],
      contactName: citizen1.fullName,
      contactPhone: citizen1.phone,
      status: 'resolved',
      severity: 'high',
      assignedTeamId: floodTeam._id,
      verifiedBy: admin._id,
      verifiedAt: daysAgo(2),
      resolvedAt: daysAgo(2),
      createdAt: daysAgo(2),
    },
    {
      emergencyId: 'RESQ-2026-1006',
      reporterId: citizen2._id,
      isSOS: false,
      category: 'road_accident',
      title: 'Resolved: Multi-vehicle hydroplaning collision on NH-66 Bypass',
      description: 'Two injured passengers stabilized and shifted to Ernakulam District Medical Center.',
      location: { type: 'Point', coordinates: [76.3161, 9.9885] },
      address: 'NH-66 Bypass near Palarivattom',
      affectedCount: 5,
      injuredCount: 2,
      peopleTrapped: false,
      immediateLifeThreat: false,
      vulnerableGroups: [],
      contactName: citizen2.fullName,
      contactPhone: citizen2.phone,
      status: 'resolved',
      severity: 'high',
      assignedTeamId: medTeam._id,
      verifiedBy: admin._id,
      verifiedAt: daysAgo(18),
      resolvedAt: daysAgo(18),
      createdAt: daysAgo(18),
    },
    {
      emergencyId: 'RESQ-2026-1007',
      reporterId: citizen1._id,
      isSOS: false,
      category: 'building_collapse',
      title: 'Resolved: Retaining wall collapse behind residential lane',
      description: 'Water-saturated retaining wall gave way; residents safely extracted without fatalities.',
      location: { type: 'Point', coordinates: [76.3324, 9.9612] },
      address: 'Vyttila East Lane 7',
      affectedCount: 6,
      injuredCount: 2,
      peopleTrapped: true,
      immediateLifeThreat: true,
      vulnerableGroups: ['elderly'],
      contactName: citizen1.fullName,
      contactPhone: citizen1.phone,
      status: 'resolved',
      severity: 'critical',
      assignedTeamId: sarTeam._id,
      verifiedBy: admin._id,
      verifiedAt: daysAgo(42),
      resolvedAt: daysAgo(42),
      createdAt: daysAgo(42),
    },
    {
      emergencyId: 'RESQ-2026-1008',
      reporterId: citizen2._id,
      isSOS: false,
      category: 'flood',
      title: 'Resolved: Monsoon flash flooding at MG Road underpass',
      description: 'Three stranded vehicles assisted and passengers moved to higher ground.',
      location: { type: 'Point', coordinates: [76.2852, 9.9756] },
      address: 'MG Road Underpass, Kochi',
      affectedCount: 8,
      injuredCount: 0,
      peopleTrapped: false,
      immediateLifeThreat: false,
      vulnerableGroups: ['children'],
      contactName: citizen2.fullName,
      contactPhone: citizen2.phone,
      status: 'resolved',
      severity: 'medium',
      assignedTeamId: floodTeam._id,
      verifiedBy: admin._id,
      verifiedAt: daysAgo(72),
      resolvedAt: daysAgo(72),
      createdAt: daysAgo(72),
    },
  ];

  const incidents = [];
  for (const raw of rawIncidents) {
    raw.priorityRecommendation = calculatePriorityRecommendation(raw);
    const doc = await Incident.create(raw);
    incidents.push(doc);
  }

  const incActiveMed = incidents[1]; // RESQ-2026-1002
  const incResolvedFlood = incidents[4]; // RESQ-2026-1005
  const incResolvedRoad = incidents[5]; // RESQ-2026-1006

  // 9. Seed Assignments
  const activeAssignment = await Assignment.create({
    incidentId: incActiveMed._id,
    teamId: medTeam._id,
    assignedBy: admin._id,
    status: 'en_route',
    recommendationSnapshot: {
      score: 91,
      distanceKm: 3.4,
      estimatedMinutes: 9,
      specializationMatch: 'exact',
      reasons: ['Exact medical_rescue match', 'Nearest available trauma unit (3.4 km)'],
    },
    acceptedAt: minsAgo(36),
    enRouteAt: minsAgo(32),
    missionNotes: [
      {
        note: 'High-clearance ALS ambulance departed Edappally base via bypass corridor.',
        authorId: byEmail['rescue.medical@resq-demo.local']._id,
        authorName: 'Lt. Meera Pillai',
        createdAt: minsAgo(32),
      },
    ],
  });

  incActiveMed.activeAssignmentId = activeAssignment._id;
  await incActiveMed.save();

  medTeam.activeIncidentId = incActiveMed._id;
  await medTeam.save();

  // Historical completed assignments for response time analytics
  await Assignment.insertMany([
    {
      incidentId: incResolvedFlood._id,
      teamId: floodTeam._id,
      assignedBy: admin._id,
      status: 'completed',
      createdAt: new Date(daysAgo(2).getTime() - 45 * 60000),
      acceptedAt: new Date(daysAgo(2).getTime() - 42 * 60000),
      enRouteAt: new Date(daysAgo(2).getTime() - 39 * 60000),
      arrivedAt: new Date(daysAgo(2).getTime() - 27 * 60000),
      rescueStartedAt: new Date(daysAgo(2).getTime() - 25 * 60000),
      completedAt: daysAgo(2),
      completionReport: {
        rescuedCount: 12,
        injuredAssisted: 0,
        summary: 'All 12 residents evacuated via inflatable rescue boats to Town Hall Relief Camp.',
        followUpRequired: false,
        submittedAt: daysAgo(2),
      },
    },
    {
      incidentId: incResolvedRoad._id,
      teamId: medTeam._id,
      assignedBy: admin._id,
      status: 'completed',
      createdAt: new Date(daysAgo(18).getTime() - 30 * 60000),
      acceptedAt: new Date(daysAgo(18).getTime() - 28 * 60000),
      enRouteAt: new Date(daysAgo(18).getTime() - 25 * 60000),
      arrivedAt: new Date(daysAgo(18).getTime() - 16 * 60000),
      rescueStartedAt: new Date(daysAgo(18).getTime() - 15 * 60000),
      completedAt: daysAgo(18),
      completionReport: {
        rescuedCount: 5,
        injuredAssisted: 2,
        summary: 'Two injured passengers stabilized on-site and transported to District Hospital.',
        followUpRequired: true,
        submittedAt: daysAgo(18),
      },
    },
  ]);

  // 10. Seed Incident Updates
  await IncidentUpdate.insertMany([
    {
      incidentId: incidents[0]._id,
      previousStatus: '',
      newStatus: 'submitted',
      updatedBy: citizen1._id,
      updatedByRole: 'citizen',
      note: 'One-Tap SOS alert triggered from Aluva Ward 14.',
      isPublicToCitizen: true,
    },
    {
      incidentId: incidents[0]._id,
      previousStatus: 'submitted',
      newStatus: 'awaiting_assignment',
      updatedBy: admin._id,
      updatedByRole: 'admin',
      note: 'Verified high water level via control room telemetry; awaiting swift-water boat assignment.',
      isPublicToCitizen: true,
    },
    {
      incidentId: incActiveMed._id,
      previousStatus: '',
      newStatus: 'submitted',
      updatedBy: citizen2._id,
      updatedByRole: 'citizen',
      note: 'Medical emergency report submitted.',
      isPublicToCitizen: true,
    },
    {
      incidentId: incActiveMed._id,
      previousStatus: 'awaiting_assignment',
      newStatus: 'team_assigned',
      updatedBy: admin._id,
      updatedByRole: 'admin',
      note: 'Assigned Bravo Rapid Medical Response (TEAM-MED-02).',
      isPublicToCitizen: true,
    },
    {
      incidentId: incActiveMed._id,
      previousStatus: 'team_assigned',
      newStatus: 'team_en_route',
      updatedBy: byEmail['rescue.medical@resq-demo.local']._id,
      updatedByRole: 'rescue_team',
      note: 'ALS ambulance en route to Kalamassery South Junction.',
      isPublicToCitizen: true,
    },
  ]);

  // 11. Seed Resource Allocation Ledger
  await ResourceAllocation.insertMany([
    {
      resourceId: resources[0]._id,
      type: 'distribution',
      sourceShelterId: shelter1._id,
      quantity: 150,
      status: 'distributed',
      allocatedBy: byEmail['shelter@resq-demo.local']._id,
      notes: 'Evening meal distribution at Ernakulam Town Hall Flood Relief Camp.',
    },
    {
      resourceId: resources[2]._id,
      type: 'mission_allocation',
      incidentId: incActiveMed._id,
      assignmentId: activeAssignment._id,
      quantity: 5,
      status: 'allocated',
      allocatedBy: admin._id,
      notes: 'Emergency ORS and cardiac support kits dispatched with Bravo Medical Unit.',
    },
  ]);

  // 12. Seed Notifications & Initial Audit Log
  await Notification.insertMany([
    {
      recipientId: admin._id,
      recipientRole: 'admin',
      type: 'new_emergency',
      severity: 'critical',
      title: 'SOS ALERT: RESQ-2026-1001',
      message: 'Family of 7 trapped on rooftop in Aluva Ward 14 — Recommended Priority: CRITICAL.',
      relatedIncidentId: incidents[0]._id,
    },
    {
      recipientId: admin._id,
      recipientRole: 'admin',
      type: 'resource_shortage',
      severity: 'warning',
      title: 'Resource Low Stock: Emergency Essential Medicine & ORS Kits',
      message: 'Only 18 kits remaining at Aluva Polytechnic Elevated Relief Shelter (threshold: 25).',
    },
    {
      recipientId: citizen1._id,
      recipientRole: 'citizen',
      type: 'emergency_verified',
      severity: 'success',
      title: 'Emergency Verified: RESQ-2026-1001',
      message: 'Your SOS report has been verified and queued for immediate flood rescue team dispatch.',
      relatedIncidentId: incidents[0]._id,
    },
    {
      recipientId: byEmail['rescue.medical@resq-demo.local']._id,
      recipientRole: 'rescue_team',
      type: 'team_assigned',
      severity: 'critical',
      title: 'Active Mission: RESQ-2026-1002',
      message: 'Medical emergency at Kalamassery South Junction. Currently marked En Route.',
      relatedIncidentId: incActiveMed._id,
    },
  ]);

  await AuditLog.create({
    actorId: admin._id,
    actorRole: 'admin',
    actorEmail: admin.email,
    action: 'DEMO_SEED_COMPLETED',
    entityType: 'System',
    description: 'Initialized ResQ demonstration dataset (Kochi Flood Rescue primary scenario)',
  });

  if (!silent) {
    console.log('\n[ResQ Seed] Demo database seeded successfully!');
    console.log('Demo Password for all accounts:', DEMO_PASSWORD);
    console.log('------------------------------------------------------------');
    console.log('Admin:             admin@resq-demo.local');
    console.log('Citizen:           citizen@resq-demo.local');
    console.log('Rescue Team:       rescue.flood@resq-demo.local');
    console.log('Rescue Team (Med): rescue.medical@resq-demo.local');
    console.log('Volunteer:         volunteer@resq-demo.local');
    console.log('Hospital Admin:    hospital@resq-demo.local');
    console.log('Relief Camp Admin: shelter@resq-demo.local');
    console.log('------------------------------------------------------------\n');
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => mongoose.disconnect())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[ResQ Seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase, DEMO_PASSWORD };
