const trips = [
  ["Kolkata", "West Bengal, India", 88.3497, 22.5725, 14.4, "kolkata", false],
  ["Mount Everest", "Himalayas", 86.925, 27.9881, 11.75, "everest", true],
  ["Maldives", "Indian Ocean", 73.496, 4.166, 11.2, "maldives", false],
  ["New York", "Manhattan, USA", -73.985, 40.74845, 16.1, "manhattan", true],
  ["Grand Canyon", "Arizona, USA", -112.112, 36.1, 11.5, "canyon", true],
  ["Venice", "Italy", 12.337, 45.435, 14.8, "venice", false],
];
const popular = [
  ["Dhawadanga", "India", 87.7461, 24.7319, 16.65],
  ["Cambodia", "Southeast Asia", 106.35, 13.05, 6.8],
  ["India", "South Asia", 79.5, 22.2, 4.14],
  ["Gaya", "Bihar, India", 85.00385, 24.79686, 13.8],
  ["Salt Lake Sector V", "Kolkata, India", 88.433, 22.5717, 15.4],
  ["West Bengal", "India", 87.75, 23.04, 6.5],
  ["Bihar", "India", 85.31, 25.84, 7],
  ["Delhi", "India", 77.209, 28.614, 12.4],
  ["Taj Mahal", "Agra, India", 78.0421, 27.1751, 16.2],
  ["Darjeeling", "West Bengal, India", 88.2636, 27.041, 13.5],
  ["Himalayas", "Mountain range", 84.6, 28.5, 7.3],
  ["Mount Fuji", "Japan", 138.7274, 35.3606, 11.45],
  ["Kangchenjunga", "Himalayas", 88.1475, 27.7025, 11.3],
  ["Mount Kilimanjaro", "Tanzania", 37.3556, -3.0674, 11.2],
  ["Indian Ocean", "Ocean", 78, -16, 4.1],
  ["Atlantic Ocean", "Ocean", -34, 7, 4],
  ["Pacific Ocean", "Ocean", -155, -4, 4],
  ["Arctic Ocean", "Ocean", 12, 80, 4],
  ["Southern Ocean", "Ocean", 40, -62, 4],
  ["Bay of Bengal", "Indian Ocean", 88, 15, 5.7],
  ["Arabian Sea", "Indian Ocean", 65, 15, 5.7],
  ["Mediterranean Sea", "Sea", 18, 36, 5],
  ["Red Sea", "Sea", 38, 20, 5.7],
  ["South China Sea", "Sea", 114, 13, 5.2],
  ["Mumbai", "Maharashtra, India", 72.84, 18.95, 13],
  ["Paris", "France", 2.352, 48.857, 13],
  ["Tokyo", "Japan", 139.7, 35.679, 13],
  ["London", "United Kingdom", -0.122, 51.51, 13],
];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let gazetteer = [],
  index = [],
  chosen = null,
  noticeTimer,
  frame = 0,
  spin = false,
  pointers = new Map(),
  raf,
  stillTimer,
  prevZ = homeZ(),
  creditKey = "",
  moveTimer;
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function buildIndex() {
  index = [...trips, ...popular, ...gazetteer].map((p) => [p, norm(p[0]), norm(p[1])]);
}
buildIndex();
function loadMapData() {
  fetch("assets/places.json")
    .then((r) => r.json())
    .then((a) => {
      gazetteer = a;
      buildIndex();
      if (!$("results").hidden) search();
    })
    .catch(() => notify("Some place names could not load. Try coordinates."));
  loadBorders();
}
function notify(msg, time = 3100) {
  clearTimeout(noticeTimer);
  $("notice").textContent = msg;
  $("notice").hidden = false;
  noticeTimer = setTimeout(() => ($("notice").hidden = true), time);
}
function closeMenus() {
  $("query").setAttribute("aria-expanded", "false");
  $("query").removeAttribute("aria-activedescendant");
  $("results").hidden = true;
  for (const id of ["layers", "explore"]) {
    const panel = $(id);
    const trigger = $(id + "Btn");
    const restore = panel.contains(document.activeElement);
    panel.hidden = true;
    trigger.classList.remove("current");
    trigger.setAttribute("aria-expanded", "false");
    if (restore) trigger.focus({ preventScroll: true });
  }
}
function popup(name, keyboard) {
  const closed = $(name).hidden;
  closeMenus();
  if (closed) {
    $(name).hidden = false;
    $(name + "Btn").classList.add("current");
    $(name + "Btn").setAttribute("aria-expanded", "true");
    if (keyboard) $(name).querySelector("[data-close]").focus({ preventScroll: true });
  }
}
function setSpin(v) {
  if (spin === v) return;
  spin = v;
  $("spinBtn").setAttribute("aria-pressed", v);
  $("spinBtn").querySelector("i").innerHTML = icon(spin ? "pause" : "spin");
  $("spinBtn").querySelector("span").textContent = spin ? "Pause" : "Spin";
  if (!spin) cancelAnimationFrame(raf);
  else {
    let t = performance.now();
    function step(now) {
      if (!spin) return;
      state.x = wrap(state.x + Math.max(0, Math.min(now - t, 80)) * 0.004);
      t = now;
      updateView(true);
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }
}
function interrupt() {
  cancelAnimationFrame(frame);
  setSpin(false);
}
function fixed(v, pos, neg) {
  return Math.abs(v).toFixed(state.z > 10 ? 4 : 2) + "° " + (v >= 0 ? pos : neg);
}
function project(x, y) {
  const pt = atlas.project(x, y);
  if (pt) return pt;
  return [W() / 2 + (wrap(x - state.x) * world()) / 360, H() / 2 + (my(state.y) - my(y)) * radius()];
}
let boundaryData = null;
function loadBorders() {
  fetch("assets/borders.json")
    .then((r) => r.json())
    .then((b) => {
      boundaryData = b;
    })
    .catch(() => {});
}
function boundaries(ctx, w, h) {
  if (!boundaryData || !atlas.needsLabels() || atlas.street() || state.z < 3.45 || state.z >= 9.7)
    return;
  const x0 = state.x,
    y0 = my(state.y),
    r = radius();
  const left = x0 - (w * 0.5) / r / D,
    right = x0 + (w * 0.5) / r / D,
    bottom = inv(y0 - (h * 0.5) / r),
    top = inv(y0 + (h * 0.5) / r);
  ctx.save();
  for (let k = 0; k < 2; k++) {
    if (k && state.z < 4.5) continue;
    ctx.beginPath();
    ctx.setLineDash(k ? [3, 3] : [7, 2]);
    ctx.lineWidth = k ? 0.95 : 1.35;
    ctx.strokeStyle = k ? "rgba(255,232,194,.78)" : "rgba(255,244,205,.92)";
    for (let [x1, y1, x2, y2, pts] of boundaryData[k]) {
      if (y1 > top || y2 < bottom || (x1 > right && x1 - 360 > right) || (x2 < left && x2 + 360 < left))
        continue;
      const mid = wrap((x1 + x2) / 2 - x0) + x0,
        dx = mid - (x1 + x2) / 2;
      if (x1 + dx > right || x2 + dx < left) continue;
      for (let i = 0; i < pts.length; i += 2) {
        const x = w * 0.5 + (pts[i] - x0 + dx) * r * D,
          y = h * 0.5 + (y0 - my(pts[i + 1])) * r;
        if (i === 0 || Math.abs(pts[i] - pts[i - 2]) > 180) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}
function drawNames() {
  const c = $("names"),
    w = W(),
    h = H(),
    z = state.z,
    ctx = c.getContext("2d"),
    d = Math.min(devicePixelRatio, 2);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
    ctx.scale(d, d);
  }
  ctx.clearRect(0, 0, w, h);
  const collision = [];
  function name(text, x, y, type) {
    if (
      x < 6 ||
      x > w - 6 ||
      y < 12 ||
      y > h - 12 ||
      (z < 3.55 && Math.hypot(x - w / 2, y - h / 2) > radius() * 0.92)
    )
      return;
    ctx.font =
      (type === 3 ? "italic 600 14px" : type === 0 ? "800 15px" : "650 13px") + " Manrope, sans-serif";
    ctx.textAlign = "center";
    const size = ctx.measureText(text).width / 2;
    if (collision.some(([a, b, r]) => Math.abs(x - a) < size + r + 14 && Math.abs(y - b) < 25)) return;
    collision.push([x, y, size]);
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = "#051020a1";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = type === 3 ? "#c0edff" : "#ffffff";
    ctx.fillText(text, x, y);
  }
  if (
    chosen &&
    z >= 4 &&
    z > chosen[4] - 1.5 &&
    !(state.pitch && atlas.flat() && Math.abs(state.x - chosen[2]) > 0.0001)
  ) {
    const [x, y] = project(chosen[2], chosen[3]);
    if (x > 0 && x < w && y > 0 && y < h) {
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fillStyle = "#65dcff4a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = "#00adeb";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
  }
  if (!state.labels || z < 3.04 || z > 13.5 || (atlas.flat() && state.terrain && state.pitch > 1))
    return;
  ctx.globalAlpha = smooth(3.04, 3.72, z);
  boundaries(ctx, w, h);
  if (z < 6.6 && !state.streets && atlas.needsLabels())
    for (const a of popular.filter((a) => /Ocean|Sea/.test(a[1]) || a[0] === "Bay of Bengal"))
      name(a[0], ...project(a[2], a[3]), 3);
  if ((atlas.needsLabels() || z < 3.6) && !(atlas.flat() && atlas.street())) {
    const deg = (w * 0.55) / radius() / D;
    for (const a of gazetteer) {
      const type = a[5],
        rank = a[6];
      if (
        (type === 0 && (z > 7.2 || rank > z * 1.25)) ||
        (type === 1 && (z < 5.5 || z > 10 || rank > z + 1)) ||
        (type === 2 && rank < 10000000 / 2 ** (z - 3.8))
      )
        continue;
      if (Math.abs(wrap(a[2] - state.x)) > deg || Math.abs(a[3] - state.y) > deg * 2) continue;
      name(type === 0 ? a[0].toUpperCase() : a[0], ...project(a[2], a[3]), type);
    }
  }
  ctx.globalAlpha = 1;
}
function updateView(moving = false) {
  if (document.body.dataset.view !== "map") return;
  state.z = clamp(state.z, homeZ(), MAP_LIMIT);
  state.y = clamp(state.y, -84, 84);
  state.x = wrap(state.x);
  if (state.z < 6.6) {
    state.pitch = 0;
    state.bearing = 0;
  }
  atlas.paint(moving);
  drawNames();
  const z = state.z,
    gone =
      chosen &&
      (z < chosen[4] - 1.7 ||
        (Math.abs(wrap(chosen[2] - state.x)) * world()) / 360 > W() * 0.6 ||
        Math.abs(my(chosen[3]) - my(state.y)) * radius() > H() * 0.6);
  const target = chosen && !gone && z > 3.2 ? chosen : null;
  $("place").textContent = target
    ? target[0]
    : z < 3.4
      ? "Earth"
      : state.terrain && state.pitch > 0
        ? "Terrain"
        : atlas.street()
          ? "Street map"
          : "Satellite";
  $("kind").textContent = target
    ? target[1].length < 26
      ? target[1].toUpperCase()
      : "SELECTED PLACE"
    : z < 3.4
      ? "PLANET"
      : "EARTH";
  $("coords").textContent = fixed(state.y, "N", "S") + "  " + fixed(state.x, "E", "W");
  $("north").querySelector("svg").style.transform = "rotate(" + -state.bearing + "deg)";
  $("minus").disabled = z <= homeZ() + 0.001;
  $("plus").disabled = z >= MAP_LIMIT - 0.001;
  $("tilt").setAttribute("aria-pressed", state.terrain);
  $("terrain").checked = state.terrain;
  $("streets").setAttribute("aria-pressed", atlas.street());
  $("satellite").setAttribute("aria-pressed", !atlas.street());
  const key =
    z < 3.2
      ? ""
      : (atlas.street() ? "road" : "sat") + (state.terrain ? "3d" : "") + (atlas.flat() ? "2d" : "");
  if (key !== creditKey) {
    creditKey = key;
    $("mapCredit").innerHTML = key
      ? '<a href="https://www.esri.com/" target="_blank" rel="noopener">Powered by Esri</a> · <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener">Vantor, Earthstar Geographics, GIS User Community</a> · ' +
        (!atlas.flat()
          ? '<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · '
          : "") +
        '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' +
        (state.terrain
          ? ' · <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">© Mapterhorn</a>'
          : "")
      : "";
  }
  if (moving) {
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => updateView(), 240);
  }
}
function fly(dest, duration = 1250, done) {
  interrupt();
  let a = { ...state },
    b = { ...state, ...dest };
  b.z = clamp(b.z, homeZ(), MAP_LIMIT);
  const t0 = performance.now(),
    far = Math.hypot(wrap(b.x - a.x), b.y - a.y);
  const lift = far > 1 && Math.min(a.z, b.z) > 5.5 && duration > 800;
  const base = clamp(Math.log2(300 / far), 2, Math.min(a.z, b.z)),
    exit = b.z < a.z - 2;
  if (b.z >= 3) atlas.start();
  function move(t) {
    let k = reduced ? 1 : clamp((t - t0) / duration, 0, 1),
      v = smooth(0, 1, k),
      p = lift ? smooth(0.23, 0.68, k) : exit ? smooth(0.3, 1, k) : smooth(0, 0.57, k);
    state.x = a.x + wrap(b.x - a.x) * p;
    state.y = a.y + (b.y - a.y) * p;
    state.z = lift
      ? k < 0.45
        ? a.z + (base - a.z) * smooth(0, 0.45, k)
        : base + (b.z - base) * smooth(0.45, 1, k)
      : a.z + (b.z - a.z) * v;
    state.bearing = a.bearing + wrap(b.bearing - a.bearing) * v;
    state.pitch = a.pitch + (b.pitch - a.pitch) * smooth(0.49, 1, k);
    updateView(k < 1);
    if (k < 1) frame = requestAnimationFrame(move);
    else done?.();
  }
  frame = requestAnimationFrame(move);
}
function choose(a) {
  chosen = a;
  closeMenus();
  $("query").value = "";
  $("query").blur();
  $("clear").hidden = true;
  const tilted =
    (a[6] === true && !(a[5] === "manhattan" && globe.software())) ||
    /everest|himalayas|kilimanjaro|fuji|kangchenjunga/i.test(a[0]);
  state.terrain = tilted;

  if (tilted || a[5] === "maldives") state.streets = false;
  fly(
    { x: a[2], y: a[3], z: a[4], pitch: tilted ? 57 : 0, bearing: tilted ? -23 : 0 },
    state.z < 3 ? 2300 : 1630,
  );
}
function home(done) {
  chosen = null;
  closeMenus();
  setLayer(false, false);
  state.terrain = false;
  fly({ x: 76, y: 18, z: homeZ(), pitch: 0, bearing: 0 }, 1400, done);
}
function setLayer(on, move = true) {
  state.streets = on;

  if (atlas.software() && on) {
    state.terrain = false;
    state.pitch = state.bearing = 0;
  }
  $("streets").setAttribute("aria-pressed", on);
  $("satellite").setAttribute("aria-pressed", !on);
  if (move) {
    closeMenus();
    if (state.z < 4) fly({ z: 4.85 }, 850);
    else updateView();
  }
}
function tilt(on) {
  closeMenus();
  if (on && atlas.software()) state.streets = false;
  state.terrain = on;
  if (on && state.z < 3.5) {
    choose(trips[1]);
    return;
  }
  fly({ pitch: on ? 57 : 0, bearing: on ? -18 : 0, z: on ? Math.max(9.4, state.z) : state.z }, 780);
}
function screenPoint(x, y) {
  if (state.z < 3.5) return globePoint(x, y);
  return (
    atlas.point(x, y) || [
      wrap(state.x + (x - W() / 2) / radius() / D),
      inv(my(state.y) + (H() / 2 - y) / radius()),
    ]
  );
}
function zoom(d, x = W() / 2, y = H() / 2, animated = false) {
  interrupt();
  let z = clamp(state.z + d, homeZ(), MAP_LIMIT),
    p = screenPoint(x, y),
    dest = { z };
  if (p && state.z > homeZ() - 0.1) {
    const f = 1 - 2 ** (state.z - z);
    dest.x = state.x + wrap(p[0] - state.x) * f;
    dest.y = inv(my(state.y) + (my(p[1]) - my(state.y)) * f);
  }
  if (animated) fly(dest, 300);
  else {
    Object.assign(state, dest);
    updateView(true);
  }
}
function pan(dx, dy) {
  const a = atlas.point(W() / 2, H() / 2),
    b = state.z > 4 ? atlas.point(W() / 2 - dx, H() / 2 - dy) : null;
  if (a && b) {
    state.x += wrap(b[0] - a[0]);
    state.y += b[1] - a[1];
  } else {
    if (state.pitch && atlas.flat()) {
      let b = state.bearing * D,
        cs = Math.cos(b),
        sn = Math.sin(b);
      dy /= Math.cos(state.pitch * D);
      [dx, dy] = [dx * cs - dy * sn, dx * sn + dy * cs];
    }
    state.x -= dx / radius() / D;
    state.y = state.z < 3 ? state.y + dy / radius() / D : inv(my(state.y) + dy / radius());
  }
  updateView(true);
}
let tapTime = 0,
  tapPoint = [],
  startPoint,
  dragged,
  turning;
const touch = $("touch");
touch.onpointerdown = (e) => {
  interrupt();
  closeMenus();
  $("query").blur();
  touch.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  startPoint = [e.clientX, e.clientY];
  dragged = pointers.size > 1;
  turning = e.button === 2 || e.shiftKey;
};
const gap = () => {
  const [[x, y], [u, v]] = [...pointers.values()];
  return Math.max(12, Math.hypot(x - u, y - v));
};
touch.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return;
  const [x, y] = pointers.get(e.pointerId),
    dx = e.clientX - x,
    dy = e.clientY - y;
  if (Math.hypot(e.clientX - startPoint[0], e.clientY - startPoint[1]) > 4) dragged = true;
  const before = pointers.size === 2 ? gap() : 0;
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (before) {
    zoom(Math.log2(gap() / before));
    return;
  }
  if (turning && state.z > 6.6) {
    state.terrain = true;
    state.bearing = wrap(state.bearing + dx * 0.45);
    state.pitch = clamp(state.pitch - dy * 0.42, 0, 67);
    updateView(true);
  } else if (dragged) pan(dx, dy);
};
touch.onpointerup = (e) => {
  pointers.delete(e.pointerId);
  if (!dragged && !turning) {
    let t = performance.now();
    if (t - tapTime < 375 && Math.hypot(e.clientX - tapPoint[0], e.clientY - tapPoint[1]) < 26) {
      let a = screenPoint(e.clientX, e.clientY);
      if (a) fly({ x: a[0], y: a[1], z: state.z + 1.7 }, 550);
      tapTime = 0;
    } else {
      tapTime = t;
      tapPoint = [e.clientX, e.clientY];
    }
  }
};
touch.onlostpointercapture = touch.onpointercancel = (e) => pointers.delete(e.pointerId);
touch.oncontextmenu = (e) => e.preventDefault();
touch.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    closeMenus();
    zoom(
      -clamp(e.deltaY * (e.deltaMode ? 0.06 : e.ctrlKey ? 0.015 : 0.0047), -0.87, 0.87),
      e.clientX,
      e.clientY,
    );
  },
  { passive: false },
);
let matches = [],
  pos = -1;
