# ResQ – System Architecture Specification

> **Academic Prototype Notice:** ResQ is an academic capstone prototype developed for B.Tech CSE demonstration and evaluation. It is **not** a certified emergency dispatch service and must not be used in place of official emergency services (e.g., 112 / 911 / NDRF).

## 1. Architectural Overview

ResQ adopts a modular **three-tier Client-Server + Real-Time Event Architecture** built on the MERN stack (MongoDB, Express.js, React.js, Node.js) augmented by **Socket.IO** for bidirectional event streaming, **MongoDB Geospatial Indexing (`2dsphere`)** for spatial dispatch, **OpenStreetMap / OSRM** for mapping and estimated routing, and an optional **Google Gemini API** adapter with a deterministic rule-based fallback.

### High-Level Layers

1. **Presentation Layer (`client/`)**
   - Single-Page Application built with React, Vite, Tailwind CSS, and React Router.
   - Six role-isolated dashboard workspaces (`Citizen`, `Administrator`, `Rescue Team`, `Volunteer`, `Hospital Administrator`, `Relief Camp Administrator`).
   - Interactive GIS command map via `react-leaflet` + OpenStreetMap tiles, supporting multi-layer filtering, click-to-locate, live team markers, high-risk zone circles, and estimated route polylines.
   - Analytics visualizations powered by Recharts.
   - Centralized API service layer (`client/src/services/api.js`) with Axios JWT interceptors and Socket.IO context (`client/src/context/SocketContext.jsx`).

2. **Application & Real-Time Layer (`server/`)**
   - RESTful API built with Express.js, Helmet security headers, CORS whitelist, express-rate-limit, Morgan request logging, Multer validated uploads, and Swagger/OpenAPI 3.0 documentation (`/api/docs`).
   - Authentication & RBAC middleware enforcing JWT signature validation, account verification state checks, and strict role guards on every protected endpoint.
   - Domain Services:
     - **Priority Engine (`services/priorityService.js`)**: Configurable weighted multi-factor scoring algorithm (`Critical`, `High`, `Medium`, `Low`) with transparent score breakdown and admin override support.
     - **Rescue Allocation Engine (`services/allocationService.js`)**: MongoDB `$geoNear` / Haversine spatial ranking combined with specialization match, capacity, equipment readiness, availability, and OSRM estimated travel time.
     - **Routing Service (`services/routingService.js`)**: Integrates OSRM for primary & alternative routes with explicit `ESTIMATED_UNVERIFIED` safety disclaimers and Haversine fallback when offline.
     - **AI Analysis Service (`services/aiService.js`)**: PII-scrubbed Gemini REST API integration with deterministic NLP fallback for incident classification, entity extraction, summarization, severity suggestion, and historical trend analysis.
     - **Notification & Socket Service (`sockets/socketManager.js`, `services/notificationService.js`)**: Authenticated Socket.IO rooms (`role:<role>`, `user:<userId>`, `incident:<incidentId>`, `admin:tracking`) ensuring strict privacy of live GPS coordinates and role-scoped alerts.
     - **Audit Service (`services/auditService.js`)**: Immutable operational audit trail for all critical state transitions.

3. **Data Persistence Layer (MongoDB + Mongoose)**
   - 14 structured MongoDB collections with Mongoose schema validation, `2dsphere` geospatial indexes, unique codes, compound query indexes, pagination, and atomic conditional updates / MongoDB transaction helper.

## 2. Folder Structure

```text
ResQ/
├── client/                     # React + Vite + Tailwind Frontend
│   ├── src/
│   │   ├── assets/
│   │   ├── components/         # Reusable UI, Map, Charts, Notifications, Modals
│   │   ├── context/            # AuthContext, SocketContext, ToastContext
│   │   ├── hooks/              # Geolocation, Polling, Responsive hooks
│   │   ├── layouts/            # DashboardLayout, AuthLayout
│   │   ├── pages/
│   │   │   ├── auth/           # Login, Register, ForgotPassword, Profile
│   │   │   ├── citizen/        # CitizenDashboard, SOSReport, IncidentDetail, NearbyFacilities
│   │   │   ├── admin/          # CommandCenter, Incidents, Approvals, Resources, Analytics, AuditLogs, HighRiskZones
│   │   │   ├── rescue/         # RescueDashboard, MissionDetail, TeamManagement
│   │   │   ├── volunteer/      # VolunteerDashboard
│   │   │   ├── hospital/       # HospitalDashboard
│   │   │   └── shelter/        # ShelterDashboard
│   │   ├── routes/             # ProtectedRoute, RoleRoute
│   │   ├── services/           # Axios API modules
│   │   ├── styles/
│   │   └── utils/              # Formatters, status metadata, geo helpers
├── server/                     # Node.js + Express + Socket.IO Backend
│   ├── config/                 # db.js, env.js, swagger.js, priorityConfig.js
│   ├── controllers/            # Thin HTTP request handlers
│   ├── middleware/             # auth.js, rbac.js, errorHandler.js, upload.js, rateLimiter.js, validate.js
│   ├── models/                 # 14 Mongoose schemas
│   ├── routes/                 # Modular REST routers
│   ├── services/               # Priority, Allocation, Routing, AI, Notification, Audit, Transaction helper
│   ├── sockets/                # Socket.IO auth, room authorization, live GPS relay
│   ├── utils/                  # AppError, idGenerator, geoUtils, piiScrubber
│   ├── validators/             # Request payload validators
│   ├── seed/                   # Demo flood-rescue + multi-disaster seed script
│   ├── tests/                  # Automated integration & unit tests
│   └── server.js               # Entry point
├── docs/
│   ├── diagrams/               # 11 editable .mmd sources + exported PNG/SVG
│   ├── database-design.md
│   ├── api-documentation.md
│   ├── system-architecture.md
│   └── project-report.md
├── report/
│   ├── ResQ_Capstone_Report.docx
│   └── ResQ_Capstone_Report.pdf
├── README.md
├── .gitignore
└── .env.example
```

