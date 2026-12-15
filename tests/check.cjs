// Run with node tests/check.cjs. Only the bundled files and Node are needed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { zipSync, unzipSync } = require("../vendor/fflate.js");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file));
const json = (file) => JSON.parse(read(file));

function checkArchive() {
  const files = json("files.json");
  assert.equal(files.length, new Set(files).size);
  for (const required of [
    "index.html",
    "app.js",
    "hands.js",
    "tracker.js",
    "files.json",
    "LICENSE",
    "README.md",
    "GUIDE-HI.md",
  ]) {
    assert(files.includes(required), required);
  }
  for (const dir of ["detector", "landmark"]) {
    const model = json("vendor/" + dir + "/model.json");
    for (const group of model.weightsManifest) {
      for (const shard of group.paths) {
        const file = "vendor/" + dir + "/" + shard;
        assert(files.includes(file) && read(file).length > 0, file);
      }
    }
  }
  for (const file of files) {
    assert(!file.includes("..") && !path.isAbsolute(file));
    if (file.endsWith(".wasm")) assert(WebAssembly.validate(read(file)), file);
    if (file.endsWith(".js")) new vm.Script(read(file).toString(), { filename: file });
  }
  assert(json("assets/places.json").length > 34000);
  const src = Object.fromEntries(files.map((f) => ["Orbit/" + f, read(f)]));
  const restored = unzipSync(zipSync(src, { level: 0 }));
  for (const [key, value] of Object.entries(src)) assert(value.equals(restored[key]), key);
  console.log("PASS source ZIP, models, scripts, search data and WASM");
}

function checkMotion() {
  const ctx = {
    pan: (x) => (ctx.drift += x),
    zoom: (dz) => (ctx.state.z += dz),
    interrupt() {},
    W: () => 1024,
    H: () => 800,
    clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
    homeZ: () => 1,
    state: { z: 5 },
    drift: 0,
    $: () => ({ addEventListener() {} }),
  };
  vm.runInNewContext(read("hands.js").toString(), ctx);
  function points(x, open = true) {
    const result = Array.from({ length: 21 }, () => ({ x, y: 0.68 }));
    for (const tip of [8, 12, 16, 20]) {
      result[tip - 2].y = 0.46;
      result[tip].y = open ? 0.31 : 0.6;
    }
    return result;
  }
  let t = 50;
  const sample = (...hands) => ctx.motion(hands, (t += 65));
  assert(ctx.palm(points(0.5)).open);
  assert(!ctx.palm(points(0.5, false)).open);
  for (let i = 0; i < 16; i++) sample(points(0.6 - 0.013 * i));
  assert(ctx.drift > 80);
  const prev = ctx.drift;
  for (let i = 0; i < 10; i++) sample(points(0.68, false));
  assert.equal(ctx.drift, prev);
  for (let i = 0; i < 20; i++) sample(points(0.4 - 0.009 * i), points(0.6 + 0.009 * i));
  const high = ctx.state.z;
  assert(high > 8);
  for (let i = 0; i < 25; i++) sample(points(0.23 + 0.01 * i), points(0.77 - 0.01 * i));
  assert(ctx.state.z < high - 3);
  const paused = ctx.state.z;
  sample();
  sample(points(0.2), points(0.8));
  assert.equal(ctx.state.z, paused);
  console.log("PASS palm drag, fist pause, spread, bring together and tracking recovery");
}

async function checkCamera() {
  // A video sized with CSS can have zero width and height attributes even while playing.
  const frame = { width: 0, height: 0, videoWidth: 1280, videoHeight: 960 };
  let resets = 0,
    disposed = 0,
    estimates = 0;
  const canvas = {
    getContext: () => ({
      drawImage(video, x, y, w, h) {
        assert.equal(video, frame);
        assert.deepEqual([x, y, w, h], [0, 0, 640, 480]);
      },
    }),
  };
  const ctx = {
    URL,
    document: { baseURI: "https://example.org/Orbit/", createElement: () => canvas },
    tf: {
      wasm: {
        setWasmPaths(url) {
          assert.equal(url, "https://example.org/Orbit/vendor/");
        },
      },
      setBackend: async () => true,
      ready: async () => {},
    },
    handPoseDetection: {
      SupportedModels: { MediaPipeHands: "hands" },
      async createDetector(name, opts) {
        assert.equal(opts.maxHands, 2);
        assert.equal(opts.detectorModelUrl, "https://example.org/Orbit/vendor/detector/model.json");
        assert.equal(opts.landmarkModelUrl, "https://example.org/Orbit/vendor/landmark/model.json");
        return {
          reset() {
            resets++;
          },
          dispose() {
            disposed++;
          },
          async estimateHands(source) {
            estimates++;
            assert.equal(source, canvas);
            assert.deepEqual([source.width, source.height], [640, 480]);
            return [
              { keypoints: Array.from({ length: 21 }, () => ({ x: 320, y: 120 })) },
              { keypoints: [] },
            ];
          },
        };
      },
    },
  };
  ctx.window = ctx;
  vm.runInNewContext(read("tracker.js").toString(), ctx);
  const tracker = await ctx.makeTracker();
  const empty = await tracker.detectForVideo({ videoWidth: 0, videoHeight: 0 });
  assert.equal(empty.landmarks.length, 0);
  for (let i = 0; i < 2; i++) {
    const result = await tracker.detectForVideo(frame);
    assert.equal(result.landmarks.length, 1);
    const p = result.landmarks[0][0];
    assert.deepEqual([p.x, p.y], [0.5, 0.25]);
  }
  tracker.close();
  tracker.close();
  await tracker.detectForVideo(frame);
  assert.deepEqual([estimates, resets, disposed], [2, 1, 1]);
  console.log("PASS webcam frame sizing, stable canvas reuse, landmark scaling and stop");
}

checkArchive();
checkMotion();
checkCamera().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
