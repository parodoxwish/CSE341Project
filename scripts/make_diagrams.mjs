import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { instance } from '@viz-js/viz';
const viz = await instance();
mkdirSync('docs/diagrams', { recursive: true });
const base = `graph [bgcolor="white",pad="0.22",nodesep="0.36",ranksep="0.55",fontname="Arial",fontsize=14]; node [shape=box,style="rounded,filled",fillcolor="#edf2eb",color="#779083",fontname="Arial",fontsize=12,margin="0.17,0.12"]; edge [color="#52655e",fontname="Arial",fontsize=10,arrowsize=0.7];`;
const graphs = {
  'use-case': `digraph usecase {${base} rankdir=LR;
teacher[label="Teacher\n(actor)",shape=box,fillcolor="#f3e5d4"];child[label="Learner\n(actor)",shape=box,fillcolor="#f3e5d4"];
subgraph cluster_system {label="DailySteps system boundary";color="#a8b7ab";style=rounded;
login[label="Sign in and out",shape=ellipse];students[label="Manage learner aliases",shape=ellipse];assign[label="Assign routines",shape=ellipse];prepare[label="Prepare learner device",shape=ellipse];report[label="Review / export practice",shape=ellipse];practice[label="Practise an assigned routine",shape=ellipse];hint[label="Request hint or narration",shape=ellipse];reward[label="View practice reward",shape=ellipse];sync[label="Save and synchronise practice",shape=ellipse];}
teacher->login[dir=none];teacher->students[dir=none];teacher->assign[dir=none];teacher->prepare[dir=none];teacher->report[dir=none];child->practice[dir=none];child->hint[dir=none];child->reward[dir=none];practice->sync[label="<<include>>",style=dashed];practice->hint[label="optional",style=dashed];practice->reward[label="on completion",style=dashed];
}`,
  logical: `digraph logical {${base} rankdir=TB;
subgraph cluster_client {label="Browser client";style=rounded;color="#a8b7ab";teacher[label="Teacher workspace\nLearners / assignments / reports"];learn[label="Learner workspace\nOne task / feedback / reward"];engine[label="Activity engine\nRegistry + three renderer types"];storage[label="Local repository\nBundle / draft / attempts"];sync[label="Sync coordinator\nRetry + acknowledge"];cache[label="Service worker\nStatic shell + pictures + audio"];teacher->learn[label="prepare then hand over"];learn->engine;engine->storage[label="save responses"];storage->sync;cache->learn[style=dashed,label="serve offline shell"];}
subgraph cluster_server {label="Modular API server";style=rounded;color="#a8b7ab";auth[label="Identity and access\nTeacher session / learner capability"];service[label="Classroom services\nStudents / assignments / preparation"];attempt[label="Practice and rewards\nValidate / grade / deduplicate"];reports[label="Reporting\nTeacher-owned practice records"];repo[label="SQLite repository\nPersistent relational data"];catalog[label="Versioned activity catalogue\nShared task definitions"];auth->service;auth->attempt;auth->reports;service->repo;attempt->repo;reports->repo;catalog->service;catalog->attempt;}
teacher->auth[label="same-origin JSON API"];sync->auth[label="scoped bearer token"];auth->learn[style=dashed,label="prepared bundle"];
}`,
  development: `digraph development {${base} rankdir=LR;
root[label="dailysteps-ppdk/"];
client[label="src/\nApp.tsx / styles.css\nTeacher and learner screens"];
types[label="src/exercises/\nregistry.ts / types/*.tsx\nChoice, next, sequence strategies"];
local[label="src/storage.ts / sync.ts / api.ts\nIndexedDB + upload coordinator"];
server[label="server/\napp.mjs / db.mjs / index.mjs\nRoutes, policies, persistence"];
shared[label="shared/\nactivities.json / grading.mjs\nContent + authoritative grading"];
assets[label="public/\npictures/*.svg / audio/*.wav\nManifest + icon"];
scripts[label="scripts/\nbuild-cache.mjs / make_assets.py\nbuild_docs.py / make_diagrams.mjs"];
tests[label="tests/\napi.test.mjs / browser.mjs\nAPI and production browser checks"];
docs[label="docs/ + output/\nEditable report / diagrams / PDFs\nDemo and handover materials"];
root->{client server shared assets scripts tests docs};client->types;client->local;server->shared[label="imports"];tests->server[label="exercises",style=dashed];scripts->assets[label="generates",style=dashed];
}`,
  physical: `digraph physical {${base} rankdir=TB;
subgraph cluster_device {label="Learner tablet / smartboard / teacher laptop";style=rounded;color="#a8b7ab";browser[label="Browser\nReact client + exercise renderers"];sw[label="Service worker + Cache Storage\nHTML / JS / fonts / SVG / WAV"];idb[label="IndexedDB\nPrepared bundle / active draft\nPending and synced attempts"];browser->sw[label="static requests"];browser->idb[label="local transactions"];}
subgraph cluster_host {label="Single application host";style=rounded;color="#a8b7ab";tls[label="HTTPS termination\nRequired for remote tablet offline APIs"];hostprocess[label="Node / Express process\nStatic dist + /api\nTeacher sessions / scoped learner upload"];sqlite[label="SQLite database file\nTeachers / sessions / students\nAssignments / devices / attempts",shape=cylinder];catalog[label="Versioned catalogue\nshared/activities.json"];tls->hostprocess;hostprocess->sqlite;hostprocess->catalog;}
browser->tls[label="HTTPS / same origin\nOnline preparation, upload, reports"];offline[label="When disconnected:\nprepared learner practice continues locally",shape=note,fillcolor="#f3e5d4"];offline->idb[style=dashed];dev[label="Local demonstration:\nhttp://localhost:3410\nNo external database service",shape=note,fillcolor="#f3e5d4"];dev->hostprocess[style=dashed];
}`,
  'data-model': `digraph data {${base} rankdir=LR;
t[label="Teacher\nid / username / password hash"];
s[label="Student\nid / teacher_id / alias"];
as[label="Assignment\nstudent_id / activity_id / version"];
d[label="Device capability\ntoken hash / student_id / expiry"];
da[label="Device assignment snapshot\ntoken hash / activity_id / version"];
a[label="Attempt\nid / student_id / activity + version\nevents / metrics / timestamps"];
t->s[label="1 to many"];s->as[label="1 to many"];s->d[label="1 to many"];d->da[label="1 to many"];s->a[label="1 to many"];cat[label="Versioned catalogue\nactivity id + version",shape=note];cat->as[style=dashed,label="validated reference"];cat->a[style=dashed,label="grades events"];
}`,
};
for (const [name, dot] of Object.entries(graphs)) {
  writeFileSync(`docs/diagrams/${name}.dot`, dot);
  writeFileSync(`docs/diagrams/${name}.svg`, viz.renderString(dot, { format: 'svg' }));
}
// A sequence diagram authored as editable SVG, using explicit message order and lifelines.
function sequence() {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="650" viewBox="0 0 1100 650"><rect width="1100" height="650" fill="white"/><style>text{font-family:Arial,sans-serif;fill:#213b35;font-size:15px}.label{font-size:14px}.small{font-size:13px}</style><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8" fill="#52655e"/></marker></defs>`;
  const xs = [95, 320, 545, 770, 995],
    names = ['Learner', 'Activity engine', 'IndexedDB', 'Sync coordinator', 'API and SQLite'];
  xs.forEach((x, i) => {
    s += `<rect x="${x - 88}" y="12" width="176" height="45" rx="7" fill="#edf2eb" stroke="#779083"/><text x="${x}" y="40" text-anchor="middle">${names[i]}</text><path d="M${x} 57V627" stroke="#a8b7ab" stroke-dasharray="6 5"/>`;
  });
  function msg(a, b, y, label, dashed = false) {
    s += `<path d="M${xs[a]} ${y}H${xs[b]}" stroke="#52655e" ${dashed ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#arrow)"/><text class="label" x="${(xs[a] + xs[b]) / 2}" y="${y - 9}" text-anchor="middle">${label}</text>`;
  }
  msg(0, 1, 103, 'Choose an answer');
  msg(1, 0, 150, 'Immediate local visual / optional sound feedback', true);
  msg(1, 2, 198, 'Persist answer and active draft');
  msg(2, 1, 238, 'Transaction complete', true);
  msg(0, 1, 287, 'Finish final exercise');
  msg(1, 2, 333, 'Atomically save attempt and delete draft');
  msg(2, 1, 375, 'Durable local record', true);
  msg(1, 0, 416, 'Show completion and provisional 10 points', true);
  s += `<rect x="435" y="446" width="645" height="175" fill="none" stroke="#779083"/><text x="449" y="468" class="small">When connected (otherwise queue remains local)</text>`;
  msg(3, 2, 496, 'Read pending attempt');
  msg(3, 4, 535, 'POST attempt ID, events, activity version + capability');
  msg(4, 3, 575, 'Validate, grade, insert once / acknowledge duplicate', true);
  msg(3, 2, 611, 'Mark record synced only after acknowledgement');
  return s + '</svg>';
}
writeFileSync('docs/diagrams/process.svg', sequence());
// Compact publication figures: fixed 1000px width and legible 20-24px labels.
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
function drawing(height) {
  let body = '';
  return {
    box(x, y, w, h, lines, fill = '#edf2eb') {
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="#779083" stroke-width="2"/>`;
      lines.forEach((line, i) => {
        body += `<text x="${x + w / 2}" y="${y + h / 2 - (lines.length - 1) * 14 + i * 28 + 7}" text-anchor="middle">${esc(line)}</text>`;
      });
    },
    oval(x, y, w, h, label, fill = '#edf2eb') {
      body += `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="#779083" stroke-width="2"/><text x="${x + w / 2}" y="${y + h / 2 + 7}" text-anchor="middle">${esc(label)}</text>`;
    },
    actor(x, y, label) {
      body += `<circle cx="${x}" cy="${y}" r="18" fill="none" stroke="#52655e" stroke-width="3"/><path d="M${x} ${y + 18}v48m-30-32h60m-30 32-25 32m25-32 25 32" fill="none" stroke="#52655e" stroke-width="3"/><text x="${x}" y="${y + 127}" text-anchor="middle">${esc(label)}</text>`;
    },
    boundary(x, y, w, h, label) {
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="#a8b7ab" stroke-width="2" stroke-dasharray="7 4"/><text x="${x + 18}" y="${y + 30}" class="title">${esc(label)}</text>`;
    },
    line(x1, y1, x2, y2) {
      body += `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="#52655e" stroke-width="2"/>`;
    },
    arrow(x1, y1, x2, y2, label = '') {
      body += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#52655e" stroke-width="2" marker-end="url(#a)"/>`;
      if (label)
        body += `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 10}" text-anchor="middle" class="small">${esc(label)}</text>`;
    },
    text(x, y, label, anchor = 'start') {
      body += `<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(label)}</text>`;
    },
    svg() {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${height}" viewBox="0 0 1000 ${height}"><rect width="1000" height="${height}" fill="white"/><style>text{font:22px Arial,sans-serif;fill:#213b35}.title{font-weight:bold}.small{font-size:20px}</style><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8" fill="#52655e"/></marker></defs>${body}</svg>`;
    },
  };
}
{
  const d = drawing(690);
  d.boundary(260, 15, 720, 650, 'DailySteps system');
  d.actor(95, 95, 'Teacher');
  d.actor(95, 450, 'Learner');
  const labels = [
    ['Sign in and out'],
    ['Manage learner aliases'],
    ['Assign routines'],
    ['Prepare learner device'],
    ['Review and export practice'],
    ['Practise an assigned routine'],
    ['Request hint or narration'],
    ['View completion and reward'],
  ];
  labels.forEach((lines, i) => {
    const y = 70 + i * 71;
    d.oval(360, y, 540, 52, lines[0], i < 5 ? '#edf2eb' : '#f5eee0');
    d.arrow(130, i < 5 ? 145 : 500, 360, y + 26);
  });
  d.text(310, 650, 'Practice includes local saving and later synchronisation.');
  writeFileSync('docs/diagrams/use-case.svg', d.svg());
}
{
  const d = drawing(650);
  d.boundary(10, 10, 980, 285, 'Browser application');
  d.box(35, 70, 285, 78, ['Teacher workspace', 'Classroom and reports']);
  d.box(355, 70, 285, 78, ['Learner workspace', 'Activity engine + registry']);
  d.box(675, 70, 285, 78, ['Offline shell', 'Cached pictures and audio']);
  d.box(355, 205, 285, 65, ['Local repository', 'Bundle, draft and attempts']);
  d.box(675, 205, 285, 65, ['Sync coordinator', 'Retry until acknowledged']);
  d.arrow(320, 110, 355, 110);
  d.arrow(675, 110, 640, 110);
  d.arrow(500, 148, 500, 205);
  d.arrow(640, 237, 675, 237);
  d.boundary(10, 330, 980, 300, 'API server and persistence');
  d.box(35, 390, 285, 78, ['Identity and access', 'Session / device capability']);
  d.box(355, 390, 285, 78, ['Classroom services', 'Students / assignments']);
  d.box(675, 390, 285, 78, ['Practice and reporting', 'Validate / grade / dedupe']);
  d.box(355, 535, 285, 65, ['SQLite database', 'Persistent records']);
  d.box(675, 535, 285, 65, ['Activity catalogue', 'Exact content versions']);
  d.line(35, 110, 25, 110);
  d.line(25, 110, 25, 429);
  d.arrow(25, 429, 35, 429);
  d.text(40, 319, 'Teacher API');
  d.arrow(820, 270, 820, 390, 'Upload');
  d.arrow(320, 429, 355, 429);
  d.arrow(640, 429, 675, 429);
  d.arrow(500, 468, 500, 535);
  d.arrow(795, 468, 610, 535);
  d.arrow(820, 535, 820, 468);
  writeFileSync('docs/diagrams/logical.svg', d.svg());
}
{
  const d = drawing(620);
  d.box(350, 15, 300, 65, ['dailysteps-ppdk/'], '#f3e5d4');
  d.boundary(20, 135, 465, 465, 'src/');
  d.box(50, 195, 405, 85, ['App.tsx and styles.css', 'Teacher and learner workflows']);
  d.box(50, 330, 405, 85, ['exercises/', 'Registry and types/*.tsx']);
  d.box(50, 465, 405, 85, ['storage.ts, sync.ts, api.ts', 'Local data and communication']);
  d.arrow(350, 70, 200, 135);
  d.line(650, 70, 510, 110);
  d.line(510, 110, 510, 537);
  [
    ['server/', 'app.mjs, db.mjs, index.mjs'],
    ['shared/', 'activities.json, grading.mjs'],
    ['public/', 'SVG pictures and WAV audio'],
    ['scripts/, tests/, docs/, output/', 'Build, verify and document'],
  ].forEach((lines, i) => {
    d.box(535, 135 + i * 120, 445, 85, lines);
    d.arrow(510, 177 + i * 120, 535, 177 + i * 120);
  });
  writeFileSync('docs/diagrams/development.svg', d.svg());
}
{
  const d = drawing(600);
  d.boundary(10, 10, 435, 570, 'Tablet, smartboard or laptop');
  d.box(40, 75, 375, 90, ['Browser', 'React learning / teacher UI']);
  d.box(40, 230, 375, 90, ['Service worker and cache', 'HTML, JS, fonts, SVG, WAV']);
  d.box(40, 400, 375, 100, [
    'IndexedDB',
    'Prepared bundle, active draft',
    'Pending and synced attempts',
  ]);
  d.arrow(230, 165, 230, 230);
  d.line(40, 120, 25, 120);
  d.line(25, 120, 25, 450);
  d.arrow(25, 450, 40, 450);
  d.boundary(555, 10, 435, 570, 'Single application host');
  d.box(585, 75, 375, 75, ['HTTPS termination'], '#f3e5d4');
  d.box(585, 225, 375, 95, ['Node and Express', 'Static client and /api']);
  d.box(585, 400, 375, 100, [
    'SQLite file + catalogue',
    'Persistent server records',
    'Versioned activity definitions',
  ]);
  d.arrow(775, 150, 775, 225);
  d.arrow(775, 320, 775, 400);
  d.arrow(415, 115, 585, 115, 'HTTPS');
  d.text(40, 552, 'Offline: prepared learner activity continues.');
  d.text(585, 552, 'Local demo: localhost:3410.');
  writeFileSync('docs/diagrams/physical.svg', d.svg());
}
{
  let svg = sequence()
    .replaceAll('font-size:15px', 'font-size:20px')
    .replaceAll('font-size:14px', 'font-size:19px')
    .replaceAll('font-size:13px', 'font-size:18px');
  for (const [a, b] of [
    ['Activity engine', 'Engine'],
    ['IndexedDB', 'Local DB'],
    ['Sync coordinator', 'Sync'],
    ['API and SQLite', 'API / SQLite'],
    ['Immediate local visual / optional sound feedback', 'Local feedback'],
    ['Persist answer and active draft', 'Save answer + draft'],
    ['Atomically save attempt and delete draft', 'Commit attempt; delete draft'],
    ['Show completion and provisional 10 points', 'Show completion (+10)'],
    ['When connected (otherwise queue remains local)', 'Online only; otherwise keep queued'],
    ['POST attempt ID, events, activity version + capability', 'POST attempt + capability'],
    ['Validate, grade, insert once / acknowledge duplicate', 'Validate, grade, insert once'],
    ['Mark record synced only after acknowledgement', 'Acknowledge; mark synced'],
  ])
    svg = svg.replaceAll(a, b);
  writeFileSync('docs/diagrams/process.svg', svg);
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({
  viewport: { width: 1600, height: 1500 },
  deviceScaleFactor: 2,
});
for (const name of [...Object.keys(graphs), 'process']) {
  const { readFileSync } = await import('node:fs');
  await page.setContent(
    '<body style="margin:0;background:white">' +
      readFileSync(`docs/diagrams/${name}.svg`, 'utf8') +
      '</body>',
  );
  await page.locator('svg').screenshot({ path: `docs/diagrams/${name}.png` });
}
await browser.close();
console.log('Rendered five architecture views and a supporting data model.');
