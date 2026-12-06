# DailySteps System Architecture Report

A visual daily living skills learning platform for children with special needs at PPDK USM. This report specifies a teacher-guided Web and tablet application using the 4+1 view model. It connects functional needs, architectural decisions and verifiable quality scenarios.

Group: [Enter group number]
Leader: [Enter leader name and student ID]
[Member 1 name] / [Student ID]; [Member 2 name] / [Student ID]; [Member 3 name] / [Student ID]; [Member 4 name] / [Student ID]; [Member 5 name] / [Student ID]

### Purpose and scope

The platform supports three routines: washing hands, brushing teeth and packing a school bag. Each routine combines object recognition, choosing the next step and selecting a sequence in order. Learners see one task at a time, can request narration or a hint, and receive a fixed completion reward. Teachers manage aliases, assign activities and review practice records.

### Functional requirements

ID | Required behaviour
FR1 | Authenticate the teacher and restrict classroom administration and reports.
FR2 | Create learner aliases, assign routines and prepare a learner-specific device bundle.
FR3 | Present three visual exercise types with optional audio, hints and supportive feedback.
FR4 | Persist active practice and completed work locally; resume after an offline reload.
FR5 | Synchronise completed attempts, validate them on the server and prevent duplicate rewards.
FR6 | Report first-try answers, retries, hinted tasks and points; support CSV export.

### Users and assumptions

Teachers prepare devices while online and hand them to learners after ending the teacher session. Learners need no password entry. The demonstration uses fictional aliases and English content. A teacher must validate the illustrations, sequence, language and difficulty before classroom use. Practice scores do not establish independent real-world mastery.


## Use Case View

The teacher is responsible for preparation and interpretation; the learner interacts with assigned activities. Local saving and synchronisation support practice without requiring the learner to understand connectivity.

![Figure 1. Actors and system use cases. Optional hints and narration support practice; completed work is saved locally and synchronised.](diagrams/use-case.svg)

### Primary scenario and exceptions

The teacher signs in, chooses a learner, assigns routines and prepares the current device. Starting learner mode signs out the teacher. The learner opens a routine, submits answers and finishes all tasks. The application commits the completed attempt locally, shows a provisional reward and uploads when connected. The server verifies learner scope, activity version and response history before recording the final reward.

An incorrect answer produces another opportunity and an optional hint. A reload resumes the saved draft. A network failure keeps the same attempt in the queue. Expired or revoked device access produces a teacher action message while retaining local work. A previously accepted attempt ID returns an acknowledgement instead of another reward.


## Logical View

![Figure 2. Logical responsibilities across the browser application and API server. Boxes denote responsibilities; several server responsibilities share app.mjs in this prototype.](diagrams/logical.svg)

### Responsibilities and dependencies

The teacher workspace handles aliases, assignments, preparation and report presentation. The learner workspace controls task progression; a registry selects a renderer using the task type. Renderers report selections through a common interface. The engine owns feedback, hints, draft persistence and completion, so individual exercise screens do not upload or calculate authoritative rewards.

The local repository encapsulates IndexedDB transactions. A separate sync coordinator reads pending records and acknowledges them only after a successful API response. The service worker caches the application shell and static media; it does not cache authenticated API responses.

The API applies teacher sessions or device-scoped upload capabilities, validates classroom operations and grades attempts. SQLite stores classroom and practice state; the versioned catalogue supplies task definitions. Reporting reads teacher-owned records. This client/server separation keeps immediate learner interaction independent of network response time.

### Domain model

A teacher owns many students; each student has assignments and prepared device capabilities. Device assignment snapshots bind a capability to exact activity versions. Each attempt has a globally unique ID, learner, activity/version, timestamps and answer events. Persisted metrics are derived from those events. An attempt ID is a database primary key and the basis of duplicate detection.


## Process View

The key interaction is completing an activity with immediate feedback, durable local saving and eventual server acknowledgement. The main browser thread performs the interaction; local storage transactions and network requests complete asynchronously.

