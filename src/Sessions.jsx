import { shadowResult } from "../lib/shadow-score.mjs";
function scoreLabel(item) {
  if (item.swing?.score != null)
    return " · Skeleton " + item.swing.score + "/100";
  if (item.score != null) return " · " + item.score + "/100";
  const partial = shadowResult(item)?.partial;
  return partial == null ? "" : " · Partial " + partial + "/100";
}
import React, { useState, useRef, useEffect } from "react";
const key = "rally-reports";
const read = () => JSON.parse(localStorage.getItem(key) || "[]");
const write = (items) => localStorage.setItem(key, JSON.stringify(items));
export function save(data) {
  write([data, ...read()]);
}

export default function Sessions({ report, open, status }) {
  const [items, setItems] = useState(() => {
    try {
      return read();
    } catch {
      return [];
    }
  });
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const modal = useRef(null),
    list = useRef(null),
    focusIndex = useRef(null);
  useEffect(() => {
    if (pending !== null) modal.current.showModal();
    else if (focusIndex.current !== null) {
      const rows = list.current.querySelectorAll("article button:first-child");
      const i = focusIndex.current;
      const next =
        rows[i] || rows[i - 1] || list.current.querySelector(".primary");
      next.focus({ preventScroll: true });
      focusIndex.current = null;
    }
  }, [pending]);
  function remove() {
    try {
      const latest = read();
      if (JSON.stringify(latest) !== JSON.stringify(items)) {
        setItems(latest);
        status(
          "Sessions changed. Review the updated list and select the session again.",
        );
        scrollTo(0, 0);
      } else {
        latest.splice(pending, 1);
        write(latest);
        setItems(latest);
        status("");
      }
      focusIndex.current = pending;
      modal.current.close();
    } catch {
      setError(
        "Rally couldn’t delete this session. Check browser storage permissions and try again.",
      );
    }
  }
  return (
    <section id="sessions" ref={list}>
      <h2>Sessions</h2>
      <p>
        {items.length
          ? "Saved in this browser."
          : "Your first video review will appear here."}
      </p>
      {items.map((item, i) => (
        <article key={i}>
          <button onClick={() => report(item)}>
            {item.title}
            {scoreLabel(item)}
          </button>
          <button
            onClick={() => {
              setError("");
              setPending(i);
            }}
          >
            Delete
          </button>
        </article>
      ))}
      <button className="primary" onClick={open}>
        Analyze a video
      </button>
      <dialog
        ref={modal}
        id="deleteSession"
        onClose={() => setPending(null)}
        aria-labelledby="deleteHeading"
        aria-describedby="deleteDetail"
      >
        <h2 id="deleteHeading">Delete session?</h2>
        <p id="deleteDetail">
          This will permanently remove “{items[pending]?.title}” and its saved
          frames from this browser.
        </p>
        <p id="deleteError" role="alert">
          {error}
        </p>
        <div>
          <button
            id="cancelDelete"
            autoFocus
            onClick={() => modal.current.close()}
          >
            Cancel
          </button>
          <button id="confirmDelete" onClick={remove}>
            Delete session
          </button>
        </div>
      </dialog>
    </section>
  );
}
