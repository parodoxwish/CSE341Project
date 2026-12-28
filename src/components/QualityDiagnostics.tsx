import { useState } from 'react';
import { clearTimings, readTimings, summarise, TARGET_MS } from '../timings';
import type { Summary } from '../timings';
import './QualityDiagnostics.css';

const ms = (value: number) => value.toFixed(1) + ' ms';

function Row({ label, summary }: { label: string; summary: Summary | null }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {summary ? (
        <>
          <td>{summary.count}</td>
          <td>{ms(summary.median)}</td>
          <td>{ms(summary.p95)}</td>
          <td>{ms(summary.max)}</td>
          <td>
            {summary.max < TARGET_MS
              ? `All under ${TARGET_MS} ms`
              : `Some at or over ${TARGET_MS} ms`}
          </td>
        </>
      ) : (
        <td colSpan={5}>Not measured</td>
      )}
    </tr>
  );
}

export function QualityDiagnostics() {
  const [timings, setTimings] = useState(readTimings);
  return (
    <section className="quality-diagnostics" aria-labelledby="quality-title">
      <div className="quality-heading">
        <h2 id="quality-title">Feedback speed on this device</h2>
        <button
          className="button secondary"
          disabled={!timings.length}
          onClick={() => {
            clearTimings();
            setTimings([]);
          }}
        >
          Clear timings
        </button>
      </div>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">Time from answering to feedback</caption>
          <thead>
            <tr>
              <th scope="col">Feedback</th>
              <th scope="col">Samples</th>
              <th scope="col">Median</th>
              <th scope="col">p95</th>
              <th scope="col">Max</th>
              <th scope="col">Target</th>
            </tr>
          </thead>
          <tbody>
            <Row label="Visual" summary={summarise(timings.map((t) => t.visualMs))} />
            <Row label="Audio" summary={summarise(timings.map((t) => t.audioMs))} />
          </tbody>
        </table>
      </div>
      <p className="small-note">
        Browser estimate, does not include speaker delay. Latest 100 answers, kept on this device
        only, without learner names. Audio is not measured when sound is off.
      </p>
    </section>
  );
}
