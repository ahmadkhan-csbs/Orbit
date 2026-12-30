// Planet profiles, reference climate and explicitly time-stamped data.
const records = (() => {
  const panel = $("record"),
    content = $("reading"),
    tabs = [...$("recordTabs").children];
  let selected = 0,
    id = 0,
    info,
    tick,
    windAttempt = 0,
    windTime = 0,
    windResult = null,
    inFlight,
    weatherTimer,
    weatherOverdue = false,
    airRequest;
  const utc = (ms) => new Date(ms).toISOString().replace("T", " ").slice(0, 16) + " UTC";
  const unit = (value) => value.toLocaleString("en-US", { maximumFractionDigits: 0 }) + " km";
  const row = (name, value) => "<div><dt>" + name + "</dt><dd>" + value + "</dd></div>";
  const paragraph = (title, value) => "<h3>" + title + "</h3><p>" + value + "</p>";
  const link = (url, name) => '<a href="' + url + '" rel="noopener" target="_blank">' + name + "</a>";
  function refreshOrbit() {
    if (!$("readouts")) return;
    const t = Date.now(),
      d = ephemeris.read(id, t),
      sec = Math.round(d.light);
    $("atTime").textContent = utc(t);
    $("readouts").innerHTML =
      row("Distance from Sun", unit(d.solar)) +
      (id === 2 ? "" : row("Distance from Earth", unit(d.earth))) +
      row("Orbital speed", d.speed.toFixed(2) + " km/s") +
      row("Sunlight travel time", Math.floor(sec / 60) + " min " + (sec % 60) + " s") +
      row("Solar flux", Math.round((1361 / (d.solar / 149597870.7) ** 2) * 10) / 10 + " W/m²");
  }
  async function wind() {
    if (!$("windData")) return;
    if (
      (!windResult || Date.now() - windTime > 180000) &&
      (inFlight || Date.now() - windAttempt > 60000)
    ) {
      if (!inFlight)
        inFlight = (async () => {
          windAttempt = Date.now();
          const controller = new AbortController(),
            timer = setTimeout(() => controller.abort(), 8500);
          try {
            const res = await fetch("https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json", {
              signal: controller.signal,
            });
            if (!res.ok) throw Error();
            // NOAA publishes newest first. Stop the multi-day download once we have recent samples.
            const reader = res.body.getReader(),
              decoder = new TextDecoder();
            let raw = "";
            try {
              while (raw.length < 60000) {
                const { value, done } = await reader.read();
                if (done) break;
                raw += decoder.decode(value, { stream: true });
                if (raw.split("}").length > 15) break;
              }
            } finally {
              reader.cancel().catch(() => {});
            }
            const data = JSON.parse(raw.slice(0, raw.lastIndexOf("}") + 1) + "]");
            const best = data.find(
              (r) =>
                r.active &&
                r.proton_speed > 0 &&
                r.time_tag &&
                (r.overall_quality == null || r.overall_quality === 0),
            );
            if (!best) throw Error();
            const stamp = Date.parse(best.time_tag.replace(/Z?$/, "Z"));
            if (!Number.isFinite(stamp) || stamp > Date.now() + 300000) throw Error();
            windTime = Date.now();
            windResult = { stamp, speed: Math.round(best.proton_speed) };
          } catch {
          } finally {
            clearTimeout(timer);
            inFlight = null;
          }
        })();
      await inFlight;
    }
    const el = $("windData");
    if (!el) return;
    if (!windResult) {
      el.textContent = "No recent NOAA reading available.";
      return;
    }
    const { stamp, speed } = windResult;
    el.textContent =
      (Date.now() - stamp > 1800000 ? "Last reading · " : "") + speed + " km/s · " + utc(stamp);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && weatherOverdue && !panel.hidden) earthWeather();
  });
  function earthWeather() {
    weatherOverdue = false;
    clearTimeout(weatherTimer);
    airRequest?.abort();
    const x = state.x.toFixed(2),
      y = state.y.toFixed(2);
    const area = $("localWeather");
    if (!area) return;
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 8500);
    airRequest = controller;
    area.textContent = "Checking " + y + "°, " + x + "°…";
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        y +
        "&longitude=" +
        x +
        "&current=temperature_2m,wind_speed_10m,cloud_cover&timeformat=unixtime",
      { signal: controller.signal },
    )
      .then((r) => r.json())
      .then(({ current: c }) => {
        if (!c || ![c.temperature_2m, c.wind_speed_10m, c.cloud_cover, c.time].every(Number.isFinite))
          throw Error();
        if (airRequest !== controller) return;
        area.textContent =
          y +
          "°, " +
          x +
          "° · " +
          utc(c.time * 1000) +
          " · " +
          c.temperature_2m +
          " °C · Wind " +
          c.wind_speed_10m +
          " km/h · Clouds " +
          c.cloud_cover +
          "%";
        weatherTimer = setTimeout(() => {
          if (!area.isConnected) return;
          if (document.hidden) weatherOverdue = true;
          else earthWeather();
        }, 900000);
      })
      .catch(() => {
        if (airRequest === controller)
          area.textContent = "Weather unavailable. Check your connection and try again.";
      })
      .finally(() => clearTimeout(timeout));
  }
  function stop() {
    weatherOverdue = false;
    clearInterval(tick);
    clearTimeout(weatherTimer);
    airRequest?.abort();
    airRequest = null;
  }
  function display(n) {
    stop();
    selected = n;
    const p = info;
    tabs.forEach((el, i) => el.setAttribute("aria-pressed", i === n));
    let body = "";
    if (n === 0) {
      body =
        "<p>" +
        p.intro +
        "</p><dl>" +
        row("Equatorial diameter", p.diameter) +
        row("Equatorial gravity", p.gravity) +
        row("One rotation", p.day) +
        row("One orbit", p.year) +
        row("Axial tilt", p.tilt) +
        row("Orbit semimajor axis", p.au) +
        "</dl>" +
        paragraph("Look closer", p.feature) +
        paragraph("Moons", p.moons) +
        paragraph("Rings", p.rings) +
        paragraph("Exploration", p.missions);
    } else if (n === 1) {
      body =
        paragraph("How it formed", p.formation) +
        paragraph("Inside " + p.name, p.interior) +
        paragraph("What we learned", p.missions);
    } else if (n === 2) {
      body =
        '<div class="readingValue"><small>Reference temperature</small><strong>' +
        p.temperature +
        '</strong></div><p class="fine">Long-term average. For giant planets, 1 bar refers to a pressure level in the atmosphere.</p>';
      if (id === 2)
        body +=
          '<h3>Earth map weather</h3><p id="localWeather">Check current conditions at the center of your Earth map. This sends the map coordinates to Open-Meteo.</p><button id="weatherNow" class="smallAction">Get current estimate</button><p class="fine">Model data by ' +
          link("https://open-meteo.com/", "Open-Meteo") +
          ".</p>";
      body +=
        paragraph("Atmosphere", p.air) +
        paragraph("Weather", p.weather) +
        paragraph("Water", p.water) +
        paragraph("Could life survive?", p.life);
    } else {
      body =
        '<p id="atTime"></p><dl id="readouts"></dl><p class="fine">Computed each second from JPL orbital elements. Earth uses the Earth–Moon center of mass. Solar flux is an estimate above the atmosphere.</p><button id="seeOrbits" class="smallAction">Show all orbits</button><h3>Solar wind near Earth</h3><p id="windData">Contacting NOAA…</p><p class="fine">Plasma measured upstream of Earth by ' +
        link("https://www.spaceweather.gov/products/solar-wind", "NOAA SWPC") +
        ". This reading describes the solar wind near Earth only.</p>";
    }
    const refs = p.sources
      .map((url) => {
        const u = new URL(url),
          label = decodeURIComponent(
            u.pathname.split("/").filter(Boolean).slice(-2).join(" / "),
          ).replace(/[-_]/g, " ");
        return link(url, u.hostname + " · " + label);
      })
      .join("");
    content.innerHTML =
      body + '<details class="papers"><summary>Sources and references</summary>' + refs + "</details>";
    content.scrollTop = 0;
    if (n === 3) {
      refreshOrbit();
      wind();
      $("seeOrbits").onclick = () => solar.mode("orbits");
      tick = setInterval(() => {
        if (!document.hidden) {
          refreshOrbit();
          wind();
        }
      }, 1000);
    }
    if ($("weatherNow")) $("weatherNow").onclick = earthWeather;
  }
  tabs.forEach((b, i) => (b.onclick = () => display(i)));
  function open(index, p, keep = false) {
    id = index;
    info = p;
    panel.hidden = false;
    $("planetIntro").hidden = true;
    $("recordTitle").textContent = p.name;
    document.body.classList.add("reading");
    display(keep ? selected : 0);
  }
  function close() {
    stop();
    panel.hidden = true;
    $("planetIntro").hidden = false;
    document.body.classList.remove("reading");
  }
  $("closeFacts").onclick = close;
  return { open, close, isOpen: () => !panel.hidden };
})();

