import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { scryptSync, randomBytes } from 'node:crypto';

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS teachers(id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, teacher_id TEXT NOT NULL REFERENCES teachers(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS students(id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL REFERENCES teachers(id), name TEXT NOT NULL, avatar TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS assignments(student_id TEXT NOT NULL REFERENCES students(id), activity_id TEXT NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(student_id,activity_id,version));
    CREATE TABLE IF NOT EXISTS devices(token_hash TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS device_assignments(token_hash TEXT NOT NULL REFERENCES devices(token_hash),activity_id TEXT NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(token_hash,activity_id,version));
    CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), activity_id TEXT NOT NULL, version INTEGER NOT NULL,
      started_at TEXT NOT NULL, completed_at TEXT NOT NULL, first_correct INTEGER NOT NULL, total_tasks INTEGER NOT NULL,
      retries INTEGER NOT NULL, hints INTEGER NOT NULL, points INTEGER NOT NULL, events TEXT NOT NULL, received_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS attempts_student ON attempts(student_id,completed_at);`);
  if (!db.prepare('SELECT id FROM teachers LIMIT 1').get()) {
    const salt = randomBytes(16).toString('hex');
    const password = process.env.DEMO_TEACHER_PASSWORD || 'DailySteps2026!';
    db.prepare('INSERT INTO teachers VALUES(?,?,?,?)').run(
      'teacher-demo',
      'teacher',
      salt,
      scryptSync(password, salt, 64).toString('hex'),
    );
    for (const [id, name, avatar] of [
      ['learner-ami', 'Ami', 'leaf'],
      ['learner-ben', 'Ben', 'sun'],
      ['learner-kai', 'Kai', 'wave'],
    ]) {
      db.prepare('INSERT INTO students VALUES(?,?,?,?)').run(id, 'teacher-demo', name, avatar);
      for (const activity of ['wash-hands', 'brush-teeth', 'pack-bag'])
        db.prepare('INSERT INTO assignments VALUES(?,?,1)').run(id, activity);
    }
  }
  return db;
}
