import { useCallback, useEffect, useRef, useState } from 'react';
import type { Activity, Attempt, Bundle, Draft, RecordRow, Selection, Student } from './types';
import { api } from './api';
import * as store from './storage';
import { syncAttempts } from './sync';
import { Picture, Icon } from './illustrations';
import { renderers } from './exercises/registry';
import { ProgressSummary } from './components/ProgressSummary';
import { QualityDiagnostics } from './components/QualityDiagnostics';
import { RenameLearner } from './components/RenameLearner';
import { playFeedback } from './feedbackSound';
import { recordTiming } from './timings';

function isCorrect(answer: Selection, value: Selection) {
  return Array.isArray(answer)
    ? Array.isArray(value) &&
        answer.length === value.length &&
        answer.every((v, i) => v === value[i])
    : answer === value;
}
const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
function Brand() {
  return (
    <a className="brand" href="#home" aria-label="DailySteps home">
      <img src="/icon.svg" alt="" />
      <span>
        Daily<span className="brand-light">Steps</span>
      </span>
    </a>
  );
}

export default function App() {
  const [view, setView] = useState<'welcome' | 'login' | 'teacher' | 'learn'>('welcome');
  const [bundle, setBundle] = useState<Bundle>();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [draft, setDraft] = useState<Draft>();
  const [sound, setSound] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [offlineReady, setOfflineReady] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => setAttempts(await store.getAttempts()), []);
  const viewRef = useRef(view);
  const clearSessionPendingRef = useRef(false);
  viewRef.current = view;
  const clearTeacherSessionIfLearner = useCallback(() => {
    if (viewRef.current !== 'learn') {
      clearSessionPendingRef.current = false;
      return;
    }
    clearSessionPendingRef.current = true;
    if (!navigator.onLine) return;
    void api('/session', { method: 'DELETE' })
      .then(() => {
        clearSessionPendingRef.current = false;
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (view !== 'learn') clearSessionPendingRef.current = false;
  }, [view]);
  useEffect(() => {
    Promise.all([store.getBundle(), store.getDraft(), store.getSound(), store.getAttempts()])
      .then(([b, d, s, a]) => {
        setBundle(b);
        setDraft(d);
        setSound(s);
        setAttempts(a);
        if (b) {
          viewRef.current = 'learn';
          setView('learn');
          clearTeacherSessionIfLearner();
        }
        setLoaded(true);
      })
      .catch(() => {
        setError('Local storage is unavailable. Allow site storage, then reload.');
        setLoaded(true);
      });
    const on = () => {
        setOnline(true);
        if (clearSessionPendingRef.current) clearTeacherSessionIfLearner();
        void syncAttempts(() => void refresh());
      },
      off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    void syncAttempts(() => void refresh());
    const timer = setInterval(() => {
      if (navigator.onLine) void syncAttempts(() => void refresh());
    }, 15000);
    if ('serviceWorker' in navigator && import.meta.env.PROD)
      void navigator.serviceWorker.ready.then(() => setOfflineReady(true));
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      clearInterval(timer);
    };
  }, [refresh, clearTeacherSessionIfLearner]);
  async function changeSound() {
    try {
      await store.setSound(!sound);
      setSound(!sound);
    } catch {
      setError('Could not save the sound setting.');
    }
  }
  async function prepared(b: Bundle) {
    const pending = attempts.filter((a) => a.syncState !== 'synced');
    if (pending.some((a) => a.studentId !== b.student.id))
      throw new Error('Sync the previous learner’s saved records before changing learner.');
    if (draft && draft.studentId !== b.student.id)
      throw new Error('Finish the previous learner’s saved practice before changing learner.');
    await store.saveBundle(b);
    for (const a of pending.filter(
      (a) =>
        a.studentId === b.student.id &&
        b.activities.some((v) => v.id === a.activityId && v.version === a.version),
    ))
      await store.saveAttempt({
        ...a,
        deviceToken: b.deviceToken,
        syncState: 'pending',
        syncError: undefined,
      });
    setBundle(b);
    await refresh();
  }
  async function launch() {
    try {
      await api('/session', { method: 'DELETE' });
      setView('learn');
    } catch {
      setError('Connect once to end the teacher session before handing over the device.');
    }
  }
  const pending = attempts.filter((a) => a.syncState !== 'synced').length;
  if (!loaded) return <main className="loading">Opening DailySteps…</main>;
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="topbar">
        <Brand />
        <div className="top-actions">
          <span className={'connection ' + (!online ? 'offline' : '')}>
            <Icon name="wifi" />
            {online ? 'Connected' : 'Offline'}
            {pending > 0 && <span> · {pending} saved</span>}
          </span>
          <button className="icon-button" onClick={changeSound} aria-pressed={sound}>
            <Icon name={sound ? 'sound' : 'mute'} />
            <span>Sound {sound ? 'on' : 'off'}</span>
          </button>
          {view === 'learn' && (
            <button
              className="text-button"
              onClick={() => {
                setError('');
                setView('login');
              }}
            >
              Teacher area <Icon name="logout" />
            </button>
          )}
        </div>
      </header>
      {error && (
        <div className="global-error" role="alert">
          {error}
          <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {view === 'welcome' && (
        <main id="main" className="welcome">
          <div className="welcome-copy">
            <h1>
              Small steps.
              <br />
              Everyday confidence.
            </h1>
            <p>
              A quiet space to practise daily routines, with pictures, sound and a little
              encouragement.
            </p>
            <button className="button" onClick={() => setView('login')}>
              Open teacher workspace <Icon name="arrow" />
            </button>
            {bundle && (
              <button className="button secondary" onClick={() => setView('learn')}>
                Continue as {bundle.student.name}
              </button>
            )}
            <p className="small-note">
              Made for guided learning at PPDK USM.
              <br />
              Teachers prepare activities before handing over the tablet.
            </p>
          </div>
          <div className="welcome-art">
            <div className="art-sheet">
              <Picture name="hands" />
              <h2>One thing at a time.</h2>
              <div className="art-objects">
                <Picture name="soap" />
                <Picture name="brush" />
                <Picture name="bag" />
              </div>
              <p>Look. Listen. Try.</p>
            </div>
          </div>
        </main>
      )}
      {view === 'login' && (
        <Login
          onSuccess={() => {
            setError('');
            setView('teacher');
          }}
          onBack={() => setView(bundle ? 'learn' : 'welcome')}
        />
      )}
      {view === 'teacher' && (
        <Teacher
          bundle={bundle}
          offlineReady={offlineReady}
          onPrepared={prepared}
          onLaunch={launch}
          onLogout={async () => {
            await api('/session', { method: 'DELETE' });
            setView('welcome');
          }}
        />
      )}
      {view === 'learn' && bundle && (
        <Learner
          bundle={bundle}
          draft={draft}
          setDraft={setDraft}
          attempts={attempts.filter((a) => a.studentId === bundle.student.id)}
          sound={sound}
          offlineReady={offlineReady}
          online={online}
          onChange={() => void refresh()}
        />
      )}
      <footer className="footer">
        <span>DailySteps · PPDK learning prototype</span>
        <span>
          {view === 'learn'
            ? 'Go at your own pace.'
            : 'Demonstration students · No real child data'}
        </span>
      </footer>
    </>
  );
}

function Login({ onSuccess, onBack }: { onSuccess: () => void; onBack: () => void }) {
  const [username, setUsername] = useState('teacher'),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <main id="main" className="login-layout">
      <section className="login-panel">
        <button className="text-button" onClick={onBack}>
          <Icon name="back" /> Back
        </button>
        <h1>
          A little preparation.
          <br />A good start.
        </h1>
        <p>Sign in to choose a learner, prepare their activities and review practice.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              await api('/session', {
                method: 'POST',
                body: JSON.stringify({ username, password }),
              });
              onSuccess();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label htmlFor="username">Username</label>
          <input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
            <Icon name="arrow" />
          </button>
        </form>
        <p className="small-note">Use the demonstration account in the project README.</p>
      </section>
      <div className="login-art">
        <Picture name="bag" />
        <p>Ready for the next small step.</p>
      </div>
    </main>
  );
}

