# ResQ – Intelligent Rescue & Disaster Management System
## Final-Year B.Tech Computer Science & Engineering Capstone Project Report

> **Academic Prototype Notice:** ResQ is an academic capstone prototype developed for educational demonstration and evaluation. It is **not** a certified emergency dispatch system and must not be used in place of official national or local emergency response services.

---

## Table of Contents

1. **Introduction**
   - 1.1 Objective of the Project
   - 1.2 Description of the Project
   - 1.3 Scope of the Project
   - 1.3.1 Use Case Model
2. **System Description**
   - 2.1 Customer/User Profiles
   - 2.2 Assumptions and Dependencies
   - 2.3 Functional Requirements
   - 2.4 Non-Functional Requirements
3. **Design**
   - 3.1 System Design
   - 3.1.1 E-R Diagram
   - 3.1.2 DFD's (Level 0, Level 1, Level 2)
   - 3.2 Database Design
4. **Scheduling and Estimates**
5. **Implementation Summary, Verification & References**

---

## 1. Introduction

### 1.1 Objective of the Project
Natural and man-made disasters—such as urban flash floods, fires, earthquakes, structural collapses, and mass-casualty road accidents—create severe coordination bottlenecks between affected citizens, emergency control rooms, field rescue units, medical facilities, and relief shelters. Traditional reporting workflows rely on fragmented voice calls, manual spreadsheets, and unverified social-media posts, leading to duplicated dispatches, delayed triage of critical incidents, invisible responder positions, and stockouts at relief camps.

The primary objective of **ResQ – Intelligent Rescue & Disaster Management System** is to design, implement, test, and document a centralized, full-stack MERN emergency coordination platform that enables authorities and stakeholders to:
1. Receive structured and One-Tap SOS emergency reports from citizens with automatic GPS or interactive map-pinned coordinates and validated photo evidence.
2. Automatically compute an explainable, configurable emergency priority recommendation (`Critical`, `High`, `Medium`, `Low`) based on severity, trapped status, life threat, casualties, vulnerable individuals, and waiting duration—while preserving human administrator override authority.
3. Recommend optimal nearby rescue units using MongoDB `2dsphere` geospatial queries (`$geoNear`), specialization matching, availability, capacity, equipment readiness, and OSRM estimated travel time.
4. Track active rescue teams in real time using authenticated Socket.IO rooms with strict privacy boundaries and an integrated demo GPS route simulator.
5. Coordinate relief inventory (preventing negative stock), inter-camp resource transfers, live hospital bed/ICU/ambulance capacity, relief camp occupancy, verified/certified volunteer tasks, and hazard zone advisories.
6. Provide optional PII-scrubbed Gemini AI advisory incident analysis and historical trend summarization with graceful deterministic NLP fallback.

### 1.2 Description of the Project
ResQ is implemented as a modular three-tier web platform using **React 18 + Vite + Tailwind CSS + React Leaflet + Recharts** on the client, **Node.js + Express.js + Socket.IO + Mongoose ODM** on the server, and **MongoDB 8.x** with 14 normalized and geospatially indexed collections. Flood rescue in the Kochi / Ernakulam coastal river basin serves as the primary seeded demonstration scenario, while the data models and UI support all 8 disaster categories (`flood`, `earthquake`, `fire`, `road_accident`, `medical`, `building_collapse`, `missing_person`, `other`).

### 1.3 Scope of the Project
- **Included Functionalities:** Six role-specific dashboards, JWT + bcrypt RBAC with administrator responder verification, One-Tap SOS & detailed reporting, explainable prioritization, geospatial team allocation, mission workflow (`Assigned -> Accepted -> En Route -> Arrived -> Rescue in Progress -> Completed`), live Socket.IO GPS tracking, OSRM routing with disaster safety disclaimers, resource inventory & camp transfers, hospital/shelter capacity tracking, verified volunteer task management, Recharts analytics, immutable audit logs, Swagger/OpenAPI docs, and automated integration tests.
- **System Boundaries & Limitations:** Academic prototype only; not connected to PSTN emergency telecom networks, certified CAD systems, or live municipal road-closure sensors. OSRM calculates shortest geometric road paths and cannot certify that a flooded road is physically passable; all routes display explicit `ESTIMATED_UNVERIFIED` disclaimers.
- **Future Enhancements:** Offline-first Progressive Web App (PWA) caching, SMS/IVR fallback via cellular gateways, satellite flood-extent polygon ingestion, multi-region sharded MongoDB replica-set deployment, and automated ambulance-to-hospital bed reservation handshakes.

### 1.3.1 Use Case Model
See `docs/diagrams/01-use-case-diagram.png` (and `.mmd` / `.svg`). Key actors are Citizen, Administrator, Rescue Team, Volunteer, Hospital Administrator, and Relief Camp Administrator.

