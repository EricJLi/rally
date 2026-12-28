import { detectSwing, swingTimes } from "../lib/swing.mjs";
export async function api(body) {
  const res = await fetch("/api/review", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (sessionStorage.getItem("rallyAccess") || ""),
    },
    body: JSON.stringify(body),
  });
  if (res.status === 413)
    throw Error("Clip frames too large. Try a lower resolution.");
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Review failed.");
  return data;
}
function seek(video, t) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      video.onseeked = null;
      reject(Error("Could not read a frame. Try another MP4."));
    }, 8000);
    video.onseeked = () => {
      clearTimeout(timer);
      video.onseeked = null;
      resolve();
    };
    video.currentTime = t;
  });
}

// Replace the nearest sample so the exact reach is included without an extra upload.
export function sampleTimes(a, b, reach) {
  const interval = (b - a) / 12;
  const times = Array.from({ length: 12 }, (_, i) => a + (i + 0.5) * interval);
  if (Number.isFinite(reach) && reach >= a && reach < b) {
    times[Math.min(11, Math.floor((reach - a) / interval))] = reach;
  }
  return times;
}

export async function analyze(
  video,
  tracker,
  a,
  b,
  focus,
  hand,
  status,
  reach,
) {
  const frames = [],
    times = [],
    marks = [];
  const shadow = focus === "Shadow Training";
  let swing = null;
  let comparisonTrack;
  if (shadow && (await tracker.ready())) {
    const samples = [];
    const count = Math.max(12, Math.min(96, Math.ceil((b - a) * 24)));
    const grid = Array.from(
      { length: count },
      (_, i) => a + ((b - a) * (i + 0.5)) / count,
    );
    if (reach != null && reach >= a && reach < b)
      grid[Math.min(count - 1, Math.floor(((reach - a) * count) / (b - a)))] =
        reach;
    tracker.scan(true);
    try {
      for (const [i, t] of grid.entries()) {
        if (i % 4 === 0) status("Tracking swing · " + (i + 1) + " of " + count);
        await seek(video, t);
        samples.push({ t, points: tracker.landmarks() });
      }
      swing = detectSwing(
        samples,
        hand,
        video.videoWidth,
        video.videoHeight,
        reach,
      );
      if (swing) comparisonTrack = samples;
    } catch {
      status("Pose tracking unavailable. Using video frames.");
    } finally {
      tracker.scan(false);
    }
  }
  status("Preparing 12 frames…");

  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = video.videoWidth * scale;
  canvas.height = video.videoHeight * scale;
  const selected = swing
    ? swingTimes(swing, a, b)
    : sampleTimes(a, b, focus === "Shadow Training" ? reach : null);
  for (const t of selected) {
    await seek(video, t);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    let jpeg = canvas.toDataURL("image/jpeg", 0.8);
    for (const quality of [0.65, 0.5, 0.35])
      if (jpeg.length > 335000) jpeg = canvas.toDataURL("image/jpeg", quality);
    if (jpeg.length > 335000)
      throw Error("Frame too large. Try a lower resolution.");
    frames.push(jpeg);
    marks.push(tracker.annotate(canvas));
    times.push(t.toFixed(2));
  }
  status("Reviewing your movement with OpenAI…");
  const pose = swing
    ? {
        phases: swing.phases.map((p) => selected.indexOf(p.time) + 1),
        names: swing.phases.map((p) => p.name),
        metrics: swing.metrics.map((m) => [m.name, m.value]),
      }
    : undefined;
  let data;
  try {
    data = await api({ frames, focus, hand: swing?.hand || hand, pose });
  } catch (error) {
    if (!swing) throw error;
    data = {
      moments: [],
      summary: "There was an error with the AI review.",
      localOnly: true,
    };
  }
  if (comparisonTrack) data.comparisonTrack = comparisonTrack;
  if (shadow) data.swing = swing ? { ...swing, start: a, end: b } : swing;
  if (swing)
    for (const phase of swing.phases) {
      const i = selected.indexOf(phase.time);
      // A compact still keeps the entire phase timeline available in saved sessions.
      const img = new Image();
      img.src = marks[i]?.image || frames[i];
      await img.decode();
      const thumb = document.createElement("canvas");
      const ratio = Math.min(1, 400 / Math.max(img.width, img.height));
      thumb.width = img.width * ratio;
      thumb.height = img.height * ratio;
      thumb.getContext("2d").drawImage(img, 0, 0, thumb.width, thumb.height);
      phase.image = thumb.toDataURL("image/jpeg", 0.72);
    }
  for (const m of data.moments) {
    const mark = marks[m.frame - 1];
    m.image = mark?.image || frames[m.frame - 1];
    m.angle = mark?.angle;
    m.time = times[m.frame - 1];
  }
  data.title = focus + " · " + new Date().toLocaleString();
  return data;
}
