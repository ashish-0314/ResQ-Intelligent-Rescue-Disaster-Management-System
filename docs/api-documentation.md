# ResQ – REST API & Real-Time Socket.IO Documentation

> **Interactive Swagger/OpenAPI 3.0 Spec:** Available at `http://localhost:5000/api/docs` (JSON spec at `/api/docs.json`) when the backend server is running.

## Authentication & Authorization
All protected endpoints require an `Authorization: Bearer <JWT>` header obtained from `/api/auth/login` or `/api/auth/register`.
Role-based access control (RBAC) is strictly enforced on the server via `authenticate`, `authorizeRoles(...)`, and `requireApprovedAccount` middleware.

---

## 1. Health & Auth Endpoints (`/api/auth`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server operational status, AI provider mode, and prototype notice |
| `POST` | `/api/auth/register` | Public | Register `citizen`, `rescue_team`, `volunteer`, `hospital_admin`, or `relief_camp_admin` (blocks `admin` self-registration) |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and return JWT + user + role profile |
| `POST` | `/api/auth/forgot-password` | Public | Generate time-limited SHA-256 hashed reset token |
| `POST` | `/api/auth/reset-password` | Public | Reset password using valid reset token |
| `GET` | `/api/auth/me` | Authenticated | Return active user & linked operational profile |
| `PATCH` | `/api/auth/profile` | Authenticated | Update name, phone, address, location, notification preferences |
| `PATCH` | `/api/auth/change-password` | Authenticated | Verify current password and hash new password |
| `POST` | `/api/auth/logout` | Authenticated | Record logout audit event |

## 2. User & Approval Management (`/api/users`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/users` | `admin` | Paginated user listing with `role`, `verificationStatus`, and `search` filters |
| `PATCH` | `/api/users/:id/verification` | `admin` | Approve/reject responder account and synchronize linked operational collection |
| `PATCH` | `/api/users/:id/active` | `admin` | Activate or deactivate user account |

## 3. Incident Reporting, Verification, Prioritization & AI (`/api/incidents`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/incidents` | `citizen`, `admin`, `volunteer` | Submit One-Tap SOS or detailed report (supports multipart image uploads up to 5 files × 5 MB, JPEG/PNG/WebP), generates unique `RESQ-YYYY-...` ID and explains priority score |
| `GET` | `/api/incidents` | Authenticated | List incidents with pagination, `status`, `category`, `severity`, `priority`, `search`, and geospatial (`lat`, `lng`, `radiusKm`) filters (citizens restricted to own reports) |
| `GET` | `/api/incidents/:id` | Authenticated | Get incident detail, live priority score, chronological `IncidentUpdate` timeline, and assignments (strictly checks citizen ownership) |
| `PATCH` | `/api/incidents/:id/verify` | `admin` | Mark `under_verification`, `verify` (`awaiting_assignment`), or `reject` (requires reason) |
| `PATCH` | `/api/incidents/:id/priority` | `admin` | Override recommended priority level with mandatory justification |
| `PATCH` | `/api/incidents/:id/cancel` | `citizen` (owner), `admin` | Cancel an open emergency request |
| `POST` | `/api/incidents/:id/ai-analyze` | `admin` | Run PII-scrubbed Gemini AI / deterministic NLP fallback analysis (advisory only) |

## 4. Rescue Teams & Crew Roster (`/api/rescue-teams`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/rescue-teams` | `admin`, `rescue_team`, `hospital_admin`, `relief_camp_admin` | List rescue units with specialization, availability, and geospatial filters |
| `GET` | `/api/rescue-teams/me` | `rescue_team` | Get own rescue team profile, active mission, and crew roster |
| `PATCH` | `/api/rescue-teams/me` | `rescue_team` (approved) | Update profile, specialization, capacity, vehicle details, equipment, availability |
| `PATCH` | `/api/rescue-teams/me/location` | `rescue_team` (approved) | Update GeoJSON coordinates and broadcast live GPS to authorized Socket.IO rooms |
| `GET/POST/PATCH/DELETE` | `/api/rescue-teams/members` | `rescue_team` (approved) | Full CRUD management of `TeamMember` personnel records |

