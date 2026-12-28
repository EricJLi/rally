import PoseLayer from "./PoseLayer";
import referenceTrack from "./axelsen.json";
import React, { useEffect, useRef, useState } from "react";
import "./compare.css";

// VA Academy excerpt starts at 39.00 s. Peak wrist height is at 40.71 s.
const peak = 1.71;
export default function Compare({ clip, swing, track }) {
  const [overlay, setOverlay] = useState(true);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [speed, setSpeed] = useState(0.5);
  const [playing, setPlaying] = useState(false);
  const [offset, setOffset] = useState(0);
  const mine = useRef(null),
    pro = useRef(null),
    run = useRef(0);
  const start = Math.max(-peak, swing.start - swing.peak);
  const end = Math.min(2.6 - peak, swing.end - swing.peak);
  function seek(t) {
    setOffset(t);
    for (const [v, center] of [
      [mine.current, swing.peak],
      [pro.current, peak],
    ]) {
      if (v && v.readyState)
        v.currentTime = Math.max(0, Math.min(v.duration, center + t));
    }
  }
  function pause() {
    run.current++;
    mine.current?.pause();
    pro.current?.pause();
    setPlaying(false);
  }
  function jump(t) {
    pause();
    seek(t);
  }
  async function play() {
    if (playing) {
      pause();
      return;
    }
    if (offset >= end) seek(start);
    const id = ++run.current;
    setPlaying(true);
    try {
      await Promise.all(
        [mine.current, pro.current].map((v) => {
          v.playbackRate = speed;
          return v.play();
        }),
      );
    } catch {
      if (id === run.current) {
        pause();
        setError(true);
      }
    }
  }
  function loaded() {
    if (
      mine.current?.readyState >= 1 &&
      pro.current?.readyState >= 1 &&
      !ready
    ) {
      setReady(true);
      seek(start);
    }
  }
  useEffect(() => {
    if (!playing) return;
    let frame;
    const a = mine.current,
      b = pro.current;
    a.playbackRate = b.playbackRate = speed;
    function tick() {
      const t = a.currentTime - swing.peak;
      if (t >= end || a.ended || b.ended) {
        jump(end);
        return;
      }
      if (
        !b.seeking &&
        !a.seeking &&
        Math.abs(b.currentTime - peak - t) > 0.075
      )
        b.currentTime = peak + t;
      setOffset(t);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, end]);
  function toggle() {
    if (open) {
      pause();
      setReady(false);
      setError(false);
    }
    setOpen(!open);
  }
  if (!(start < 0 && end > 0)) return null;
  return (
    <div className="compare">
      <button aria-expanded={open} onClick={toggle}>
        {open ? "Close comparison" : "Compare with Viktor Axelsen"}
      </button>
      {open && (
        <>
          <div className="duel">
            <div>
              <strong>You</strong>
              <div className="poseScreen">
                <video
                  muted
                  playsInline
                  preload="auto"
                  ref={mine}
                  src={clip}
                  onLoadedMetadata={loaded}
                  onError={() => {
                    pause();
                    setError(true);
                  }}
                />
                {overlay && track && (
                  <PoseLayer video={mine} rows={track} hand={swing.hand} />
                )}
              </div>
            </div>
            <div>
              <strong>Viktor Axelsen</strong>
              <div
                className="poseScreen"
                style={{
                  transform: swing.hand === "Left" ? "scaleX(-1)" : undefined,
                }}
              >
                <video
                  muted
                  playsInline
                  preload="auto"
                  ref={pro}
                  src="/axelsen-overhead.mp4"
                  onLoadedMetadata={loaded}
                  onError={() => {
                    pause();
                    setError(true);
                  }}
                />
                {overlay && (
                  <PoseLayer video={pro} rows={referenceTrack} hand="Right" />
                )}
              </div>
            </div>
          </div>
          <button
            className="poseToggle"
            aria-pressed={overlay}
            onClick={() => setOverlay(!overlay)}
          >
            {overlay ? "Hide skeletons" : "Show skeletons"}
          </button>
          {overlay && (
            <small>
              Green marks the hitting arm. Blue shows the rest of the body.
            </small>
          )}
          {error ? (
            <p>Couldn’t load both clips. Close the comparison and try again.</p>
          ) : !ready ? (
            <p>Loading swings…</p>
          ) : (
            <>
              <label>
                {Math.abs(offset) < 0.005
                  ? "Maximum reach"
                  : Math.abs(offset).toFixed(2) +
                    " s " +
                    (offset < 0 ? "before" : "after") +
                    " reach"}
                <input
                  aria-label="Scrub both swings"
                  type="range"
                  min={start}
                  max={end}
                  step="any"
                  value={offset}
                  onChange={(e) => jump(Number(e.target.value))}
                />
              </label>
              <div className="dualControls">
                <button className="primary" onClick={play}>
                  {playing
                    ? "Pause both"
                    : offset >= end
                      ? "Replay both"
                      : "Play both"}
                </button>
                <button onClick={() => jump(0)}>Sync at reach</button>
                <select
                  aria-label="Comparison speed"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                >
                  {[0.25, 0.5, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </div>
              <small>
                Both clips line up at the highest wrist position. Watch when
                each elbow starts to rise.{" "}
                {swing.hand === "Left"
                  ? "Reference mirrored for left-handed play. "
                  : ""}
                <a
                  href="https://www.youtube.com/watch?v=k9-vZWgVH-Q"
                  target="_blank"
                  rel="noreferrer"
                >
                  VA Academy
                </a>
              </small>
            </>
          )}
        </>
      )}
    </div>
  );
}
