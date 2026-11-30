# ResQ – Database Design Document

## 1. Database Selection & Architecture

ResQ uses **MongoDB** (document-oriented NoSQL database) accessed through **Mongoose ODM**. MongoDB is well-suited for disaster management because:
- Native **GeoJSON (`Point`)** storage and **`2dsphere` geospatial indexes** allow sub-millisecond proximity queries (`$geoNear`, `$nearSphere`) for matching rescue teams, hospitals, shelters, and high-risk zones to emergencies.
- Flexible nested sub-documents cleanly capture structured snapshots such as priority score breakdowns, AI advisory payloads, vehicle/equipment checklists, and completion reports alongside normalized `ObjectId` references.
- Compound indexes and atomic conditional updates (plus multi-document transactions when deployed on a MongoDB replica set) guarantee consistency across team assignments and resource inventory allocations.

### Transaction & Atomicity Strategy
`server/services/transactionHelper.js` checks whether the connected MongoDB topology supports multi-document ACID transactions (replica set / mongos). When supported, critical multi-collection workflows (team assignment, resource allocation, inter-camp resource transfer) execute inside a Mongoose `ClientSession` transaction. On standalone development instances, the helper safely executes using atomic conditional `findOneAndUpdate` predicates (e.g., `{ _id: resourceId, availableQuantity: { $gte: quantity } }` and `{ _id: teamId, availabilityStatus: 'available' }`) with compensating rollback on failure so inventory can never go negative and teams can never be double-booked.

---

## 2. Collections Summary (14 Collections)

| # | Collection Name | Mongoose Model | Primary Purpose | Key Indexes |
|---|---|---|---|---|
| 1 | `users` | `User` | Identity, credentials, RBAC role, approval status | `email` (unique), `{ role, verificationStatus }`, `location` (`2dsphere`) |
| 2 | `incidents` | `Incident` | Citizen emergency/SOS reports & lifecycle state | `emergencyId` (unique), `location` (`2dsphere`), `{ status, severity, createdAt }`, `reporterId` |
| 3 | `rescueteams` | `RescueTeam` | Rescue units, specialization, equipment, live GPS | `teamCode` (unique), `userId` (unique), `currentLocation` (`2dsphere`), `{ availabilityStatus, verificationStatus }` |
| 4 | `teammembers` | `TeamMember` | Personnel roster belonging to each rescue team | `{ teamId, status }` |
| 5 | `assignments` | `Assignment` | Mission dispatch records linking incidents & teams | `{ incidentId, status }`, `{ teamId, status }` |
| 6 | `resources` | `Resource` | Relief & rescue inventory with stock thresholds | `resourceCode` (unique), `{ category, status }`, `location` (`2dsphere`), `managedByShelterId` |
| 7 | `resourceallocations` | `ResourceAllocation` | Ledger of allocations, distributions, transfers, restocks | `{ resourceId, createdAt }`, `incidentId`, `{ sourceShelterId, targetShelterId }` |
| 8 | `hospitals` | `Hospital` | Verified medical facilities, beds, ICU, ambulances | `hospitalCode` (unique), `location` (`2dsphere`), `{ verificationStatus, acceptingPatients }` |
| 9 | `shelters` | `Shelter` | Relief camps, occupancy, food/water/medical status | `campCode` (unique), `location` (`2dsphere`), `{ verificationStatus, status }` |
| 10 | `volunteers` | `Volunteer` | Verified volunteers, skills, availability, tasks | `volunteerCode` (unique), `userId` (unique), `location` (`2dsphere`), `{ verificationStatus, availabilityStatus }` |
| 11 | `notifications` | `Notification` | Role/user-targeted real-time & persistent alerts | `{ recipientId, isRead, createdAt }`, `recipientRole` |
| 12 | `incidentupdates` | `IncidentUpdate` | Chronological status timeline per incident | `{ incidentId, createdAt }` |
| 13 | `auditlogs` | `AuditLog` | Immutable security & operational audit log | `{ createdAt }`, `{ actorId, action }`, `{ entityType, entityId }` |
| 14 | `highriskzones` | `HighRiskZone` | Hazard polygons/circles (flood zones, unstable zones) | `center` (`2dsphere`), `{ active, riskLevel }` |

---

## 3. Detailed Collection Schemas

