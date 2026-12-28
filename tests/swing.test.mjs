import assert from "node:assert/strict";
import { detectSwing, swingTimes } from "../lib/swing.mjs";
const heights = [
  -0.6, -0.5, -0.3, -0.12, -0.1, 0, 0.12, 0.48, 0.9, 1.1, 1.18, 1.03, 0.8, 0.48,
  0.22, 0.05, -0.15, -0.24, -0.25, -0.25,
];
function series(side = 12, levels = heights) {
  return levels.map((h, i) => {
    const points = [];
    const p = (x, y) => ({ x, y, visibility: 0.98 });
    points[side] = p(0.5, 0.45);
    points[side + 12] = p(0.5, 0.75);
    points[side + 4] = p(0.5, 0.45 - 0.3 * h);
    points[side + 2] = p(0.5 + 0.12 * Math.max(0, 1 - h), 0.45 - 0.15 * h);
    return { t: i * 0.05, points };
  });
}
const run = (rows, side = "Right", mark) =>
  detectSwing(rows, side, 640, 960, mark);
const detected = run(series());
assert.deepEqual(
  detected.phases.map((p) => p.name),
  [
    "Preparation",
    "Loading",
    "Acceleration",
    "Maximum reach",
    "Follow-through",
    "Recovery",
  ],
);
assert.equal(detected.peak, 0.5);
assert.equal(detected.score, 100);
assert.equal(run(series(11), "Unsure").hand, "Left");
assert.equal(run(series(11), "Right"), null);
assert.equal(
  run(
    series(
      12,
      heights.map(() => 1),
    ),
  ),
  null,
);
assert.equal(
  run(
    series(
      12,
      heights.map((_, i) => (i === 9 ? 1.3 : 0)),
    ),
  ),
  null,
);
assert.equal(run(series().slice(0, 11)), null);
assert.equal(run(series(), "Right", 0.45).peak, 0.45);
const partial = series();
for (const row of partial) row.points[14].visibility = 0.1;
assert.equal(run(partial).metrics.length, 2);
assert.equal(run(partial).score, 100);
const lower = run(
  series(
    12,
    heights.map((h) => h * 0.65),
  ),
);
assert.ok(lower.score < detected.score);
const times = swingTimes(detected, 0, 1);
assert.equal(times.length, 12);
assert.ok(times.every((t, i) => t >= 0 && t <= 1 && (!i || t > times[i - 1])));
assert.ok(detected.phases.every((p) => times.includes(p.time)));
const prep = (result) =>
  result.metrics.find((m) => m.name === "Elbow preparation");
assert.equal(prep(detected).score, 100);
assert.equal(prep(run(partial)), undefined);
for (const side of [11, 12]) {
  const rows = series(side);
  for (const row of rows.slice(0, 7)) row.points[side + 2].y = 0.57;
  rows[4].points[side + 2].y = 0.42;
  const low = run(rows, side === 11 ? "Left" : "Right");
  assert.ok(prep(low).score < 75);
  assert.ok(low.score < detected.score);
}
console.log("Swing tests passed");
const reach = detected.metrics.find((m) => m.name === "Reach height");
assert.equal(reach.benchmark, 1.03);
assert.deepEqual(reach.reference, { swings: 3, min: 1.01, max: 1.09 });
assert.equal(reach.score, 100);
const reduced = lower.metrics.find((m) => m.name === "Reach height");
assert.equal(reduced.score, Math.round((100 * 0.65 * 1.18) / 1.03));
assert.equal(run(series(11), "Left").metrics[0].benchmark, reach.benchmark);
import { localCoach } from "../lib/local-coach.mjs";
assert.match(localCoach(detected).detail, /repeat/);
assert.equal(localCoach(null), null);
assert.match(localCoach({ ...detected, score: null }).cue, /full swing/);
const lowReach = {
  ...detected,
  metrics: detected.metrics.map((m) =>
    m.name === "Reach height" ? { ...m, score: 50 } : m,
  ),
};
assert.match(localCoach(lowReach).cue, /Reach up/);
