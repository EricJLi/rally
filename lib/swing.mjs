// Coordinates must be in pixels: normalized x and y use different scales.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const clamp = (x) => Math.max(0, Math.min(1, x));
const best = (rows, value) =>
  rows.reduce((a, b) => (a == null || value(b) > value(a) ? b : a), null);

// Right-handed demonstrations in the supplied VA Academy excerpt.
// Reproduce with node scripts/measure-overhead.mjs <local-mp4>.
// Each repetition contributes once, regardless of duration.
const referenceReaches = [1.01, 1.03, 1.09];
const reachBenchmark = median(referenceReaches);

function track(samples, hand, width, height, mark) {
  const indexes = hand === "Left" ? [11, 13, 15, 23] : [12, 14, 16, 24];
  const rows = [];
  for (const { t, points } of samples) {
    const [s, e, w, h] = indexes.map((i) => {
      const p = points?.[i];
      return p &&
        p.visibility >= 0.65 &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y)
        ? { x: p.x * width, y: p.y * height }
        : null;
    });
    if (!s || !w || !h) continue;
    const torso = distance(s, h);
    if (torso < height * 0.06) continue;
    const upper = e && distance(s, e),
      lower = e && distance(e, w);
    const angle =
      e && Math.min(upper, lower) > 0.16 * torso
        ? (Math.acos(
            Math.max(
              -1,
              Math.min(
                1,
                ((s.x - e.x) * (w.x - e.x) + (s.y - e.y) * (w.y - e.y)) /
                  (upper * lower),
              ),
            ),
          ) *
            180) /
          Math.PI
        : null;
    // Project the upper arm against the shoulder-to-hip axis to accommodate lean.
    const lift =
      angle != null && upper >= 0.25 * torso
        ? (Math.acos(
            Math.max(
              -1,
              Math.min(
                1,
                ((e.x - s.x) * (h.x - s.x) + (e.y - s.y) * (h.y - s.y)) /
                  (upper * torso),
              ),
            ),
          ) *
            180) /
          Math.PI
        : null;
    rows.push({ t, torso, lift, y: s.y - w.y, x: w.x - s.x, angle });
  }
  if (rows.length < 7) return null;
  const scale = median(rows.map((r) => r.torso));
  const clean = rows.filter(
    (r) => r.torso > 0.65 * scale && r.torso < 1.45 * scale,
  );
  const dt = (samples.at(-1).t - samples[0].t) / (samples.length - 1);
  const gap = Math.max(0.13, dt * 1.7);
  for (const [i, r] of clean.entries()) {
    const neighbors = clean
      .slice(Math.max(0, i - 1), i + 2)
      .filter((p) => Math.abs(p.t - r.t) <= gap);
    r.level = median(neighbors.map((p) => p.y)) / scale;
    r.support = neighbors.filter((p) => p.y > 0.25 * scale).length;
  }
  // Find a supported local high point with a rise and descent, rejecting static holds.
  const peaks = clean.filter(
    (p) =>
      p.support >= 2 &&
      p.y > 0.35 * scale &&
      p.level > 0.3 &&
      (mark == null || Math.abs(p.t - mark) <= dt * 0.6) &&
      clean.some(
        (r) => r.t < p.t && p.t - r.t < 1.25 && p.level - r.level > 0.4,
      ) &&
      clean.some(
        (r) => r.t > p.t && r.t - p.t < 1.25 && p.level - r.level > 0.35,
      ),
  );
  const peak = best(peaks, (r) =>
    mark == null ? r.level + (0.2 * r.y) / scale : -Math.abs(r.t - mark),
  );
  if (!peak) return null;
  const before = clean.filter((r) => r.t < peak.t && peak.t - r.t <= 1.25);
  const after = clean.filter((r) => r.t > peak.t && r.t - peak.t <= 1.25);
  if (before.length < 3 || after.length < 2) return null;
  const rising = before
    .concat(peak)
    .slice(1)
    .map((p, i) => {
      const prev = before[i],
        elapsed = p.t - prev.t;
      return {
        prev,
        p,
        speed: elapsed <= gap ? (p.level - prev.level) / elapsed : 0,
      };
    })
    .filter((v) => v.speed > 0.55 && v.prev.t >= peak.t - 0.55);
  const drive = best(rising, (v) => v.speed);
  if (!drive) return null;
  // Find the largest increase in upward velocity leading into peak speed.
  const acceleration = best(
    rising
      .filter((v) => v.prev.t <= drive.prev.t)
      .map((v) => {
        const previous = before[before.indexOf(v.prev) - 1];
        if (!previous || v.prev.t - previous.t > gap) return null;
        const delta =
          v.speed - (v.prev.level - previous.level) / (v.prev.t - previous.t);
        return delta > 0.2
          ? { point: v.prev, change: delta / (v.p.t - previous.t) }
          : null;
      })
      .filter(Boolean),
    (v) => v.change,
  );
  const launch = acceleration?.point || drive.prev;
  const loading = best(
    before.filter(
      (r) => r.t < launch.t && launch.t - r.t < 0.55 && r.angle != null,
    ),
    (r) => -r.angle,
  );
  const prep = before.find((r) => r.t < (loading || launch).t - 0.035);
  const follow = after.find(
    (r) => peak.level - r.level >= 0.35 && r.t - peak.t < 0.65,
  );
  const recovery =
    follow &&
    after.find((r, i) => {
      const prev = after[i - 1];
      return (
        prev &&
        r.t - follow.t > 0.1 &&
        r.t - prev.t <= gap &&
        r.level < 0.35 &&
        Math.hypot(r.x - prev.x, r.y - prev.y) / scale / (r.t - prev.t) < 1
      );
    });
  const phases = [];
  function phase(name, row, detail) {
    if (row) phases.push({ name, time: row.t, detail });
  }
  phase("Preparation", prep, "Before the arm rises");
  phase(
    "Loading",
    loading,
    loading ? Math.round(loading.angle) + "° projected elbow angle" : "",
  );
  phase("Acceleration", acceleration?.point, "Increase in upward wrist speed");
  phase(
    "Maximum reach",
    peak,
    mark == null ? "Highest supported wrist position" : "Marked reach",
  );
  phase("Follow-through", follow, "Wrist descends after reach");
  phase("Recovery", recovery, "Hand settles below the reach");
  // Heuristic benchmarks, not physiological targets. Saturate rather than reward hyperextension.
  const metrics = [];
  function metric(name, value, unit, benchmark, description) {
    if (value == null || !Number.isFinite(value)) return;
    metrics.push({
      name,
      value: Number(value.toFixed(unit === "°" ? 0 : 2)),
      unit,
      score: Math.round(100 * clamp(value / benchmark)),
      benchmark,
      description,
    });
  }
  metric(
    "Reach height",
    peak.y / scale,
    "× torso",
    reachBenchmark,
    "Wrist above hitting shoulder",
  );
  metrics[0].reference = {
    swings: referenceReaches.length,
    min: Math.min(...referenceReaches),
    max: Math.max(...referenceReaches),
  };
  const elbowSamples = clean.filter(
    (r) => Math.abs(r.t - peak.t) <= gap && r.angle != null,
  );
  if (peak.angle != null && elbowSamples.length >= 2) {
    metric("Elbow extension", peak.angle, "°", 155, "Projected angle at reach");
  }
  if (loading && peak.angle != null && elbowSamples.length >= 2) {
    metric(
      "Elbow opening",
      peak.angle - loading.angle,
      "°",
      55,
      "Change from loading to reach",
    );
  }
  const down = follow && after.filter((r) => r.t - peak.t <= 0.7);
  if (down?.length >= 2)
    metric(
      "Follow-through",
      peak.level - Math.min(...down.map((r) => r.level)),
      "× torso",
      0.85,
      "Wrist descent relative to shoulder",
    );
  // Axelsen, VA Academy k9-vZWgVH-Q 5:13 and 9:35. The cue is qualitative.
  // Use a sustained lift before acceleration. Allow 15 degrees below square.
  const setup = before.filter((r) => r.t <= launch.t && launch.t - r.t <= 0.3);
  const lifts = [];
  for (let i = 1; i < setup.length; i++) {
    const a = setup[i - 1],
      b = setup[i];
    if (a.lift != null && b.lift != null && b.t - a.t <= gap)
      lifts.push(Math.min(a.lift, b.lift));
  }
  if (lifts.length) {
    const lift = Math.max(...lifts);
    metric(
      "Elbow preparation",
      lift,
      "°",
      75,
      lift < 75
        ? "Upper arm stays low in this view. Try lifting the elbow earlier as you turn"
        : "Upper arm lifts away from the torso before acceleration",
    );
  }
  const coverage = Math.round((100 * clean.length) / samples.length);
  const score =
    metrics.length >= 2 && coverage >= 50
      ? Math.round(
          metrics.reduce((sum, m) => sum + m.score, 0) / metrics.length,
        )
      : null;
  return {
    hand,
    phases,
    metrics,
    score,
    coverage,
    peak: peak.t,
    strength: peak.level - Math.min(...before.map((r) => r.level)),
  };
}
export function detectSwing(samples, hand, width, height, mark = null) {
  const options = (hand === "Unsure" ? ["Left", "Right"] : [hand])
    .map((side) => track(samples, side, width, height, mark))
    .filter(Boolean);
  if (
    options.length === 2 &&
    Math.abs(options[0].strength - options[1].strength) < 0.2
  )
    return null;
  return best(options, (o) => o.strength);
}

// Keep one frame per detected phase, then fill gaps around the action.
export function swingTimes(swing, start, end) {
  const times = swing.phases.map((p) => p.time);
  const low = Math.max(start, times[0] - 0.15),
    high = Math.min(end, times.at(-1) + 0.15);
  while (times.length < 12) {
    const sorted = [low, ...times, high].sort((a, b) => a - b);
    const i = best(
      sorted.slice(1).map((_, j) => j),
      (j) => sorted[j + 1] - sorted[j],
    );
    times.push((sorted[i] + sorted[i + 1]) / 2);
  }
  return times.sort((a, b) => a - b);
}
