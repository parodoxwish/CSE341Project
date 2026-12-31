import express from 'express';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import { openDatabase } from './db.mjs';
import { gradeAttempt } from '../shared/grading.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const activities = JSON.parse(readFileSync(resolve(root, 'shared/activities.json'), 'utf8'));
const digest = (value) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('hex');
const isId = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
const now = () => new Date().toISOString();

export function createApp({
  databasePath = resolve(root, 'data/dailysteps.sqlite'),
  staticPath = resolve(root, 'dist'),
  trustProxy = process.env.TRUST_PROXY,
} = {}) {
  const db = openDatabase(databasePath),
    app = express(),
    failures = new Map();
  app.disable('x-powered-by');
  if (trustProxy !== undefined && trustProxy !== '') {
    const hops = Number(trustProxy);
    if (Number.isInteger(hops) && hops > 0) app.set('trust proxy', hops);
  }
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
    });
    if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin && origin !== `${req.protocol}://${req.get('host')}`)
        return res.status(403).json({ error: 'Request origin is not allowed.' });
    }
    next();
  });
  app.use(express.json({ limit: '256kb' }));
  function requireTeacher(req, res, next) {
    const value = req.headers.cookie
      ?.split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith('ds_session='))
      ?.slice(11);
    const session =
      value &&
      db
        .prepare('SELECT teacher_id FROM sessions WHERE token_hash=? AND expires>?')
        .get(digest(value), Date.now());
    if (!session) return res.status(401).json({ error: 'Please sign in as a teacher.' });
    req.teacherId = session.teacher_id;
    next();
  }
  function ownedStudent(req, res, next) {
    const student = db
      .prepare('SELECT * FROM students WHERE id=? AND teacher_id=?')
      .get(req.params.id, req.teacherId);
    if (!student) return res.status(404).json({ error: 'Student not found.' });
    req.student = student;
    next();
  }
  function teacherCookie(value, maxAge) {
    return `ds_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`;
  }
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', application: 'DailySteps' }));
  app.post('/api/session', (req, res) => {
    const key = req.ip,
      fail = failures.get(key);
    if (fail && fail.count >= 8 && fail.until > Date.now())
      return res.status(429).json({ error: 'Too many sign-in attempts. Try again in one minute.' });
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128)
      return res.status(400).json({ error: 'Enter a username and password.' });
    const teacher = db.prepare('SELECT * FROM teachers WHERE username=?').get(username);
    const candidate = scryptSync(password, teacher?.salt || 'unrecognised-user', 64);
    if (!teacher || !timingSafeEqual(candidate, Buffer.from(teacher.password_hash, 'hex'))) {
      failures.set(key, {
        count: (fail?.until > Date.now() ? fail.count : 0) + 1,
        until: Date.now() + 60000,
      });
      return res.status(401).json({ error: 'The username or password is incorrect.' });
    }
    failures.delete(key);
    const value = token();
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
      digest(value),
      teacher.id,
      Date.now() + 12 * 3600000,
    );
    res.set('Set-Cookie', teacherCookie(value, 12 * 3600)).json({ username: teacher.username });
  });
  app.get('/api/session', requireTeacher, (req, res) => {
    const teacher = db.prepare('SELECT username FROM teachers WHERE id=?').get(req.teacherId);
    if (!teacher) return res.status(401).json({ error: 'Please sign in as a teacher.' });
    res.json({ username: teacher.username });
  });
  app.delete('/api/session', (req, res) => {
    const value = req.headers.cookie
      ?.split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith('ds_session='))
      ?.slice(11);
    if (value) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(value));
    res.set('Set-Cookie', teacherCookie('', 0)).json({ ok: true });
  });
  app.get('/api/activities', requireTeacher, (_req, res) => res.json(activities));
  app.get('/api/students', requireTeacher, (req, res) => {
    const students = db
      .prepare('SELECT id,name,avatar FROM students WHERE teacher_id=? ORDER BY name')
      .all(req.teacherId);
    for (const s of students)
      s.assignments = db
        .prepare('SELECT activity_id AS activityId,version FROM assignments WHERE student_id=?')
        .all(s.id);
    res.json(students);
  });
  app.post('/api/students', requireTeacher, (req, res) => {
    const rawName = req.body?.name;
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    if (name.length < 1 || name.length > 40)
      return res.status(400).json({ error: 'Enter a student name of 1 to 40 characters.' });
    const id = randomUUID();
    db.prepare('INSERT INTO students VALUES(?,?,?,?)').run(id, req.teacherId, name, 'leaf');
    res.status(201).json({ id, name, avatar: 'leaf', assignments: [] });
  });
  app.patch('/api/students/:id', requireTeacher, ownedStudent, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 1 || name.length > 40)
      return res.status(400).json({ error: 'Enter a student name of 1 to 40 characters.' });
    db.prepare('UPDATE students SET name=? WHERE id=?').run(name, req.student.id);
    res.json({ id: req.student.id, name });
  });
  app.put('/api/students/:id/assignments', requireTeacher, ownedStudent, (req, res) => {
    const ids = req.body?.activityIds;
    if (
      !Array.isArray(ids) ||
      ids.some((id) => !activities.some((a) => a.id === id)) ||
      new Set(ids).size !== ids.length
    )
      return res.status(400).json({ error: 'Select valid learning activities.' });
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM assignments WHERE student_id=?').run(req.student.id);
      for (const id of ids) {
        const a = activities.find((a) => a.id === id);
        db.prepare('INSERT INTO assignments VALUES(?,?,?)').run(req.student.id, a.id, a.version);
      }
      // Prepared capabilities are immutable snapshots; a new preparation is required after assignment changes.
      db.prepare('UPDATE devices SET revoked=1 WHERE student_id=?').run(req.student.id);
      db.exec('COMMIT');
      res.json({ ok: true });
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  });
  app.post('/api/students/:id/prepare', requireTeacher, ownedStudent, (req, res) => {
    const assigned = db
      .prepare('SELECT activity_id,version FROM assignments WHERE student_id=?')
      .all(req.student.id);
    const selected = activities.filter((a) =>
      assigned.some((v) => v.activity_id === a.id && v.version === a.version),
    );
    if (!selected.length)
      return res.status(400).json({ error: 'Assign at least one activity first.' });
    const value = token(),
      expires = Date.now() + 30 * 24 * 3600000;
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO devices(token_hash,student_id,expires) VALUES(?,?,?)').run(
        digest(value),
        req.student.id,
        expires,
      );
      for (const a of selected)
        db.prepare('INSERT INTO device_assignments VALUES(?,?,?)').run(
          digest(value),
          a.id,
          a.version,
        );
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({
      student: { id: req.student.id, name: req.student.name, avatar: req.student.avatar },
      activities: selected,
      deviceToken: value,
      expires,
      preparedAt: now(),
    });
  });
  app.post('/api/attempts', (req, res) => {
    const bearer = req.get('authorization');
    if (!bearer?.startsWith('Bearer '))
      return res.status(401).json({ error: 'Prepare this learner device again.' });
    const tokenHash = digest(bearer.slice(7));
    const device = db
      .prepare('SELECT * FROM devices WHERE token_hash=? AND revoked=0 AND expires>?')
      .get(tokenHash, Date.now());
    if (!device)
      return res
        .status(401)
        .json({
          error:
            'This learner access has expired or changed. Ask your teacher to prepare the device again.',
        });
    const a = req.body;
    if (!a || !isId(a.id) || a.studentId !== device.student_id)
      return res.status(403).json({ error: 'This device cannot submit for another student.' });
    const activity = activities.find((v) => v.id === a.activityId && v.version === a.version);
    const assigned =
      activity &&
      db
        .prepare(
          'SELECT 1 FROM device_assignments da JOIN devices d ON d.token_hash=da.token_hash WHERE d.student_id=? AND da.activity_id=? AND da.version=? LIMIT 1',
        )
        .get(device.student_id, a.activityId, a.version);
    if (!assigned)
      return res.status(403).json({ error: 'Activity is not available for this learner device.' });
    const previous = db.prepare('SELECT * FROM attempts WHERE id=?').get(a.id);
    if (previous) {
      if (
        previous.student_id !== device.student_id ||
        previous.activity_id !== a.activityId ||
        previous.version !== a.version ||
        previous.events !== JSON.stringify(a.events)
      )
        return res
          .status(409)
          .json({ error: 'This record ID already belongs to different content.' });
      return res.json({ id: a.id, duplicate: true, points: previous.points });
    }
    const started = Date.parse(a.startedAt),
      completed = Date.parse(a.completedAt);
    if (
      !Number.isFinite(started) ||
      !Number.isFinite(completed) ||
      completed < started ||
      completed > Date.now() + 300000
    )
      return res
        .status(400)
        .json({ error: 'Invalid practice timestamps. Check the device clock.' });
    let grade;
    try {
      grade = gradeAttempt(activity, a.events);
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
    db.prepare('INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      a.id,
      device.student_id,
      activity.id,
      activity.version,
      a.startedAt,
      a.completedAt,
      grade.firstCorrect,
      grade.totalTasks,
      grade.retries,
      grade.hints,
      grade.points,
      JSON.stringify(a.events),
      now(),
    );
    res.status(201).json({ id: a.id, duplicate: false, ...grade });
  });
  app.get('/api/reports', requireTeacher, (req, res) => {
    const records = db
      .prepare(
        `SELECT a.id,a.student_id AS studentId,s.name AS studentName,a.activity_id AS activityId,a.version,a.started_at AS startedAt,a.completed_at AS completedAt,a.first_correct AS firstCorrect,a.total_tasks AS totalTasks,a.retries,a.hints,a.points,a.received_at AS receivedAt FROM attempts a JOIN students s ON s.id=a.student_id WHERE s.teacher_id=? ORDER BY a.completed_at DESC`,
      )
      .all(req.teacherId);
    res.json(records);
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  if (existsSync(staticPath)) {
    app.use(
      express.static(staticPath, {
        setHeaders(res, path) {
          if (path.endsWith('sw.js') || path.endsWith('index.html'))
            res.set('Cache-Control', 'no-cache');
        },
      }),
    );
    app.get('/{*path}', (_req, res) => res.sendFile(resolve(staticPath, 'index.html')));
  }
  app.use((err, _req, res, _next) => {
    console.error(err.message);
    res
      .status(err.status || 500)
      .json({
        error:
          err.status === 400
            ? 'The request could not be read.'
            : 'Something went wrong. Please try again.',
      });
  });
  return { app, db };
}
