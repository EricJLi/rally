const { chromium } = require(process.cwd() + "/node_modules/playwright-core"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await b.newPage();
    await p.route("**/*", (r) => {
      let path = new URL(r.request().url()).pathname;
      return r.fulfill(
        path === "/"
          ? {
              contentType: "text/html",
              body: '<video muted src="/v.mp4"></video>',
            }
          : {
              path:
                path === "/v.mp4"
                  ? "public/axelsen-overhead.mp4"
                  : "public" + path,
            },
      );
    });
    await p.goto("https://rally.test/");
    const rows = [];
    await p.exposeFunction("save", (row) => rows.push(row));
    await p.evaluate(async () => {
      const { FilesetResolver, PoseLandmarker } =
        await import("/pose/vision_bundle.mjs");
      const model = await PoseLandmarker.createFromOptions(
        await FilesetResolver.forVisionTasks("/pose/wasm"),
        { baseOptions: { modelAssetPath: "/pose/pose.task", delegate: "CPU" } },
      );
      let v = document.querySelector("video");
      v.src = URL.createObjectURL(await (await fetch("/v.mp4")).blob());
      await new Promise((res) => (v.onloadeddata = res));
      let c = document.createElement("canvas");
      c.width = 510;
      c.height = 540;
      let ctx = c.getContext("2d");
      for (let i = 0; i < 78; i++) {
        let t = ((i + 0.5) * 1.001) / 30;
        await new Promise((res) => {
          v.onseeked = res;
          v.currentTime = t;
        });
        ctx.drawImage(v, 0, 0, 510, 540);
        let pts = model.detect(c).landmarks[0] || [];
        await window.save({
          t,
          points: pts.map(({ x, y, visibility }, j) =>
            [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32].includes(
              j,
            ) &&
            visibility >= 0.55 &&
            x >= 0 &&
            x <= 1 &&
            y >= 0 &&
            y <= 1
              ? { x: +x.toFixed(4), y: +y.toFixed(4) }
              : null,
          ),
        });
      }
    });
    if (rows.length !== 78 || rows.some((r) => !r.points[12]))
      throw Error("Check reference frames");
    fs.writeFileSync("src/axelsen.json", JSON.stringify(rows) + "\n");
  } finally {
    await b.close();
  }
})();