function parseCoordinates(query) {
  // Accept both signed decimal pairs and the rounded readout from fixed().
  const display = /^(\d+(?:\.\d+)?)°\s*([ns])(?:\s*,\s*|\s+)(\d+(?:\.\d+)?)°\s*([ew])$/i.exec(query);
  let lat, lon;
  if (display) {
    lat = Number(display[1]) * (display[2].toLowerCase() === "s" ? -1 : 1);
    lon = Number(display[3]) * (display[4].toLowerCase() === "w" ? -1 : 1);
  } else {
    const parts = query.replace(/−/g, "-").split(/[\s,]+/);
    if (parts.length !== 2 || !parts.every(part => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(part))) return null;
    [lat, lon] = parts.map(Number);
  }
  if (Math.abs(lat) > 84 || Math.abs(lon) > 180) return null;
  return ["Coordinates", query, lon, lat, 15];
}
function search() {
  closeMenus();
  const input = $("query"),
    q = norm(input.value),
    parts = q.split(/[ ,]+/).filter(Boolean);
  const aliases = {
    usa: "united states of america",
    uk: "united kingdom",
    uae: "united arab emirates",
    bangalore: "bengaluru",
    calcutta: "kolkata",
    bombay: "mumbai",
  };
  $("clear").hidden = !q;
  const box = $("results");
  box.replaceChildren();
  box.hidden = false;
  input.setAttribute("aria-expanded", "true");
  pos = -1;
  let title = document.createElement("p");
  title.textContent = q ? "Search results" : "Popular destinations";
  title.setAttribute("role", "presentation");
  box.append(title);
  const coordinates = parseCoordinates(q);
  if (!parts.length) matches = [trips[0], trips[1], popular[0], popular[1], trips[2], trips[3]];
  else if (coordinates) matches = [coordinates];
  else {
    let hits = [],
      seen = new Set();
    for (let [a, n, c] of index) {
      const term = Object.hasOwn(aliases, q) ? aliases[q] : q;
      const codeMatch = a[7]?.toLowerCase() === q;
      if (n !== term && !codeMatch) {
        const inName = (word) => n.includes(word) || (Object.hasOwn(aliases, word) && n.includes(aliases[word]));
        const inRegion = (word) => c.includes(word) || (Object.hasOwn(aliases, word) && c.includes(aliases[word]));
        if (!parts.some(inName) || !parts.every(word => inName(word) || inRegion(word))) continue;
      }
      let score =
        n === term
          ? 0
          : n === q
            ? 1
            : codeMatch
              ? 2
              : n.startsWith(q)
                ? 3
                : n.startsWith(parts[0])
                  ? 4
                  : 6;
      const k = n + ":" + Math.round(a[2] * 4) + ":" + Math.round(a[3] * 4);
      if (seen.has(k)) continue;
      seen.add(k);
      hits.push([score, a]);
    }
    matches = hits
      .sort((a, b) => a[0] - b[0])
      .slice(0, 7)
      .map((h) => h[1]);
  }
  if (!matches.length)
    title.textContent = "Try a city, region, country or coordinates like 22.57, 88.36.";
  for (const [i, a] of matches.entries()) {
    let b = document.createElement("button"),
      s = document.createElement("span"),
      l = document.createElement("small");
    b.id = "destination-" + i;
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", "false");
    b.tabIndex = -1;
    b.innerHTML = icon("pin");
    s.textContent = a[0];
    l.textContent = a[1];
    s.append(l);
    b.append(s);
    b.onclick = () => choose(a);
    box.append(b);
  }
}
$("query").onfocus = () => {
  interrupt();
  search();
};
$("query").oninput = search;
$("query").onclick = search;
$("finder").onsubmit = (e) => {
  e.preventDefault();
  if (matches.length) choose(matches[Math.max(0, pos)]);
};
$("query").onkeydown = (e) => {
  if (e.isComposing || e.defaultPrevented) return;
  if (e.key === "Escape" && !$("results").hidden) {
    // Dismiss the suggestions before the native search field clears the text.
    e.preventDefault();
    closeMenus();
    return;
  }
  if (["ArrowDown", "ArrowUp"].includes(e.key) && matches.length) {
    e.preventDefault();
    if ($("results").hidden) search();
    if (!matches.length) return;
    const step = e.key === "ArrowDown" ? 1 : -1;
    pos = pos < 0 ? (step === 1 ? 0 : matches.length - 1) : (pos + step + matches.length) % matches.length;
    [...$("results").querySelectorAll("button")].forEach((b, i) => {
      b.classList.toggle("sel", i === pos);
      b.setAttribute("aria-selected", String(i === pos));
      if (i === pos) e.target.setAttribute("aria-activedescendant", b.id);
      if (i === pos) b.scrollIntoView({ block: "nearest" });
    });
  }
};
$("clear").onclick = () => {
  $("query").value = "";
  $("query").focus();
  search();
};
document.addEventListener("focusin", (e) => {
  if (!$("results").hidden && !$("searchBox").contains(e.target)) closeMenus();
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#searchBox,.popup,#dock")) closeMenus();
});
document.addEventListener("keydown", (e) => {
  if (document.body.dataset.view !== "map" || e.defaultPrevented || e.isComposing) return;
  if (document.querySelector("dialog[open]")) return;
  if (e.key === "Escape") {
    closeMenus();
    $("query").blur();
    return;
  }
  if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "/") {
    e.preventDefault();
    $("query").focus();
    return;
  }
  const key = {
    Home: () => home(),
    "+": () => zoom(1),
    "-": () => zoom(-1),
    "=": () => zoom(1),
    ArrowLeft: () => pan(80, 0),
    ArrowRight: () => pan(-80, 0),
    ArrowUp: () => pan(0, 80),
    ArrowDown: () => pan(0, -80),
  };
  if (key[e.key]) {
    e.preventDefault();
    interrupt();
    key[e.key]();
  }
});
for (let a of trips) {
  const el = document.createElement("button");
  el.innerHTML =
    '<img alt="" src="assets/' + a[5] + '.jpg"><b>' + a[0] + "</b><small>" + a[1] + "</small>";
  el.onclick = () => choose(a);
  $("trips").append(el);
}
for (const id of ["explore", "layers"]) $(id + "Btn").onclick = (event) => popup(id, event.detail === 0);
for (const el of document.querySelectorAll("[data-close]"))
  el.onclick = () => {
    closeMenus();
    el.closest("dialog")?.close();
  };
