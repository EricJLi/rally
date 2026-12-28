import SwingReport from "./SwingReport";
import { shadowResult } from "../lib/shadow-score.mjs";
import React, { Fragment } from "react";
function Scorecard({ data, live }) {
  const { score, breakdown } = data;
  const result = shadowResult(data);
  const value = score ?? result?.partial;
  const n = breakdown.filter((r) => r.rating != null).length;
  return (
    <article className="scorecard">
      <div>
        <small>
          {result?.partial != null ? "PARTIAL SCORE" : "FORM SCORE"}
        </small>
        <strong>{value == null ? "Unscored" : value + " / 100"}</strong>
      </div>
      <div>
        {breakdown.map((row) => (
          <Fragment key={row.phase}>
            <div>
              <span>{row.phase}</span>
              <b>{row.rating == null ? "Not visible" : row.rating + " / 5"}</b>
            </div>
            {row.reason && <small>{row.reason}</small>}
          </Fragment>
        ))}
      </div>
      <small>
        {result ? (
          <>
            {result.partial != null && (
              <b>Based on {result.count} of 4 phases only. </b>
            )}
            {result.reason}{" "}
            {live
              ? "Return to the clip, pause at your highest reach and select “Mark reach” before analyzing again."
              : "For another attempt, select one swing and mark your highest reach before analysis."}
          </>
        ) : score == null ? (
          "A score needs three distinct moments, including execution. Film one full movement from setup to recovery."
        ) : (
          "AI estimate for this clip · " +
          n +
          " of 4 phases rated. Each visible phase counts equally. Hidden phases carry no penalty."
        )}
      </small>
      <details>
        <summary>How scoring works</summary>
        <p>
          Rally divides points earned by available points and rounds the
          percentage to the nearest whole number. A 0 means the action breaks
          down, 1 major difficulty, 2 partial execution, 3 functional movement,
          4 controlled movement and 5 a clear demonstration of the skill.
          Compare clips with the same focus, angle and visible phases. This is
          an informal coaching estimate.
        </p>
      </details>
    </article>
  );
}
export default function Report({ data, live, replay, open, sessions }) {
  const priority = data.moments.find(
    (m) => data.priority && m.phase === data.priority,
  );
  return (
    <section id="report">
      <h2>{data.title}</h2>
      {data.swing !== undefined && (
        <SwingReport swing={data.swing} live={live} replay={replay} />
      )}
      {data.swing && data.breakdown && <h2>AI coaching</h2>}
      {data.breakdown && <Scorecard data={data} live={live} />}
      <p>{data.summary}</p>
      {priority && (
        <article className="priority">
          <small>NEXT REP · {priority.phase.toUpperCase()}</small>
          <h3>{priority.cue}</h3>
          <p>
            {priority.observation} {data.why}
          </p>
        </article>
      )}
      {data.limitation && <p>{data.limitation}</p>}
      {data.moments.length > 0 && <h2>Movement breakdown</h2>}
      <div className="grid reviewGrid">
        {data.moments.map((m, i) => (
          <article key={i}>
            {m.image && (
              <img src={m.image} alt={"Frame at " + m.time + " seconds"} />
            )}
            <h3>
              {m.phase || m.time + " s"}
              {m.rating != null ? " · " + m.rating + "/5" : ""}
            </h3>
            {m.time &&
              m.phase &&
              (live ? (
                <button onClick={() => replay(m.time)}>
                  View at {m.time} s
                </button>
              ) : (
                <small>{m.time} s</small>
              ))}
            {m.angle != null && (
              <small>Hitting elbow ≈ {m.angle}° · 2D estimate</small>
            )}
            <p>{m.observation}</p>
            <p className="cue">{m.cue}</p>
          </article>
        ))}
      </div>
      {!data.localOnly && (!data.breakdown || priority) && (
        <>
          <h2>
            {data.moments.length ? "Practice drill" : "Try filming again"}
          </h2>
          <p>{data.drill}</p>
          {data.check && (
            <>
              <h3>What to check next</h3>
              <p>{data.check}</p>
            </>
          )}
        </>
      )}
      <button className="primary" onClick={live ? () => replay() : open}>
        {live ? "Return to clip" : "Analyze a video"}
      </button>
      <button onClick={sessions}>View sessions</button>
    </section>
  );
}
