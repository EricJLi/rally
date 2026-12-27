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
  await tracker.ready();
  status("Preparing 12 frames…");

  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = video.videoWidth * scale;
  canvas.height = video.videoHeight * scale;
  for (const t of sampleTimes(
    a,
    b,
    focus === "Shadow Training" ? reach : null,
  )) {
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
  const data = await api({ frames, focus, hand });
  for (const m of data.moments) {
    const mark = marks[m.frame - 1];
    m.image = mark?.image || frames[m.frame - 1];
    m.angle = mark?.angle;
    m.time = times[m.frame - 1];
  }
  data.title = focus + " · " + new Date().toLocaleString();
  return data;
}