for (const dialog of document.querySelectorAll("dialog"))
  dialog.onclick = (e) => {
    if (
      (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) ||
      (e.target === dialog && e.clientX > dialog.getBoundingClientRect().right)
    )
      dialog.close();
  };
$("helpBtn").onclick = () => {
  $("sources").open = false;
  $("help").showModal();
  $("help").scrollTop = 0;
};
$("about").onclick = () => {
  $("sources").open = true;
  $("help").showModal();
  $("sources").scrollIntoView();
};
$("plus").onclick = () => zoom(1, W() / 2, H() / 2, true);
$("minus").onclick = () => zoom(-1, W() / 2, H() / 2, true);
$("home").onclick = $("brand").onclick = () => home();
$("north").onclick = () => {
  if (state.pitch || state.bearing) tilt(false);
  else notify("North is up");
};
$("tilt").onclick = () => tilt(!state.terrain);
$("terrain").onchange = (e) => tilt(e.target.checked);
$("satellite").onclick = () => setLayer(false);
$("streets").onclick = () => setLayer(true);
for (const id of ["labels", "clouds"])
  $(id).onchange = (e) => {
    state[id] = e.target.checked;
    updateView();
  };
$("spinBtn").onclick = () => {
  closeMenus();
  if (spin) {
    setSpin(false);
    updateView();
  } else if (state.z > 3) home(() => setSpin(true));
  else {
    interrupt();
    setSpin(true);
  }
};
$("fsBtn").onclick = async () => {
  closeMenus();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notify("Open Orbit in a separate browser tab for full screen.");
  }
};
document.onfullscreenchange = () => {
  $("fullSpace").innerHTML = $("fsBtn").innerHTML =
    "<i>" + icon(document.fullscreenElement ? "shrink" : "expand") + "</i>";
};
window.addEventListener("resize", () => {
  if (Math.abs(state.z - prevZ) < 0.1) state.z = homeZ();
  prevZ = homeZ();
  if (document.body.dataset.view === "map") atlas.resize();
  drawSpace();
  updateView();
});
$("handBtn").onclick = () => {
  interrupt();
  if (!$("preview").hidden) {
    stopHands();
    return;
  }
  $("hands").showModal();
};
$("start").onclick = startHands;
$("stop").onclick = stopHands;
window.addEventListener("pagehide", stopHands);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pointers.clear();
    interrupt();
    stopHands();
  }
});
$("download").onclick = async () => {
  const b = $("download"),
    s = b.querySelector("span");
  b.disabled = true;
  s.textContent = "Preparing project…";
  const controller = new AbortController();
  const { signal } = controller;
  const timeout = setTimeout(() => controller.abort(), 180000);
  try {
    if (!window.fflate) {
      await Promise.race([
        script("vendor/fflate.js"),
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(Error("Script timed out")), { once: true });
        }),
      ]);
    }
    const manifest = await fetch("files.json", { signal });
    if (!manifest.ok) throw Error("Manifest unavailable");
    const files = await manifest.json();
    if (!Array.isArray(files) || !files.length || files.some(path => typeof path !== "string" || !path))
      throw Error("Invalid file list");
    const src = {};
    let next = 0;
    async function worker() {
      while (next < files.length && !signal.aborted) {
        const path = files[next++];
        const response = await fetch(path, { signal });
        if (!response.ok) throw Error(path);
        src["Orbit/" + path] = new Uint8Array(await response.arrayBuffer());
      }
    }
    await Promise.all(Array.from({ length: Math.min(6, files.length) }, worker));
    if (signal.aborted) throw Error("Download timed out");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([fflate.zipSync(src, { level: 0 })], { type: "application/zip" }),
    );
    link.download = "Orbit-Solar-System.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 40000);
    s.textContent = "Download source code";
  } catch (e) {
    controller.abort();
    s.textContent = "Download failed · Retry";
  } finally {
    clearTimeout(timeout);
    b.disabled = false;
  }
};
let mapReady = false,
  initPending;
function enableEarth() {
  if (mapReady) {
    atlas.resize();
    updateView();
    return;
  }
  if (initPending) return initPending;
  $("loader").hidden = false;
  if (!gazetteer.length) loadMapData();
  return (initPending = globe
    .init()
    .then(() => {
      mapReady = true;
      updateView();
    })
    .catch(() => {
      $("loader").hidden = true;
      notify("Earth images could not load. Open Earth map again to retry.");
    })
    .finally(() => (initPending = null)));
}
