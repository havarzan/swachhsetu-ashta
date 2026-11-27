# EPICS Phase 1 Kit — Project Review I (VIT Bhopal)

**Project Title:** SwachhSetu Ashta — Citizen-to-Nagar Palika Dustbin Request & Open Dump-Site Mapping Portal  
**Target Community:** Ashta Town (~20 km from VIT Bhopal, Sehore District, MP)  
**Target Milestone:** Phase 1 – Project Review I (40% Completion)

---

## 1. Problem Identification & Societal Relevance
- **Real-life Problem:** In multiple wards of Ashta (Bus Stand, Kannod Road, Sabzi Mandi, Alipur, Bhopal Naka), citizens lack accessible public dustbins near residential streets and markets. As a result, open roadside trash dumps form, causing foul odors, drain blockages, stray cattle hazards, and vector-borne disease risks.
- **Why Current Process Fails:** Residents do not have a dedicated, transparent way to pinpoint *where* a new dustbin is needed or track whether Ashta Nagar Palika has reviewed their request.
- **Societal Impact:** Empowers residents to report missing-dustbin zones with GPS coordinates and photos, while giving Nagar Palika a data-driven priority list instead of scattered verbal complaints.

---

## 2. Multidisciplinary Team Roles (Example for 4–5 Members)
*(Note: VIT EPICS recommends multidisciplinary collaboration. Even if members are from Integrated M.Tech / CSE / related branches, divide responsibilities across distinct engineering & community domains, or include a student from another discipline if your batch permits.)*

| Role | Domain | Key Responsibilities |
|---|---|---|
| **1. Community & Field Lead** | Field Engineering / Sociology | Conduct Ashta ward visits, interview shopkeepers/residents, collect GPS & photos of open dump sites. |
| **2. Backend & Data Engineer** | Software / Database | Manage Python server, SQLite database, Priority Scoring algorithm, and CSV export. |
| **3. UI/UX & Accessibility Lead** | Frontend / Human-Centered Design | Maintain bilingual (Hindi + English) interface, mobile usability, and map interactions. |
| **4. Municipal Liaison & Documentation** | Management / Public Policy | Draft Nagar Palika proposal letter, maintain weekly record book, prepare Review I slides. |

---

## 3. Scientific Methodology
We follow a structured **Human-Centered Engineering Design (EPICS Model)**:

1. **Empathize & Field Observation (Within 100 km):**
   - Conduct physical transect walks across 5–8 wards of Ashta (~20 km from VIT Bhopal).
   - Capture geo-tagged photos and interview ≥ 25 residents/shopkeepers using `docs/FIELD_SURVEY_FORM.md`.
2. **Problem Quantification & Data Modeling:**
   - Classify each dump site by **Issue Type** (`open_dump`, `no_dustbin`, `overflowing_bin`, `damaged_bin`) and **Severity** (`high`, `medium`, `low`).
   - Apply a transparent **Priority Score Formula** so Nagar Palika allocates limited dustbins scientifically:
     $$\text{Priority Score} = W_{\text{severity}} + 3 \times V_{\text{community}}$$
     where $W_{\text{severity}} \in \{30 \text{ (High)},\ 15 \text{ (Medium)},\ 5 \text{ (Low)}\}$ and $V_{\text{community}}$ is the number of neighbor support votes.
3. **System Design & Prototyping (40% Milestone):**
   - Build **SwachhSetu Ashta** (Python + SQLite + Interactive Ashta Map + Nagar Palika Admin Dashboard + Audit Trail).
4. **Pilot Testing & Feedback (Phase 2):**
   - Test usability with 10+ Ashta residents and present exported ward-wise CSV hotspot report to Ashta Nagar Palika / Ward Councillors.

---

## 4. Time Plan (12-Week EPICS Schedule)

| Week | Phase | Planned Activity | Status / Target |
|---|---|---|---|
| **Week 1** | Phase 1 | Problem selection, faculty approval, team role assignment | Done |
| **Week 2** | Phase 1 | Ashta Field Visit #1 (5 wards), photo & GPS logging, resident survey | To complete before Review I |
| **Week 3** | Phase 1 | System architecture, database schema, Priority Score design | Done (in code) |
| **Week 4** | Phase 1 | Build Citizen Portal, Hindi/English UI, Interactive Ashta Map | Done (in code) |
| **Week 5** | Phase 1 | Build Nagar Palika Admin Dashboard, CSV export, testing | Done (in code) |
| **Week 6** | **Review I** | **Project Review I Demo (40%+ completed): Live website + Field data** | **Review I Milestone** |
| **Week 7** | Phase 2 | Field Visit #2 across remaining wards; enter real survey spots into portal | Phase 2 |
| **Week 8** | Phase 2 | Usability testing with Ashta residents (Hindi UI feedback) | Phase 2 |
| **Week 9** | Phase 2 | Meet Ashta Nagar Palika / Ward Councillor with CSV hotspot report | Phase 2 |
| **Week 10** | Phase 2 | Add QR-code bin stickers / SMS notification workflow | Phase 2 |
| **Week 11** | Phase 2 | Impact measurement (before/after dump site comparison) | Phase 2 |
| **Week 12** | Final | Final Report, Supervisor-signed Record Book & Final Review | Final Review |

---

## 5. Weekly Record Book Template (Minimum 6 Hours/Week)
Print or write this table in your EPICS Record Book and get your **Faculty Supervisor's signature every week**:

| Week & Dates | Self-Managed Team Hours | Tasks Completed | Evidence / Proof | Supervisor Signature |
|---|---|---|---|---|
| **Week 1** | 6.5 hrs | Brainstormed Ashta waste problem; reviewed EPICS guidelines; formed multidisciplinary roles. | Problem statement note | ________________ |
| **Week 2** | 7.0 hrs | Field visit to Ashta Bus Stand, Kannod Rd, Sabzi Mandi; interviewed 15 locals; logged GPS pins. | Field photos + filled survey sheets | ________________ |
| **Week 3** | 6.5 hrs | Designed SQLite database schema (`requests`, `status_history`) and Priority Score formula. | `db.py` & architecture diagram | ________________ |
| **Week 4** | 7.5 hrs | Built bilingual Citizen Portal (EN/HI) & interactive Ashta map (`index.html`, `app.js`, `i18n.js`). | Working UI screenshots | ________________ |
| **Week 5** | 6.5 hrs | Built Nagar Palika Officer Dashboard, CSV export, and ran automated tests (`test_app.py`). | Test output + demo recording | ________________ |

---

## 6. Review I Viva Preparation (Simple Answers for Beginners)
- **Q: Why is this an EPICS project and not just a normal website?**  
  *A:* It solves a verified local problem in Ashta (20 km from VIT Bhopal) based on real field visits, gives citizens an accessible Hindi/English reporting tool, and ranks sites scientifically for Nagar Palika using severity + community support votes.
- **Q: How did you complete 40% work?**  
  *A:* We defined the problem & methodology, prepared field survey tools, and built a working full-stack MVP (Citizen Portal, Tracking System, Hotspot Map, Officer Dashboard, and CSV Report Export) backed by a real SQLite database.
- **Q: What happens if there is no internet during field use or classroom demo?**  
  *A:* Our map automatically switches to an offline Ashta locality grid canvas so pinning coordinates and viewing hotspots still works smoothly during demos.
- **Q: How will Ashta Nagar Palika actually use this?**  
  *A:* Sanitation officers log into the Admin Dashboard to view highest-priority wards, update request status (`Pending` → `Under Review` → `Approved` → `Installed`), and download ward-wise Excel/CSV reports for bin allocation.
