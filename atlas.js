// Real satellite mosaics with vector roads, mountain names, borders and height data.
const imagery = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg";
const roadTiles = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const script = (src) =>
  new Promise((resolve, reject) => {
    let e = document.createElement("script");
    e.src = src;
    e.onload = resolve;
    e.onerror = reject;
    document.head.appendChild(e);
  });
function baseMapStyle() {
  const zoom = (...stops) => ["interpolate", ["linear"], ["zoom"], ...stops],
    at = (k) => ["get", k],
    is = (...v) => ["in", at("class"), ["literal", v]];
  const layers = [
    { id: "back", type: "background", paint: { "background-color": "#10253a" } },
    {
      id: "photo",
      type: "raster",
      source: "eo",
      paint: { "raster-fade-duration": 240, "raster-saturation": 0.08 },
    },
  ];
  const add = (id, sl, type, paint, minzoom = 0, filter, layout = {}, maxzoom = 23) => {
    if (id.startsWith("street_") || id === "blocks") layout.visibility = "none";
    let spec = { id, "source-layer": sl, source: "vector", type, minzoom, maxzoom, layout, paint };
    if (filter) spec.filter = filter;
    layers.push(spec);
  };
  const fill = (id, sl, color, f) => add("street_" + id, sl, "fill", { "fill-color": color }, 0, f);
  layers.push({
    id: "street_base",
    type: "background",
    paint: { "background-color": "#e9e8e2" },
    layout: { visibility: "none" },
  });
  fill("grass", "landcover", "#bcdbae", is("wood", "grass", "farmland"));
  fill(
    "use",
    "landuse",
    "#d6e6bd",
    is("cemetery", "grass", "recreation_ground", "pitch", "village_green", "allotments", "garden"),
  );
  fill("industry", "landuse", "#e1dbde", is("industrial", "commercial", "retail"));
  fill("park", "park", "#c0dcaa");
  fill("lakes", "water", "#99cfed");
  add(
    "street_rivers",
    "waterway",
    "line",
    { "line-color": "#8dc5e2", "line-width": zoom(6, 0.45, 15, 3) },
    6,
  );
  add(
    "sat_water",
    "water",
    "fill",
    { "fill-color": "#104362", "fill-opacity": zoom(11, 0, 15, 0.74) },
    11,
  );
  add(
    "sat_park",
    "landuse",
    "fill",
    { "fill-color": "#437e50", "fill-opacity": 0.45 },
    13,
    is("grass", "recreation_ground", "pitch", "village_green", "garden"),
  );
  add(
    "sat_cover",
    "landcover",
    "fill",
    { "fill-color": "#37734d", "fill-opacity": 0.4 },
    13,
    is("wood", "grass"),
  );
  add(
    "building",
    "building",
    "fill",
    {
      "fill-color": "#c6cbd2",
      "fill-outline-color": "#878e93",
      "fill-opacity": zoom(13, 0.08, 16, 0.75, 19, 0.92),
    },
    13,
  );
  const roadKinds = [
    ["paths", 14, is("path", "track", "service", "pedestrian"), 0.5, 4, "#ced6d7"],
    ["minor", 12, is("minor", "residential", "unclassified", "living_street"), 1, 9, "#f8faf9"],
    ["main", 9, is("primary", "secondary", "tertiary"), 1.2, 12, "#fff1bc"],
    ["freeway", 6, is("motorway", "trunk"), 1.7, 14, "#ffcb7b"],
  ];
  for (const [id, z, f, w, w2, col] of roadKinds) {
    const width = zoom(z, 0.65, 14.5, w * 2, 18, w2, 20, w2 * 2.4),
      layout = { "line-join": "round", "line-cap": "round" };
    add(
      id + "_edge",
      "transportation",
      "line",
      {
        "line-color": "#373a47",
        "line-width": zoom(z, 2.25, 14.5, w * 2 + 1.6, 18, w2 + 1.6, 20, w2 * 2.4 + 1.6),
        "line-opacity": zoom(5, 0.05, 11, 0.32, 16, 0.6),
      },
      z,
      f,
      { ...layout },
    );
    add(
      id,
      "transportation",
      "line",
      { "line-color": col, "line-width": width, "line-opacity": zoom(6, 0.19, 9, 0.4, 14, 0.93, 17, 1) },
      z,
      f,
      { ...layout },
    );
  }
  add(
    "rail",
    "transportation",
    "line",
    { "line-color": "#787e91", "line-dasharray": [4, 1.4], "line-width": 1.7 },
    12,
    is("rail", "transit"),
  );
  for (let level of [2, 4]) {
    const f = ["==", at("admin_level"), level];
    add(
      "border" + level,
      "boundary",
      "line",
      {
        "line-color": level === 2 ? "#fff3cd" : "#ffe9cc",
        "line-dasharray": level === 2 ? [8, 2] : [3, 2],
        "line-width": level === 2 ? 1.4 : 1.05,
        "line-opacity": 0.82,
      },
      level === 2 ? 0 : 4,
      f,
    );
  }
  add(
    "blocks",
    "building",
    "fill-extrusion",
    {
      "fill-extrusion-color": "#d3d9de",
      "fill-extrusion-opacity": 0.94,
      "fill-extrusion-height": ["coalesce", at("render_height"), 8],
      "fill-extrusion-base": ["coalesce", at("render_min_height"), 0],
    },
    14,
  );
  const txt = (id, sl, min, max, size, f, bold = false, line = false) => {
    let label = ["coalesce", at("name:en"), at("name_en"), at("name:latin"), at("name")];
    const layout = {
      "text-field": label,
      "text-size": size,
      "text-font": [bold ? "Noto Sans Bold" : "Noto Sans Regular"],
      "text-max-width": 10,
      "text-padding": id === "city" ? 12 : 7,
      "text-letter-spacing": id === "country" ? 0.12 : 0.01,
    };
    if (line) {
      layout["symbol-placement"] = "line";
      layout["symbol-spacing"] = 300;
    }
    if (id === "country") layout["text-transform"] = "uppercase";
    if (id === "peak") layout["text-field"] = ["concat", "▲ ", label];
    add(
      id,
      sl,
      "symbol",
      {
        "text-color": id === "water" ? "#b5ecff" : "#ffffff",
        "text-halo-color": "#0b1723",
        "text-halo-width": 1.65,
        "text-halo-blur": 0.6,
      },
      min,
      f,
      layout,
      max,
    );
  };
  txt("poi", "poi", 15.8, 22, 12, ["has", "name"]);
  txt("streetname", "transportation_name", 12, 22, zoom(12, 11, 17, 14), ["has", "name"], false, true);
  txt("peak", "mountain_peak", 9, 18, 13, ["has", "name"], true);
  txt("water", "water_name", 2, 17, zoom(3, 12, 8, 16), ["==", ["geometry-type"], "Point"]);
  txt("local", "place", 12, 19, 13, is("neighbourhood", "suburb", "hamlet", "quarter"));
  txt("town", "place", 8, 16, 14, is("town", "village"));
  txt("city", "place", 4, 15, zoom(4, 12, 10, 17, 14, 20), is("city"), true);
  txt("state", "place", 4.7, 10, zoom(5, 13, 9, 18), is("state", "province"), true);
  txt("country", "place", 1, 7.5, zoom(3, 13, 6, 19), is("country"), true);
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      eo: { type: "raster", tiles: [imagery], tileSize: 256, maxzoom: 14 },
      vector: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      dem: {
        type: "raster-dem",
        tiles: ["https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"],
        tileSize: 512,
        encoding: "terrarium",
        maxzoom: 12,
      },
    },
    layers,
  };
}
const atlas = (() => {
  let m,
    started = false,
    loaded = false,
    software = false,
    paintMode = "",
    style,
    terrainOn = false,
    readyPhoto = false,
    readyRoad = false,
    vectorFailed = false,
    photoFailed = false,
    pending = 0,
    last = "",
    mapBusyTimer = 0;
  const cache = new Map(),
    cv = $("flat"),
    ctx = cv.getContext("2d");
  function street() {
    return (
      state.streets ||
      photoFailed ||
      ((software || vectorFailed) && !state.terrain && state.z >= 13.6 && !state.keepSatellite)
    );
  }
  function fallback(reason) {
    software = true;
    loaded = true;
    if (state.terrain && chosen?.[5] === "manhattan") {
      state.terrain = false;
      state.bearing = state.pitch = 0;
    }
    $("terrain").checked = false;
    $("tilt").setAttribute("aria-pressed", "false");
    if (m) {
      m.remove();
      m = null;
    }
    if (reason) $("terrain").parentElement.firstChild.textContent = "3D terrain";
    updateView();
  }
  async function start() {
    if (started) return;
    started = true;
    if (globe.software() || !document.createElement("canvas").getContext("webgl2"))
      return fallback(true);
    try {
      if (!window.maplibregl) await script("vendor/maplibre.js");
      style = baseMapStyle();
      m = new maplibregl.Map({
        container: "map",
        style,
        center: [state.x, state.y],
        zoom: Math.max(3, state.z),
        attributionControl: false,
        interactive: false,
        maxPitch: 69,
        minZoom: 0,
        maxZoom: 19,
        renderWorldCopies: true,
        fadeDuration: 160,
        maxTileCacheSize: 140,
        refreshExpiredTiles: true,
      });
      m.on("style.load", () => {
        loaded = true;
        updateView();
      });
      m.on("sourcedata", (ev) => {
        if (ev.tile && ev.tile.state === "loaded") {
          if (ev.sourceId === "eo") readyPhoto = true;
          if (ev.sourceId === "vector") readyRoad = true;
        }
      });
      m.on("idle", () => {
        if (loaded && state.z > 3) {
          if (!photoFailed && m.isSourceLoaded("eo") && !street()) readyPhoto = true;
          if (!vectorFailed && m.isSourceLoaded("vector")) readyRoad = true;
          refreshOpacity();
          drawNames();
        }
      });
      m.on("render", () => {
        if (loaded && state.z > 3 && $("busy").hidden === false) refreshOpacity();
      });
      m.on("error", (e) => {
        let msg = String(e.error?.message || "");
        if (!e.sourceId && msg.includes("WebGL")) {
          fallback(true);
          return;
        }
        if (
          (e.sourceId === "vector" || msg.includes("openfreemap.org/planet")) &&
          !readyRoad &&
          !vectorFailed
        ) {
          vectorFailed = true;
          notify("Vector map unavailable. Using backup street tiles.");
          updateView();
        }
        if (e.sourceId === "eo" && !readyPhoto && !photoFailed) {
          photoFailed = true;
          notify("Imagery unavailable. Showing streets.");
          updateView();
        }
        if (e.sourceId === "dem" && state.terrain) {
          notify("Elevation unavailable here. Showing the base map.");
        }
      });
      m.getCanvas().addEventListener("webglcontextlost", () => fallback(true), { once: true });
    } catch (e) {
      console.warn(e);
      fallback(true);
    }
  }
  function syncLayers() {
    if (!loaded || !m) return;
    const terrain = state.terrain && state.z >= 7.5;
    let mode = [street(), state.labels, terrain, vectorFailed].join(",");
    if (mode === paintMode) return;
    paintMode = mode;
    for (let l of style.layers) {
      let visible = true;
      if (l.id === "photo" || l.id.startsWith("sat_")) visible = !street();
      if (l.id.startsWith("street_")) visible = street();
      if (l.type === "symbol" || l.id.startsWith("border")) visible = state.labels;
      if (l.id === "blocks") visible = terrain;
      if (l.type === "symbol") {
        m.setPaintProperty(
          l.id,
          "text-color",
          street()
            ? l.id === "water"
              ? "#19608f"
              : "#202d3b"
            : l.id === "water"
              ? "#b5ecff"
              : "#ffffff",
        );
        m.setPaintProperty(l.id, "text-halo-color", street() ? "#ffffff" : "#0b1723");
      }
      if (l.id.startsWith("border"))
        m.setPaintProperty(l.id, "line-color", street() ? "#8c6790" : "#ffeac3");
      if (l.id.endsWith("_edge"))
        m.setPaintProperty(l.id, "line-color", street() ? "#887f79" : "#373a47");
      if (visible !== (m.getLayoutProperty(l.id, "visibility") !== "none"))
        m.setLayoutProperty(l.id, "visibility", visible ? "visible" : "none");
    }
    if (terrainOn !== terrain) {
      terrainOn = terrain;
      m.setTerrain(terrain ? { source: "dem", exaggeration: 1.22 } : null);
      m.setSky(
        terrain
          ? {
              "sky-color": "#5396c8",
              "horizon-color": "#b0d5ee",
              "fog-color": "#c8d8e2",
              "fog-ground-blend": 0.08,
              "horizon-fog-blend": 0.04,
              "sky-horizon-blend": 0.7,
            }
          : undefined,
      );
    }
  }
  function useCanvas() {
    return software || (vectorFailed && street());
  }
  let flatOK = false,
    requested = 0,
    flatBasis;
  function drawFlat() {
    cv.style.transform = "none";
    flatBasis = { x: state.x, y: state.y, z: state.z };
    const w = W(),
      h = H(),
      z = clamp(Math.round(state.z + 1), 1, street() ? 19 : 14),
      n = 2 ** z,
      tile = world() / n;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    if (state.terrain && state.pitch > 1 && state.z >= 7.5 && !street()) {
      if (relief.schedule(cv, false)) flatOK = true;
      return;
    } else relief.stop();
    const cx = (0.5 + state.x / 360) * n,
      cy = (0.5 - my(state.y) / (2 * Math.PI)) * n;
    const left = Math.floor(cx - w / 2 / tile),
      right = Math.floor(cx + w / 2 / tile),
      top = Math.max(0, Math.floor(cy - h / 2 / tile)),
      bottom = Math.min(n - 1, Math.floor(cy + h / 2 / tile));
    const url = street() ? roadTiles : imagery;
    let count = 0;
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const key = url
          .replace("{z}", z)
          .replace("{x}", ((i % n) + n) % n)
          .replace("{y}", j);
        let im = cache.get(key);
        if (!im) {
          im = new Image();
          im.onload = () => {
            if (!requested)
              requested = requestAnimationFrame(() => {
                requested = 0;
                if (state.z >= 3 && useCanvas()) {
                  drawFlat();
                  refreshOpacity();
                }
              });
          };
          im.onerror = () => {
            if (state.z >= 3 && useCanvas() && !state.terrain && Math.abs(state.z + 1 - z) < 0.9)
              notify("Some map tiles did not load. Check your connection.");
          };
          cache.set(key, im);
          im.src = key;
          if (cache.size > 145) cache.delete(cache.keys().next().value);
        }
        if (im.complete && im.naturalWidth) {
          if (!count) ctx.clearRect(0, 0, w, h);
          count++;
          ctx.drawImage(
            im,
            Math.round(w / 2 + (i - cx) * tile),
            Math.round(h / 2 + (j - cy) * tile),
            Math.ceil(tile) + 0.4,
            Math.ceil(tile) + 0.4,
          );
        }
      }
    flatOK = count > 0;
  }
  function refreshOpacity() {
    const flat = useCanvas(),
      a = smooth(3.22, 4.06, state.z);
    let ready = flat ? flatOK : street() ? readyRoad : readyPhoto;
    if (a && ready && $("busy").hidden === false && $("busy").textContent !== "Building terrain…")
      $("busy").hidden = true;
    const show = a * (ready ? 1 : 0);
    $("map").style.opacity = flat ? 0 : show;
    $("flat").style.opacity = flat ? show : 0;
    $("earth").style.visibility = show >= 1 ? "hidden" : "visible";
    $("glow").style.visibility = state.z > 3.4 ? "hidden" : "visible";
    if (show >= 1) $("glow").style.display = "none";
    else $("glow").style.display = "";
    if (state.z < 3.22) $("busy").hidden = true;
    else if (!ready) $("busy").hidden = false;
  }
  function paint(moving) {
    const z = state.z;
    if (z >= 2.75 || z > homeZ() + 0.55) start();
    if (z < 7.5 || !state.terrain || street()) relief.stop();
    if (z < 4.1 || (!(useCanvas() ? flatOK : street() ? readyRoad : readyPhoto) && z <= 6))
      globe.paint(moving);
    if (z >= 3 && loaded) {
      if (useCanvas()) {
        if (!moving) {
          clearTimeout(pending);
          drawFlat();
        } else {
          if (flatOK && flatBasis) {
            const f = 2 ** (state.z - flatBasis.z),
              dx = (wrap(flatBasis.x - state.x) * world()) / 360,
              dy = (my(state.y) - my(flatBasis.y)) * radius();
            if (f <= 0.3 || f >= 4 || Math.abs(dx) >= W() || Math.abs(dy) >= H()) {
              flatOK = false;
              globe.paint(true);
            } else cv.style.transform = "translate(" + dx + "px," + dy + "px) scale(" + f + ")";
          }
          clearTimeout(pending);
          pending = setTimeout(() => {
            if (useCanvas() && state.z >= 3) {
              drawFlat();
              refreshOpacity();
            }
          }, 130);
        }
      } else if (m) {
        syncLayers();
        const current = [state.x, state.y, state.z, state.pitch, state.bearing].join(",");
        if (current !== last) {
          m.jumpTo({
            center: [state.x, clamp(state.y, -84.9, 84.9)],
            zoom: z,
            pitch: state.pitch,
            bearing: state.bearing,
          });
          last = current;
        }
      }
    }
    refreshOpacity();
  }
  return {
    paint,
    start,
    resize: () => m?.resize(),
    street,
    flat: useCanvas,
    software: () => software,
    needsLabels: () => software || vectorFailed || !readyRoad,
    point: (x, y) => {
      if (!m || useCanvas() || !loaded) return null;
      let p = m.unproject([x, y]);
      return [p.lng, p.lat];
    },
    project: (x, y) => {
      if (!m || useCanvas() || !loaded || state.z < 4) return null;
      let p = m.project([x, y]);
      return [p.x, p.y];
    },
  };
})();