// The chart preserves modeled heliocentric longitudes. Radius and planet size
// are deliberately compressed so that the inner planets remain selectable.
const orrery = (() => {
  const cv = $("paths"),
    g = cv.getContext("2d"),
    container = $("bodies");
  let t = 0,
    rate = 0,
    last = 0,
    raf = 0,
    angle = 0,
    scale = 1,
    buttons = [],
    pauseRate = 0;
  function setup(list) {
    buttons = list.map((p, i) => {
      const el = document.createElement("button");
      el.innerHTML = "<canvas></canvas><span>" + p.name + "</span>";
      el.setAttribute("aria-label", p.name);
      el.onclick = () => solar.select(i);
      container.append(el);
      return el;
    });
  }
  function thumb(i, source) {
    const out = buttons[i].firstChild;
    out.width = source.width;
    out.height = source.height;
    out.getContext("2d").drawImage(source, 0, 0);
  }
  function draw(ms) {
    const w = cv.clientWidth,
      h = cv.clientHeight,
      dpr = Math.min(devicePixelRatio, 1.5);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const X = w * 0.5,
      Y = h * 0.5,
      Rx = Math.max(1, w * 0.47 - 20) * scale,
      Ry = Math.max(1, h * 0.45 - 8) * scale;
    const f = Math.min(w, h),
      sun = Math.min(30, f * 0.041);
    let grad = g.createRadialGradient(X, Y, 0, X, Y, sun * 3.5);
    for (const [v, col] of [
      [0, "#fff"],
      [0.19, "#fff7b6"],
      [0.27, "#ffb138"],
      [0.3, "#ff8c2a8c"],
      [0.56, "#ff811637"],
      [1, "#ff8e1400"],
    ])
      grad.addColorStop(v, col);
    g.fillStyle = grad;
    g.fillRect(X - sun * 4, Y - sun * 4, sun * 8, sun * 8);
    const areas = [];
    buttons.forEach((b, i) => {
      const { angle: a } = ephemeris.read(i, ms),
        p = 0.18 + i * 0.117;
      const x = X + Rx * p * Math.cos(a + angle),
        y = Y - Ry * p * Math.sin(a + angle);
      g.strokeStyle = "#a4c5e340";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(X, Y, Rx * p, Ry * p, 0, 0, Math.PI * 2);
      g.stroke();
      for (let k = 0; k < 15; k++) {
        g.strokeStyle = "rgba(158,224,255," + (0.7 - k * 0.045) + ")";
        g.beginPath();
        g.ellipse(X, Y, Rx * p, Ry * p, 0, -a - angle + k * 0.026, -a - angle + (k + 1) * 0.026);
        g.stroke();
      }
      const sz = (f < 460 ? 0.78 : 1) * [23, 30, 31, 26, 61, 84, 41, 40][i];
      b.style.setProperty("--dim", sz + "px");
      b.style.left = x + "px";
      b.style.top = y + "px";
      const rect = b.lastChild;
      let chosen;
      for (const dy of [sz * 0.31 + 2, -sz * 0.31 - 21, sz * 0.31 + 22, -sz * 0.31 - 41]) {
        if (!areas.some(([u, v]) => Math.abs(x - u) < 68 && Math.abs(y + dy - v) < 17)) {
          chosen = dy;
          break;
        }
      }
      rect.style.top = "calc(50% + " + (chosen || 0) + "px)";
      rect.hidden = chosen === undefined;
      areas.push([x, y + (chosen || 0)]);
    });
    $("simDate").textContent =
      new Date(ms).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }) +
      " · " +
      (rate === 0 ? "Current time" : rate < 0 ? "Paused" : "Simulation");
  }
  function loop(now) {
    if ($("orrery").hidden) return;
    const limit = rate > 0 ? 33 : 1000;
    if (now - last >= limit || !last) {
      if (rate === 0) t = Date.now();
      else if (rate > 0 && last) t += rate * 86400 * Math.min(now - last, 120);
      last = now;
      if (t > Date.UTC(2050, 11, 31)) {
        t = Date.now();
        setRate(0);
        return;
      }
      draw(t);
    }
    if (rate > 0) raf = requestAnimationFrame(loop);
    else if (rate === 0) raf = setTimeout(() => loop(performance.now()), 1000);
  }
  function halt() {
    if (rate === 0) clearTimeout(raf);
    else cancelAnimationFrame(raf);
  }
  function setRate(n) {
    halt();
    rate = n;
    last = 0;
    if (n >= 0) pauseRate = n;
    $("realTime").setAttribute("aria-pressed", n === 0);
    $("days").setAttribute("aria-pressed", n === 1);
    $("months").setAttribute("aria-pressed", n === 30);
    $("pauseTime").innerHTML = "<i>" + icon(n < 0 ? "play" : "pause") + "</i>";
    $("pauseTime").title = n < 0 ? "Resume time" : "Pause time";
    $("pauseTime").setAttribute("aria-label", $("pauseTime").title);
    loop(performance.now());
  }
  function move(dx, dz) {
    angle += dx;
    scale = clamp(scale * Math.pow(2, dz), 0.6, 2.8);
    draw(t);
  }
  $("realTime").onclick = () => {
    angle = 0;
    scale = 1;
    setRate(0);
  };
  $("days").onclick = () => setRate(1);
  $("months").onclick = () => setRate(30);
  $("pauseTime").onclick = () => setRate(rate < 0 ? pauseRate : -1);
  cv.onpointerdown = (e) => cv.setPointerCapture(e.pointerId);
  cv.onpointermove = (e) => {
    if (cv.hasPointerCapture(e.pointerId)) move(e.movementX * 0.006, 0);
  };
  cv.onwheel = (e) => {
    e.preventDefault();
    move(0, -clamp(e.deltaY * 0.002, -0.5, 0.5));
  };
  return { setup, thumb, move, start: () => $("realTime").click(), stop: halt, resize: () => draw(t) };
})();