### 3.1 `users` (`User`)
- `_id`: `ObjectId` (PK)
- `fullName`: `String` (required, 2–100 chars)
- `email`: `String` (required, unique, lowercase, validated email)
- `passwordHash`: `String` (required, bcrypt hash, `select: false`)
- `phone`: `String` (required)
- `role`: `Enum` (`citizen`, `admin`, `rescue_team`, `volunteer`, `hospital_admin`, `relief_camp_admin`)
- `verificationStatus`: `Enum` (`pending`, `approved`, `rejected`) — Citizens default to `approved`; operational roles default to `pending` until admin approval.
- `rejectionReason`: `String`
- `isActive`: `Boolean` (default `true`)
- `isEmailVerified`: `Boolean` (default `true` in demo mode; verification token supported)
- `resetPasswordTokenHash`: `String` (`select: false`)
- `resetPasswordExpires`: `Date` (`select: false`)
- `address`: `String`
- `location`: GeoJSON `Point` (`coordinates: [lng, lat]`)
- `notificationPreferences`: `{ browserAlerts: Boolean, emailAlerts: Boolean }`
- `lastLoginAt`: `Date`
- `createdAt`, `updatedAt`: `Date` (timestamps)

### 3.2 `incidents` (`Incident`)
- `_id`: `ObjectId` (PK)
- `emergencyId`: `String` (unique, e.g., `RESQ-2026-0001`)
- `reporterId`: `ObjectId` (ref `User`, required)
- `isSOS`: `Boolean` (default `false`)
- `category`: `Enum` (`flood`, `earthquake`, `fire`, `road_accident`, `medical`, `building_collapse`, `missing_person`, `other`)
- `title`: `String` (required)
- `description`: `String` (required)
- `location`: GeoJSON `Point` (`2dsphere`, required)
- `address`: `String`
- `images`: `[{ url, filename, mimeType, size, uploadedAt }]`
- `affectedCount`: `Number` (min `1`, default `1`)
- `injuredCount`: `Number` (min `0`, default `0`)
- `peopleTrapped`: `Boolean` (default `false`)
- `immediateLifeThreat`: `Boolean` (default `false`)
- `vulnerableGroups`: `[Enum('children','elderly','pregnant','disabled','chronically_ill')]`
- `contactName`: `String`
- `contactPhone`: `String`
- `status`: `Enum` (`submitted`, `under_verification`, `verified`, `awaiting_assignment`, `team_assigned`, `team_en_route`, `team_arrived`, `rescue_in_progress`, `resolved`, `rejected`, `cancelled`)
- `severity`: `Enum` (`critical`, `high`, `medium`, `low`)
- `priorityRecommendation`: `{ level, score, breakdown: Map/Object, reasons: [String], calculatedAt }`
- `priorityOverride`: `{ level, reason, overriddenBy (ref User), overriddenAt }`
- `aiAnalysis`: `{ suggestedCategory, suggestedSeverity, summary, extractedInfo, confidence, source, reviewedBy (ref User), reviewedAt, analyzedAt }`
- `assignedTeamId`: `ObjectId` (ref `RescueTeam`)
- `activeAssignmentId`: `ObjectId` (ref `Assignment`)
- `verifiedBy`: `ObjectId` (ref `User`), `verifiedAt`: `Date`
- `rejectionReason`: `String`
- `resolvedAt`: `Date`
- `createdAt`, `updatedAt`: `Date`

### 3.3 `rescueteams` (`RescueTeam`)
- `_id`: `ObjectId` (PK)
- `userId`: `ObjectId` (ref `User`, unique, required)
- `teamCode`: `String` (unique, e.g., `TEAM-FL-01`)
- `name`: `String` (required)
- `leaderName`: `String` (required)
- `leaderPhone`: `String` (required)
- `specialization`: `Enum` (`flood_rescue`, `fire_rescue`, `medical_rescue`, `search_and_rescue`, `disaster_recovery`)
- `secondarySpecializations`: `[String]`
- `capacity`: `Number` (max simultaneous evacuees/rescue capacity, default `12`)
- `availabilityStatus`: `Enum` (`available`, `busy`, `on_mission`, `offline`, `maintenance`)
- `verificationStatus`: `Enum` (`pending`, `approved`, `rejected`)
- `vehicleDetails`: `{ vehicleType, registrationNumber, passengerCapacity, operational }`
- `equipment`: `[{ name, quantity, status }]`
- `baseAddress`: `String`
- `currentLocation`: GeoJSON `Point` (`2dsphere`)
- `lastLocationUpdate`: `Date`
- `activeIncidentId`: `ObjectId` (ref `Incident`)
- `completedMissionsCount`: `Number` (default `0`)
- `averageResponseMinutes`: `Number` (default `0`)
- `createdAt`, `updatedAt`: `Date`

