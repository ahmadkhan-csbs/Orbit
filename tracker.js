// MediaPipe Hands Lite executed with TensorFlow.js. The WASM backend
// does not need graphics acceleration and works alongside a separate WebGL map.
let runtime;
async function localDetector() {
  if (!runtime)
    runtime = (async () => {
      if (!window.tf) await script("vendor/tf.js");
      try {
        if (!tf.wasm) await script("vendor/tf-wasm.js");
        tf.wasm.setWasmPaths(new URL("./vendor/", document.baseURI).href);
        if (!(await tf.setBackend("wasm"))) throw new Error("No WASM");
      } catch {
        await tf.setBackend("cpu");
      }
      await tf.ready();
      if (!window.handPoseDetection) await script("vendor/hands-tf.js");
    })().catch((e) => {
      runtime = null;
      throw e;
    });
  await runtime;
  return makeDetector(document.baseURI);
}
function makeDetector(base) {
  return handPoseDetection.createDetector(handPoseDetection.SupportedModels.MediaPipeHands, {
    runtime: "tfjs",
    modelType: "lite",
    maxHands: 2,
    detectorModelUrl: new URL("vendor/detector/model.json", base).href,
    landmarkModelUrl: new URL("vendor/landmark/model.json", base).href,
  });
}
// A worker may be unavailable on older devices or under a restrictive host policy.
// Keep the same detector and frame-sizing path for the in-page fallback.
async function backgroundDetector() {
  const thread = new Worker(new URL("hand-worker.js", document.baseURI));
  let pending = null,
    ended = false;
  function finish(problem, data) {
    if (!pending) return;
    const { resolve, reject, timer } = pending;
    pending = null;
    clearTimeout(timer);
    if (problem) reject(problem);
    else resolve(data);
  }
  thread.onerror = (e) => {
    e.preventDefault();
    finish(Error("Detector worker failed"));
  };
  thread.onmessage = ({ data }) => finish(data.error ? Error(data.error) : null, data.result);
  function send(message, transfer = [], timeout = 8000) {
    return new Promise((resolve, reject) => {
      if (ended || pending) {
        reject(Error("Detector is busy"));
        return;
      }
      const timer = setTimeout(() => finish(Error("Detector timed out")), timeout);
      pending = { resolve, reject, timer };
      try {
        thread.postMessage(message, transfer);
      } catch (e) {
        finish(e);
      }
    });
  }
  function dispose() {
    ended = true;
    thread.terminate();
    finish(Error("Detector stopped"));
  }
  try {
    await send({ type: "init" }, [], 22000);
  } catch (e) {
    dispose();
    throw e;
  }
  return {
    reset() {},
    dispose,
    background: true,
    estimateHands(input) {
      const { width, height } = input;
      const pixels = input.getContext("2d").getImageData(0, 0, width, height).data.buffer;
      return send({ width, height, pixels }, [pixels]);
    },
  };
}
async function makeTracker() {
  let worker;
  if (typeof Worker !== "undefined") {
    try {
      worker = await backgroundDetector();
    } catch {}
  }
  if (!worker) worker = await localDetector();
  // HandPose reads width/height, whereas getUserMedia populates videoWidth/
  // videoHeight. A CSS-sized <video> can have width === height === 0. Use a
  // persistent, unmirrored canvas with explicit pixel dimensions for inference.
  const input = document.createElement("canvas");
  const pixels = input.getContext("2d", { alpha: false, willReadFrequently: true });
  let tracking = false,
    stopped = false;
  function release() {
    input.width = input.height = 0;
    worker.dispose();
  }
  return {
    get background() {
      return !!worker.background;
    },
    async detectForVideo(frame) {
      const sw = frame.videoWidth ?? frame.width,
        sh = frame.videoHeight ?? frame.height;
      if (stopped || !sw || !sh) return { landmarks: [] };
      const scale = Math.min(1, 640 / Math.max(sw, sh));
      const w = Math.max(1, Math.round(sw * scale)),
        h = Math.max(1, Math.round(sh * scale));
      if (input.width !== w || input.height !== h) {
        input.width = w;
        input.height = h;
        worker.reset();
      }
      tracking = true;
      try {
        pixels.drawImage(frame, 0, 0, w, h);
        let predictions;
        try {
          predictions = await worker.estimateHands(input, { flipHorizontal: false });
        } catch (error) {
          if (!worker.background || stopped) throw error;
          worker.dispose();
          worker = await localDetector();
          if (stopped) return { landmarks: [] };
          predictions = await worker.estimateHands(input, { flipHorizontal: false });
        }
        const landmarks = predictions
          .map(({ keypoints }) => keypoints.map((p) => ({ x: p.x / w, y: p.y / h })))
          .filter(
            (points) =>
              points.length === 21 && points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
          );
        return { landmarks };
      } finally {
        tracking = false;
        if (stopped) release();
      }
    },
    close() {
      if (stopped) return;
      stopped = true;
      if (!tracking) release();
    },
  };
}
