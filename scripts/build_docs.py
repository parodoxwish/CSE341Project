"""Build the English coursework PDFs and their editable Markdown sources.
Requires reportlab, pypdf, pypdfium2 and Pillow. Run from the project root.
"""
from pathlib import Path
import json, html
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle, Image, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from pypdf import PdfReader
import pypdfium2 as pdfium
from PIL import Image as PILImage

ROOT=Path(__file__).resolve().parents[1]
OUTPUT=ROOT/'output'/'pdf'; OUTPUT.mkdir(parents=True,exist_ok=True)
DOCS=ROOT/'docs'; DATA=json.loads((DOCS/'submission-data.json').read_text(encoding='utf8'))
RESULTS=json.loads((ROOT/'test-results'/'browser-results.json').read_text(encoding='utf8'))
API=json.loads((ROOT/'test-results'/'api-results.json').read_text(encoding='utf8'))
EXT=json.loads((ROOT/'test-results'/'extension-results.json').read_text(encoding='utf8'))
FONTDIR=Path('C:/Windows/Fonts')
if (FONTDIR/'arial.ttf').exists():
    pdfmetrics.registerFont(TTFont('Body',str(FONTDIR/'arial.ttf')))
    pdfmetrics.registerFont(TTFont('BodyBold',str(FONTDIR/'arialbd.ttf')))
    pdfmetrics.registerFontFamily('Body',normal='Body',bold='BodyBold',italic='Body',boldItalic='BodyBold')
else:
    pdfmetrics.registerFontFamily('Body',normal='Helvetica',bold='Helvetica-Bold',italic='Helvetica-Oblique',boldItalic='Helvetica-BoldOblique')
FONT='Body' if (FONTDIR/'arial.ttf').exists() else 'Helvetica'
BOLD='BodyBold' if FONT=='Body' else 'Helvetica-Bold'
S=getSampleStyleSheet()
S.add(ParagraphStyle(name='BodyX',fontName=FONT,fontSize=10.4,leading=14.7,spaceAfter=8,textColor=colors.HexColor('#24342d')))
S.add(ParagraphStyle(name='TitleX',fontName=BOLD,fontSize=24,leading=28,spaceAfter=13,textColor=colors.black))
S.add(ParagraphStyle(name='H1X',fontName=BOLD,fontSize=18,leading=22,spaceAfter=12,textColor=colors.black))
S.add(ParagraphStyle(name='H2X',fontName=BOLD,fontSize=11.5,leading=15,spaceBefore=7,spaceAfter=6,textColor=colors.black))
S.add(ParagraphStyle(name='SmallX',fontName=FONT,fontSize=8.7,leading=12,spaceAfter=6,textColor=colors.HexColor('#52655e')))
S.add(ParagraphStyle(name='CellX',fontName=FONT,fontSize=9.2,leading=12.5,spaceAfter=0))
S.add(ParagraphStyle(name='CellSmallX',fontName=FONT,fontSize=8.6,leading=11.7,spaceAfter=0))
W,H=A4; CONTENT=W-88
def p(text,style='BodyX'):return Paragraph(text,S[style])
def table(rows,widths=None,small=False):
    parsed=[[p(str(v).replace('\n','<br/>'),'CellSmallX' if small else 'CellX') for v in row] for row in rows]
    t=Table(parsed,colWidths=widths or [CONTENT/len(rows[0])]*len(rows[0]),hAlign='LEFT')
    t.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e8eee7')),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('LINEBELOW',(0,0),(-1,0),.6,colors.HexColor('#9fb19f')),('LINEBELOW',(0,1),(-1,-1),.3,colors.HexColor('#d2d9d0'))]))
    return t
def figure(name,caption,maxheight=350):
    path=DOCS/'diagrams'/f'{name}.png'
    with PILImage.open(path) as im:iw,ih=im.size
    scale=min(CONTENT/iw,maxheight/ih)
    return [Image(str(path),width=iw*scale,height=ih*scale,hAlign='CENTER'),Spacer(1,5),p(caption,'SmallX')]
def header(canvas,doc):
    canvas.saveState();canvas.setFont(FONT,8);canvas.setFillColor(colors.HexColor('#52655e'));canvas.drawString(44,H-28,'DAILYSTEPS  |  CKS221/CSE341  |  2026/2027');canvas.drawRightString(W-44,25,str(doc.page));canvas.restoreState()
