// The MediaPipe graph is loaded only after an explicit local camera request.
let stream = null,
  detector = null,
  cameraRun = 0,
  cameraFrame = 0,
  previous = null;
function stopHands() {
  airControls.reset();
  document.body.classList.remove("tracking");
  cameraRun++;
  cancelAnimationFrame(cameraFrame);
  if (stream) for (let track of stream.getTracks()) track.stop();
  stream = null;
  document.querySelector("video").srcObject = null;
  if (detector) {
    detector.close();
    detector = null;
  }
  previous = null;
  $("preview").hidden = true;
  $("bones").width = 0;
  $("handBtn").setAttribute("aria-label", "Hand controls");
  $("handBtn").title = "Hand controls";
  $("handBtn").querySelector("span").textContent = "Hand controls";
  $("start").disabled = false;
  $("start").querySelector("span").textContent = "Enable camera";
}
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
function palm(points) {
  // Compare finger tips with middle joints relative to the wrist, independent of hand rotation.
  const extended = [8, 12, 16, 20].filter(
    (t) => dist(points[t], points[0]) > 1.16 * dist(points[t - 2], points[0]),
  ).length;
  const ids = [0, 5, 9, 13, 17],
    avg = (key) => ids.reduce((s, i) => s + points[i][key], 0) / ids.length;
  return { x: 1 - avg("x"), y: avg("y"), open: extended >= 3 };
}
function handStatus(title, hint) {
  const text = $("gesture"),
    detail = $("gestureHint");
  if (text.textContent !== title) text.textContent = title;
  if (detail.textContent !== hint) detail.textContent = hint;
}
function motion(landmarks, now) {
  const space = typeof solar !== "undefined" && solar.view() !== "map";
  const zoomLevel = () => (space ? solar.zoom() : state.z);
  const hands = landmarks.map(palm),
    mode = hands.length && hands.every((h) => h.open) ? Math.min(hands.length, 2) : 0;
  if (!mode) {
    if (hands.length) handStatus("Paused", "Open your palm to resume.");
    else handStatus("Show your palm", "Keep your whole hand in the frame.");
    previous = null;
    return;
  }
  if (mode === 1)
    handStatus(
      "Move active",
      space ? "Point to select · V swipe to switch" : "Move your palm to drag the map.",
    );
  else handStatus("Zoom active", "Spread to zoom in. Bring hands closer to zoom out.");
  const raw = mode === 2 ? { x: dist(hands[0], hands[1]), y: 0 } : hands[0];
  const start = () => ({
    mode,
    space,
    now,
    x: raw.x,
    y: raw.y,
    anchor: raw.x,
    baseZ: zoomLevel(),
    appliedX: raw.x,
    appliedY: raw.y,
  });
  if (!previous || previous.mode !== mode || previous.space !== space || now - previous.now > 1100) {
    previous = start();
    return;
  }
  const p = previous;
  const dt = now - p.now;
  p.now = now;
  // Filter noise by time rather than discarding all early or low-fps motion.
  if (Math.hypot(raw.x - p.x, raw.y - p.y) > 0.38) {
    previous = start();
    return;
  }
  const alpha = clamp(1 - Math.exp(-dt / 88), 0.26, 0.83);
  p.x += (raw.x - p.x) * alpha;
  p.y += (raw.y - p.y) * alpha;
  if (mode === 2) {
    if (space) {
      const delta = p.x - p.appliedX;
      if (Math.abs(delta) > 0.008) {
        solar.magnify(clamp(delta * 5.8, -0.4, 0.4));
        p.appliedX = p.x;
      }
    } else {
      const target = clamp(p.baseZ + (p.x - p.anchor) * 20, homeZ(), MAP_LIMIT);
      const dz = target - state.z;
      if (Math.abs(dz) > 0.09) zoom(clamp(dz * 0.54, -0.6, 0.6));
    }
  } else {
    const dx = p.x - p.appliedX,
      dy = p.y - p.appliedY;
    // Keep sub-threshold motion until it adds up, so slow pans still register.
    if (Math.hypot(dx, dy) < 0.006) return;
    interrupt();
    if (space) solar.turn(dx * W() * 0.95, dy * H() * 0.95);
    else pan(dx * W() * 1.32, dy * H() * 1.32);
    p.appliedX = p.x;
    p.appliedY = p.y;
  }
}
function drawHands(sets) {
  const c = $("bones"),
    a = c.getContext("2d"),
    w = c.width,
    h = c.height;
  a.clearRect(0, 0, w, h);
  a.lineWidth = Math.max(2.5, w / 205);
  a.strokeStyle = "#79eeff";
  a.fillStyle = "#fff";
  for (const p of sets) {
    for (const line of [
      [0, 1, 2, 3, 4],
      [0, 5, 6, 7, 8],
      [5, 9, 10, 11, 12],
      [9, 13, 14, 15, 16],
      [13, 17, 18, 19, 20],
      [17, 0],
    ]) {
      a.beginPath();
      for (const i of line) a.lineTo(p[i].x * w, p[i].y * h);
      a.stroke();
    }
    for (const v of p) {
      a.beginPath();
      a.arc(v.x * w, v.y * h, Math.max(3, w / 145), 0, 2 * Math.PI);
      a.fill();
    }
  }
}
async function startHands() {
  const token = ++cameraRun,
    b = $("start"),
    video = document.querySelector("video");
  b.disabled = true;
  b.querySelector("span").textContent = "Starting camera…";
  $("camNote").textContent = "Allow camera access in your browser to start. Frames stay on this device.";
  try {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error("Open in Chrome or Edge on HTTPS or localhost.");
    const live = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    if (cameraRun !== token) {
      live.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = live;
    for (const track of live.getVideoTracks()) {
      track.addEventListener("ended", () => {
        if (token !== cameraRun || stream !== live) return;
        stopHands();
        const message = "Camera disconnected. Reconnect it and enable hand controls again.";
        $("camNote").textContent = message;
        notify(message);
      }, { once: true });
    }
    video.srcObject = live;
    await video.play();
    if (token !== cameraRun) return;
    b.querySelector("span").textContent = "Loading hand tracking…";
    const model = await makeTracker();
    if (cameraRun !== token) {
      model.close();
      return;
    }
    detector = model;
    $("bones").width = video.videoWidth;
    $("bones").height = video.videoHeight;
    $("handBtn").querySelector("span").textContent = "Stop camera";
    $("handBtn").setAttribute("aria-label", "Stop camera");
    $("handBtn").title = "Stop camera";
    handStatus("Looking for hands", "Show your palm to the camera.");
    $("preview").hidden = false;
    document.body.classList.add("tracking");
    $("hands").close();
    $("camNote").textContent = "Frames stay on this device. Click × on the preview to stop.";
    live.getVideoTracks()[0].onended = () => {
      if (token === cameraRun) stopHands();
    };
    let frameInterval = 45,
      last = -Infinity,
      previousFrame = -1;
    async function tick(now) {
      if (cameraRun !== token) return;
      if (
        video.readyState >= 2 &&
        video.videoWidth &&
        video.videoHeight &&
        now - last >= frameInterval &&
        (previousFrame !== video.currentTime || now - last > 230)
      ) {
        try {
          previousFrame = video.currentTime;
          last = now;
          const width = video.videoWidth,
            height = video.videoHeight;
          const startAt = performance.now();
          const result = await detector.detectForVideo(video);
          // Leave time for the globe to paint on slower CPUs. Never queue a second inference.
          frameInterval = clamp((performance.now() - startAt) * 1.35, 45, 170);
          if (token !== cameraRun) return;
          if ($("bones").width !== width || $("bones").height !== height) {
            $("bones").width = width;
            $("bones").height = height;
          }
          drawHands(result.landmarks);
          if (airControls.input(result.landmarks, now)) {
            previous = null;
          } else if (
            !solar.busy() &&
            !document.querySelector("dialog[open]") &&
            $("results").hidden &&
            $("layers").hidden &&
            $("explore").hidden &&
            pointers.size === 0
          )
            motion(result.landmarks, now);
          else {
            previous = null;
            handStatus(
              "Paused",
              pointers.size ? "Release the map to resume." : "Close the open panel to resume.",
            );
          }
        } catch {
          if (token !== cameraRun) return;
          stopHands();
          notify("Tracking stopped. Try restarting the camera.");
          return;
        }
      }
      cameraFrame = requestAnimationFrame(tick);
    }
    cameraFrame = requestAnimationFrame(tick);
  } catch (e) {
    if (cameraRun !== token) return;
    stopHands();
    $("camNote").textContent =
      e.name === "NotAllowedError"
        ? "Camera blocked. Open Orbit in its own tab and allow camera access for this site."
        : e.name === "NotFoundError"
          ? "No camera found. Connect a webcam and retry."
          : e.name === "NotReadableError"
            ? "Camera unavailable. Close other camera apps and retry."
            : "Camera or model unavailable. Try Chrome or Edge on HTTPS or localhost. Mouse and touch still work.";
  }
}
$("hands").addEventListener("close", () => {
  if ($("preview").hidden) stopHands();
});