![Figure 3. Ordered interactions during learning and completion. Network upload is deferred while offline; the sequence resumes after reconnecting.](diagrams/process.svg)

### Persistence and retry semantics

Each answer records a task ID, selected option or ordered list, hint flag and timestamp. Continue is enabled after the answer has been saved and is correct. Completion writes the attempt and removes the draft in one IndexedDB transaction. If saving fails, the learner sees a recovery message and cannot advance as if the record were durable.

The upload coordinator reuses the attempt ID and original response history. It retries on application load, reconnection and every 15 seconds while the page is open. Only an acknowledged response changes local state to synced. Server insertion is synchronous within one process; the primary key and content comparison protect retries against duplicate rewards and conflicting content.

### Metric definitions

First-try accuracy counts tasks whose first submitted answer is correct. Retries count additional submissions. Hinted tasks count tasks where a hint was requested before a submitted response. A completed attempt earns 10 points. Local points are provisional until server acceptance; repeated uploads do not create additional points. No ranking or time penalty is applied.


## Development View

![Figure 4. Source organisation. Folder and file names correspond to the implemented project; arrows group the source tree.](diagrams/development.svg)

### Code organisation

The React client lives in src/. App.tsx composes the teacher and learner workflows. storage.ts is the IndexedDB adapter, sync.ts coordinates retries, and api.ts handles JSON requests and errors. exercises/registry.ts discovers default-exported renderer modules under exercises/types/. Choice, next-step and sequence renderers implement the same RendererProps contract.

The server entry point starts one Express application. app.mjs contains routes, ownership checks and workflow orchestration; db.mjs creates the relational schema and demonstration data. shared/activities.json is the versioned catalogue and shared/grading.mjs performs authoritative event grading. The local client comparison is only for feedback; the server recalculates every accepted score.

### Extension and build boundaries

A new routine reuses existing task types by adding catalogue data and media. A new choice-compatible renderer is discovered at build time without modifying the learner engine. A new answer model or scoring rule requires an explicit server grading extension. The proof in tests/extension.mjs adds a fourth type and routine in an isolated copy and checks that the existing learner engine remains unchanged.

Vite produces a static client. scripts/build-cache.mjs generates a content-versioned precache list covering the built bundle, fonts and media. API, browser and extension tests use isolated data. A lockfile pins dependencies; npm ci, npm run build and npm start reproduce the application.


## Physical View

![Figure 5. Deployment on one application host and a prepared client device. Remote tablet use requires HTTPS; localhost supports the local demonstration.](diagrams/physical.svg)

### Deployment and storage

A learner tablet, smartboard or teacher laptop runs the same responsive Web application. Cache Storage holds immutable shell assets and audio; IndexedDB holds a prepared bundle, an active draft and locally retained attempts. One Express process serves the built frontend and same-origin API. A SQLite file provides server persistence, and a JSON catalogue supplies activity versions.

The default demonstration binds to 127.0.0.1 on port 3410. Remote devices require an intentionally exposed host and HTTPS termination, because service workers depend on a secure context. The secure-cookie option must be enabled for HTTPS deployment. A production installation also needs backups, controlled device access and operational monitoring; these are outside the current local prototype.

### Trust boundaries and device handover

Teacher credentials create a 12-hour HttpOnly, SameSite session. Preparing a device creates a 30-day learner upload capability tied to its learner and assignment snapshot; only a hash is stored on the server. Starting learner mode clears the teacher session. Teacher APIs reject learner capabilities, and the upload route rejects another learner or unavailable activity version.

Local learner state is not encrypted at rest and remains accessible to someone controlling the browser profile. Changing assignments revokes old capabilities. Prepare again after synchronising pending work; withdrawn activities or expired capabilities may require teacher reconciliation. Only one learner bundle and active draft are retained on a device at a time.


## Quality Scenarios and Architectural Decisions

