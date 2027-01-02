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
    MAP_LIMIT: 17,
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

function checkPlanets() {
  const files = json("files.json"),
    planets = json("assets/planet-facts.json");
  const model = vm.runInNewContext(read("orbits.js").toString() + "\nephemeris");
  assert.deepEqual(
    planets.map((p) => p.name),
    ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"],
  );
  const intervals = [
    [0.29, 0.48],
    [0.71, 0.74],
    [0.98, 1.02],
    [1.37, 1.68],
    [4.9, 5.5],
    [8.9, 10.2],
    [18, 20.3],
    [29.6, 30.6],
  ];
  for (const [i, p] of planets.entries()) {
    assert(
      files.includes(i === 2 ? "assets/surface.jpg" : "assets/planets/" + p.name.toLowerCase() + ".jpg"),
    );
    for (const field of [
      "name",
      "day",
      "diameter",
      "intro",
      "formation",
      "interior",
      "air",
      "weather",
      "water",
      "life",
      "moons",
      "rings",
      "missions",
      "temperature",
      "feature",
      "tilt",
      "gravity",
      "year",
      "kind",
      "au",
    ])
      assert(p[field] && typeof p[field] === "string", p.name + " " + field);
    assert(p.sources.length >= 2 && p.sources.every((u) => new URL(u).protocol === "https:"));
    for (let year = 2000; year <= 2050; year += 5) {
      const t = Date.UTC(year, 0, 1);
      const { solar, earth, speed, light, angle } = model.read(i, t),
        au = solar / 149597870.7;
      assert(au >= intervals[i][0] && au <= intervals[i][1]);
      assert(i === 2 ? earth === 0 : earth > 0);
      assert(Number.isFinite(angle) && speed > 4 && speed < 62 && light > 130);
    }
  }
  for (const name of ["rings.png", "venus-surface.jpg"])
    assert(files.includes("assets/planets/" + name));
  console.log("PASS all eight profiles, textures and JPL model checks");
}
function checkHandsFree() {
  let now = 1000,
    clicks = 0,
    step = 0,
    turn = 0,
    zoom = 0;
  const cursor = { style: { setProperty() {} }, hidden: true },
    node = {
      classList: { add() {}, remove() {} },
      getAttribute: () => "Details",
      click: () => clicks++,
      closest: (s) => (s.startsWith("button") ? node : null),
    };
  const ctx = {
    W: () => 1280,
    H: () => 720,
    clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
    interrupt() {},
    solar: {
      step: (d) => (step += d),
      turn: (x) => (turn += x),
      magnify: (z) => (zoom += z),
      zoom: () => zoom,
      view: () => "planet",
    },
    $: (key) => (key === "finger" ? cursor : { addEventListener() {} }),
    document: { body: { append() {} }, querySelector: () => null, elementFromPoint: () => node },
  };
  vm.runInNewContext(
    read("air-controls.js").toString() + "\n" + read("hands.js").toString() + "\nthis.air=airControls",
    ctx,
  );
  function pose(x, n) {
    const hand = Array.from({ length: 21 }, () => ({ x, y: 0.62 }));
    hand[0].y = 0.8;
    for (let i = 0; i < 4; i++) {
      hand[6 + 4 * i].y = 0.5;
      hand[8 + 4 * i].y = i < n ? 0.32 : 0.59;
    }
    return hand;
  }
  const sample = (...hands) => {
    now += 80;
    if (!ctx.air.input(hands, now)) ctx.motion(hands, now);
  };
  for (let k = 0; k < 16; k++) sample(pose(0.55, 1));
  assert.equal(clicks, 1);
  sample();
  assert(cursor.hidden);
  for (let k = 0; k < 12; k++) sample(pose(0.7 - k * 0.034, 2));
  assert.equal(step, 1);
  sample(pose(0.5, 0));
  for (let k = 0; k < 12; k++) sample(pose(0.3 + k * 0.034, 2));
  assert.equal(step, 0);
  sample();
  for (let k = 0; k < 15; k++) sample(pose(0.7 - k * 0.014, 4));
  assert(turn > 100);
  for (let k = 0; k < 15; k++) sample(pose(0.4 - k * 0.01, 4), pose(0.6 + k * 0.01, 4));
  const high = zoom;
  assert(high > 1);
  for (let k = 0; k < 15; k++) sample(pose(0.26 + k * 0.01, 4), pose(0.74 - k * 0.01, 4));
  assert(zoom < high - 0.8);
  assert.equal(clicks, 1);
  console.log("PASS planet rotation, two-hand zoom, dwell selection, V swipes and one-shot lockout");
}
checkPlanets();
checkHandsFree();

function checkZoom() {
  const src = read("atlas.js").toString().split("const atlas =")[0];
  const { style, limit, url } = vm.runInNewContext(
    src + "\n({style:baseMapStyle(),limit:MAP_LIMIT,url:imageURL(18,194970,112474)})",
  );
  assert.equal(style.sources.eo.maxzoom, 18);
  assert.equal(512 * 2 ** limit, style.sources.eo.tileSize * 2 ** style.sources.eo.maxzoom);
  assert.match(url, /tile\/18\/112474\/194970\?blankTile=false$/);
  assert(style.layers.find((l) => l.id === "street_base").paint["background-opacity"] < 0.5);
  assert.equal(style.layers.find((l) => l.id === "slope").type, "hillshade");
  console.log("PASS full-resolution zoom, hybrid streets and relief shading");
}
checkZoom();