---

## 2. System Description

### 2.1 Customer/User Profiles
ResQ enforces strict backend authorization across six user roles:
1. **Citizen (`citizen`)**: Auto-approved upon registration; triggers One-Tap SOS, submits detailed reports with images, tracks own incident timelines and assigned team GPS progress, cancels own open reports, and discovers nearby hospitals/shelters.
2. **Administrator (`admin`)**: Seeded / privileged role (blocked from public self-registration); operates the Command Center, verifies/rejects incidents, overrides priority scores, triggers advisory AI analysis, approves/rejects operational responders, recommends/assigns/reassigns rescue teams, manages resources, publishes hazard zones & area warnings, assigns tasks to certified volunteers, and audits analytics & logs.
3. **Rescue Team (`rescue_team`)**: Requires admin approval; manages team profile, vehicle, equipment, and `TeamMember` roster; receives dispatches, accepts/declines (with reason), updates mission phases, logs notes, submits completion reports, and broadcasts real-time GPS coordinates.
4. **Volunteer (`volunteer`)**: Requires admin approval + training certification for operational tasks; manages skills, availability, and service area; accepts/declines/completes assigned tasks.
5. **Hospital Administrator (`hospital_admin`)**: Requires admin approval; maintains live bed, ICU, emergency triage, ambulance counts, and facility listings with `lastCapacityUpdatedAt`.
6. **Relief Camp Administrator (`relief_camp_admin`)**: Requires admin approval; maintains camp occupancy, food/water/medical readiness, and camp-level resource distribution/transfers.

### 2.2 Assumptions and Dependencies
- Internet/LAN connectivity between client and Node.js server; MongoDB 6+/8+ service available.
- Browser Geolocation API requires HTTPS or `localhost` and user permission; manual Leaflet pin selection and simulated GPS serve as implemented fallbacks.
- OpenStreetMap tiles & OSRM public routing depend on external availability; Haversine route fallback is implemented.
- Google Gemini API is optional; PII-scrubbed deterministic NLP fallback runs automatically when `GEMINI_API_KEY` is blank or unreachable.

### 2.3 Functional Requirements
`FR-01` through `FR-30` are fully documented in the Word/PDF Capstone Report (`report/ResQ_Capstone_Report.docx` / `.pdf`) mapping 1-to-1 to verified endpoints in `server/routes/`.

### 2.4 Non-Functional Requirements
Covers Performance, Security, Reliability, Availability, Scalability, Maintainability, Usability, Portability, Privacy, and Accessibility—distinguishing verified measurements (e.g., 6/6 automated backend tests passing in 4.66s; production Vite bundle compiled cleanly in 11.27s) from architectural design goals.

---

## 3. Design

### 3.1 System Design
Detailed in `docs/system-architecture.md` and illustrated by `docs/diagrams/02-system-architecture.png`, `07-emergency-reporting-activity.png`, `08-rescue-assignment-activity.png`, and `09-emergency-status-sequence.png`.

### 3.1.1 E-R Diagram
Illustrated in `docs/diagrams/03-er-diagram.png` and `docs/diagrams/10-database-relationship.png`, showing how all 14 conceptual entities map to MongoDB collections with ObjectId references and embedded sub-documents.

### 3.1.2 Data Flow Diagrams (DFD Level 0, 1, 2)
Illustrated in `docs/diagrams/04-dfd-level-0.png`, `05-dfd-level-1.png`, and `06-dfd-level-2.png`.

### 3.2 Database Design
Full field-by-field specifications for all 14 MongoDB collections are maintained in `docs/database-design.md` and tabulated inside Chapter 3.2 of the final Capstone Report.

---

## 4. Scheduling and Estimates
Follows an iterative Agile-Incremental 16-week academic capstone schedule across four phases (Inception & Design, Backend & Core Services, Frontend Application, Testing & Documentation), illustrated in `docs/diagrams/11-project-gantt-chart.png`, complete with WBS task breakdown, COCOMO-informed effort estimates, hardware/software requirements, milestones, and risk mitigation matrix in `report/ResQ_Capstone_Report.pdf`.

---

## 5. Verification Summary
- **Backend Automated Suite (`npm test`):** 6/6 integration, RBAC, prioritization, allocation, resource transfer, and Socket.IO privacy tests passed (`0` failures, `4.66s`).
- **Frontend Production Build (`npm run build`):** 2,156 modules bundled cleanly via Vite in `11.27s`.
- **Database Seeding (`npm run seed`):** All 14 collections populated with Kochi Flood Rescue demonstration records and synthetic demo credentials.
