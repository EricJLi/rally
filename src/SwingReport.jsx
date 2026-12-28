import React, { useState } from "react";

export default function SwingReport({ swing, live, replay }) {
  const [index, setIndex] = useState(0);
  if (!swing)
    return (
      <p>
        Automatic tracking couldn’t isolate a complete overhead motion. Check
        your hitting hand, keep the shoulder, wrist and hip in view and trim to
        one swing. This review uses the sampled images.
      </p>
    );
  const { score, phases, metrics, coverage, hand } = swing;
  const reach = metrics.find((m) => m.name === "Reach height");
  const reference = reach?.reference;
  const current = phases[index];
  return (
    <section className="motion">
      <article className="scorecard">
        <div>
          <small>SKELETON SCORE</small>
          <strong>{score == null ? "Unscored" : score + " / 100"}</strong>
          <small>
            {hand} arm · {coverage}% tracking coverage
          </small>
        </div>
        <div>
          {metrics.map((m) => (
            <React.Fragment key={m.name}>
              <div>
                <span>{m.name}</span>
                <b>{m.score}/100</b>
              </div>
              <small>
                {m.description} · {m.value}
                {m.unit}
              </small>
            </React.Fragment>
          ))}
        </div>
        <small>
          {score == null
            ? "Scoring needs at least two measurements and 50% tracking coverage."
            : "Experimental 2D movement score. Compare recordings from the same side and camera height."}{" "}
          Coverage is the share of samples with a visible hitting shoulder,
          wrist and hip.
        </small>
        <details>
          <summary>How the skeleton score works</summary>
          <p>
            Rally averages available measurements. Each earns up to 100 points
            in proportion to a reference value. These are practice benchmarks,
            not targets to force. Camera perspective changes the estimates. The
            AI form score below uses a separate rubric.
          </p>
          {metrics.map((m) => (
            <small key={m.name}>
              {m.name} · {m.benchmark}
              {m.unit} reference
            </small>
          ))}
          {reference && (
            <p>
              Your wrist rose {reach.value}× torso length above your hitting
              shoulder. In {reference.swings} of Viktor Axelsen’s practice
              swings, the measured range was {reference.min}–{reference.max}×.
              The median ({reach.benchmark}×) earns full reach points. These are
              2D estimates from one camera angle with a racket. The other
              benchmarks are coaching estimates.
            </p>
          )}
          {metrics.some((m) => m.name === "Elbow preparation") && (
            <p>
              Elbow preparation measures the angle between the upper arm and
              torso before acceleration. Rally estimates 75° as a comfortable
              margin below a right angle. The cue comes from{" "}
              <a
                href="https://www.youtube.com/watch?v=k9-vZWgVH-Q&t=313s"
                target="_blank"
                rel="noreferrer"
              >
                Axelsen’s demonstration at 5:13
              </a>
              . Rally chose the threshold. Lifting higher earns no extra points.
            </p>
          )}
        </details>
      </article>
      <h2>Swing phases</h2>
      <div className="phaseViewer">
        <div>
          <img
            alt={current.name + " at " + current.time.toFixed(2) + " seconds"}
            src={current.image}
          />
          <small>{current.detail}</small>
          {live && (
            <button onClick={() => replay(current.time)}>
              View in clip at {current.time.toFixed(2)} s
            </button>
          )}
        </div>
        <div>
          {phases.map((p, i) => (
            <button
              type="button"
              key={p.name}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              <span>{p.name}</span>
              <span>{p.time.toFixed(2)} s</span>
            </button>
          ))}
        </div>
      </div>
      <small>
        Estimated from wrist and elbow movement. Only detected phases appear.
      </small>
    </section>
  );
}
