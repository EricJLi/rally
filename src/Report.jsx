import { localCoach } from "../lib/local-coach.mjs";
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
              ? "Pause when your hand is highest, tap “Mark reach” and try again."
              : "Pick one swing and mark where your hand reaches highest."}
          </>
        ) : score == null ? (
          "Film the whole move from start to finish. To score it, I need to see the main action and two other moments."
        ) : (
          "AI estimate for this clip · " +
          n +
          " of 4 phases rated. Each part counts equally. You don’t lose points for what’s out of view."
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
  const local = data.localOnly ? localCoach(data.swing) : null;
  const priority = data.moments.find(
    (m) => data.priority && m.phase === data.priority,
  );
  return (
    <section id="report">
      <h2>{data.title}</h2>
      {local && (
        <article className="priority">
          <small>ON-DEVICE COACHING · TRY THIS NEXT</small>
          <h3>{local.cue}</h3>
          <p>{local.detail}</p>
          <p>
            <b>Practice</b> {local.drill}
          </p>
          <p>
            <b>On replay</b> {local.check}
          </p>
        </article>
      )}
      <p>{data.summary}</p>
      {priority && (
        <article className="priority">
          <small>TRY THIS NEXT · {priority.phase.toUpperCase()}</small>
          <h3>{priority.cue}</h3>
          <p>
            {priority.observation} {data.why}
          </p>
          {data.drill && (
            <p>
              <b>Practice</b> {data.drill}
            </p>
          )}
          {data.check && (
            <p>
              <b>On replay</b> {data.check}
            </p>
          )}
        </article>
      )}
      {data.swing !== undefined && (
        <SwingReport swing={data.swing} live={live} replay={replay} />
      )}
      {data.swing && data.breakdown && <h2>AI coaching</h2>}
      {data.breakdown && <Scorecard data={data} live={live} />}
      {data.limitation && <p>{data.limitation}</p>}
      {data.moments.length > 0 && <h2>Watch your movement</h2>}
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
      {!data.localOnly &&
        !data.breakdown &&
        !priority &&
        data.drill &&
        data.drill !== data.limitation && (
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
