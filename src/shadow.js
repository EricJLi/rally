const edges = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [27, 31],
  [24, 26],
  [26, 28],
  [28, 32],
];
const limbs = { Right: [12, 14, 16], Left: [11, 13, 15] };
export function draw(ctx, points, hand) {
  const { width: w, height: h } = ctx.canvas;
  const arm = limbs[hand] || [],
    size = Math.max(w, h) / 260;
  const color = (i) => (arm.includes(i) ? "#ceff44" : "#49ecff");
  const xy = (i) => [points[i].x * w, points[i].y * h];
  ctx.save();
  ctx.lineCap = "round";
  for (const [a, b] of edges) {
    if (!points[a] || !points[b]) continue;
    ctx.beginPath();
    ctx.moveTo(...xy(a));
    ctx.lineTo(...xy(b));
    ctx.strokeStyle = "#071b1dcc";
    ctx.lineWidth = size * 1.7;
    ctx.stroke();
    ctx.strokeStyle = arm.includes(a) && arm.includes(b) ? color(a) : "#49ecff";
    ctx.lineWidth = size;
    ctx.stroke();
  }
  for (const i of new Set(edges.flat())) {
    if (!points[i]) continue;
    ctx.beginPath();
    ctx.arc(...xy(i), size * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = color(i);
    ctx.fill();
    ctx.lineWidth = size * 0.55;
    ctx.strokeStyle = "#061916";
    ctx.stroke();
  }
  ctx.restore();
  if (!arm.length || !arm.every((i) => points[i])) return null;
  const [[ax, ay], [x, y], [bx, by]] = arm.map(xy);
  const length = Math.hypot(ax - x, ay - y) * Math.hypot(bx - x, by - y);
  if (!length) return null;
  const cos = ((ax - x) * (bx - x) + (ay - y) * (by - y)) / length;
  return Math.round(
    (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI,
  );
}
export function shadowPlayer(video, overlay, message) {
  const ctx = overlay.getContext("2d");
  let hand,
    visible,
    disposed = false;
  const sample = document.createElement("canvas"),
    sx = sample.getContext("2d");
  let scanning = false,
    loading,
    model,
    active = false,
    previous = -1,
    scheduled = false,
    failed = false;

  function clear() {
    ctx.clearRect(0, 0, overlay.width, overlay.height);
  }
  async function load() {
    const { FilesetResolver, PoseLandmarker } = await import(
      /* @vite-ignore */ location.origin + "/pose/vision_bundle.mjs"
    );
    const files = await FilesetResolver.forVisionTasks("/pose/wasm");
    model = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/pose/pose.task", delegate: "CPU" },
      runningMode: "IMAGE",
      numPoses: 1,
    });
    if (disposed) model.close();
  }
  function detect(source) {
    if (!model) return;
    const { width, height } =
      source === video
        ? { width: video.videoWidth, height: video.videoHeight }
        : source;
    const scale = Math.min(1, 720 / Math.max(width, height));
    const w = Math.round(width * scale),
      h = Math.round(height * scale);
    if (sample.width !== w || sample.height !== h) {
      sample.width = w;
      sample.height = h;
    }
    sx.drawImage(source, 0, 0, w, h);
    const pts = model.detect(sample).landmarks[0];
    return pts?.map((p) =>
      p.visibility >= 0.55 && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
        ? p
        : null,
    );
  }
  function render() {
    scheduled = false;
    if (
      scanning ||
      !active ||
      !visible ||
      failed ||
      !model ||
      video.readyState < 2 ||
      video.seeking
    )
      return;
    if (previous !== video.currentTime) {
      previous = video.currentTime;
      clear();
      try {
        const pts = detect(video);
        if (
          overlay.width !== sample.width ||
          overlay.height !== sample.height
        ) {
          overlay.width = sample.width;
          overlay.height = sample.height;
        }
        if (pts && edges.some(([a, b]) => pts[a] && pts[b])) {
          const angle = draw(ctx, pts, hand);
          message(
            angle == null
              ? "Tracking · Keep your hitting arm in view"
              : hand + " elbow ≈ " + angle + "° · 2D estimate",
          );
        } else message("No clear pose. Show one player from hands to feet.");
      } catch {
        failed = true;
        clear();
        message("Tracking unavailable. Try reloading in Chrome or Safari.");
      }
    }
    if (!video.paused && !video.ended) queue();
  }
  function queue() {
    if (active && !scheduled) {
      scheduled = requestAnimationFrame(render);
    }
  }
  async function refresh() {
    previous = -1;
    clear();
    if (!active) return;
    if (!visible) {
      message("Skeleton hidden");
      return;
    }
    if (!model) {
      message("Loading on-device tracking…");
      try {
        await (loading ??= load());
      } catch {
        loading = null;
        message("Tracking failed to load. Toggle Skeleton to retry.");
        return;
      }
    }
    if (!disposed) {
      failed = false;
      queue();
    }
  }
  function seeking() {
    previous = -1;
    clear();
  }
  const events = ["loadeddata", "seeked", "playing", "pause"];
  video.addEventListener("seeking", seeking);
  for (const event of events) video.addEventListener(event, queue);
  return {
    async ready() {
      if (!active) return false;
      try {
        await (loading ??= load());
        return !!model;
      } catch {
        loading = null;
        return false;
      }
    },
    scan(value) {
      scanning = value;
      if (!value) {
        previous = -1;
        queue();
      }
    },
    landmarks() {
      return detect(video);
    },
    configure(enabled, show, side) {
      active = enabled;
      visible = show;
      hand = side;
      refresh();
    },
    dispose() {
      disposed = true;
      active = false;
      cancelAnimationFrame(scheduled);
      video.removeEventListener("seeking", seeking);
      for (const event of events) video.removeEventListener(event, queue);
      model?.close();
    },
    annotate(canvas) {
      if (!active || !visible || !model || failed) return;
      try {
        const pts = detect(canvas);
        if (!pts) return;
        const angle = draw(canvas.getContext("2d"), pts, hand);
        return { image: canvas.toDataURL("image/jpeg", 0.78), angle };
      } catch {
        return;
      }
    },
  };
}