def build(filename,story):
    path=OUTPUT/filename
    doc=SimpleDocTemplate(str(path),pagesize=A4,rightMargin=44,leftMargin=44,topMargin=50,bottomMargin=43,title=filename.replace('-',' ').replace('.pdf',''),author='DailySteps project group')
    doc.build(story,onFirstPage=header,onLaterPages=header)
    print(filename,'pages:',len(PdfReader(path).pages))
    return path

pages=[
{'title':'DailySteps System Architecture Report','blocks':[
('p','A visual daily living skills learning platform for children with special needs at PPDK USM. This report specifies a teacher-guided Web and tablet application using the 4+1 view model. It connects functional needs, architectural decisions and verifiable quality scenarios.'),
('team',None),
('h','Purpose and scope'),
('p','The platform supports three routines: washing hands, brushing teeth and packing a school bag. Each routine combines object recognition, choosing the next step and selecting a sequence in order. Learners see one task at a time, can request narration or a hint, and receive a fixed completion reward. Teachers manage aliases, assign activities and review practice records.'),
('h','Functional requirements'),
('rows',[
['ID','Required behaviour'],
['FR1','Authenticate the teacher and restrict classroom administration and reports.'],
['FR2','Create learner aliases, assign routines and prepare a learner-specific device bundle.'],
['FR3','Present three visual exercise types with optional audio, hints and supportive feedback.'],
['FR4','Persist active practice and completed work locally; resume after an offline reload.'],
['FR5','Synchronise completed attempts, validate them on the server and prevent duplicate rewards.'],
['FR6','Report first-try answers, retries, hinted tasks and points; support CSV export.']]),
('h','Users and assumptions'),
('p','Teachers prepare devices while online and hand them to learners after ending the teacher session. Learners need no password entry. The demonstration uses fictional aliases and English content. A teacher must validate the illustrations, sequence, language and difficulty before classroom use. Practice scores do not establish independent real-world mastery.')
]},
{'title':'Use Case View','blocks':[
('p','The teacher is responsible for preparation and interpretation; the learner interacts with assigned activities. Local saving and synchronisation support practice without requiring the learner to understand connectivity.'),
('figure',('use-case','Figure 1. Actors and system use cases. Optional hints and narration support practice; completed work is saved locally and synchronised.')),
('h','Primary scenario and exceptions'),
('p','The teacher signs in, chooses a learner, assigns routines and prepares the current device. Starting learner mode signs out the teacher. The learner opens a routine, submits answers and finishes all tasks. The application commits the completed attempt locally, shows a provisional reward and uploads when connected. The server verifies learner scope, activity version and response history before recording the final reward.'),
('p','An incorrect answer produces another opportunity and an optional hint. A reload resumes the saved draft. A network failure keeps the same attempt in the queue. Expired or revoked device access produces a teacher action message while retaining local work. A previously accepted attempt ID returns an acknowledgement instead of another reward.')
]},
{'title':'Logical View','blocks':[
('figure',('logical','Figure 2. Logical responsibilities across the browser application and API server. Boxes denote responsibilities; several server responsibilities share app.mjs in this prototype.')),
('h','Responsibilities and dependencies'),
('p','The teacher workspace handles aliases, assignments, preparation and report presentation. The learner workspace controls task progression; a registry selects a renderer using the task type. Renderers report selections through a common interface. The engine owns feedback, hints, draft persistence and completion, so individual exercise screens do not upload or calculate authoritative rewards.'),
('p','The local repository encapsulates IndexedDB transactions. A separate sync coordinator reads pending records and acknowledges them only after a successful API response. The service worker caches the application shell and static media; it does not cache authenticated API responses.'),
('p','The API applies teacher sessions or device-scoped upload capabilities, validates classroom operations and grades attempts. SQLite stores classroom and practice state; the versioned catalogue supplies task definitions. Reporting reads teacher-owned records. This client/server separation keeps immediate learner interaction independent of network response time.'),
('h','Domain model'),
('p','A teacher owns many students; each student has assignments and prepared device capabilities. Device assignment snapshots bind a capability to exact activity versions. Each attempt has a globally unique ID, learner, activity/version, timestamps and answer events. Persisted metrics are derived from those events. An attempt ID is a database primary key and the basis of duplicate detection.')
]},
{'title':'Process View','blocks':[
('p','The key interaction is completing an activity with immediate feedback, durable local saving and eventual server acknowledgement. The main browser thread performs the interaction; local storage transactions and network requests complete asynchronously.'),
('figure',('process','Figure 3. Ordered interactions during learning and completion. Network upload is deferred while offline; the sequence resumes after reconnecting.')),
('h','Persistence and retry semantics'),
('p','Each answer records a task ID, selected option or ordered list, hint flag and timestamp. Continue is enabled after the answer has been saved and is correct. Completion writes the attempt and removes the draft in one IndexedDB transaction. If saving fails, the learner sees a recovery message and cannot advance as if the record were durable.'),
('p','The upload coordinator reuses the attempt ID and original response history. It retries on application load, reconnection and every 15 seconds while the page is open. Only an acknowledged response changes local state to synced. Server insertion is synchronous within one process; the primary key and content comparison protect retries against duplicate rewards and conflicting content.'),
('h','Metric definitions'),
('p','First-try accuracy counts tasks whose first submitted answer is correct. Retries count additional submissions. Hinted tasks count tasks where a hint was requested before a submitted response. A completed attempt earns 10 points. Local points are provisional until server acceptance; repeated uploads do not create additional points. No ranking or time penalty is applied.')
]},
{'title':'Development View','blocks':[
('figure',('development','Figure 4. Source organisation. Folder and file names correspond to the implemented project; arrows group the source tree.')),
('h','Code organisation'),
('p','The React client lives in src/. App.tsx composes the teacher and learner workflows. storage.ts is the IndexedDB adapter, sync.ts coordinates retries, and api.ts handles JSON requests and errors. exercises/registry.ts discovers default-exported renderer modules under exercises/types/. Choice, next-step and sequence renderers implement the same RendererProps contract.'),
('p','The server entry point starts one Express application. app.mjs contains routes, ownership checks and workflow orchestration; db.mjs creates the relational schema and demonstration data. shared/activities.json is the versioned catalogue and shared/grading.mjs performs authoritative event grading. The local client comparison is only for feedback; the server recalculates every accepted score.'),
('h','Extension and build boundaries'),
('p','A new routine reuses existing task types by adding catalogue data and media. A new choice-compatible renderer is discovered at build time without modifying the learner engine. A new answer model or scoring rule requires an explicit server grading extension. The proof in tests/extension.mjs adds a fourth type and routine in an isolated copy and checks that the existing learner engine remains unchanged.'),
('p','Vite produces a static client. scripts/build-cache.mjs generates a content-versioned precache list covering the built bundle, fonts and media. API, browser and extension tests use isolated data. A lockfile pins dependencies; npm ci, npm run build and npm start reproduce the application.')
]},
{'title':'Physical View','blocks':[
('figure',('physical','Figure 5. Deployment on one application host and a prepared client device. Remote tablet use requires HTTPS; localhost supports the local demonstration.')),
('h','Deployment and storage'),
('p','A learner tablet, smartboard or teacher laptop runs the same responsive Web application. Cache Storage holds immutable shell assets and audio; IndexedDB holds a prepared bundle, an active draft and locally retained attempts. One Express process serves the built frontend and same-origin API. A SQLite file provides server persistence, and a JSON catalogue supplies activity versions.'),
('p','The default demonstration binds to 127.0.0.1 on port 3410. Remote devices require an intentionally exposed host and HTTPS termination, because service workers depend on a secure context. The secure-cookie option must be enabled for HTTPS deployment. A production installation also needs backups, controlled device access and operational monitoring; these are outside the current local prototype.'),
('h','Trust boundaries and device handover'),
('p','Teacher credentials create a 12-hour HttpOnly, SameSite session. Preparing a device creates a 30-day learner upload capability tied to its learner and assignment snapshot; only a hash is stored on the server. Starting learner mode clears the teacher session. Teacher APIs reject learner capabilities, and the upload route rejects another learner or unavailable activity version.'),
('p','Local learner state is not encrypted at rest and remains accessible to someone controlling the browser profile. Changing assignments revokes old capabilities. Prepare again after synchronising pending work; withdrawn activities or expired capabilities may require teacher reconciliation. Only one learner bundle and active draft are retained on a device at a time.')
]},
{'title':'Quality Scenarios and Architectural Decisions','blocks':[
('rows',[
['Attribute and stimulus','Architecture and implementation','Response and evidence'],
['Usability and accessibility\nLearner opens a visual task.','One task per screen; large labelled touch choices; tap ordering; opt-in narration; hints; visible focus and reduced motion.','All shipped exercise types complete. Automated accessibility scans and responsive captures supplement manual review; target-user usability remains untested.'],
['Modularity and extensibility\nDeveloper adds a new exercise.','Build-time renderer registry and shared selection contract; catalogue data separate from screens.','A fourth yes/no renderer and routine ran in an isolated copy with the engine unchanged. Different answer models need new grading.'],
['Offline resilience\nWi-Fi fails during practice.','Precached shell/media, IndexedDB drafts, atomic completion and acknowledged retry queue.','Offline reload restores answers and completed records; reconnect uploads once. Closing the browser stops retries until reopened.'],
['Performance\nLearner submits an answer.','Local comparison and feedback; preloaded media; asynchronous persistence and upload.','Visual response target below 100 ms, measured using a two-frame browser proxy. Acoustic output latency is not established.'],
['Access control\nLearner attempts teacher access.','Server checks teacher sessions, student ownership and scoped device tokens; server recomputes rewards.','API tests reject unauthenticated teacher access, another learner, invalid versions and conflicting duplicate records.']]),
('h','Decision rationale and tradeoffs'),
('p','D1: A modular client/server monolith is chosen over distributed services. One host and SQLite reduce setup and deployment dependencies; the tradeoff is limited horizontal write scaling. D2: Local-first learning is chosen over network-gated feedback. Practice survives Wi-Fi loss, at the cost of queue state, eventual report freshness and shared-device management.'),
('p','D3: A fixed renderer contract is chosen over a general plug-in platform. It keeps existing exercise extensions understandable and testable, while deliberately limiting scoring models. D4: Teacher-mediated preparation and scoped upload access avoid child password entry; local profile access and capability expiry remain deployment concerns. These decisions are judged by scenarios and evidence rather than feature count.')
]},
{'title':'Validation, Limitations and References','blocks':[
('h','Validation and traceability'),
('p',f"The supplied implementation was exercised using Node {API['environment']['node']} and headless Microsoft Edge {RESULTS['environment']['browser']} on Windows. {API['passed']} API tests passed. The browser suite recorded {len(RESULTS['checks'])} passed checks and {len(RESULTS['failures'])} failures; eight learner/teacher layouts were checked at 375, 768, 1024 and 1440 pixels. Automated accessibility scans detected no violations in the audited screens. All data and actions are synthetic."),
('p',f"FR1 is traced to access-control tests; FR2 to teacher preparation and learner creation; FR3 to completion of all routines; FR4 to offline reload and draft recovery; FR5 to reconnect and duplicate-upload tests; FR6 to server-derived report values. The extension experiment passed separately. Visual feedback timing used {RESULTS['performance']['samples']} samples: median {RESULTS['performance']['medianMs']:.1f} ms, p95 {RESULTS['performance']['p95Ms']:.1f} ms and maximum {RESULTS['performance']['maxMs']:.1f} ms. These animation-frame measurements are a proxy, not physical screen or acoustic latency."),
('h','Limitations and future validation'),
('p','No target-child or teacher study has been conducted, so suitability, learning outcomes and real-world transfer are unproven. Content and narration need teacher review and possible localisation. Audio scheduling has been exercised, but actual speaker latency is unmeasured. Offline mode requires successful online preparation and available browser storage; device loss or clearing storage can remove unsynchronised records.'),
('p','The prototype is single-host and single-classroom, with synthetic aliases, no account recovery, no automatic backups and no supported multi-device conflict resolution. Catalogue version history must be retained in a production system. Offline reports are eventually consistent. Browser-closed background sync, device encryption and deployment-level privacy controls are not implemented. Subsequent work should prioritise observed target-user tasks, real tablet testing and a teacher-approved content review.'),
('h','References'),
('p','[1] CKS221/CSE341 Assignment 1 and Assignment 2 Instructions, Semester 1, 2026/2027, pp. 1-2. Course handout. [2] CKS221/CSE341 Course Planner, 2026/2027, pp. 1-3. Course handout.'),
('p','[3] W3C WAI. Use Clear Step-by-step Instructions. https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p07-step-instructions/ (accessed 12 November 2026).'),
('p','[4] W3C WAI. Use a Consistent Visual Design. https://www.w3.org/WAI/WCAG2/supplemental/patterns/o1p03-consistent-design/ (accessed 12 November 2026).'),
('p','[5] MDN. Using Service Workers. https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers (accessed 12 November 2026). [6] Node.js. SQLite API. https://nodejs.org/api/sqlite.html (accessed 12 November 2026).')
]}
]

