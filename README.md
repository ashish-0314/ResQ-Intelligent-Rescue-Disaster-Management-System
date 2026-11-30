# ResQ – Intelligent Rescue & Disaster Management System

> **Academic Capstone Prototype Disclaimer:** ResQ is a B.Tech CSE final-year capstone project built for academic demonstration and evaluation. It is **not** a certified emergency dispatch system and must not be used in place of official national or local emergency services (e.g., 112 / 911 / NDRF). All seeded demo data uses synthetic placeholder identities and contact numbers.

## 1. Project Overview

**ResQ** is an integrated MERN-stack emergency response and disaster coordination platform connecting **Citizens**, **Administrators (Command Center)**, **Rescue Teams**, **Volunteers**, **Hospital Administrators**, and **Relief Camp Administrators**. While demonstrated primarily through a **Kochi / Ernakulam Flood Rescue** scenario, the platform supports 8 configurable emergency categories: Floods, Earthquakes, Fire Accidents, Road Accidents, Medical Emergencies, Building Collapses, Missing Persons, and Other Disasters.

## 2. Core Features

- **Role-Based Access Control (6 Roles):** JWT authentication, bcrypt password hashing (12 rounds), backend role guards, and administrator approval workflow for operational responders.
- **Citizen SOS & Reporting:** Prominent One-Tap SOS button (only confirms after backend HTTP `201` acknowledgement with unique `RESQ-YYYY-...` ID), detailed incident report form with GPS auto-detect, manual Leaflet map pin, validated image uploads, status timeline, and live assigned rescue team tracking.
- **Admin Command Center:** Real-time KPI dashboard, multi-layer interactive Leaflet map (incidents, live moving rescue teams, hospitals, shelters, high-risk hazard zones), incident verification/rejection, area warning broadcast, analytics charts, and immutable audit logs.
- **Explainable Priority Recommendation Engine:** Configurable 100-point weighted scoring across severity, category, trapped status, life threat, affected/injured count, vulnerable groups, and waiting time — with full reason breakdown and admin override capability.
- **Intelligent Rescue Team Allocation:** MongoDB `$geoNear` proximity search + specialization matching + availability/capacity/equipment readiness + OSRM travel time estimation, preventing double-booking of busy teams unless explicitly reassigned.
- **Real-Time GPS Tracking & Notifications (Socket.IO):** Authenticated WebSocket rooms enforcing strict location privacy; includes a built-in Demo Route GPS Simulator for rescue teams when field GPS hardware is unavailable.
- **Routing with Disaster Safety Disclaimers:** OSRM primary & alternative route visualization with Haversine offline fallback and explicit `ESTIMATED_UNVERIFIED` safety warnings.
- **Resource Inventory, Hospitals, Relief Camps & Volunteers:** Atomic stock updates preventing negative inventory, inter-camp resource transfers, low-stock alerts, live hospital bed/ambulance & shelter capacity timestamps, and verified/certified volunteer task dispatch.
- **Optional AI-Assisted Analysis:** PII-scrubbed Google Gemini API integration with deterministic NLP fallback for incident classification, entity extraction, operational summarization, and historical trend insights.

## 3. Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, React Leaflet + OpenStreetMap, Recharts, Lucide React, Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO, Mongoose ODM, JWT, bcryptjs, Multer, Helmet, express-rate-limit, express-validator, Swagger/OpenAPI 3.0
- **Database:** MongoDB (14 collections with `2dsphere` geospatial indexes, unique/compound indexes, and optional replica-set transaction support)

## 4. Installation & Setup

### Prerequisites
- Node.js `v18+` (verified on `v23.10.0`)
- MongoDB Server `v6+` (verified on `v8.2`)

### Environment Variables
Copy `.env.example` into `server/.env` and `client/.env` and customize secrets:
- `MONGODB_URI`: MongoDB connection string (default `mongodb://127.0.0.1:27017/resq_disaster_db`)
- `JWT_SECRET`: Strong secret string for signing JWTs
- `CLIENT_URL`: Frontend origin for CORS (default `http://localhost:5173`)
- `OSRM_BASE_URL`: OSRM routing endpoint (default `https://router.project-osrm.org`)
- `GEMINI_API_KEY` *(optional)*: Leave blank to run seamlessly with built-in rule-based fallback

### Install Dependencies
```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### Seed Demonstration Database
Ensure MongoDB is running, then run:
```bash
cd server
npm run seed
```

### Run Backend & Frontend
```bash
# Terminal 1 — Backend API + Socket.IO (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
cd client
npm run dev
```

### Run Automated Test Suite
```bash
cd server
npm test
```

## 5. Demo Credentials (Synthetic Test Data)

Password for all seeded demo accounts: **`Password@123`**

| Role | Email | Notes |
|---|---|---|
| Administrator | `admin@resq-demo.local` | Full Command Center access |
| Citizen | `citizen@resq-demo.local` | Has active Flood SOS (`RESQ-2026-1001`) |
| Rescue Team (Flood) | `rescue.flood@resq-demo.local` | `TEAM-FL-01`, Available |
| Rescue Team (Medical) | `rescue.medical@resq-demo.local` | `TEAM-MED-02`, En Route on `RESQ-2026-1002` |
| Volunteer | `volunteer@resq-demo.local` | Verified & training-certified |
| Hospital Admin | `hospital@resq-demo.local` | Ernakulam District Medical Center (Demo) |
| Relief Camp Admin | `shelter@resq-demo.local` | Ernakulam Town Hall Relief Camp (Demo) |

## 6. Documentation & Capstone Deliverables

- **System Architecture:** [docs/system-architecture.md](docs/system-architecture.md)
- **Database Design (14 Collections):** [docs/database-design.md](docs/database-design.md)
- **REST & Socket.IO API Reference:** [docs/api-documentation.md](docs/api-documentation.md) (Interactive Swagger UI at `/api/docs`)
- **UML, ER, DFD & Gantt Diagrams:** `docs/diagrams/` (11 editable `.mmd` sources + high-res PNG/SVG exports)
- **Academic Capstone Report (28–30 pages):** `report/ResQ_Capstone_Report.docx` & `report/ResQ_Capstone_Report.pdf`

## 7. Known Limitations
- Academic prototype; not integrated with PSTN telecom towers, official 112 CAD dispatch, or certified emergency radio networks.
- Public OSRM routing calculates shortest road geometry and cannot detect real-time floodwater depth or road closures; all routes display an explicit unverified disclaimer.
- Email/SMS gateway delivery is optional; password reset tokens display in development mode for local evaluation.
- Standalone local MongoDB uses atomic conditional updates; multi-document ACID transactions engage automatically when connected to a MongoDB replica set.