Attribute and stimulus | Architecture and implementation | Response and evidence
Usability and accessibility / Learner opens a visual task. | One task per screen; large labelled touch choices; tap ordering; opt-in narration; hints; visible focus and reduced motion. | All shipped exercise types complete. Automated accessibility scans and responsive captures supplement manual review; target-user usability remains untested.
Modularity and extensibility / Developer adds a new exercise. | Build-time renderer registry and shared selection contract; catalogue data separate from screens. | A fourth yes/no renderer and routine ran in an isolated copy with the engine unchanged. Different answer models need new grading.
Offline resilience / Wi-Fi fails during practice. | Precached shell/media, IndexedDB drafts, atomic completion and acknowledged retry queue. | Offline reload restores answers and completed records; reconnect uploads once. Closing the browser stops retries until reopened.
Performance / Learner submits an answer. | Local comparison and feedback; preloaded media; asynchronous persistence and upload. | Visual response target below 100 ms, measured using a two-frame browser proxy. Acoustic output latency is not established.
Access control / Learner attempts teacher access. | Server checks teacher sessions, student ownership and scoped device tokens; server recomputes rewards. | API tests reject unauthenticated teacher access, another learner, invalid versions and conflicting duplicate records.

### Decision rationale and tradeoffs

D1: A modular client/server monolith is chosen over distributed services. One host and SQLite reduce setup and deployment dependencies; the tradeoff is limited horizontal write scaling. D2: Local-first learning is chosen over network-gated feedback. Practice survives Wi-Fi loss, at the cost of queue state, eventual report freshness and shared-device management.

D3: A fixed renderer contract is chosen over a general plug-in platform. It keeps existing exercise extensions understandable and testable, while deliberately limiting scoring models. D4: Teacher-mediated preparation and scoped upload access avoid child password entry; local profile access and capability expiry remain deployment concerns. These decisions are judged by scenarios and evidence rather than feature count.


## Validation, Limitations and References

### Validation and traceability

The supplied implementation was exercised using Node v22.14.0 and headless Microsoft Edge 157.0.4341.46 on Windows. 12 API tests passed. The browser suite recorded 13 passed checks and 0 failures; eight learner/teacher layouts were checked at 375, 768, 1024 and 1440 pixels. Automated accessibility scans detected no violations in the audited screens. All data and actions are synthetic.

FR1 is traced to access-control tests; FR2 to teacher preparation and learner creation; FR3 to completion of all routines; FR4 to offline reload and draft recovery; FR5 to reconnect and duplicate-upload tests; FR6 to server-derived report values. The extension experiment passed separately. Visual feedback timing used 31 samples: median 5.0 ms, p95 6.6 ms and maximum 7.8 ms. These animation-frame measurements are a proxy, not physical screen or acoustic latency.

### Limitations and future validation

No target-child or teacher study has been conducted, so suitability, learning outcomes and real-world transfer are unproven. Content and narration need teacher review and possible localisation. Audio scheduling has been exercised, but actual speaker latency is unmeasured. Offline mode requires successful online preparation and available browser storage; device loss or clearing storage can remove unsynchronised records.

The prototype is single-host and single-classroom, with synthetic aliases, no account recovery, no automatic backups and no supported multi-device conflict resolution. Catalogue version history must be retained in a production system. Offline reports are eventually consistent. Browser-closed background sync, device encryption and deployment-level privacy controls are not implemented. Subsequent work should prioritise observed target-user tasks, real tablet testing and a teacher-approved content review.

### References

[1] CKS221/CSE341 Assignment 1 and Assignment 2 Instructions, Semester 1, 2026/2027, pp. 1-2. Course handout. [2] CKS221/CSE341 Course Planner, 2026/2027, pp. 1-3. Course handout.

[3] W3C WAI. Use Clear Step-by-step Instructions. https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p07-step-instructions/ (accessed 12 November 2026).

[4] W3C WAI. Use a Consistent Visual Design. https://www.w3.org/WAI/WCAG2/supplemental/patterns/o1p03-consistent-design/ (accessed 12 November 2026).

[5] MDN. Using Service Workers. https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers (accessed 12 November 2026). [6] Node.js. SQLite API. https://nodejs.org/api/sqlite.html (accessed 12 November 2026).
