// Only coach movements the tracker actually measured. Never infer contact or power.
const cues = new Map([
  [
    "Elbow preparation",
    [
      "Lift your elbow as you turn.",
      "Pause after the turn, then swing up. Try three slow swings.",
      "Does your elbow come up before your hand speeds up?",
    ],
  ],
  [
    "Reach height",
    [
      "Reach up before you sweep down.",
      "Do three slow swings. Pause at the top with your arm relaxed.",
      "Can you see your hand clearly above your shoulder each time?",
    ],
  ],
  [
    "Elbow opening",
    [
      "Let your arm unfold as you swing up.",
      "Start with a comfortable bend. Make three easy throws overhead.",
      "Does your elbow open between loading and your highest reach?",
    ],
  ],
  [
    "Elbow extension",
    [
      "Give your arm room to reach up.",
      "Try three slow swings toward an imaginary shuttle overhead. Keep your elbow soft.",
      "Does your arm lengthen as your hand reaches the top?",
    ],
  ],
  [
    "Follow-through",
    [
      "Let your hand swing down after the reach.",
      "Try three smooth swings without stopping at the top.",
      "Does your hand come down smoothly before you reset?",
    ],
  ],
]);
export function localCoach(swing) {
  const metrics =
    swing?.metrics?.filter(
      (m) =>
        cues.has(m.name) &&
        Number.isFinite(m.score) &&
        Number.isFinite(m.value),
    ) || [];
  if (!metrics.length) return null;
  if (swing.score == null || swing.coverage < 50)
    return {
      cue: "Show one full swing.",
      detail: "I could only track part of the movement.",
      drill:
        "Step back so your hand stays in view. Turn, reach up and finish slowly.",
      check: "Can you see your shoulder, hand and hip from start to finish?",
    };
  const lowest = metrics.reduce((a, b) => (a.score <= b.score ? a : b));
  const repeat = lowest.score === 100;
  const target = repeat
    ? metrics.find((m) => m.name === "Reach height") || lowest
    : lowest;
  const [cue, drill, check] = cues.get(target.name);
  return {
    cue,
    drill,
    check,
    detail:
      target.name +
      " · " +
      target.value +
      target.unit +
      " · " +
      (repeat
        ? "You met the tracked targets. Try to repeat it."
        : "Your lowest movement score in this view (" +
          target.score +
          "/100)."),
  };
}
