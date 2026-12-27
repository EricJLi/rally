import React, { useRef, useState } from "react";
import { api } from "./review.js";
export function Header({ home, history, sessions, busy }) {
  const help = useRef(null);
  const [setup, setSetup] = useState("");
  async function showHelp() {
    help.current.showModal();
    try {
      await api({ action: "status" });
      setSetup("AI access enabled. API usage may incur charges.");
    } catch (e) {
      setSetup(e.message);
    }
  }
  return (
    <>
      <header>
        <nav>
          <button
            disabled={busy}
            id="brand"
            onClick={home}
            aria-label="Rally home"
          >
            <svg viewBox="0 0 40 40" width="38" fill="currentColor">
              <path d="M3 22L14 2l5 3-9 18zm9 2L22 5l6 3-11 18zm7 3L31 9l6 5-15 16zM3 25l16 8C10 44-2 36 3 25" />
            </svg>
            Rally
          </button>
          <button
            disabled={busy}
            id="home"
            onClick={home}
            className={sessions ? "" : "active"}
          >
            Analyze
          </button>
          <button
            disabled={busy}
            id="history"
            className={sessions ? "active" : ""}
            onClick={history}
          >
            Sessions
          </button>
          <button id="help" onClick={showHelp} aria-label="Help">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.4 1-1.5 1.2-1.5 2.5M12 16v.5" />
            </svg>
            <span>Help</span>
          </button>
        </nav>
      </header>
      <dialog ref={help} id="helpDialog">
        <button
          id="close"
          onClick={() => help.current.close()}
          aria-label="Close"
        >
          ×
        </button>
        <h2>Using Rally</h2>
        <p>
          Scan the desktop QR code to record on your phone, or select a
          browser-playable video such as an H.264 MP4. Drag the start and end
          sliders to isolate a shot. Shorter windows give you more frames around
          contact.
        </p>
        <p>
          Only analyze footage you have permission to share. AI can miss fast
          movements. Check cues against the footage with a coach.
        </p>
        <p>
          Reports and selected stills are saved in this browser. Remove them
          under Sessions. Sample feedback is illustrative.
        </p>
        <p>
          Shadow Training uses MediaPipe on your device. For best results, film
          one player in good light from the hitting side. Pause and step through
          the swing to inspect the overlay. AI coaching uses the original
          stills.
        </p>
        <p id="setup">{setup}</p>
        <p>
          Photo by Antony Stanley ·{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Lee_Chong_Wei_Prepares_To_Smash.jpg">
            Lee Chong Wei Prepares To Smash
          </a>
          . Resized and displayed with a crop and gradient under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/2.0/">
            CC BY-SA 2.0
          </a>
          .
        </p>
      </dialog>
    </>
  );
}
export function Landing({ open, sample }) {
  return (
    <section id="landing">
      <div className="hero">
        <div className="tag">
          <svg viewBox="0 0 24 24">
            <path d="M10 4Q11 13 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 1v7m-3.5-3.5h7" />
          </svg>
          AI VIDEO ANALYSIS
        </div>
        <h1>
          Sharpen your
          <br />
          technique.
        </h1>
        <p>
          See your form score, what to keep and one change to try on your next
          shot.
        </p>
        <button className="primary" id="upload" onClick={() => open(false)}>
          <svg viewBox="0 0 24 24">
            <path d="M12 16V3M6 9l6-6 6 6M4 15v5h16v-5" />
          </svg>
          Upload video
        </button>
        <button id="example" onClick={sample}>
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M10 8l6 4-6 4z" fill="currentColor" />
          </svg>
          View sample
        </button>
      </div>
      <button id="shadowStart" onClick={() => open(true)}>
        <svg viewBox="0 0 48 48">
          <circle cx="21" cy="11" r="4" />
          <path d="M5 26l11-8 12-1 6-8 6-6M16 18l2 13 10-1V17M18 31 9 44m19-14 8 5 3 9" />
        </svg>
        <span>
          Shadow Training
          <small>Track your overhead swing without a racket.</small>
        </span>
        <b>→</b>
      </button>
      <h2>How to film your session</h2>
      <div className="grid">
        <article>
          <svg viewBox="0 0 100 70">
            <path d="M8 54L58 33l32 14-49 20z" fill="#d2f385" />
            <path d="M24 47l33 14m-8-24 31 14M18 58l50-21M34 64l49-21M32 44V27l33 14v16M32 32l33 14" />
            <rect x="8" y="12" width="24" height="14" rx="3" fill="white" />
            <path d="M32 16l8-4v14l-8-4zM20 26v7l-7 10m7-10 6 7" />
          </svg>
          <h3>Film from the side</h3>
          <p>Set your phone at waist height, just outside the sideline.</p>
        </article>
        <article>
          <svg viewBox="0 0 100 70">
            <path d="M12 22V9h14m48 0h14v13m0 26v13H74m-48 0H12V48" />
            <circle cx="46" cy="18" r="5" />
            <path d="M38 27l12-3 5 16-13 3z" fill="#ccf477" />
            <path d="M39 28L27 38m22-13 11 3 8-10M43 43L32 56h-6m26-15 8 6 4 9h6" />
            <ellipse
              cx="72"
              cy="13"
              rx="5"
              ry="8"
              transform="rotate(35 72 13)"
            />
          </svg>
          <h3>Keep your full body in view</h3>
          <p>Leave room for your racket overhead and your feet on the court.</p>
        </article>
        <article>
          <svg viewBox="0 0 100 70">
            <circle cx="50" cy="39" r="24" />
            <path d="M50 20a19 19 0 0 1 17 28L50 39z" fill="#ccf477" />
            <path d="M50 15V8m-6 0h12M67 21l5-5m-3-3 6 6M50 39l11-10M10 31h9m-14 9h14m-8 9h8" />
          </svg>
          <h3>Focus on one movement</h3>
          <p>
            Choose a short clip of a single shot, from preparation to recovery.
          </p>
        </article>
      </div>
    </section>
  );
}
