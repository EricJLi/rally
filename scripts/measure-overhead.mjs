// Run locally from the repository root with the original 60-second reference clip.
import { chromium } from "playwright-core";
import { detectSwing } from "../lib/swing.mjs";

const path = process.argv[2];
if (!path) throw Error("Pass the local path to the reference MP4");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  await page.route("**/*", (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== "https://rally.test") return route.abort();
    if (pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: "<video muted></video>",
      });
    if (pathname === "/clip")
      return route.fulfill({ path, contentType: "video/mp4" });
    if (pathname.startsWith("/pose/"))
      return route.fulfill({ path: "public" + pathname });
    return route.abort();
  });
  await page.goto("https://rally.test/");
  const rows = await page.evaluate(async () => {
    const { FilesetResolver, PoseLandmarker } =
      await import("/pose/vision_bundle.mjs");
    const model = await PoseLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks("/pose/wasm"),
      { baseOptions: { modelAssetPath: "/pose/pose.task", delegate: "CPU" } },
    );
    const video = document.querySelector("video");
    const url = URL.createObjectURL(await (await fetch("/clip")).blob());
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(Error("Cannot decode the clip"));
      video.src = url;
    });
    if (
      Math.abs(video.duration - 60.027) > 0.05 ||
      video.videoWidth !== 1280 ||
      video.videoHeight !== 720
    )
      throw Error("Expected the original 720p excerpt");
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 405;
    const ctx = canvas.getContext("2d");
    const samples = [];
    for (let i = 1019; i < 1780; i++) {
      const t = (i * 1.001) / 30;
      await new Promise((resolve) => {
        video.onseeked = resolve;
        video.currentTime = t;
      });
      ctx.drawImage(video, 0, 0, 720, 405);
      const points = model.detect(canvas).landmarks[0] || [];
      samples.push({
        t,
        points: points.map(({ x, y, visibility }, j) =>
          [12, 14, 16, 24].includes(j) ? { x, y, visibility } : null,
        ),
      });
    }
    model.close();
    URL.revokeObjectURL(url);
    return samples;
  });
  const cuts = [34, 38, 42, 46, 49, 52.6, 56.1, 59.35];
  for (const [i, start] of cuts.slice(0, -1).entries()) {
    const swing = detectSwing(
      rows.filter((r) => r.t >= start && r.t < cuts[i + 1]),
      "Right",
      720,
      405,
    );
    console.log(
      start,
      swing?.peak,
      swing?.metrics.map((m) => [m.name, m.value]),
    );
  }
} finally {
  await browser.close();
}
