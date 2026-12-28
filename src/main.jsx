import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Header, Landing } from "./Home";
import { Capture, Pairing } from "./Upload";
import Editor from "./Editor";
import Report from "./Report";
import Sessions, { save } from "./Sessions";
import { sample } from "./sample";

const phone =
  matchMedia("(pointer: coarse)").matches ||
  /Android|iPhone|iPad/.test(navigator.userAgent);
function readRoute() {
  const match = location.hash.match(
    /^#(access|capture|shadow|upload)(?:=(.+))?$/,
  );
  if (!match) return { page: "landing" };
  const [, mode, token] = match;
  if (token && mode !== "upload") {
    sessionStorage.setItem("rallyAccess", token);
    history.replaceState(null, "", mode === "access" ? "#upload" : "#" + mode);
  }
  return {
    page: !phone && ["access", "upload"].includes(mode) ? "pairing" : "capture",
    shadow: mode === "shadow",
  };
}
const initial = readRoute();

function App() {
  const [page, setPage] = useState(initial.page);
  const [shadow, setShadow] = useState(!!initial.shadow);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [clip, setClip] = useState();
  const [review, setReview] = useState();
  const file = useRef(null),
    camera = useRef(null),
    video = useRef(null),
    notice = useRef(null);
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip],
  );
  useEffect(() => {
    const route = () => {
      if (busy) return;
      const next = readRoute();
      if (next.shadow !== undefined) setShadow(next.shadow);
      show(next.page);
    };
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, [busy]);
  useEffect(() => {
    if (status) notice.current.scrollIntoView({ block: "nearest" });
  }, [status]);
  function show(name, message = "") {
    video.current?.pause();
    if (name !== "pairing" && name !== "capture" && location.hash)
      history.replaceState(null, "", location.pathname);
    setStatus(message);
    setPage(name);
    scrollTo(0, 0);
  }
  function open(mode = shadow) {
    setShadow(mode);
    const hash = phone ? (mode ? "#shadow" : "#capture") : "#upload";
    if (location.hash !== hash) history.pushState(null, "", hash);
    show(phone ? "capture" : "pairing");
  }
  function select(e) {
    const item = e.target.files[0];
    if (item) setClip(URL.createObjectURL(item));
    e.target.value = "";
  }
  function report(data, live = false) {
    setReview({ data, live });
    show("report");
    if (live) {
      try {
        const { comparisonTrack, ...saved } = data;
        save(saved);
      } catch {
        setStatus(
          "Report shown but storage is full or unavailable. This review was not saved.",
        );
      }
    }
  }
  function replay(time) {
    show("editor");
    if (time != null) {
      video.current.currentTime = Number(time);
      requestAnimationFrame(() =>
        video.current.scrollIntoView({ block: "center" }),
      );
    }
  }
  const home = () => show("landing"),
    sessions = () => show("sessions");
  const upload = { shadow, setShadow, home, pick: () => file.current.click() };
  return (
    <>
      <Header
        home={home}
        history={sessions}
        sessions={page === "sessions"}
        busy={busy}
      />
      <main>
        {page === "landing" && (
          <Landing open={open} sample={() => report(sample)} />
        )}
        {page === "capture" && (
          <Capture {...upload} record={() => camera.current.click()} />
        )}
        {page === "pairing" && <Pairing {...upload} />}
        <input
          ref={camera}
          hidden
          id="camera"
          type="file"
          accept="video/*"
          capture="environment"
          onChange={select}
        />
        <input
          ref={file}
          hidden
          id="file"
          type="file"
          accept="video/*"
          onChange={select}
        />
        {/* Keep the video element mounted for timestamp replay and return-to-clip. */}
        <Editor
          active={page === "editor"}
          videoRef={video}
          clip={clip}
          shadow={shadow}
          setShadow={setShadow}
          busy={busy}
          setBusy={setBusy}
          status={setStatus}
          onReview={(data) => report(data, true)}
          change={() => open()}
          ready={() => show("editor")}
          fail={() =>
            show(
              phone ? "capture" : "landing",
              "Unable to read that video. Try an H.264 MP4.",
            )
          }
        />
        <p role="status" id="status" ref={notice}>
          {status}
        </p>
        {page === "report" && (
          <Report
            {...review}
            clip={clip}
            replay={replay}
            open={() => open()}
            sessions={sessions}
          />
        )}
        {page === "sessions" && (
          <Sessions report={report} open={() => open()} status={setStatus} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
