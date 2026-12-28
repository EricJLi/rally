// Keep incomplete reviews separate from full form scores, including in history.
export function shadowResult({ score, moments, breakdown, title, focus }) {
  if (
    score != null ||
    !breakdown?.length ||
    (focus
      ? focus !== "Shadow Training"
      : !title?.startsWith("Shadow Training ·"))
  )
    return null;
  const rated = moments.filter(
    (m) =>
      Number.isInteger(m.rating) &&
      m.rating >= 0 &&
      m.rating <= 5 &&
      Number.isInteger(m.frame) &&
      m.frame >= 1 &&
      m.frame <= 12 &&
      m.observation?.trim() &&
      breakdown.some((b) => b.phase === m.phase && b.rating === m.rating),
  );
  const phases = new Set(rated.map((m) => m.phase));
  const distinct = new Set(rated.map((m) => m.frame)).size;
  const reach = phases.has("Overhead reach");
  const action = reach || phases.has("Turn and swing");
  const enough = action && distinct >= 2 && phases.size === rated.length;
  const partial = enough
    ? Math.round(
        (100 * rated.reduce((sum, m) => sum + m.rating, 0)) /
          (5 * rated.length),
      )
    : null;
  let reason;
  if (!action) reason = "I couldn’t see your swing or how high you reached.";
  else if (distinct < 2) reason = "I could only see one moment clearly.";
  else if (!reach) reason = "I couldn’t see how high you reached.";
  else
    reason =
      "For a full score, I need to see three different parts of your swing.";
  return { partial, reason, count: rated.length };
}