### 3.4 `teammembers` (`TeamMember`)
- `_id`: `ObjectId` (PK)
- `teamId`: `ObjectId` (ref `RescueTeam`, required)
- `fullName`: `String` (required)
- `role`: `String` (e.g., `Boat Operator`, `Paramedic`, `Diver`, `Navigator`)
- `phone`: `String`
- `certification`: `String`
- `bloodGroup`: `String`
- `status`: `Enum` (`active`, `standby`, `inactive`)
- `createdAt`, `updatedAt`: `Date`

### 3.5 `assignments` (`Assignment`)
- `_id`: `ObjectId` (PK)
- `incidentId`: `ObjectId` (ref `Incident`, required)
- `teamId`: `ObjectId` (ref `RescueTeam`, required)
- `assignedBy`: `ObjectId` (ref `User`, required)
- `status`: `Enum` (`assigned`, `accepted`, `en_route`, `arrived`, `rescue_in_progress`, `completed`, `rejected`, `reassigned`, `cancelled`)
- `recommendationSnapshot`: `{ score, distanceKm, estimatedMinutes, specializationMatch, reasons: [String] }`
- `rejectionReason`: `String`
- `acceptedAt`, `enRouteAt`, `arrivedAt`, `rescueStartedAt`, `completedAt`: `Date`
- `missionNotes`: `[{ note, authorId (ref User), authorName, createdAt }]`
- `completionReport`: `{ rescuedCount, injuredAssisted, summary, followUpRequired, submittedAt }`
- `createdAt`, `updatedAt`: `Date`

### 3.6 `resources` (`Resource`)
- `_id`: `ObjectId` (PK)
- `resourceCode`: `String` (unique)
- `name`: `String` (required)
- `category`: `Enum` (`food_packets`, `drinking_water`, `medicines`, `first_aid_kits`, `rescue_boats`, `ambulances`, `tents`, `blankets`, `rescue_equipment`)
- `unit`: `String` (e.g., `packets`, `liters`, `kits`, `units`)
- `totalQuantity`: `Number` (min `0`)
- `availableQuantity`: `Number` (min `0`)
- `allocatedQuantity`: `Number` (min `0`)
- `reorderThreshold`: `Number` (default `10`)
- `status`: `Enum` (`in_stock`, `low_stock`, `out_of_stock`) — derived automatically in pre-save hook
- `managedByShelterId`: `ObjectId` (ref `Shelter`)
- `storageLocationName`: `String`
- `location`: GeoJSON `Point` (`2dsphere`)
- `lastRestockedAt`: `Date`
- `createdAt`, `updatedAt`: `Date`

### 3.7 `resourceallocations` (`ResourceAllocation`)
- `_id`: `ObjectId` (PK)
- `resourceId`: `ObjectId` (ref `Resource`, required)
- `type`: `Enum` (`mission_allocation`, `camp_transfer`, `distribution`, `restock`)
- `incidentId`: `ObjectId` (ref `Incident`)
- `assignmentId`: `ObjectId` (ref `Assignment`)
- `sourceShelterId`: `ObjectId` (ref `Shelter`)
- `targetShelterId`: `ObjectId` (ref `Shelter`)
- `quantity`: `Number` (min `1`, required)
- `status`: `Enum` (`allocated`, `in_transit`, `distributed`, `returned`, `completed`)
- `allocatedBy`: `ObjectId` (ref `User`, required)
- `notes`: `String`
- `createdAt`, `updatedAt`: `Date`

### 3.8 `hospitals` (`Hospital`)
- `_id`: `ObjectId` (PK)
- `userId`: `ObjectId` (ref `User`, required)
- `hospitalCode`: `String` (unique)
- `name`: `String` (required)
- `registrationNumber`: `String` (required)
- `verificationStatus`: `Enum` (`pending`, `approved`, `rejected`)
- `address`: `String` (required)
- `location`: GeoJSON `Point` (`2dsphere`, required)
- `contactPhone`: `String` (required)
- `emergencyPhone`: `String`
- `totalBeds`: `Number` (min `0`)
- `availableBeds`: `Number` (min `0`)
- `icuBedsAvailable`: `Number` (min `0`)
- `emergencyCapacity`: `Number` (min `0`)
- `ambulancesTotal`: `Number` (min `0`)
- `ambulancesAvailable`: `Number` (min `0`)
- `facilities`: `[String]`
- `acceptingPatients`: `Boolean` (default `true`)
- `lastCapacityUpdatedAt`: `Date`
- `createdAt`, `updatedAt`: `Date`