function checkCoordinateSearch() {
  const source = read("app.js").toString();
  const slice = (start, end) => {
    const from = source.indexOf(start);
    const to = source.indexOf(end, from);
    assert(from >= 0 && to > from);
    return source.slice(from, to);
  };
  function node() {
    return { replaceChildren() {}, append() {}, setAttribute() {} };
  }
  const input = node();
  const searchFor = vm.runInNewContext(
    slice("const trips =", "const reduced =") +
    "let index, gazetteer = []; const state = {z: 15};" +
    slice("const norm =", "function loadMapData") +
    slice("function fixed(", "function project(") +
    slice("let matches =", '$("query").onfocus') +
    `(value) => {
        $("query").value = Array.isArray(value)
          ? fixed(value[0], "N", "S") + "  " + fixed(value[1], "E", "W")
          : value;
        search();
        return matches[0];
    }`,
    { $: id => id === "query" ? input : node(), document: {createElement: node},
      closeMenus() {}, icon() {} },
  );
  for (const lat of [22.5726, -33.87]) {
    for (const lon of [88.3639, -73.985]) {
      const result = searchFor([lat, lon]);
      assert.equal(result?.[0], "Coordinates");
      assert.equal(result[2], lon);
      assert.equal(result[3], lat);
    }
  }
  assert.equal(searchFor("−33.87, 151.2")[3], -33.87);
  assert.equal(searchFor("22.57, 88.36")[2], 88.36);
  assert.equal(searchFor("0 0")[3], 0);
  assert.equal(searchFor("84° S, 180° W")[2], -180);
  for (const value of ["85° S 10° E","1° N 181° W","10° E 20° N","-10° S 20° W"]) {
    assert.notEqual(searchFor(value)?.[0], "Coordinates");
  }
  assert.equal(searchFor("Calcutta")[0], "Kolkata");
  console.log("PASS map coordinate round trips, limits and place aliases");
}
checkCoordinateSearch();

function checkMapPanels() {
  const source = read("app.js").toString();
  const html = read("index.html").toString();
  const document = { activeElement: null };
  const elements = {};
  const $ = id => elements[id] ??= {
    classList: { add() {}, remove() {} },
    setAttribute(key, value) { this[key] = value; },
    removeAttribute(key) { delete this[key]; },
    focus() { document.activeElement = this; },
    contains(target) { return target === $(id + "-close"); },
    querySelector() { return $(id + "-close"); },
  };
  const { popup, closeMenus } = vm.runInNewContext(
    source.slice(source.indexOf("function closeMenus()"), source.indexOf("function setSpin(")) +
      "({ popup, closeMenus })",
    { $, document },
  );
  closeMenus();
  for (const id of ["layers", "explore"]) {
    const trigger = $(id + "Btn");
    assert(html.includes(`id="${id}Btn" aria-controls="${id}" aria-expanded="false"`));
    trigger.focus();
    popup(id, true);
    assert.equal(trigger["aria-expanded"], "true");
    assert.equal(document.activeElement, $(id + "-close"));
    closeMenus();
    assert($(id).hidden);
    assert.equal(trigger["aria-expanded"], "false");
    assert.equal(document.activeElement, trigger);
    popup(id, false);
    $("query").focus();
    closeMenus();
    assert.equal(document.activeElement, $("query"));
  }
  console.log("PASS keyboard focus and expanded state for map panels");
}
checkMapPanels();

function checkSearchDismissal() {
  const source = read("app.js").toString();
  const handlers = {};
  const input = { value: "Tokyo", blur() { assert.fail("Search lost focus"); } };
  const results = { hidden: false };
  const elements = {
    query: input, results, clear: {},
    searchBox: { contains: target => target === input || target === elements.clear },
  };
  const document = {
    body: { dataset: { view: "map" } },
    addEventListener(type, fn) { handlers[type] = fn; },
    querySelector() { return null; },
  };
  const start = source.indexOf('$("query").onkeydown');
  const end = source.indexOf("for (let a of trips)", start);
  assert(start >= 0 && end > start);
  vm.runInNewContext(source.slice(start, end), {
    $: id => elements[id], document, matches: [{}],
    closeMenus() { results.hidden = true; },
  });
  const escape = {
    key: "Escape", target: input,
    preventDefault() { this.defaultPrevented = true; },
  };
  for (const key of ["ArrowDown", "ArrowUp", "Escape"]) {
    const composing = { ...escape, key, isComposing: true };
    input.onkeydown(composing);
    handlers.keydown(composing);
    assert(!composing.defaultPrevented && !results.hidden);
  }
  input.onkeydown(escape);
  handlers.keydown(escape);
  assert(escape.defaultPrevented && results.hidden);
  assert.equal(input.value, "Tokyo");
  results.hidden = false;
  handlers.focusin({ target: elements.clear });
  assert(!results.hidden);
  handlers.focusin({ target: {} });
  assert(results.hidden);
  console.log("PASS search dismissal, keyboard focus and input composition");
}
checkSearchDismissal();