## 3. Core Workflows

### 3.1 Emergency Reporting & Verification Lifecycle
1. Citizen triggers One-Tap SOS or submits detailed report (GPS or map-picked GeoJSON coordinates + optional validated images).
2. Backend validates payload, generates unique `emergencyId` (`RESQ-YYYY-XXXX`), computes initial **Priority Recommendation**, saves `Incident` and initial `IncidentUpdate`, logs to `AuditLog`, and emits `new_emergency` to `role:admin`.
3. Only after HTTP `201 Created` acknowledgement does the UI show the SOS Confirmation screen with the Emergency ID.
4. Administrator reviews report (optionally invoking AI Analysis), verifies or rejects (with reason), optionally overrides priority/severity, and advances status to `verified` / `awaiting_assignment`.

### 3.2 Intelligent Team Allocation & Mission Lifecycle
1. Administrator queries `GET /api/assignments/recommend/:incidentId`.
2. Allocation Engine filters `approved` and `available` teams, computes proximity (`$geoNear` / Haversine + optional OSRM ETA), specialization match, capacity fit, and equipment readiness.
3. Administrator confirms assignment. Backend atomically transitions team to `on_mission` (preventing double-booking), creates `Assignment`, updates `Incident` to `team_assigned`, and notifies the rescue team and reporting citizen.
4. Rescue team progresses mission: `assigned -> accepted -> en_route -> arrived -> rescue_in_progress -> completed` (or `rejected` with reason, returning incident to `awaiting_assignment` and team to `available`).
5. While active (`accepted` through `rescue_in_progress`), the team broadcasts GPS coordinates over Socket.IO (`team:location:update`). Coordinates are authorized and relayed strictly to `admin:tracking` and the specific `incident:<incidentId>` room (which only admits admins, the assigned team, and the incident's own reporter). When status reaches `completed`, broadcasting automatically terminates.

## 4. Security & Privacy Controls
- Passwords hashed with `bcrypt` (12 salt rounds); JWTs signed with HMAC-SHA256 (`HS256`).
- Every protected route enforces `authenticate` + `authorizeRoles(...)` on the server; frontend route guards are strictly UX-level.
- Operational role accounts (`rescue_team`, `volunteer`, `hospital_admin`, `relief_camp_admin`) require administrator approval (`verificationStatus === 'approved'`) before exercising operational write privileges.
- Multer enforces strict MIME/extension allowlists (`image/jpeg`, `image/png`, `image/webp`) and a 5 MB per-file limit.
- Before sending incident text to Gemini API, `piiScrubber` strips phone numbers, emails, and reporter names.
- All route outputs from OSRM carry an explicit `routeSafetyWarning` reminding operators that estimated routes are not verified hazard-free during active disasters.

## 5. Development Milestones
- **Milestone 1 (Architecture & Database):** Workspace setup, architecture docs, database schema design, all 14 Mongoose models & indexes.
- **Milestone 2 (Core Backend & RBAC):** Auth, RBAC, Users, Incidents, Priority Engine, Uploads, Audit Logs, Swagger setup.
- **Milestone 3 (Operational & Intelligent Modules):** Rescue Teams, Team Members, Intelligent Allocation, OSRM Routing, Resources & Transfers, Hospitals, Shelters, Volunteers, High-Risk Zones, Analytics, AI Analysis.
- **Milestone 4 (Real-Time Layer):** Socket.IO JWT auth, room authorization, live GPS tracking relay, real-time notification center.
- **Milestone 5 (Frontend Application):** Shared design system, Axios/Socket providers, Leaflet command map, all 6 role dashboards, Recharts analytics.
- **Milestone 6 (Seeding & Verification):** Realistic flood-rescue demo seed script, automated backend test suite, end-to-end build & live API verification.
- **Milestone 7 (Diagrams & Academic Report):** 11 Mermaid diagrams exported to crisp PNG/SVG, synchronized markdown docs, and formatted 28–30 page Word (`.docx`) and PDF capstone report with verified page count.