function Teacher({
  bundle,
  offlineReady,
  onPrepared,
  onLaunch,
  onLogout,
}: {
  bundle?: Bundle;
  offlineReady: boolean;
  onPrepared: (b: Bundle) => Promise<void>;
  onLaunch: () => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const [tab, setTab] = useState('overview'),
    [students, setStudents] = useState<Student[]>([]),
    [activities, setActivities] = useState<Activity[]>([]),
    [records, setRecords] = useState<RecordRow[]>([]),
    [selected, setSelected] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [newName, setNewName] = useState(''),
    [filter, setFilter] = useState('all'),
    // Ticks not saved yet, by learner. A learner with no entry has no changes.
    [unsaved, setUnsaved] = useState<Record<string, string[]>>({}),
    [saving, setSaving] = useState(false);
  async function load() {
    try {
      const [s, a, r] = await Promise.all([
        api<Student[]>('/students'),
        api<Activity[]>('/activities'),
        api<RecordRow[]>('/reports'),
      ]);
      setStudents(s);
      setActivities(a);
      setRecords(r);
      setSelected((current) => current || s[0]?.id || '');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const student = students.find((s) => s.id === selected),
    shown = records.filter((r) => filter === 'all' || r.studentId === filter);
  const totalTasks = records.reduce((n, r) => n + r.totalTasks, 0),
    accuracy = totalTasks
      ? Math.round((records.reduce((n, r) => n + r.firstCorrect, 0) / totalTasks) * 100)
      : null;
  const hasUnsaved = Boolean(unsaved[selected]);
  function withoutUnsaved(id: string) {
    setUnsaved((current) => {
      const { [id]: _removed, ...rest } = current;
      return rest;
    });
  }
  function toggleActivity(s: Student, activityId: string) {
    const saved = s.assignments.map((v) => v.activityId),
      ticked = unsaved[s.id] || saved,
      ids = ticked.includes(activityId)
        ? ticked.filter((id) => id !== activityId)
        : [...ticked, activityId];
    setMessage('');
    if (ids.length === saved.length && ids.every((id) => saved.includes(id))) withoutUnsaved(s.id);
    else setUnsaved((current) => ({ ...current, [s.id]: ids }));
  }
  async function saveAssignments(s: Student) {
    const ids = unsaved[s.id];
    if (!ids || saving) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api('/students/' + s.id + '/assignments', {
        method: 'PUT',
        body: JSON.stringify({ activityIds: ids }),
      });
      setStudents((current) =>
        current.map((v) =>
          v.id === s.id
            ? {
                ...v,
                assignments: activities
                  .filter((a) => ids.includes(a.id))
                  .map((a) => ({ activityId: a.id, version: a.version })),
              }
            : v,
        ),
      );
      withoutUnsaved(s.id);
      setMessage('Assignments saved. Prepare the learner device again before the next practice.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  // Update the name in place so unsaved ticks are kept.
  function renamed(id: string, name: string) {
    setStudents((current) => current.map((v) => (v.id === id ? { ...v, name } : v)));
    setRecords((current) =>
      current.map((r) => (r.studentId === id ? { ...r, studentName: name } : r)),
    );
    setError('');
    setMessage('Name saved. A device already prepared shows the old name until prepared again.');
  }
  function chooseLearner(id: string) {
    setSelected(id);
    setMessage(Object.keys(unsaved).length ? 'Unsaved activity ticks were cleared.' : '');
    setUnsaved({});
  }
  async function prepare() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const b = await api<Bundle>('/students/' + selected + '/prepare', { method: 'POST' });
      await onPrepared(b);
      setMessage(`${b.student.name}’s activities are saved on this device.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  // A leading apostrophe stops spreadsheets running exported text as a formula.
  function csvCell(value: string | number) {
    const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
    return '"' + String(text).replaceAll('"', '""') + '"';
  }
  function exportReport() {
    const rows = [
      [
        'Student',
        'Activity',
        'Completed',
        'First correct',
        'Tasks',
        'Retries',
        'Hinted tasks',
        'Points',
      ],
      ...shown.map((r) => [
        r.studentName,
        activities.find((a) => a.id === r.activityId)?.title || r.activityId,
        r.completedAt,
        r.firstCorrect,
        r.totalTasks,
        r.retries,
        r.hints,
        r.points,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dailysteps-practice.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="workspace">
      <aside className="sidebar">
        <div className="workspace-label">Teacher workspace</div>
        <nav aria-label="Teacher navigation">
          {[
            ['overview', 'home', 'Overview'],
            ['learners', 'people', 'Learners'],
            ['activities', 'book', 'Activity library'],
            ['reports', 'chart', 'Practice reports'],
          ].map(([id, icon, label]) => (
            <button
              key={id}
              className={tab === id ? 'nav-item active' : 'nav-item'}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                setMessage('');
              }}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Icon name="leaf" />
          <p>
            Progress grows
            <br />
            with practice.
          </p>
          <button
            className="text-button"
            onClick={() => void onLogout().catch((e) => setError(e.message))}
          >
            <Icon name="logout" /> Sign out
          </button>
        </div>
      </aside>
      <main id="main" className="teacher-main">
        <div className="page-heading">
          <div>
            <h1>
              {tab === 'overview'
                ? 'A good day to take small steps.'
                : tab === 'learners'
                  ? 'Make room for every learner.'
                  : tab === 'activities'
                    ? 'Everyday skills, made simple.'
                    : 'See the practice behind the progress.'}
            </h1>
            <p>
              {tab === 'overview'
                ? 'Prepare a learner’s space, then let them explore at their own pace.'
                : tab === 'learners'
                  ? 'Choose activities and prepare a tablet for each learner.'
                  : tab === 'activities'
                    ? 'Three familiar routines. Pictures, clear steps and optional sound.'
                    : 'First-try accuracy, repeated attempts and prompts tell different parts of the story.'}
            </p>
          </div>
          <button className="button secondary compact" onClick={() => void load()}>
            <Icon name="refresh" /> Refresh
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="success-message" role="status">
            <Icon name="check" />
            {message}
          </p>
        )}
        {tab === 'overview' && (
          <>
            <div className="overview-summary">
              <div>
                <strong>{students.length}</strong>
                <span>Learners</span>
              </div>
              <div>
                <strong>{records.length}</strong>
                <span>Completed practices</span>
              </div>
              <div>
                <strong>{accuracy === null ? '—' : accuracy + '%'}</strong>
                <span>First-try accuracy</span>
              </div>
              <p>Practice records describe activity performance, not real-world mastery.</p>
            </div>
            <section className="prepare-section">
              <div className="prepare-copy">
                <h2>Set up a learning moment.</h2>
                <p>
                  Choose a learner and save their assigned activities on this tablet. Starting
                  learner mode signs you out.
                </p>
                <label htmlFor="learner-select">Learner</label>
                <select
                  id="learner-select"
                  value={selected}
                  disabled={saving}
                  onChange={(e) => chooseLearner(e.target.value)}
                >
                  {students.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <div className="prepare-actions">
                  <button
                    className="button"
                    disabled={busy || !selected || hasUnsaved}
                    aria-describedby={hasUnsaved ? 'unsaved-hint' : undefined}
                    onClick={prepare}
                  >
                    {busy ? 'Preparing…' : 'Prepare this device'}
                    <Icon name="download" />
                  </button>
                  {bundle?.student.id === selected && (
                    <button className="button secondary" onClick={() => void onLaunch()}>
                      Start learning
                      <Icon name="arrow" />
                    </button>
                  )}
                </div>
                {hasUnsaved && (
                  <p className="small-note" id="unsaved-hint" role="status">
                    {student?.name} has unsaved ticks. Save assignments in Learners first.
                  </p>
                )}
                <p className="small-note">
                  {offlineReady
                    ? 'Application and audio cached for offline use.'
                    : 'Offline cache is preparing. Offline mode requires a production build.'}
                </p>
              </div>
              <div className="prepare-visual">
                <Picture name="hands" />
                <span>{student?.name || 'Your learner'}’s next small step</span>
                <p>{student?.assignments.length || 0} assigned activities</p>
              </div>
            </section>
            <section className="section-heading">
              <h2>Learning for everyday life</h2>
              <button className="text-button" onClick={() => setTab('activities')}>
                View library
                <Icon name="arrow" />
              </button>
            </section>
            <div className="activity-grid">
              {activities.map((a) => (
                <ActivityTile key={a.id} activity={a} />
              ))}
            </div>
          </>
        )}
        {tab === 'activities' && (
          <>
            <div className="activity-grid library">
              {activities.map((a) => (
                <ActivityTile key={a.id} activity={a} />
              ))}
            </div>
            <section className="open-section">
              <h2>One engine, different ways to practise.</h2>
              <p>
                Each routine combines picture recognition, choosing the next step and a tap-to-order
                sequence. Teachers should review the routine and its wording before using it with a
                child.
              </p>
            </section>
          </>
        )}
        {tab === 'learners' && (
          <>
            <form
              className="add-learner"
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                try {
                  await api('/students', {
                    method: 'POST',
                    body: JSON.stringify({ name: newName }),
                  });
                  setNewName('');
                  await load();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <label htmlFor="student-name">Add a learner</label>
              <div>
                <input
                  id="student-name"
                  placeholder="First name or classroom alias"
                  value={newName}
                  maxLength={40}
                  required
                  onChange={(e) => setNewName(e.target.value)}
                />
                <button className="button">
                  <Icon name="plus" />
                  Add learner
                </button>
              </div>
            </form>
            <div className="learner-list">
              {students.map((s, i) => (
                <section key={s.id} className="learner-row">
                  <span className={'avatar avatar-' + (i % 3)}>{s.name.slice(0, 1)}</span>
                  <div className="learner-info">
                    <h2>{s.name}</h2>
                    <p>{records.filter((r) => r.studentId === s.id).length} completed practices</p>
                    <RenameLearner
                      id={s.id}
                      name={s.name}
                      onRenamed={(name) => renamed(s.id, name)}
                    />
                  </div>
                  <fieldset disabled={saving}>
                    <legend>Assigned activities for {s.name}</legend>
                    {activities.map((a) => (
                      <label className="checkbox-label" key={a.id}>
                        <input
                          type="checkbox"
                          checked={
                            unsaved[s.id]
                              ? unsaved[s.id].includes(a.id)
                              : s.assignments.some((v) => v.activityId === a.id)
                          }
                          onChange={() => toggleActivity(s, a.id)}
                        />
                        {a.title}
                      </label>
                    ))}
                    <button
                      className="button secondary"
                      aria-label={'Save assignments for ' + s.name}
                      disabled={!unsaved[s.id]}
                      onClick={() => void saveAssignments(s)}
                    >
                      Save assignments
                    </button>
                  </fieldset>
                </section>
              ))}
            </div>
          </>
        )}
        {tab === 'reports' && (
          <>
            <div className="report-tools">
              <label htmlFor="report-student">
                Learner
                <select
                  id="report-student"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All learners</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <button className="button secondary" disabled={!shown.length} onClick={exportReport}>
                <Icon name="download" />
                Export CSV
              </button>
            </div>
            <ProgressSummary
              students={students.filter((s) => filter === 'all' || s.id === filter)}
              records={records}
            />
            {shown.length ? (
              <div className="table-wrap">
                <table>
                  <caption className="sr-only">Completed learning activity records</caption>
                  <thead>
                    <tr>
                      <th scope="col">Learner / completed</th>
                      <th scope="col">Activity</th>
                      <th scope="col">First try</th>
                      <th scope="col">Retries</th>
                      <th scope="col">Hinted tasks</th>
                      <th scope="col">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.studentName}</strong>
                          <small>{formatDate(r.completedAt)}</small>
                        </td>
                        <td>
                          {activities.find((a) => a.id === r.activityId)?.title || r.activityId}
                        </td>
                        <td>
                          {r.firstCorrect}/{r.totalTasks}
                        </td>
                        <td>{r.retries}</td>
                        <td>{r.hints}</td>
                        <td>{r.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-report">
                <Icon name="book" size={38} />
                <h2>The first small step starts here.</h2>
                <p>
                  Completed practices will appear after a learner finishes an activity and this
                  device synchronises.
                </p>
                <button className="button secondary" onClick={() => setTab('overview')}>
                  Prepare a learner
                </button>
              </div>
            )}
            <p className="small-note">
              First try = tasks answered correctly on the first submitted response. Hinted tasks =
              tasks where a hint was used before completion. Each completed practice earns 10
              points; re-uploading the same record earns no extra points.
            </p>
            <QualityDiagnostics />
          </>
        )}
      </main>
    </div>
  );
}

function ActivityTile({
  activity,
  onClick,
  completed = false,
}: {
  activity: Activity;
  onClick?: () => void;
  completed?: boolean;
}) {
  const content = (
    <>
      <div className={'activity-picture ' + activity.color}>
        <Picture name={activity.icon} />
        {completed && (
          <span className="completed-mark">
            <Icon name="check" /> Practised
          </span>
        )}
      </div>
      <div className="activity-description">
        <h3>{activity.title}</h3>
        <p>{activity.description}</p>
        <div className="activity-meta">
          <span>{activity.tasks.length} small exercises</span>
          {onClick ? <Icon name="arrow" /> : <span>{activity.duration}</span>}
        </div>
      </div>
    </>
  );
  return onClick ? (
    <button className="activity-tile interactive" onClick={onClick}>
      {content}
    </button>
  ) : (
    <article className="activity-tile">{content}</article>
  );
}

function Learner({
  bundle,
  draft,
  setDraft,
  attempts,
  sound,
  offlineReady,
  online,
  onChange,
}: {
  bundle: Bundle;
  draft?: Draft;
  setDraft: (d: Draft | undefined) => void;
  attempts: Attempt[];
  sound: boolean;
  offlineReady: boolean;
  online: boolean;
  onChange: () => void;
}) {
  const [active, setActive] = useState<Activity>(),
    [feedback, setFeedback] = useState<'correct' | 'retry' | ''>(''),
    [hintVisible, setHintVisible] = useState(false),
    [hinted, setHinted] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState<Attempt>(),
    [rendererKey, setRendererKey] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null),
    feedbackRef = useRef<HTMLDivElement>(null);
  const current = draft && active?.id === draft.activityId ? draft : undefined,
    task = active && current ? active.tasks[current.index] : undefined;
  const expired = Date.now() > bundle.expires;
  useEffect(() => {
    return () => {
      audio.current?.pause();
    };
  }, []);
  useEffect(() => {
    if (task) {
      audio.current = new Audio('/audio/' + task.audio + '.wav');
      audio.current.preload = 'auto';
    }
  }, [task?.id]);
  function play() {
    if (!sound || !audio.current) return;
    audio.current.currentTime = 0;
    void audio.current
      .play()
      .catch(() => setError('Sound could not play. Use the pictures or tap Listen again.'));
  }
  async function start(activity: Activity) {
    setError('');
    setDone(undefined);
    setFeedback('');
    setHintVisible(false);
    setRendererKey((v) => v + 1);
    try {
      const d =
        draft && draft.activityId === activity.id && draft.version === activity.version
          ? draft
          : {
              id: crypto.randomUUID(),
              studentId: bundle.student.id,
              activityId: activity.id,
              version: activity.version,
              startedAt: new Date().toISOString(),
              index: 0,
              events: [],
              hinted: [],
            };
      await store.saveDraft(d);
      setDraft(d);
      setHinted(d.hinted.includes(activity.tasks[d.index].id));
      setActive(activity);
    } catch {
      setError('Practice could not be saved. Free some device storage, then try again.');
    }
  }
  async function submit(selected: Selection) {
    if (!task || !current || feedback === 'correct' || busy) return;
    // Time from the tap itself, so any delay before this handler runs is included.
    const started = window.event?.timeStamp ?? performance.now(),
      correct = isCorrect(task.answer, selected);
    setBusy(true);
    setError('');
    setFeedback(correct ? 'correct' : 'retry');
    const soundStart = sound ? playFeedback(correct) : Promise.resolve(null);
    // The second animation frame is the closest browser estimate of feedback being on screen.
    const visualShown = new Promise<number>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now()))),
    );
    void Promise.all([visualShown, soundStart]).then(([visualAt, audioAt]) =>
      recordTiming({
        visualMs: visualAt - started,
        audioMs: audioAt === null ? null : audioAt - started,
        at: new Date().toISOString(),
      }),
    );
    const d = {
      ...current,
      events: [
        ...current.events,
        { taskId: task.id, selected, hintUsed: hinted, answeredAt: new Date().toISOString() },
      ],
    };
    try {
      await store.saveDraft(d);
      setDraft(d);
    } catch {
      setFeedback('');
      setError('Your answer could not be saved. Try again before continuing.');
    } finally {
      setBusy(false);
    }
  }
  async function hint() {
    if (!current || !task) return;
    const d = { ...current, hinted: [...new Set([...current.hinted, task.id])] };
    try {
      await store.saveDraft(d);
      setDraft(d);
      setHinted(true);
      setHintVisible(true);
    } catch {
      setError('Could not save the hint. Please try again.');
    }
  }
  async function next() {
    if (!active || !current) return;
    setBusy(true);
    try {
      if (current.index === active.tasks.length - 1) {
        const result: Attempt = {
          id: current.id,
          studentId: current.studentId,
          activityId: active.id,
          version: active.version,
          startedAt: current.startedAt,
          completedAt: new Date().toISOString(),
          events: current.events,
          deviceToken: bundle.deviceToken,
          syncState: 'pending',
        };
        await store.finishAttempt(result);
        setDraft(undefined);
        setDone(result);
        setActive(undefined);
        onChange();
        void syncAttempts(onChange);
      } else {
        const d = { ...current, index: current.index + 1 };
        await store.saveDraft(d);
        setDraft(d);
        setHinted(d.hinted.includes(active.tasks[d.index].id));
      }
      setFeedback('');
      setHintVisible(false);
      setRendererKey((v) => v + 1);
    } catch {
      setError('Could not save your progress. Please try Continue again.');
    } finally {
      setBusy(false);
    }
  }
  if (done)
    return (
      <main id="main" className="completion">
        <div className="completion-star">
          <Icon name="star" size={64} />
        </div>
        <h1>You did it, {bundle.student.name}.</h1>
        <p>Another small step, all your own.</p>
        <div className="reward">
          <strong>+10</strong>
          <span>practice points</span>
        </div>
        <p className="small-note">
          {attempts.find((a) => a.id === done.id)?.syncState === 'synced'
            ? 'Your teacher can see this practice.'
            : 'Saved on this tablet. Your teacher will see it after synchronisation.'}
        </p>
        <button className="button" onClick={() => setDone(undefined)}>
          Back to my activities
          <Icon name="home" />
        </button>
      </main>
    );
  if (active && task && current) {
    const Renderer = renderers[task.type];
    const answered = current.events.filter((e) => e.taskId === task.id).at(-1);
    const alreadyCorrect = answered && isCorrect(task.answer, answered.selected);
    return (
      <main id="main" className="exercise">
        <div className="exercise-top">
          <button
            className="text-button"
            onClick={() => {
              setActive(undefined);
              setFeedback('');
            }}
          >
            <Icon name="back" />
            My activities
          </button>
          <span>{active.title}</span>
          <span>
            Step {current.index + 1} of {active.tasks.length}
          </span>
        </div>
        <div
          className="step-track"
          role="group"
          aria-label={`Step ${current.index + 1} of ${active.tasks.length}`}
        >
          {active.tasks.map((t, i) => (
            <span key={t.id} className={i <= current.index ? 'filled' : ''} />
          ))}
        </div>
        <div className="question-heading">
          <h1 key={task.id} tabIndex={-1} ref={(el) => el?.focus()}>
            {task.prompt}
          </h1>
          <button className="button secondary" onClick={play} disabled={!sound}>
            <Icon name="sound" />
            Listen{!sound ? ' · sound off' : ''}
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {Renderer ? (
          <Renderer
            key={task.id + '-' + rendererKey}
            task={task}
            disabled={busy || Boolean(alreadyCorrect) || feedback === 'correct'}
            onSubmit={(v) => void submit(v)}
          />
        ) : (
          <p role="alert">This exercise type is unavailable. Ask your teacher for help.</p>
        )}
        <div className="exercise-bottom">
          <button
            className="text-button hint-button"
            disabled={busy || Boolean(alreadyCorrect)}
            onClick={() => void hint()}
          >
            <Icon name="help" />
            Show a hint
          </button>
          <div className="feedback" ref={feedbackRef} role="status" aria-live="polite">
            {hintVisible && <p>{task.hint}</p>}
            {feedback === 'correct' || alreadyCorrect ? (
              <p className="correct-feedback">
                <Icon name="check" />
                That’s right. Well done!
              </p>
            ) : feedback === 'retry' ? (
              <p>Let’s try once more. You can use a hint.</p>
            ) : (
              <p>Take your time. You can do this.</p>
            )}
          </div>
          {(feedback === 'correct' || alreadyCorrect) && (
            <button className="button" disabled={busy} onClick={() => void next()}>
              {current.index === active.tasks.length - 1 ? 'Finish activity' : 'Continue'}
              <Icon name="arrow" />
            </button>
          )}
        </div>
      </main>
    );
  }
  const savedDraft =
      draft &&
      bundle.activities.find((a) => a.id === draft.activityId && a.version === draft.version),
    pending = attempts.filter((a) => a.syncState !== 'synced');
  return (
    <main id="main" className="learner-home">
      <div className="learner-heading">
        <div>
          <h1>Hello, {bundle.student.name}.</h1>
          <p>What shall we practise today?</p>
        </div>
        <div className="points-note">
          <Icon name="star" />
          <strong>{attempts.length * 10}</strong>
          <span>practice points</span>
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {expired && (
        <p className="form-error">
          Ask your teacher to prepare this tablet again. This learner access has expired.
        </p>
      )}
      {savedDraft && (
        <div className="resume-banner">
          <div>
            <strong>Your small steps are saved.</strong>
            <p>
              Continue {savedDraft.title.toLowerCase()} at step {(draft?.index || 0) + 1}.
            </p>
          </div>
          <button className="button" onClick={() => void start(savedDraft)}>
            Continue practice
            <Icon name="arrow" />
          </button>
        </div>
      )}
      <div className="activity-grid learner-activities">
        {bundle.activities.map((a) => (
          <ActivityTile
            key={a.id}
            activity={a}
            completed={attempts.some((v) => v.activityId === a.id)}
            onClick={() => {
              if (draft && draft.activityId !== a.id) {
                setError('Finish your saved practice first, then choose another activity.');
                return;
              }
              void start(a);
            }}
          />
        ))}
      </div>
      <div className="learner-reassurance">
        <Icon name={offlineReady ? 'check' : 'wifi'} />
        <p>
          {offlineReady
            ? 'Your activities are ready, even without Wi-Fi.'
            : 'Keep this page open while your activities prepare for offline use.'}
        </p>
      </div>
      {pending.length > 0 && (
        <section className="sync-panel">
          <div>
            <h2>
              {pending.length} practice{pending.length === 1 ? '' : 's'} saved on this tablet
            </h2>
            <p>
              {online
                ? 'We will send them to your teacher when the connection is ready.'
                : 'You can keep learning. We will send them when you reconnect.'}
            </p>
            {pending.some((a) => a.syncError) && (
              <p className="form-error">
                {pending.find((a) => a.syncError)?.syncError} Saved records are kept on this device.
              </p>
            )}
          </div>
          <button
            className="button secondary"
            disabled={!online}
            onClick={() => void syncAttempts(onChange)}
          >
            <Icon name="refresh" />
            Sync now
          </button>
        </section>
      )}
    </main>
  );
}
