import React, { useRef, useEffect } from "react";
import { draw } from "./shadow";

function poseAt(rows, time) {
  const i = rows.findIndex((row) => row.t >= time);
  if (i < 0) return rows.at(-1)?.points;
  if (!i) return rows[0].points;
  const a = rows[i - 1],
    b = rows[i];
  const f = (time - a.t) / (b.t - a.t);
  if (!a.points || !b.points) return f < 0.5 ? a.points : b.points;
  return a.points.map((p, j) => {
    const q = b.points[j];
    if (!p || !q) return f < 0.5 ? p : q;
    return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
  });
}

export default function PoseLayer({ video, rows, hand }) {
  const canvas = useRef(null);
  useEffect(() => {
    const v = video.current,
      c = canvas.current,
      ctx = c.getContext("2d");
    let frame;
    function paint(t) {
      if (!v.videoWidth) return;
      if (!c.width || !c.dataset.ready) {
        const scale = 960 / Math.max(v.videoWidth, v.videoHeight);
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        c.dataset.ready = "true";
      }
      ctx.clearRect(0, 0, c.width, c.height);
      const points = poseAt(rows, t);
      if (points) draw(ctx, points, hand);
    }
    const refresh = () => paint(v.currentTime);
    const events = ["loadeddata", "seeked", "pause"];
    for (const name of events) v.addEventListener(name, refresh);
    refresh();
    if (v.requestVideoFrameCallback) {
      function update(_, meta) {
        paint(meta.mediaTime);
        frame = v.requestVideoFrameCallback(update);
      }
      frame = v.requestVideoFrameCallback(update);
    } else {
      function tick() {
        if (!v.paused) refresh();
        frame = requestAnimationFrame(tick);
      }
      tick();
    }
    return () => {
      for (const name of events) v.removeEventListener(name, refresh);
      if (v.requestVideoFrameCallback) v.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
    };
  }, [video, rows, hand]);
  return <canvas aria-hidden="true" ref={canvas} />;
}
