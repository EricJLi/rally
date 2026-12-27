import React, { useState, useRef, useEffect } from "react";
import { shadowPlayer } from "./shadow";
import { analyze } from "./review";

export default function Editor({
  active,
  videoRef,
  clip,
  shadow,
  setShadow,
  busy,
  setBusy,
  status,
  onReview,
  change,
  ready,
  fail,
}) {
  const overlay = useRef(null),
    tracker = useRef(null);
  const [visible, setVisible] = useState(true);
  const [tracking, setTracking] = useState("");
  const [hand, setHand] = useState("Right");
  const [focus, setFocus] = useState("Overall technique");
  const [duration, setDuration] = useState(0);
  const [[start, end], setRange] = useState([0, 0]);
  const [reach, setReach] = useState(null);
  function markReach() {
    const video = videoRef.current;
    video.pause();
    if (video.currentTime < start || video.currentTime >= end) {
      status("Choose a frame within the trimmed clip, before its end.");
      return;
    }
    setReach(video.currentTime);
    status("");
  }
  const [rate, setRate] = useState(1);
  useEffect(() => {
    const instance = shadowPlayer(
      videoRef.current,
      overlay.current,
      setTracking,
    );
    tracker.current = instance;
    return () => instance.dispose();
  }, [videoRef]);
  useEffect(() => {
    tracker.current.configure(active && shadow, visible, hand);
  }, [active, shadow, visible, hand, clip]);
  function speed(n) {
    videoRef.current.playbackRate = n;
    setRate(n);
  }
  function metadata() {
    const length = Math.floor(videoRef.current.duration * 100) / 100;
    if (!Number.isFinite(length) || length < 0.2) return fail();
    setReach(null);
    setDuration(length);
    setRange([0, Math.min(3, length)]);
    setVisible(true);
    speed(1);
    ready();
  }
  function seek(t) {
    const video = videoRef.current;
    video.pause();
    video.currentTime = t;
  }
  function step(delta) {
    seek(Math.max(start, Math.min(end, videoRef.current.currentTime + delta)));
  }
  function trim(from, value) {
    let a = start,
      b = end;
    if (from) {
      a = Math.min(value, duration - 0.2);
      b = Math.max(a + 0.2, Math.min(b, a + 6));
    } else {
      b = Math.max(0.2, value);
      a = Math.min(b - 0.2, Math.max(a, b - 6));
    }
    if (reach != null && (reach < a || reach >= b)) setReach(null);
    setRange([a, b]);
    seek(from ? a : b);
  }
  function play() {
    const video = videoRef.current;
    if (busy || !active) video.pause();
    else if (video.currentTime >= end - 0.02 || video.currentTime < start)
      video.currentTime = start;
  }
  async function submit() {
    const video = videoRef.current;
    setBusy(true);
    video.pause();
    try {
      const data = await analyze(
        video,
        tracker.current,
        start,
        end,
        shadow ? "Shadow Training" : focus,
        hand,
        status,
        reach,
      );
      onReview(data);
    } catch (e) {
      status(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="editor" hidden={!active}>
      <h2>Review your clip</h2>
      <label className="check">
        <input
          id="shadow"
          type="checkbox"
          disabled={busy}
          checked={shadow}
          onChange={(e) => {
            setShadow(e.target.checked);
            setVisible(true);
          }}
        />
        Shadow Training · Overhead swing
      </label>
      <div className="split">
        <div className="player">
          <div className="stage">
            <video
              ref={videoRef}
              controls={!busy}
              muted
              playsInline
              src={clip}
              onLoadedMetadata={metadata}
              onError={fail}
              onPlay={play}
              onTimeUpdate={(e) => {
                if (!e.target.paused && e.target.currentTime >= end)
                  e.target.pause();
              }}
            />
            <canvas id="bones" ref={overlay} aria-hidden="true" />
          </div>
          <div id="trackingTools" hidden={!shadow}>
            <div className="tools">
              <label>
                <input
                  id="overlay"
                  type="checkbox"
                  disabled={busy}
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                />
                Skeleton
              </label>
              <button id="prev" disabled={busy} onClick={() => step(-0.05)}>
                −0.05s
              </button>
              <button id="next" disabled={busy} onClick={() => step(0.05)}>
                +0.05s
              </button>
            </div>
            <div id="tracking">{tracking}</div>
            <small>
              Lime highlights your hitting arm. Camera angle and fast motion can
              affect tracking.
            </small>
          </div>
          {shadow && (
            <div className="reach">
              <small>
                {reach == null
                  ? "Optional: pause at your highest reach to include that frame in the review."
                  : "Reach marked at " + reach.toFixed(2) + " s"}
              </small>
              <button disabled={busy} id="markReach" onClick={markReach}>
                {reach == null ? "Mark reach" : "Move mark here"}
              </button>
              {reach != null && (
                <button disabled={busy} onClick={() => setReach(null)}>
                  Clear mark
                </button>
              )}
            </div>
          )}
          <div id="speed">
            Playback{" "}
            {[0.25, 0.5, 1].map((n) => (
              <button
                key={n}
                disabled={busy}
                className={rate === n ? "chosen" : ""}
                onClick={() => speed(n)}
              >
                {n}×
              </button>
            ))}
          </div>
        </div>
        <article>
          <label id="focusLabel" hidden={shadow}>
            Focus
            <select
              id="focus"
              disabled={busy}
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
            >
              <option>Overall technique</option>
              <option>Footwork</option>
              <option>Overhead stroke</option>
              <option>Net play</option>
              <option>Serve</option>
            </select>
          </label>
          <label>
            Hitting hand
            <select
              id="hand"
              disabled={busy}
              value={hand}
              onChange={(e) => setHand(e.target.value)}
            >
              <option>Right</option>
              <option>Left</option>
              <option>Unsure</option>
            </select>
          </label>
          <label>
            Start <output id="from">{start.toFixed(2)} s</output>
            <input
              type="range"
              id="start"
              step="0.01"
              min="0"
              max={duration}
              value={start}
              disabled={busy}
              onChange={(e) => trim(true, +e.target.value)}
            />
          </label>
          <label>
            End <output id="to">{end.toFixed(2)} s</output>
            <input
              type="range"
              id="end"
              step="0.01"
              min="0"
              max={duration}
              value={end}
              disabled={busy}
              onChange={(e) => trim(false, +e.target.value)}
            />
          </label>
          <p>
            Trim to one complete movement, ideally 1–2 seconds. Include the
            setup and finish. Analysis sends 12 still frames, focus and hitting
            hand to OpenAI. No audio or full video is sent. API charges may
            apply.
          </p>
          <button
            className="primary"
            id="analyze"
            disabled={busy}
            onClick={submit}
          >
            {shadow ? "Analyze shadow swing" : "Analyze clip"}
          </button>
          <button id="replace" disabled={busy} onClick={change}>
            Change video
          </button>
        </article>
      </div>
    </section>
  );
}
