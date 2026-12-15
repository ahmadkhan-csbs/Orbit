const solar = (() => {
  const names = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"],
    ordinals = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"],
    stage = $("stage"),
    rail = $("planetRail"),
    canvas = $("stage"),
    btns = [],
    points = new Map();
  let id = 5,
    view = "planet",
    facts = null,
    surface = false,
    lon = 0,
    lat = 0,
    mag = 1,
    rotating = false,
    token = 0,
    dirty = true,
    lastFrame = 0,
    raf = 0,
    settle = 0,
    travelTimer = 0,
    tourId = 0,
    autoTour = false,
    ready = false,
    zoomTarget = 1,
    settleHi = false;
  const row = (tag, value) => "<div><dt>" + tag + "</dt><dd>" + value + "</dd></div>";
  function info() {
    if (!facts) {
      $("planetName").textContent = names[id];
      return;
    }
    const p = facts[id];
    $("classification").textContent = p.kind + "  ·  " + ordinals[id] + " from the Sun";
    $("planetName").textContent = p.name;
    $("teaser").textContent = p.intro;
    $("quickFacts").innerHTML =
      row("Diameter", p.diameter) + row("Rotation", p.day.replace("≈ ", "")) + row("Year", p.year);
    $("venusSurface").hidden = id !== 1;
    $("venusSurface").textContent = surface ? "See clouds" : "See surface";
    $("earthOpen").hidden = id !== 2;
    $("planetIntro").classList.remove("arrive");
    if (!reduced)
      $("planetIntro").animate(
        [
          { opacity: 0.2, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 420, easing: "ease-out" },
      );
    btns.forEach((b, i) => b.setAttribute("aria-pressed", i === id));
    btns[id].scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: reduced ? "instant" : "smooth",
    });
    if (records.isOpen()) records.open(id, p, true);
  }
  function invalidate(final = false) {
    dirty = true;
    if (final) settleHi = true;
    if (!raf && view === "planet" && !document.hidden) raf = requestAnimationFrame(redraw);
  }
  function redraw(now) {
    raf = 0;
    if (view !== "planet" || !ready || document.hidden) return;
    const slow = planetRenderer.software(),
      elapsed = now - lastFrame;
    if (rotating && lastFrame > 0 && elapsed < (slow ? 55 : 16) && !dirty) {
      raf = requestAnimationFrame(redraw);
      return;
    }
    const tween = Math.abs(zoomTarget - mag) > 0.001;
    if (rotating) lon = wrap(lon + Math.min(elapsed, 64) * 0.007 * (id === 1 || id === 6 ? -1 : 1));
    lastFrame = now;
    if (tween) mag += (zoomTarget - mag) * (slow ? 0.45 : 0.24);
    else mag = zoomTarget;
    stage.classList.toggle("closeUp", mag > 1.03);
    planetRenderer.draw(lon, lat, mag, rotating || tween || !settleHi);
    dirty = settleHi = false;
    if (rotating || tween) raf = requestAnimationFrame(redraw);
  }
  function rest() {
    invalidate();
    clearTimeout(settle);
    settle = setTimeout(() => {
      mag = zoomTarget;
      invalidate(true);
    }, 200);
  }
  function reset() {
    const p = planetRenderer.profiles[id];
    lon = p[0];
    lat = p[1];
    mag = zoomTarget = 1;
    invalidate(true);
  }
  function spinOn(on) {
    rotating = on;
    $("rotate").setAttribute("aria-pressed", on);
    $("rotate").title = on ? "Pause rotation" : "Auto-rotate";
    $("rotate").setAttribute("aria-label", $("rotate").title);
    lastFrame = 0;
    invalidate(true);
  }
  function tour(on) {
    clearTimeout(tourId);
    autoTour = on;
    $("tourBtn").firstChild.innerHTML = icon(on ? "pause" : "play");
    $("tourBtn").lastChild.textContent = on ? "Stop tour" : "Take a tour";
    $("planetRail").classList.toggle("tour", on);
    spinOn(on && !reduced);
    if (on) tourId = setTimeout(() => select((id + 1) % 8, true), 10500);
  }
  function stop() {
    if (autoTour) tour(false);
    if (rotating) spinOn(false);
  }
  function setMode(next) {
    stop();
    interrupt();
    closeMenus();
    points.clear();
    pointers.clear();
    $("query").blur();
    if (next !== "planet") records.close();
    orrery.stop();
    view = next;
    document.body.dataset.view = view;
    $("orrery").hidden = next !== "orbits";
    $("planetMode").setAttribute("aria-pressed", next === "planet");
    $("orbitMode").setAttribute("aria-pressed", next === "orbits");
    if (view === "map") {
      enableEarth();
      return;
    }
    if (view === "orbits") {
      orrery.start();
      return;
    }
    invalidate(true);
  }
  function mode(next) {
    if (next === "planet" && view === "map") {
      select(2);
      return;
    }
    setMode(next);
    if (next === "planet" && !ready) select(id);
  }
  async function select(i, fromTour = false, keepPose = false) {
    const n = ++token;
    if (!fromTour) stop();
    if (view !== "planet") setMode("planet");
    const changed = id !== i;
    id = i;
    if (!keepPose) surface = false;
    if (changed || !ready || keepPose) {
      ready = false;
      stage.classList.add("pending");
      clearTimeout(travelTimer);
      $("travel").hidden = true;
      travelTimer = setTimeout(() => {
        $("travel").hidden = false;
        $("travel").textContent = "Loading " + names[i] + "…";
      }, 500);
      if (!keepPose) reset();
      info();
      const key = surface ? 8 : id;
      try {
        const img = await planetRenderer.get(key);
        if (n !== token) return;
        planetRenderer.select(key, img);
        clearTimeout(travelTimer);
        $("travel").hidden = true;
        stage.classList.remove("pending");
        ready = true;
        invalidate(true);
        if (!reduced && view === "planet") {
          stage.getAnimations().forEach((a) => a.cancel());
          stage.animate(
            [
              { opacity: 0.04, transform: "translateX(24px) scale(.87)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 600, easing: "cubic-bezier(.2,.76,.23,1)" },
          );
        }
      } catch {
        if (n !== token) return;
        clearTimeout(travelTimer);
        $("travel").hidden = false;
        $("travel").textContent = "Texture unavailable. Select " + names[i] + " to retry.";
      }
    } else {
      reset();
      info();
    }
    if (fromTour && autoTour && n === token && view === "planet") tour(true);
  }
  function turn(dx, dy) {
    if (view === "orbits") {
      orrery.move(dx * 0.006, 0);
      return;
    }
    stop();
    const s = 142 / Math.max(160, Math.min(canvas.clientHeight, canvas.clientWidth) * 0.58 * mag);
    lon = wrap(lon - dx * s);
    lat = clamp(lat + dy * s, -87, 87);
    rest();
  }
  function magnify(z) {
    if (view === "orbits") {
      orrery.move(0, z);
      return;
    }
    stop();
    zoomTarget = clamp(zoomTarget * Math.pow(2, z), 0.55, 4);
    if (reduced) mag = zoomTarget;
    rest();
  }
  const distance = () => {
    const [a, b] = [...points.values()];
    return Math.max(9, Math.hypot(...a.map((v, i) => v - b[i])));
  };
  canvas.onpointerdown = (e) => {
    stop();
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = (e) => {
    if (!points.has(e.pointerId)) return;
    const old = points.get(e.pointerId),
      delta = points.size === 2 ? distance() : 0;
    points.set(e.pointerId, [e.clientX, e.clientY]);
    if (delta) magnify(Math.log2(distance() / delta));
    else turn(e.clientX - old[0], e.clientY - old[1]);
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => points.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(-clamp(e.deltaY * (e.deltaMode ? 0.05 : 0.0025), -0.6, 0.6));
  };
  canvas.ondblclick = () => (mag > 1.4 ? reset() : magnify(1));
  function details() {
    if (!facts) return;
    if (records.isOpen()) records.close();
    else {
      stop();
      records.open(id, facts[id]);
    }
  }
  function step(d) {
    select(((view === "map" ? 2 : id) + d + 8) % 8);
  }
  $("planetMode").onclick = () => mode("planet");
  $("orbitMode").onclick = () => mode("orbits");
  $("mapMode").onclick = $("earthOpen").onclick = () => mode("map");
  $("leaveMap").onclick = () => mode("planet");
  $("brand").onclick = () => {
    records.close();
    select(5);
  };
  $("factsBtn").onclick = details;
  $("rotate").onclick = () => {
    if (autoTour) tour(false);
    else spinOn(!rotating);
  };
  $("zoomIn").onclick = () => magnify(0.4);
  $("zoomOut").onclick = () => magnify(-0.4);
  $("resetPlanet").onclick = () => {
    stop();
    reset();
  };
  $("tourBtn").onclick = () => tour(!autoTour);
  $("venusSurface").onclick = () => {
    surface = !surface;
    select(1, false, true);
  };
  $("fullSpace").onclick = () => $("fsBtn").click();
  $("handBtn").addEventListener("click", stop);
  $("helpBtn").addEventListener("click", stop);
  window.addEventListener("resize", () => {
    if (view === "orbits") orrery.resize();
    else invalidate(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
      orrery.stop();
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (view === "orbits") orrery.start();
    else invalidate(true);
  });
  document.addEventListener("keydown", (e) => {
    if (
      document.querySelector("dialog[open]") ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.target.tagName === "INPUT"
    )
      return;
    if (/^[1-8]$/.test(e.key)) {
      select(+e.key - 1);
      return;
    }
    if (view === "map") return;
    const commands = {
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      Home: () => {
        if (view === "orbits") orrery.start();
        else reset();
      },
      "=": () => magnify(0.32),
      "+": () => magnify(0.32),
      "-": () => magnify(-0.32),
      Escape: () => {
        if (view === "orbits") mode("planet");
        else if (records.isOpen()) records.close();
        else {
          stop();
          reset();
        }
      },
      d: () => {
        if (view === "planet") details();
      },
      D: () => {
        if (view === "planet") details();
      },
      "/": () => {
        mode("map");
        $("query").focus();
      },
    };
    if (commands[e.key]) {
      e.preventDefault();
      commands[e.key]();
    }
  });
  async function boot() {
    drawSpace();
    const data = fetch("assets/planet-facts.json").then((r) => r.json());
    const page = location.hash.slice(1).toLowerCase();
    const selected = names.findIndex((n) => n.toLowerCase() === page);
    const first = select(selected < 0 ? 5 : selected);
    orrery.setup(names.map((name) => ({ name })));
    names.forEach((name, i) => {
      const b = document.createElement("button");
      b.innerHTML = "<canvas></canvas><span>" + name + "</span>";
      b.onclick = () => select(i);
      b.title = name + " · " + (i + 1);
      btns.push(b);
      rail.appendChild(b);
    });
    try {
      facts = await data;
      info();
    } catch {
      $("planetName").textContent = names[id];
      $("teaser").textContent = "Planet facts could not load. Refresh to retry.";
      $("factsBtn").disabled = true;
    }
    await first;
    if (token === 1 && view === "planet") {
      if (page === "tour") tour(true);
      if (page === "orbits" || page === "map") mode(page);
      const link = /^map=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+(?:\.\d+)?)(,3d|,streets)?$/.exec(page);
      if (link && Math.abs(+link[1]) <= 84 && Math.abs(+link[2]) <= 180) {
        mode("map");
        await enableEarth();
        if (view === "map" && mapReady) {
          const tilt = link[4] === ",3d" && +link[3] >= 7.5;
          Object.assign(state, {
            x: +link[2],
            y: +link[1],
            z: clamp(+link[3], homeZ(), MAP_LIMIT),
            streets: link[4] === ",streets",
            terrain: tilt,
            pitch: tilt ? 49 : 0,
            bearing: tilt ? -18 : 0,
          });
          updateView();
        }
      }
    }
    // Preload previews in small batches. Keep the first planet and camera responsive.
    const order = [5, 4, 6, 3, 7, 0, 1, 2];
    async function next() {
      while (order.length) {
        const i = order.shift(),
          c = btns[i].firstChild;
        try {
          await planetRenderer.thumb(i, c);
          orrery.thumb(i, c);
        } catch {
          c.hidden = true;
        }
        await new Promise((resolve) => setTimeout(resolve, 42));
      }
    }
    next();
    if (!navigator.connection?.saveData) next();
  }
  boot();
  return {
    mode,
    step,
    select,
    turn,
    magnify,
    stop,
    view: () => view,
    zoom: () => (view === "map" ? state.z : Math.log2(zoomTarget)),
    busy: () => points.size > 0,
  };
})();