## 5. Intelligent Rescue Allocation & Missions (`/api/assignments`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/assignments/recommend/:incidentId` | `admin` | Rank nearby approved rescue teams using MongoDB `$geoNear`, specialization match, availability, capacity, readiness, and OSRM ETA |
| `POST` | `/api/assignments` | `admin` | Assign rescue team atomically (returns `409 Conflict` for unavailable teams unless `allowReassign=true`) |
| `GET` | `/api/assignments` | `admin`, `rescue_team` | List assignments (teams see only their own missions) |
| `PATCH` | `/api/assignments/:id/status` | `rescue_team` (approved), `admin` | Advance mission workflow (`assigned -> accepted -> en_route -> arrived -> rescue_in_progress -> completed`, or `rejected` with reason) and submit completion report |
| `POST` | `/api/assignments/:id/notes` | `rescue_team` (approved), `admin` | Append timestamped field note to mission record |

## 6. Routing (`/api/routing`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/routing/calculate` | Authenticated | Query OSRM for primary & alternative driving routes between `originLat/Lng` and `destLat/Lng`, falling back to Haversine estimation when offline. Always attaches `routeStatus: 'ESTIMATED_UNVERIFIED'` and disaster safety warning. |

## 7. Resources, Hospitals, Shelters, Volunteers, Zones & Analytics

| Base Path | Key Endpoints | Roles | Capabilities |
|---|---|---|---|
| `/api/resources` | `GET /`, `POST /`, `PATCH /:id`, `POST /allocate`, `GET /allocations` | `admin`, `relief_camp_admin` | Inventory CRUD, atomic stock decrement preventing negative quantities, mission allocation, distribution, inter-camp transfers, low-stock alerts |
| `/api/hospitals` | `GET /`, `GET /me`, `PATCH /:id` | All (read), `hospital_admin`/`admin` (write) | Geospatial nearby hospital lookup, live bed/ICU/ambulance capacity updates with `lastCapacityUpdatedAt` |
| `/api/shelters` | `GET /`, `GET /me`, `PATCH /:id` | All (read), `relief_camp_admin`/`admin` (write) | Geospatial nearby shelter lookup, occupancy, food/water/medical updates with `lastCapacityUpdatedAt` |
| `/api/volunteers` | `GET /`, `GET /me`, `PATCH /me`, `POST /:id/tasks`, `PATCH /tasks/:taskId` | `admin`, `relief_camp_admin`, `volunteer` | Enforces verified + training-certified eligibility before operational task assignment |
| `/api/notifications` | `GET /`, `PATCH /:id/read`, `PATCH /read-all`, `POST /broadcast-warning` | Authenticated (`admin` for broadcast) | Role-scoped alert inbox & emergency area warnings |
| `/api/high-risk-zones` | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` | Authenticated (read), `admin` (write) | Flood/disaster hazard map overlays & advisories |
| `/api/analytics` | `GET /dashboard`, `GET /ai-trends`, `GET /audit-logs` | `admin` | Live KPI aggregations, response-time metrics, AI trend summaries, paginated immutable audit logs |

---

## 8. Socket.IO Real-Time Protocol

- **Handshake Auth:** Client connects with `auth: { token: '<JWT>' }`. Unauthenticated connections are rejected.
- **Automatic Private Rooms:** Every socket joins `user:<userId>` and `role:<role>`; admins additionally join `admin:tracking`.
- **Authorized Incident Room (`incident:join`):** Server verifies user is either `admin`, the incident's own `reporterId`, or the currently `assignedTeamId` before admitting to `incident:<incidentId>`.
- **Live GPS Broadcast (`team:location:update` → `team:location:broadcast`):** Approved rescue teams send `{ lat, lng, isSimulated }`. Coordinates are saved to MongoDB and emitted ONLY to `admin:tracking` and (while mission is open) `incident:<activeIncidentId>`. Broadcasting ceases once the incident reaches `resolved`/`rejected`/`cancelled`.
