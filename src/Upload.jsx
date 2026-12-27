import React, { useEffect, useState } from "react";
import qrcode from "./qrcode.mjs";
import { api } from "./review.js";
export function Pairing({ shadow, setShadow, home, pick }) {
  const [retry, setRetry] = useState(0);
  const [qr, setQr] = useState("");
  const [expired, setExpired] = useState(false);
  const [info, setInfo] = useState("");
  useEffect(() => {
    let cancelled = false,
      timer;
    async function prepare() {
      setQr("");
      setExpired(false);
      setInfo("Preparing code…");
      let link = location.origin + (shadow ? "/#shadow" : "/#capture");
      try {
        const data = await api({ action: "pair" });
        if (cancelled) return;
        link += "=" + data.token;
        setInfo(
          "Private AI access until " +
            new Date(data.expires).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            }) +
            ". Keep the code private. Your computer can go offline.",
        );
        timer = setTimeout(
          () => {
            setExpired(true);
            setQr("");
            setInfo("Phone pass expired.");
          },
          Math.max(0, data.expires - Date.now()),
        );
      } catch (e) {
        if (cancelled) return;
        setInfo("Video and skeleton tracking available. " + e.message);
      }
      const code = qrcode(0, "M");
      code.addData(link);
      code.make();
      setQr(
        "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(code.createSvgTag(6, 24)),
      );
    }
    prepare();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [retry, shadow]);
  return (
    <section id="pairing" className="handoff">
      <button className="back" onClick={home}>
        ← Back to Rally
      </button>
      <article>
        <div className="eyebrow">PHONE UPLOAD</div>
        <h2>Scan to add a video</h2>
        <p>
          Scan with your phone camera to record a shot or choose a clip. Use
          cellular data or any Wi-Fi.
        </p>
        <label className="check">
          <input
            id="pairShadow"
            type="checkbox"
            checked={shadow}
            onChange={(e) => setShadow(e.target.checked)}
          />
          Shadow Training · No racket
        </label>
        {qr && <img id="qr" src={qr} alt="Scan to open Rally on your phone" />}
        <p id="pairInfo" aria-live="polite">
          {info}
        </p>
        <button
          id="retry"
          onClick={() => setRetry((n) => n + 1)}
          hidden={!expired}
        >
          Generate new code
        </button>

        <hr />
        <button id="desktopFile" onClick={pick} className="primary">
          Choose video on this device
        </button>
      </article>
    </section>
  );
}
export function Capture({ shadow, setShadow, home, pick, record }) {
  return (
    <section id="capture" className="handoff">
      <button className="back" onClick={home}>
        ← Back to Rally
      </button>
      <article>
        <div className="eyebrow">VIDEO ANALYSIS</div>
        <h2>Add your video</h2>
        <p>
          Film one swing from your hitting side. Keep your raised hand and both
          feet in view.
        </p>
        <label className="check">
          <input
            type="checkbox"
            id="captureShadow"
            checked={shadow}
            onChange={(e) => setShadow(e.target.checked)}
          />
          Shadow Training · No racket
        </label>
        <button id="record" onClick={record} className="primary">
          <svg viewBox="0 0 24 24">
            <rect x="2" y="5" width="14" height="14" rx="3" />
            <path d="M16 10l6-4v12l-6-4z" />
          </svg>
          Record video
        </button>
        <button id="library" onClick={pick} className="secondary">
          <svg viewBox="0 0 24 24">
            <path d="M12 16V3M6 9l6-6 6 6M4 15v5h16v-5" />
          </svg>
          Upload from library
        </button>
        <p className="note">
          Preview your clip before analysis. Your video and saved reviews stay
          on this phone. Analysis shares 12 stills through Vercel with OpenAI.
        </p>
      </article>
    </section>
  );
}
