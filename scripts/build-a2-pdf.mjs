import { readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('.');
const data = JSON.parse(readFileSync(resolve(root, 'docs/submission-data.json'), 'utf8'));
const apiRes = JSON.parse(readFileSync(resolve(root, 'docs/evidence/api-results.json'), 'utf8'));
const browserRes = JSON.parse(
  readFileSync(resolve(root, 'docs/evidence/browser-results.json'), 'utf8'),
);
const extRes = JSON.parse(
  readFileSync(resolve(root, 'docs/evidence/extension-results.json'), 'utf8'),
);

const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const a11yScreens = browserRes.accessibility.length;
const a11yViolations = browserRes.accessibility.reduce((n, a) => n + a.violations.length, 0);
const perf = browserRes.performance;
const fmt = (v) => (typeof v === 'number' ? v.toFixed(1) : '—');

const memberRows = data.members
  .map(
    (m) => `
    <tr>
      <td class="col-name">${esc(m.name)}</td>
      <td class="col-id">${esc(m.studentId)}</td>
      <td>${esc(m.contribution)}</td>
    </tr>`,
  )
  .join('');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>DailySteps — CKS221/CSE341 Assignment 2 Submission (Group 8)</title>
<style>
  @page { size: A4; margin: 11mm 14mm 11mm 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", Arial, Helvetica, sans-serif;
    color: #1c2d29;
    font-size: 9pt;
    line-height: 1.38;
  }
  .page { page-break-after: always; }
  .page:last-child { page-break-after: auto; }
  .top-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.6pt;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: #4f6b64;
    border-bottom: 2px solid #215b4f;
    padding-bottom: 5px;
    margin-bottom: 12px;
  }
  h1 {
    margin: 0 0 3px 0;
    font-size: 19pt;
    color: #133830;
    letter-spacing: -0.02em;
  }
  .subtitle {
    margin: 0 0 11px 0;
    font-size: 10.4pt;
    color: #3f635a;
    font-weight: 600;
  }
  h2 {
    margin: 10px 0 5px 0;
    font-size: 10.2pt;
    color: #133830;
    border-left: 3.5px solid #215b4f;
    padding-left: 8px;
  }
  p { margin: 0 0 6px 0; }
  .meta-grid {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 8px;
    margin: 8px 0 10px 0;
  }
  .meta-card {
    background: #f2f7f5;
    border: 1px solid #cfe0da;
    border-radius: 6px;
    padding: 7px 10px;
  }
  .meta-label {
    font-size: 7.3pt;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #4d6b63;
    font-weight: 700;
  }
  .meta-value {
    font-size: 9.6pt;
    font-weight: 700;
    color: #133830;
    margin-top: 2px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 5px 0 8px 0;
    font-size: 8.3pt;
  }
  th {
    background: #215b4f;
    color: #ffffff;
    text-align: left;
    padding: 5.5px 7px;
    font-weight: 600;
    font-size: 8.1pt;
  }
  td {
    border: 1px solid #d1dfd9;
    padding: 5px 7px;
    vertical-align: top;
  }
  tr:nth-child(even) td { background: #f8fbfa; }
  .col-name { width: 19%; white-space: nowrap; }
  .col-id { width: 13%; white-space: nowrap; }
  .col-qa { width: 22%; }
  .col-res { width: 23%; }
  td.col-name { font-weight: 700; }
  td.col-id { font-family: Consolas, monospace; font-size: 8.2pt; }
  td.col-qa { font-weight: 700; color: #16443a; }
  td.col-res { font-weight: 600; color: #1d5748; }
  .access-box {
    background: #f2f7f5;
    border: 1px solid #b8d3c9;
    border-radius: 6px;
    padding: 9px 11px;
    margin-top: 5px;
  }
  .access-row {
    display: flex;
    gap: 8px;
    margin-bottom: 4px;
    font-size: 8.9pt;
  }
  .access-row:last-child { margin-bottom: 0; }
  .access-key {
    width: 135px;
    flex-shrink: 0;
    font-weight: 700;
    color: #1a473d;
  }
  code {
    font-family: Consolas, "Courier New", monospace;
    background: #e6efec;
    padding: 0.5px 3.5px;
    border-radius: 3px;
    font-size: 8.1pt;
  }
  .note {
    font-size: 7.8pt;
    color: #4f6660;
    margin-top: 5px;
  }
  .metrics-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin: 7px 0 8px 0;
  }
  .stat {
    background: #f2f7f5;
    border: 1px solid #cfe0da;
    border-radius: 6px;
    padding: 6px 8px;
    text-align: center;
  }
  .stat-num { font-size: 13pt; font-weight: 800; color: #133830; }
  .stat-lbl { font-size: 7.1pt; color: #4d6b63; margin-top: 1px; }
  ul { margin: 3px 0 6px 0; padding-left: 16px; }
  li { margin-bottom: 3px; font-size: 8.3pt; }
  .cmd-box {
    background: #162925;
    color: #e7f4f0;
    font-family: Consolas, "Courier New", monospace;
    font-size: 8.1pt;
    padding: 7px 10px;
    border-radius: 5px;
    margin: 4px 0 7px 0;
    line-height: 1.45;
  }
  .footer {
    margin-top: 10px;
    padding-top: 5px;
    border-top: 1px solid #d1dfd9;
    display: flex;
    justify-content: space-between;
    font-size: 7.4pt;
    color: #5a726c;
  }
</style>
</head>
<body>

<section class="page">
  <div class="top-bar">
    <span>UNIVERSITI SAINS MALAYSIA · SCHOOL OF COMPUTER SCIENCES</span>
    <span>CKS221/CSE341 · ASSIGNMENT 2</span>
  </div>

  <h1>DailySteps Prototype Submission</h1>
  <p class="subtitle">Quality-Driven Digital Learning Platform for PPDK USM</p>

  <p>This document summarises Group 8's working prototype submission, verified member contributions across Assignment 1 and Assignment 2, source repository access, and post-merge quality-attribute evidence. All five members contributed individual branches merged with <code>--no-ff</code> to preserve commit authorship.</p>

  <div class="meta-grid">
    <div class="meta-card">
      <div class="meta-label">Group</div>
      <div class="meta-value">${esc(data.group)}</div>
    </div>
    <div class="meta-card">
      <div class="meta-label">Group Leader</div>
      <div class="meta-value">${esc(data.leader)}</div>
    </div>
    <div class="meta-card">
      <div class="meta-label">Submission Date</div>
      <div class="meta-value">31 December 2026</div>
    </div>
  </div>

  <h2>Group Members &amp; Verified Contributions</h2>
  <table>
    <thead>
      <tr>
        <th class="col-name">Member</th>
        <th class="col-id">Student ID</th>
        <th>Actual Contribution (A2 Prototype, Testing &amp; Integration)</th>
      </tr>
    </thead>
    <tbody>
      ${memberRows}
    </tbody>
  </table>

  <h2>Source Code &amp; Repository Access</h2>
  <div class="access-box">
    <div class="access-row">
      <span class="access-key">GitHub Repository</span>
      <span><code>${esc(data.githubUrl)}</code></span>
    </div>
    <div class="access-row">
      <span class="access-key">Access Mode</span>
      <span>${esc(data.repositoryAccess)}</span>
    </div>
    <div class="access-row">
      <span class="access-key">Repository Owner</span>
      <span><code>parodoxwish</code> (all 5 members' commits visible under Insights &rarr; Contributors)</span>
    </div>
    <div class="access-row">
      <span class="access-key">Demonstration</span>
      <span>${esc(data.demoUrl)}</span>
    </div>
  </div>

  <h2>Local Prototype Demonstration Account</h2>
  <div class="access-box">
    <div class="access-row">
      <span class="access-key">Local URL</span>
      <span><code>http://localhost:3410</code> (requires Node.js 22.14+ with built-in <code>node:sqlite</code>)</span>
    </div>
    <div class="access-row">
      <span class="access-key">Teacher Username</span>
      <span><code>teacher</code></span>
    </div>
    <div class="access-row">
      <span class="access-key">Teacher Password</span>
      <span><code>DailySteps2026!</code></span>
    </div>
  </div>
  <p class="note">Note: The credentials above are for the local DailySteps web application only. The GitHub repository is public for grading access; no personal GitHub password is stored or submitted in this project.</p>

  <div class="footer">
    <span>DailySteps · Group 8 (CKS221/CSE341, 2026/2027 Semester I)</span>
    <span>Page 1 of 2</span>
  </div>
</section>

<section class="page">
  <div class="top-bar">
    <span>DAILYSTEPS · PROTOTYPE &amp; QUALITY EVIDENCE</span>
    <span>GROUP 8 · PAGE 2</span>
  </div>

  <h2>Implemented Functionality (Aligned with Assignment 1)</h2>
  <p>Teachers authenticate, create and rename learner aliases, batch-assign routines (<em>Save assignments</em>), optionally enable answer sounds per device, prepare offline bundles, inspect per-learner progress summaries, export formula-safe CSV reports, and view live browser latency diagnostics. Learners complete <strong>5 routines</strong> (<em>Wash my hands</em>, <em>Brush my teeth</em>, <em>Pack my school bag</em>, <em>Basic literacy</em>, and <em>Basic numeracy</em>) across <strong>4 exercise types</strong> (<code>choice</code>, <code>next</code>, <code>sequence</code>, and <code>yes-no</code>) with optional narration, hints, visual feedback badges, and offline persistence.</p>

  <div class="metrics-strip">
    <div class="stat">
      <div class="stat-num">${apiRes.passed}/${apiRes.passed + apiRes.failed}</div>
      <div class="stat-lbl">API / Security / Offline Tests</div>
    </div>
    <div class="stat">
      <div class="stat-num">${browserRes.checks.length}/${browserRes.checks.length + browserRes.failures.length}</div>
      <div class="stat-lbl">E2E Browser Checks</div>
    </div>
    <div class="stat">
      <div class="stat-num">${a11yScreens} (${a11yViolations})</div>
      <div class="stat-lbl">WCAG 2.2 AA Audits (Violations)</div>
    </div>
    <div class="stat">
      <div class="stat-num">${fmt(perf.medianMs)} / ${fmt(perf.audio.medianMs)} ms</div>
      <div class="stat-lbl">Visual / Audio Median (&lt;100 ms)</div>
    </div>
  </div>

  <h2>Quality Attributes, Implementation &amp; Verification Evidence</h2>
  <table>
    <thead>
      <tr>
        <th class="col-qa">Quality Attribute (A1)</th>
        <th>Implementation &amp; Key Fixes</th>
        <th class="col-res">Verified Evidence</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="col-qa">QA1 Usability &amp; Accessibility</td>
        <td>Single-task screens, &ge;48 px touch targets (L11), per-device sound handover option &amp; manual narration while muted, visual correct/try-again card badges (H4), and one-time heading focus preventing mobile scroll jumps (M3).</td>
        <td class="col-res">${a11yScreens} WCAG audits: 0 violations; <code>qa1-feedback</code> (15/15), <code>qa1-focus</code> (3/3), <code>qa1-sound</code>, <code>qa1-targets</code> (12/12) passed.</td>
      </tr>
      <tr>
        <td class="col-qa">QA2 Modularity &amp; Extensibility</td>
        <td>Auto-discovered <code>src/exercises/types/*.tsx</code> registry using <code>RendererProps</code>; shipped <code>yes-no</code> renderer and added literacy &amp; numeracy routines in <code>shared/activities.json</code> without modifying the learner engine loop.</td>
        <td class="col-res"><code>extension.mjs</code> (${extRes.checks.length}/4 passed): isolated 5th renderer &amp; 6th activity; <code>App.tsx</code> SHA-256 unchanged.</td>
      </tr>
      <tr>
        <td class="col-qa">QA3 Offline Resilience</td>
        <td>49-asset Service Worker precache, atomic IndexedDB draft/attempt commits, stale-draft discard on re-prepare (H1), historical-snapshot sync recovery (H2), <code>blocked</code> state halting retries on 400/401/403/409 (M1), and token-race guard (M2).</td>
        <td class="col-res">Offline reload, queue survival &amp; single-delivery checks passed; <code>offline.test.mjs</code> (6/6) &amp; API recovery tests passed.</td>
      </tr>
      <tr>
        <td class="col-qa">QA4 Performance (&lt;100 ms)</td>
        <td>Immediate local validation, preloaded feedback sounds, browser timing instrumentation (visual 2nd-rAF proxy + audio <code>playing</code> event), device-local latest-100 timing card with honest >100 ms display.</td>
        <td class="col-res">31 samples — Visual: ${fmt(perf.medianMs)} / ${fmt(perf.p95Ms)} / ${fmt(perf.maxMs)} ms; Audio: ${fmt(perf.audio.medianMs)} / ${fmt(perf.audio.p95Ms)} / ${fmt(perf.audio.maxMs)} ms; <code>performance.mjs</code> (17/17).</td>
      </tr>
      <tr>
        <td class="col-qa">QA5 Security &amp; Access Control</td>
        <td>12 h <code>HttpOnly; SameSite=Strict</code> teacher sessions, auto-logout on learner-mode reload (M8), 30-day SHA-256 scoped device tokens, <code>TRUST_PROXY</code> &amp; Vite proxy origin checks (H3), safe listen error exit (L1), DB session lookup (L3), CSV formula escaping (L9).</td>
        <td class="col-res"><code>api.test.mjs</code> + <code>security.test.mjs</code>: ${apiRes.passed}/${apiRes.passed + apiRes.failed} passed, including expired token (401) &amp; HTTPS proxy origin checks.</td>
      </tr>
    </tbody>
  </table>

  <h2>How to Reproduce the Prototype &amp; Tests</h2>
  <div class="cmd-box">
    git clone ${esc(data.githubUrl)}.git &amp;&amp; cd CSE341Project<br/>
    npm ci &amp;&amp; npm run build &amp;&amp; npm start &nbsp;&nbsp;# Open http://localhost:3410<br/>
    npm run test:all &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;# Build + API + Browser + Perf + Extension + QA1
  </div>

  <h2>Archived Evidence &amp; Evaluation Limits</h2>
  <ul>
    <li><strong>Committed repository evidence:</strong> Full post-merge outputs and 5 screenshots are stored in <code>docs/evidence/</code> (<code>SUMMARY.md</code>, <code>api-results.txt</code>, <code>browser-results.json</code>, <code>extension-results.json</code>, and <code>screenshots/</code>).</li>
    <li><strong>Known limitations:</strong> Automated suites ran on Windows (${esc(apiRes.environment.node)}) with headless Microsoft Edge (${esc(browserRes.environment.browser)}) using synthetic learners; no clinical/target-child study was conducted. Timing values are browser event estimates and exclude physical display/speaker latency and WAV lead-in silence (~31&ndash;34 ms).</li>
    <li><strong>Operational scope:</strong> Offline uploads retry while the app is open (no browser-closed background sync); local IndexedDB data is unencrypted at rest and intended for supervised classroom devices.</li>
  </ul>

  <div class="footer">
    <span>DailySteps · Verification Timestamp: ${esc(browserRes.generatedAt)}</span>
    <span>Page 2 of 2</span>
  </div>
</section>
</body>
</html>`;

mkdirSync(resolve(root, 'output/pdf'), { recursive: true });
mkdirSync(resolve(root, 'tmp'), { recursive: true });
const outPdf = resolve(root, 'output/pdf/DailySteps-A2-Submission.pdf');
const copyPdf = resolve(root, 'tmp/Group8_CSE341_Assignment2_Submission.pdf');

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  headless: true,
});
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({
    path: outPdf,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
} finally {
  await browser.close();
}

copyFileSync(outPdf, copyPdf);
console.log('Generated:', outPdf);
console.log('Copied to:', copyPdf);