### 3.9 `shelters` (`Shelter`)
- `_id`: `ObjectId` (PK)
- `userId`: `ObjectId` (ref `User`, required)
- `campCode`: `String` (unique)
- `name`: `String` (required)
- `verificationStatus`: `Enum` (`pending`, `approved`, `rejected`)
- `address`: `String` (required)
- `location`: GeoJSON `Point` (`2dsphere`, required)
- `contactName`: `String`
- `contactPhone`: `String` (required)
- `totalCapacity`: `Number` (min `1`)
- `currentOccupancy`: `Number` (min `0`)
- `foodStatus`: `Enum` (`sufficient`, `limited`, `critical`)
- `drinkingWaterStatus`: `Enum` (`sufficient`, `limited`, `critical`)
- `medicalFacilitiesAvailable`: `Boolean`
- `facilities`: `[String]`
- `status`: `Enum` (`open`, `full`, `closed`)
- `lastCapacityUpdatedAt`: `Date`
- `createdAt`, `updatedAt`: `Date`

### 3.10 `volunteers` (`Volunteer`)
- `_id`: `ObjectId` (PK)
- `userId`: `ObjectId` (ref `User`, unique, required)
- `volunteerCode`: `String` (unique)
- `verificationStatus`: `Enum` (`pending`, `approved`, `rejected`)
- `idProofType`: `String`
- `idProofLast4`: `String`
- `skills`: `[String]`
- `trainingCertified`: `Boolean` (default `false`)
- `experienceYears`: `Number` (min `0`, default `0`)
- `availabilityStatus`: `Enum` (`available`, `on_task`, `unavailable`)
- `preferredServiceArea`: `String`
- `location`: GeoJSON `Point` (`2dsphere`)
- `emergencyContactName`: `String`
- `emergencyContactPhone`: `String`
- `tasks`: `[{ taskCode, title, description, incidentId (ref Incident), shelterId (ref Shelter), assignedBy (ref User), status (assigned|accepted|completed|declined), assignedAt, acceptedAt, completedAt, completionNotes }]`
- `completedTasksCount`: `Number` (default `0`)
- `createdAt`, `updatedAt`: `Date`

### 3.11 `notifications` (`Notification`)
- `_id`: `ObjectId` (PK)
- `recipientId`: `ObjectId` (ref `User`, required)
- `recipientRole`: `String`
- `type`: `Enum` (`new_emergency`, `emergency_verified`, `team_assigned`, `mission_accepted`, `team_approaching`, `team_arrived`, `rescue_completed`, `resource_shortage`, `volunteer_task`, `area_warning`, `account_status`)
- `severity`: `Enum` (`info`, `warning`, `critical`, `success`)
- `title`: `String` (required)
- `message`: `String` (required)
- `relatedIncidentId`: `ObjectId` (ref `Incident`)
- `relatedEntityType`: `String`
- `relatedEntityId`: `ObjectId`
- `isRead`: `Boolean` (default `false`)
- `readAt`: `Date`
- `createdAt`, `updatedAt`: `Date`

### 3.12 `incidentupdates` (`IncidentUpdate`)
- `_id`: `ObjectId` (PK)
- `incidentId`: `ObjectId` (ref `Incident`, required)
- `previousStatus`: `String`
- `newStatus`: `String` (required)
- `updatedBy`: `ObjectId` (ref `User`, required)
- `updatedByRole`: `String`
- `note`: `String`
- `locationSnapshot`: GeoJSON `Point`
- `isPublicToCitizen`: `Boolean` (default `true`)
- `createdAt`, `updatedAt`: `Date`

### 3.13 `auditlogs` (`AuditLog`)
- `_id`: `ObjectId` (PK)
- `actorId`: `ObjectId` (ref `User`)
- `actorRole`: `String`
- `actorEmail`: `String`
- `action`: `String` (required, e.g., `INCIDENT_VERIFIED`, `TEAM_ASSIGNED`, `PRIORITY_OVERRIDDEN`)
- `entityType`: `String` (required)
- `entityId`: `ObjectId`
- `description`: `String` (required)
- `metadata`: `Mixed`
- `ipAddress`: `String`
- `userAgent`: `String`
- `createdAt`, `updatedAt`: `Date`

### 3.14 `highriskzones` (`HighRiskZone`)
- `_id`: `ObjectId` (PK)
- `name`: `String` (required)
- `disasterType`: `Enum` (`flood`, `earthquake`, `fire`, `landslide`, `cyclone`, `industrial`, `other`)
- `riskLevel`: `Enum` (`critical`, `high`, `moderate`)
- `description`: `String`
- `center`: GeoJSON `Point` (`2dsphere`, required)
- `radiusMeters`: `Number` (min `50`, default `1000`)
- `advisoryMessage`: `String`
- `active`: `Boolean` (default `true`)
- `createdBy`: `ObjectId` (ref `User`, required)
- `createdAt`, `updatedAt`: `Date`