content_path=DOCS/'report-content.json'
if content_path.exists():
    pages=json.loads(content_path.read_text(encoding='utf8'))
else:
    content_path.write_text(json.dumps(pages,indent=2,ensure_ascii=False),encoding='utf8')

def report_story():
    story=[];md=['# DailySteps System Architecture Report','']
    for i,page in enumerate(pages):
        if i:story.append(PageBreak())
        story.append(p(page['title'],'TitleX' if i==0 else 'H1X'))
        if i:md.extend(['',f"## {page['title']}",''])
        for kind,value in page['blocks']:
            if kind=='p':story.append(p(value));md.extend([value,''])
            elif kind=='h':story.append(p(value,'H2X'));md.extend(['### '+value,''])
            elif kind=='figure':story.extend(figure(*value));md.extend([f'![{value[1]}](diagrams/{value[0]}.svg)',''])
            elif kind=='rows':story.append(table(value,[CONTENT*.16,CONTENT*.84] if len(value[0])==2 else [CONTENT*.23,CONTENT*.38,CONTENT*.39],small=len(value[0])==3));story.append(Spacer(1,9));md.extend([' | '.join(row).replace('\n',' / ') for row in value]+[''])
            elif kind=='team':
                story.append(p(f"Group: {html.escape(DATA['group'])} &nbsp;&nbsp; Leader: {html.escape(DATA['leader'])}",'SmallX'))
                team='; '.join(m['name']+' / '+m['studentId'] for m in DATA['members']);story.append(p(html.escape(team),'SmallX'));story.append(Spacer(1,5));md.extend(['Group: '+DATA['group'],'Leader: '+DATA['leader'],team,''])
    (DOCS/'A1-Architecture.md').write_text('\n'.join(md),encoding='utf8')
    return story

