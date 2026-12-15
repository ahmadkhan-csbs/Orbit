// A small software renderer for computers without WebGL 2. It samples the
// Terrarium heights in metres, projects distant rows first, and paints nearer
// ridges over them, so that mountains correctly occlude the valley behind.
const relief = (() => {
  const tiles = new Map();
  let key = "",
    last = "",
    timer,
    epoch = 0;
  function image(url) {
    if (tiles.has(url)) return tiles.get(url);
    const im = new Image();
    im.crossOrigin = "anonymous";
    const item = new Promise((ok, no) => {
      im.onload = () => ok(im);
      im.onerror = () => {
        tiles.delete(url);
        no(Error("Terrain tile unavailable"));
      };
      im.src = url;
    });
    tiles.set(url, item);
    if (tiles.size > 180) tiles.delete(tiles.keys().next().value);
    return item;
  }
  async function mosaic(layer, level, span, n, tw) {
    let scale = 2 ** level,
      wx = (0.5 + state.x / 360) * scale,
      wy = (0.5 - my(state.y) / (2 * Math.PI)) * scale;
    let ts = ((n / span) * world()) / scale,
      x0 = Math.floor(wx - n / 2 / ts),
      y0 = Math.floor(wy - n / 2 / ts);
    const grid = document.createElement("canvas");
    grid.width = grid.height = n;
    let g = grid.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingEnabled = tw !== 512;
    let work = [];
    for (let j = y0; j < wy + n / 2 / ts; j++)
      for (let i = x0; i < wx + n / 2 / ts; i++) {
        let url = layer
          .replace("{x}", ((i % scale) + scale) % scale)
          .replace("{y}", j)
          .replace("{z}", level);
        if (j < 0 || j >= scale) continue;
        work.push(
          image(url).then((im) => {
            const px = n / 2 + (i - wx) * ts,
              py = n / 2 + (j - wy) * ts;
            g.drawImage(
              im,
              Math.round(px),
              Math.round(py),
              Math.round(px + ts) - Math.round(px),
              Math.round(py + ts) - Math.round(py),
            );
          }),
        );
      }
    await Promise.all(work);
    return g.getImageData(0, 0, n, n).data;
  }
  async function render(cv, id, ticket) {
    let w = cv.width,
      h = cv.height,
      span = Math.ceil(Math.hypot(w * 1.34, h * 2.36)),
      n = Math.min(2048, 2 * Math.ceil(span / 2)),
      zl = clamp(Math.round(Math.log2(n / span) + state.z + 1), 3, IMAGE_LEVEL);
    let [tex, elev] = await Promise.all([
      mosaic(imagery, zl, span, n, 256),
      mosaic("https://tiles.mapterhorn.com/{z}/{x}/{y}.webp", Math.min(zl - 1, 12), span, n, 512),
    ]);
    if (ticket !== epoch) return;
    let heights = new Float32Array(n * n),
      center = ((n + 1) * n) / 2;
    for (let i = 0; i < n * n; i++)
      heights[i] = elev[4 * i] * 256 + elev[4 * i + 1] + elev[4 * i + 2] / 256 - 32768;
    const z0 = heights[center],
      mpp = (40075016.69 * Math.cos(state.y * D)) / world(),
      q = n / span,
      stretch = 1.15 / mpp;
    const draw = cv.getContext("2d"),
      out = draw.createImageData(w, h),
      buf = out.data;
    const cs = Math.cos(state.bearing * D),
      sn = Math.sin(state.bearing * D),
      pitch = clamp(state.pitch, 1, 59) * D,
      sy = Math.sin(pitch),
      cy = Math.cos(pitch);
    let top = new Int32Array(w);
    top.fill(-1);
    for (let j = -h * 1.17; j < h * 1.14; j += 0.77) {
      let fog = 0.64 * Math.pow(Math.max(0, -j / (1.17 * h)), 2.15),
        a = 1 - fog;
      const scale = 1 / (1 - (j * 0.31 * sy) / h),
        base = h * 0.5 + j * cy * scale;
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2) / scale;
        const ix = Math.round(n / 2 + (dx * cs - j * sn) * q),
          iy = Math.round(n / 2 + (dx * sn + j * cs) * q);
        if (ix < 1 || iy < 1 || ix >= n - 1 || iy >= n - 1) continue;
        const p = iy * n + ix,
          alt = heights[p],
          u = 4 * p;
        let y = clamp(Math.round(base - (alt - z0) * sy * stretch * scale), 0, h - 1);
        const gradient =
          ((heights[p + 1] - heights[p - 1] + heights[p + n] - heights[p - n]) * q) / (2 * mpp);
        const light = clamp(0.93 + gradient * 0.27, 0.57, 1.01) * a;
        let r = tex[u] * light + fog * 156,
          g = tex[u + 1] * light + fog * 189,
          b = tex[u + 2] * light + fog * 224;
        if (top[x] === -1) {
          for (let j = 0; j < y; j++) {
            const k = (j * w + x) * 4,
              fade = Math.min(1, j / (h * 0.19));
            buf[k] = 75 + fade * 100;
            buf[k + 1] = 133 + fade * 73;
            buf[k + 2] = 189 + fade * 41;
            buf[k + 3] = 255;
          }
          top[x] = y;
        }
        for (let yy = Math.max(0, Math.min(top[x] + 1, y)); yy <= y; yy++) {
          let k = (yy * w + x) * 4;
          buf[k] = r;
          buf[k + 1] = g;
          buf[k + 2] = b;
          buf[k + 3] = 255;
        }
        top[x] = y;
      }
    }
    for (let i = 0; i < w; i++) {
      for (let j = top[i] + 1; j < h; j++) {
        let k = (j * w + i) * 4;
        buf[k] = buf[k - 4 * w];
        buf[k + 1] = buf[k - 4 * w + 1];
        buf[k + 2] = buf[k - 4 * w + 2];
        buf[k + 3] = 255;
      }
    }
    draw.putImageData(out, 0, 0);
    last = id;
    $("busy").hidden = true;
    updateView();
  }
  function schedule(cv, moving) {
    const id = [state.x, state.y, state.z, state.pitch, state.bearing, W(), H()].join();
    if (id === last) return true;
    if (key === id) return false;
    clearTimeout(timer);
    const ticket = ++epoch;
    key = id;
    last = "";
    timer = setTimeout(
      async () => {
        if (ticket !== epoch) return;
        $("busy").textContent = "Building terrain…";
        $("busy").hidden = false;
        try {
          await render(cv, id, ticket);
        } catch (e) {
          if (ticket === epoch) {
            notify("Terrain tiles unavailable. Showing the overhead view.");
            state.terrain = false;
            state.pitch = state.bearing = 0;
            updateView();
          }
        } finally {
          if (ticket === epoch) {
            $("busy").hidden = true;
            $("busy").textContent = "Loading map…";
          }
        }
      },
      moving ? 310 : 90,
    );
    return false;
  }
  function stop() {
    if (key) {
      clearTimeout(timer);
      epoch++;
      last = key = "";
      $("busy").textContent = "Loading map…";
      $("busy").hidden = true;
    }
  }
  return { schedule, stop };
})();
