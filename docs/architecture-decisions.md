# Architecture decisions

## ADR 1 A modular client and server on one host

Context: a five-person course team needs to reproduce a prototype and explain logical responsibilities without distributed infrastructure. Decision: responsive React client, one Express API process and SQLite. Consequences: a clear deployment, local database persistence and no third-party backend account; limits include single-host operation and write concurrency. The server currently groups route policies and workflow code in app.mjs, so logical responsibilities do not imply separately deployed services.

## ADR 2 Local learning with acknowledged upload

Context: connection loss must not interrupt prepared activities or lose completed work. Decision: cache static assets with a content-versioned service worker; use IndexedDB transactions for draft/attempt persistence; synchronise through one coordinator. Consequences: immediate interaction and offline reload, with added queue states, capability expiry and eventual reporting. Server attempt IDs make retransmission idempotent. No browser-closed background sync is claimed.

## ADR 3 Versioned content and renderer strategies

Context: routine content should be changeable without rewriting learner progression. Decision: separate catalogue data and use a build-time registry of renderers implementing RendererProps. Consequences: new choice-compatible types reuse progression, hints, saving and feedback. Other scoring models need deliberate server extensions. Historical versions must be retained in production; the supplied catalogue contains one version per routine.

## ADR 4 Teacher-mediated preparation

Context: children should not enter teacher credentials, while uploads still require learner scope. Decision: teacher sessions use HttpOnly cookies; preparation creates a hashed server capability tied to one learner and an immutable assignment snapshot. Learner mode signs the teacher out. Consequences: an easier handover and enforceable API boundary, with remaining local browser-profile access concerns. Assignment changes revoke earlier capabilities and require re-preparation.

## ADR 5 Evidence-qualified quality claims

Context: assignment 2 requires implementation and evidence. Decision: retain executable API/browser/extension checks and raw results, and qualify each measurement. Consequences: reproducible examples and honest scope. Automated accessibility results do not replace target-user observation, and requestAnimationFrame timing does not establish physical acoustic latency.
