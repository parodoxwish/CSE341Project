# DailySteps demonstration script

Suggested live presentation length: 6 to 8 minutes. The generated WebM is a recorded automated walkthrough, not a recording of group members presenting. Re-record with your own explanation if a spoken group presentation is required.

## Introduction

DailySteps helps PPDK learners practise daily living routines through visual and audio tasks. Teachers choose activities and inspect practice records. The prototype includes washing hands, brushing teeth and packing a school bag. It does not diagnose a child or claim transfer to real-world mastery.

## Architecture

Show the logical view. Explain the browser activity engine, local repository and upload queue. Explain the modular server and SQLite database. The client responds immediately, while persistence and synchronisation happen separately. The server validates and grades completed work, and an attempt ID prevents repeated rewards.

## Teacher preparation

Sign in as the demonstration teacher. Select Ami and prepare the device. Wait for offline readiness, then start learning. Explain that learner mode ends the teacher session and only retains a scoped learner upload capability.

## Learning activity

Enable sound only if appropriate. Open washing hands. Choose one incorrect answer, request a hint and then choose soap. Show that feedback is encouraging and the hint is available without a timer. Demonstrate the next-step exercise and the tap-to-order sequence. Explain why tapping is provided instead of requiring dragging.

## Offline resilience

Disable networking after preparation, reload and continue a saved exercise. Complete it and reload again. Show that the pending record remains. Restore the network and observe the automatic upload. Explain that IndexedDB persistence and server acknowledgement are different events. Upload retries reuse the same record ID.

## Teacher report

Return to the teacher area and sign in. Show the report with first-try answers, retries, hinted tasks and points. In the scripted washing-hands example, the expected first-try score is 2/3, with one retry and one hinted task. Export a CSV. These are practice measures, not clinical assessments.

## Quality evidence

Show the supplementary evidence PDF and actual JSON test results. Explain each test environment and limitation. Visual timing is an animation-frame proxy; physical audio latency and target-user usability have not been established. Explain the plug-in renderer boundary using `docs/extensibility-guide.md`.

## Closing

Explain the main tradeoff: one host and SQLite make the prototype easy to reproduce, while offline storage increases synchronisation and shared-device complexity. Future work requires teacher-reviewed content, multilingual narration, real-device testing, data retention rules and a hosted deployment.