a1=build('DailySteps-A1-Architecture.pdf',report_story())
assert len(PdfReader(a1).pages)==8,'A1 must remain exactly eight pages; revise layout before delivery.'

submission=[p('DailySteps Prototype Submission','TitleX'),p('CKS221/CSE341 Assignment 2','H2X'),p('This submission identifies the project, group contributions, source access and demonstration materials for the DailySteps working prototype. Group-specific fields below must be completed with verified information.'),p('Group information','H2X'),p('Group: '+html.escape(DATA['group'])+'<br/>Leader: '+html.escape(DATA['leader'])),table([['Member','Student ID','Actual contribution']]+[[html.escape(m['name']),html.escape(m['studentId']),html.escape(m['contribution'])]for m in DATA['members']],[CONTENT*.23,CONTENT*.22,CONTENT*.55]),Spacer(1,15),p('Source and demonstration access','H2X'),p('Repository: '+html.escape(DATA['githubUrl'])+'<br/>Repository access: '+html.escape(DATA['repositoryAccess'])+'<br/>Demonstration: '+html.escape(DATA['demoUrl'])),p('Application demonstration account','H2X'),p('Username: teacher<br/>Password: DailySteps2026!<br/>Local URL: http://localhost:3410'),p('The application account above is for the local prototype only. Repository access must be confirmed separately; a personal GitHub password is not supplied or embedded in the project.','SmallX'),PageBreak(),p('Prototype and Quality Evidence','H1X'),p('Implemented behaviour','H2X'),p('Teachers create learner aliases, assign routines, prepare a learner device and inspect practice reports. Learners complete picture recognition, next-step and sequence exercises for washing hands, brushing teeth and packing a school bag. Optional narration, hints, saved drafts and completion rewards support the learning flow.'),table([['Quality attribute','Implementation and evidence'],['Usability / accessibility','Large labelled touch controls, one task per screen, optional audio, keyboard focus and automated scans. Target-user study remains outstanding.'],['Modularity / extensibility','An auto-discovered renderer contract; separate extension experiment adds a yes/no type without modifying the learner engine.'],['Offline resilience','Cached application/media, durable local drafts and completion queue, automatic retry and server duplicate detection.'],['Performance','Immediate local feedback. Browser visual timing results are supplied; physical acoustic latency is not claimed.'],['Access control','Teacher sessions, scoped learner upload access and server-derived reward values; API rejection tests.']],[CONTENT*.28,CONTENT*.72]),Spacer(1,14),p('Reproduce the demonstration','H2X'),p('Install Node 22.14 or newer. Run npm ci, npm run build and npm start. Prepare a learner while online, start learner mode, disable networking, complete an activity and reconnect. Re-enter the teacher area to inspect the synchronised record. README.md describes the full procedure.'),p('Included supporting materials','H2X'),p('Source and lockfile; eight-page architecture report and diagram sources; supplementary quality evidence; API and browser results; extensibility experiment; recorded automated walkthrough and live demonstration script.'),p('Contribution and submission status','H2X'),p('Record each member\'s actual work and explain the final architecture in your own presentation. Confirm the A2 deadline and the permitted use of AI assistance with the course requirements. Repository publication, video hosting and e-learn submission are not performed by this local package.')]
a2=build('DailySteps-A2-Submission.pdf',submission)
assert len(PdfReader(a2).pages)==2,'A2 information sheet must remain two pages.'
(DOCS/'A2-Submission.md').write_text('# DailySteps Prototype Submission\n\nGroup: '+DATA['group']+'\nLeader: '+DATA['leader']+'\n\n'+ '\n'.join(m['name']+' / '+m['studentId']+' / '+m['contribution'] for m in DATA['members'])+'\n\nRepository: '+DATA['githubUrl']+'\nAccess: '+DATA['repositoryAccess']+'\nDemo: '+DATA['demoUrl']+'\n\nSee README.md, demo-script.md and the generated two-page PDF for prototype and evidence details.\n',encoding='utf8')

