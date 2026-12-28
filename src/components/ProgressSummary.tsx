import type { RecordRow, Student } from '../types';
import './LearnerProgress.css';

const formatDay = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function ProgressSummary({
  students,
  records,
}: {
  students: Student[];
  records: RecordRow[];
}) {
  return (
    <section className="progress-summary" aria-labelledby="progress-title">
      <h2 id="progress-title">Progress by learner</h2>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">Practice totals for each learner</caption>
          <thead>
            <tr>
              <th scope="col">Learner</th>
              <th scope="col">Practices</th>
              <th scope="col">First try</th>
              <th scope="col">Total points</th>
              <th scope="col">Last practice</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const own = records.filter((r) => r.studentId === s.id),
                sum = (key: 'firstCorrect' | 'totalTasks' | 'points') =>
                  own.reduce((n, r) => n + r[key], 0),
                last = own.reduce((day, r) => (r.completedAt > day ? r.completedAt : day), '');
              return (
                <tr key={s.id}>
                  <th scope="row">{s.name}</th>
                  {own.length ? (
                    <>
                      <td>{own.length}</td>
                      <td>{Math.round((sum('firstCorrect') / sum('totalTasks')) * 100)}%</td>
                      <td>{sum('points')}</td>
                      <td>{formatDay(last)}</td>
                    </>
                  ) : (
                    <td colSpan={4}>No practice yet</td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
