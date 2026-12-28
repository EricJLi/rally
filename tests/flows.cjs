const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const errors = [],
      requests = [];
    const context = await b.newContext();
    context.on("page", (page) =>
      page.on("pageerror", (e) => errors.push(e.message)),
    );
    await context.route("https://rally.test/**", (r) => {
      const f = new URL(r.request().url()).pathname;
      if (f === "/api/review") {
        const body = r.request().postDataJSON();
        requests.push({ body, auth: r.request().headers().authorization });
        if (process.env.SWING_FIXTURE && body.pose)
          return r.fulfill({
            status: 403,
            json: { error: "Open your private Rally link." },
          });
        if (body.action === "pair")
          return r.fulfill({
            json: { token: "phone", expires: Date.now() + 60000 },
          });
        if (body.action === "status")
          return r.fulfill({ json: { ready: true } });
        return r.fulfill({
          json: {
            summary: "Test",
            score: 80,
            breakdown: ["Setup", "Turn", "Reach", "Finish"].map((phase) => ({
              phase,
              rating: 4,
            })),
            moments: [
              {
                phase: "Reach",
                rating: 4,
                frame: 3,
                observation: "Test",
                cue: "Step",
              },
            ],
            priority: "Reach",
            why: "Why",
            drill: "Practice",
            check: "Test goal",
          },
        });
      }
      if (f === "/axelsen-overhead.mp4") {
        const bytes = require("node:fs").readFileSync("dist" + f);
        const range = r.request().headers().range;
        if (range) {
          const start = Number(range.slice(6).split("-")[0]);
          return r.fulfill({
            status: 206,
            contentType: "video/mp4",
            headers: {
              "Accept-Ranges": "bytes",
              "Content-Range":
                "bytes " +
                start +
                "-" +
                (bytes.length - 1) +
                "/" +
                bytes.length,
            },
            body: bytes.subarray(start),
          });
        }
      }
      return r.fulfill({
        path: "dist" + (f === "/" ? "/index.html" : f),
        ...(f.endsWith("mjs") ? { contentType: "text/javascript" } : {}),
      });
    });
    context.setDefaultTimeout(10000);
    const desktop = await context.newPage();
    await desktop.goto("https://rally.test/#access=owner");
    await desktop.waitForSelector("#qr");
    assert.equal(requests[0].auth, "Bearer owner");
    assert.equal(desktop.url(), "https://rally.test/#upload");
    const code = await desktop.getAttribute("#qr", "src");
    await desktop.check("#pairShadow");
    await desktop.waitForFunction(
      (old) =>
        document.querySelector("#qr")?.src !== old &&
        document.querySelector("#qr")?.complete,
      code,
    );
    await desktop.click("#help");
    await desktop.getByText(/AI access enabled/).waitFor();
    await desktop.click("#close");
    await desktop.click("#home");
    await desktop.click("#example");
    assert.equal(await desktop.innerText(".scorecard strong"), "65 / 100");
    const p = await context.newPage();
    // Optional deterministic pose fixture for end-to-end phase and replay tests.
    if (process.env.SWING_FIXTURE) {
      await p.route("**/pose/vision_bundle.mjs", (r) =>
        r.fulfill({
          contentType: "text/javascript",
          body: `
       export const FilesetResolver={forVisionTasks:async()=>({})}
       export const PoseLandmarker={createFromOptions:async()=>({detect(){
        const video=document.querySelector("video")
        const t=video.currentTime/video.duration
        const h=Math.max(-.25,1.25-4*Math.abs(t-.5))
        const points=[]
        const point=(x,y)=>({x,y,visibility:.98})
        points[12]=point(.5,.45);points[24]=point(.5,.75)
        points[14]=point(.5+.12*Math.max(0,1-h),.45-.15*h)
        points[16]=point(.5,.45-.3*h)
        return {landmarks:[points]}
       }})}
      `,
        }),
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("https://rally.test/#shadow=phone");
    assert.equal(await p.isChecked("#captureShadow"), true);
    for (const [id, capture] of [
      ["record", "environment"],
      ["library", null],
    ]) {
      const [picker] = await Promise.all([
        p.waitForEvent("filechooser"),
        p.click("#" + id),
      ]);
      assert.equal(await picker.element().getAttribute("capture"), capture);
    }
    await p.evaluate(async () => {
      const img = new Image();
      img.src = "/court.jpg";
      await img.decode();
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 592;
      const ctx = c.getContext("2d"),
        r = new MediaRecorder(c.captureStream(25)),
        parts = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.start();
      for (let i = 0; i < 32; i++) {
        ctx.drawImage(img, i / 2, 0, 640, 592);
        await new Promise((done) => setTimeout(done, 40));
      }
      await new Promise((done) => {
        r.onstop = done;
        r.stop();
      });
      const dt = new DataTransfer();
      dt.items.add(new File(parts, "test.webm", { type: r.mimeType }));
      file.files = dt.files;
      file.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await p.waitForFunction(() =>
      /Tracking|elbow/.test(document.querySelector("#tracking").textContent),
    );
    await p.click("#next");
    assert.equal(await p.locator("video").evaluate((v) => v.currentTime), 0.05);
    await p.waitForFunction(() =>
      bones
        .getContext("2d")
        .getImageData(0, 0, bones.width, bones.height)
        .data.some((x) => x),
    );
    await p.click("#markReach");
    assert.match(await p.innerText(".reach"), /Reach marked at 0.05 s/);
    await p.uncheck("#overlay");
    await p.getByText("Skeleton hidden").waitFor();
    await p.check("#overlay");
    await p.click("#speed button:first-child");
    assert.equal(
      await p.locator("video").evaluate((v) => v.playbackRate),
      0.25,
    );
    await p.locator("#start").press("ArrowRight");
    assert.equal(await p.innerText("#from"), "0.01 s");
    if (process.env.SWING_FIXTURE) await p.getByText("Clear mark").click();
    await p.click("#analyze");
    await p.waitForSelector("#report img");
    assert.equal(requests.at(-1).auth, "Bearer phone");
    assert.equal(requests.at(-1).body.frames.length, 12);
    assert.equal(requests.at(-1).body.focus, "Shadow Training");
    if (process.env.SWING_FIXTURE) {
      assert.equal(
        await p.innerText("#report > p:first-of-type"),
        "There was an error with the AI review.",
      );
      assert.equal(await p.locator("#report .priority").count(), 0);
      await p.getByText("Compare with Viktor Axelsen").click();
      await p.getByText("Sync at reach").click();
      const clips = p.locator(".duel video");
      await p.waitForFunction(() =>
        Array.from(document.querySelectorAll(".duel video")).every(
          (v) => !v.seeking,
        ),
      );
      const overlays = p.locator(".duel canvas");
      assert.equal(await overlays.count(), 2);
      assert.ok(
        await overlays.evaluateAll((cs) =>
          cs.every((c) =>
            c
              .getContext("2d")
              .getImageData(0, 0, c.width, c.height)
              .data.some((n) => n > 0),
          ),
        ),
      );
      await p.getByText("Hide skeletons").click();
      assert.equal(await overlays.count(), 0);
      await p.getByText("Show skeletons").click();
      assert.equal(await overlays.count(), 2);
      assert.ok(
        await p.evaluate(
          () =>
            !localStorage.getItem("rally-reports").includes("comparisonTrack"),
        ),
      );
      const centers = await clips.evaluateAll((v) =>
        v.map((e) => e.currentTime),
      );
      assert.ok(Math.abs(centers[1] - 1.71) < 0.01);
      assert.ok(centers[0] > 0);
      await p.getByText("Play both").click();
      await p.waitForFunction(
        () => document.querySelectorAll(".duel video")[1].currentTime > 1.76,
      );
      await p.getByText("Pause both").click();
      assert.ok(await clips.evaluateAll((v) => v.every((e) => e.paused)));
      await p.getByText("Close comparison").click();
      const pose = requests.at(-1).body.pose;
      assert.ok(pose.names.includes("Maximum reach"));
      assert.ok(pose.metrics.length >= 2);
      assert.match(await p.innerText(".motion strong"), /100/);
      await p.getByRole("button", { name: /Maximum reach/ }).click();
      await p.getByRole("button", { name: /View in clip/ }).click();
    } else await p.click(".reviewGrid button");
    assert.ok(await p.locator("video").evaluate((v) => v.currentTime > 0.1));
    await p.uncheck("#shadow");
    await p.selectOption("#focus", "Serve");
    await p.selectOption("#hand", "Left");
    await p.click("#analyze");
    await p.waitForSelector("#report img");
    assert.equal(requests.at(-1).body.focus, "Serve");
    assert.equal(requests.at(-1).body.hand, "Left");
    await p.reload();
    await p.click("#history");
    assert.equal(await p.locator("#sessions article").count(), 2);
    await p.locator("#sessions article button").first().click();
    assert.equal(await p.innerText(".scorecard strong"), "80 / 100");
    const advice = await p.innerText("#report .priority");
    for (const line of ["Step", "Practice", "Test goal"])
      assert.ok(advice.includes(line));
    assert.equal((await p.innerText("#report")).split("Test goal").length, 2);
    await p.evaluate(() =>
      localStorage.setItem(
        "rally-reports",
        JSON.stringify([
          {
            title: "Legacy session",
            moments: [],
            summary: "Previous review",
            drill: "Practice",
          },
        ]),
      ),
    );
    await p.click("#history");
    await p.getByText("Legacy session").click();
    assert.equal(await p.innerText("#report h2:first-child"), "Legacy session");
    // Existing unscored shadow reports can use their saved evidence offline.
    const moments = [
      { phase: "Turn and swing", rating: 3, frame: 3, observation: "Turn" },
      { phase: "Overhead reach", rating: 4, frame: 7, observation: "Reach" },
    ];
    const old = JSON.stringify([
      {
        title: "Shadow Training · Earlier",
        score: null,
        breakdown: moments,
        moments,
      },
    ]);
    const calls = requests.length;
    await p.evaluate(
      (value) => localStorage.setItem("rally-reports", value),
      old,
    );
    await p.click("#history");
    await p.getByText(/Partial 70\/100/).click();
    assert.equal(await p.innerText(".scorecard strong"), "70 / 100");
    assert.match(await p.innerText(".scorecard"), /PARTIAL SCORE/);
    assert.equal(
      await p.evaluate(() => localStorage.getItem("rally-reports")),
      old,
    );
    assert.equal(requests.length, calls);
    assert.deepEqual(errors, []);
    console.log(
      "Passed upload, pairing, playback, overlay, reports, saved scores",
    );
  } finally {
    await b.close();
  }
})();