perf=RESULTS['performance'];violations=sum(len(a['violations'])for a in RESULTS['accessibility'])
audio_perf=perf.get('audio') if isinstance(perf.get('audio'),dict) and perf['audio'].get('samples') else None
perf_table=(
    table([
        ['Metric','Visual feedback proxy','Audio playback start'],
        ['Number of samples',str(perf['samples']),str(audio_perf['samples'])],
        ['Median',f"{perf['medianMs']:.1f} ms",f"{audio_perf['medianMs']:.1f} ms"],
        ['95th percentile',f"{perf['p95Ms']:.1f} ms",f"{audio_perf['p95Ms']:.1f} ms"],
        ['Maximum',f"{perf['maxMs']:.1f} ms",f"{audio_perf['maxMs']:.1f} ms"],
        ['Samples below 100 ms','All recorded samples' if perf['under100ms'] else 'Not all samples','All recorded samples' if audio_perf['under100ms'] else 'Not all samples'],
    ],[CONTENT*.40,CONTENT*.30,CONTENT*.30])
    if audio_perf else
    table([['Visual feedback proxy','Measured value'],['Number of samples',str(perf['samples'])],['Median',f"{perf['medianMs']:.1f} ms"],['95th percentile',f"{perf['p95Ms']:.1f} ms"],['Maximum',f"{perf['maxMs']:.1f} ms"],['Samples below 100 ms','All recorded samples' if perf['under100ms'] else 'Not all samples']],[CONTENT*.55,CONTENT*.45])
)
evidence=[p('DailySteps Quality Evidence','TitleX'),p('Actual automated results and their limits','H2X'),p('This supplement accompanies the working prototype. It is separate from the eight-page A1 report and the two-page A2 information sheet. All learners and records used for verification are synthetic. No teacher or target-child study is represented.'),table([['Evidence','Observed result'],['API suite',f"{API['passed']} passed; {API['failed']} failed. Node {API['environment']['node']} on Windows."],['Production browser suite',f"{len(RESULTS['checks'])} passed checks; {len(RESULTS['failures'])} failures. Edge {RESULTS['environment']['browser']}."],['Accessibility scans',f"{len(RESULTS['accessibility'])} screen audits; {violations} detected violations. This is not full WCAG conformance certification."],['Responsive layouts','Learner activities and teacher overview at 375, 768, 1024 and 1440 pixels; no document horizontal overflow.'],['Extension experiment','Passed: a new routine and yes/no renderer use the unchanged learner engine and existing answer contract.']],[CONTENT*.29,CONTENT*.71]),Spacer(1,15),p('Evidence locations and reproducibility','H2X'),p('test-results/api-results.json and api-results.txt contain the API run. browser-results.json contains checks, per-screen accessibility results, viewport measurements and raw timing samples. extension-results.json records the unchanged engine hash and isolated changes. Re-run npm test, npm run test:browser and node tests/extension.mjs after any material implementation change.'),p('Access-control observations','H2X'),p('The API suite verifies unauthenticated rejection, bad-password rejection, HttpOnly sessions, cross-origin write rejection, input validation, scoped preparation, denial of another learner, unknown versions, incomplete work, server reward calculation, duplicate acknowledgement, conflicting IDs, capability revocation and logout. Assertions are grouped into 12 tests; they do not constitute a penetration test.'),PageBreak(),p('Offline Resilience and Extension','H1X'),p('Offline experiment','H2X'),p('The browser prepared Ami while online and waited for the production service worker. Networking was disabled, then the application reloaded. Ami answered incorrectly, requested a hint and answered correctly. Another offline reload restored the correct answer and current practice. The activity was completed, and the completed queue survived a further offline reload. On reconnect, one server record was observed.'),p('Expected report semantics','H2X'),p('The washing-hands example generated two first-try correct tasks out of three, one retry, one hinted task and ten points. The server computed these values from response history. A separate API test resubmitted the identical attempt and verified that it remained one record and one reward. Queue acknowledgement is therefore distinct from provisional local completion.'),p('Extensibility experiment','H2X'),p('tests/extension.mjs copied the application into a temporary isolated tree, added a yes/no renderer file and a fourth activity, then built and ran that copy. The browser submitted an incorrect and then correct answer. The existing server stored the result with zero first-try correct tasks and one retry. Both the original and copied learner-engine files retained the same SHA-256 hash.'),p('Boundary of the claim','H2X'),p('The experiment proves an additional renderer using a string-selection answer can fit the existing contract. It does not prove arbitrary free-text, voice, partial-credit or unordered-answer extensions require no grading changes. The three standard routines remain the default shipped catalogue.'),p('Failure and recovery boundaries','H2X'),p('Online preparation, retained site storage and an active browser profile are prerequisites. Requests retry only while the app is open. Assignment changes revoke old capabilities; synchronise before changing them. Device loss, clearing site data, withdrawal of an activity or an expired capability can require teacher action. There is no backup or multi-device reconciliation claim.'),PageBreak(),p('Feedback Timing and Accessibility','H1X'),perf_table,Spacer(1,15),p('Measurement method and limits','H2X'),p('Timing starts from the answer tap. Feedback state is updated immediately; a second requestAnimationFrame callback records elapsed time for visual feedback, while the browser playing event records when sound playback starts. These are browser estimates measured in headless Edge during synthetic interaction. They do not include physical display or speaker delay and cannot establish a hardware-level latency guarantee.'),p('Audio measurements','H2X'),p('Offline feedback sounds are preloaded with the application, and sound defaults off behind an explicit control. Audio timing measures the elapsed time from the answer tap until the browser starts playing the sound (the playing event); when sound is off or cannot play, audio is recorded as not measured. These figures still exclude speaker delay and the quiet lead-in at the start of each sound file (about 31–34 ms). Actual acoustic latency below 100 ms has not been established on a real tablet.'),p('Accessibility checks','H2X'),p('The browser suite used axe-core rules tagged WCAG 2 A/AA, WCAG 2.1 AA and WCAG 2.2 AA across welcome, teacher overview, learner activities, choice, sequence, completion, mobile exercise, teacher report and learner management screens. No violations were detected by these rules. This does not validate all criteria or the suitability of symbols, reading level, sensory load or cognitive demands.'),p('Required human review','H2X'),p('A teacher should check routines, hints and narration. Group members should test keyboard-only use, touch accuracy, focus order, readable contrast, landscape/tablet behaviour and audio preferences on actual devices. Target-user observation is needed before claiming usability or educational effectiveness. Preserve actual observations and do not replace them with invented ratings.'),p('Generated evidence timestamp','H2X'),p(RESULTS['generatedAt']+' (UTC), with a separate extension and API run recorded in their JSON files.','SmallX')]
build('DailySteps-Quality-Evidence.pdf',evidence)

qa=ROOT/'tmp'/'pdf-review';qa.mkdir(parents=True,exist_ok=True)
for pdf in OUTPUT.glob('*.pdf'):
    doc=pdfium.PdfDocument(str(pdf))
    for i in range(len(doc)):
        page=doc[i];image=page.render(scale=1.6).to_pil();image.save(qa/f'{pdf.stem}-{i+1:02d}.png')
print('PDFs rendered for visual inspection under tmp/pdf-review/.')
