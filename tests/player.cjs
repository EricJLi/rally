const { chromium, webkit, devices } = require("playwright-core");
const assert = require("node:assert/strict");
async function test() {
  const safari = process.env.BROWSER === "webkit";
  const browser = safari
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ ...devices["iPhone 13"] });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => console.error(e.message));
    await p.route("https://rally.test/**", (r) => {
      const f = new URL(r.request().url()).pathname;
      return r.fulfill({ path: "dist" + (f === "/" ? "/index.html" : f) });
    });
    await p.goto("https://rally.test/#capture");
    await p.waitForSelector("#library");
    const bytes = await p.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 180;
      const ctx = canvas.getContext("2d");
      const parts = [];
      const rec = new MediaRecorder(canvas.captureStream(20), {
        mimeType: MediaRecorder.isTypeSupported("video/mp4")
          ? "video/mp4"
          : "video/webm",
      });
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.start();
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = "rgb(" + i * 2 + ",40,90)";
        ctx.fillRect(0, 0, 320, 180);
        await new Promise((done) => setTimeout(done, 50));
      }
      await new Promise((done) => {
        rec.onstop = done;
        rec.stop();
      });
      return {
        mimeType: rec.mimeType,
        data: Array.from(new Uint8Array(await new Blob(parts).arrayBuffer())),
      };
    });
    const mp4 = bytes.mimeType.includes("mp4");
    await p.setInputFiles("#file", {
      name: mp4 ? "clip.mp4" : "clip.webm",
      mimeType: mp4 ? "video/mp4" : "video/webm",
      buffer: Buffer.from(bytes.data),
    });
    await p.waitForSelector("#editor");
    const video = p.locator("video");
    const jump = (t) =>
      video.evaluate(
        (v, t) =>
          new Promise((resolve) => {
            v.addEventListener("seeked", () => resolve(), { once: true });
            v.currentTime = t;
          }),
        t,
      );
    const read = () =>
      video.evaluate((v) => ({ time: v.currentTime, paused: v.paused }));
    const play = () => video.evaluate((v) => v.play());
    const pause = () => video.evaluate((v) => v.pause());
    assert.equal(await p.innerText("#to"), "3.00 s");
    await jump(3.25);
    await play();
    await p
      .waitForFunction(
        () => document.querySelector("video").currentTime > 3.45,
        null,
        { timeout: 1800 },
      )
      .catch(() => {});
    const resumed = await read();
    console.log("Playback after scrubbing past the trim", resumed);
    assert.ok(resumed.time > 3.45 && !resumed.paused);
    await pause();
    await p.tap("#speed button:first-child");
    assert.equal(await video.evaluate((v) => v.playbackRate), 0.25);
    await p.tap("#shadow");
    await p.tap("#next");
    assert.ok((await read()).time > 3);
    await p.tap("#shadow");
    await p.tap("#speed button:last-child");
    await p.locator("#end").fill("1.2");
    await p.locator("#start").fill("0.4");
    assert.equal(await p.innerText("#to"), "1.20 s");
    await jump(0.05);
    await play();
    await p.waitForFunction(() => !document.querySelector("video").paused);
    assert.ok((await read()).time < 0.4);
    await jump(2.5);
    await p.waitForFunction(
      () => document.querySelector("video").currentTime > 2.7,
    );
    assert.equal((await read()).paused, false);
    await pause();
    await p.tap("#playSelection");
    await p.waitForFunction(
      () =>
        document.querySelector("video").currentTime < 1.2 &&
        !document.querySelector("video").paused,
    );
    await p.waitForFunction(() => document.querySelector("video").paused);
    const stopped = await read();
    assert.ok(stopped.time >= 1.2 && stopped.time < 1.8);
    await p.tap("#playSelection");
    await p.waitForFunction(() => !document.querySelector("video").paused);
    await jump(2.7);
    await p.waitForFunction(
      () => document.querySelector("video").currentTime > 2.9,
    );
    assert.equal(await p.innerText("#playSelection"), "Play selection");
    assert.equal(await p.innerText("#from"), "0.40 s");
    assert.equal(await p.innerText("#to"), "1.20 s");
    await p.tap("#replace");
    await p.waitForSelector("#library");
    assert.equal((await read()).paused, true);
    console.log(
      "Passed full playback, selection preview, seeking, stepping, rate and change video",
    );
  } finally {
    await browser.close();
  }
}
test();
