// MediaPipe Hands Lite executed with TensorFlow.js. The WASM backend
// does not need graphics acceleration and works alongside a separate WebGL map.
let runtime;
async function makeTracker() {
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
  const worker = await handPoseDetection.createDetector(
    handPoseDetection.SupportedModels.MediaPipeHands,
    {
      runtime: "tfjs",
      modelType: "lite",
      maxHands: 2,
      detectorModelUrl: new URL("vendor/detector/model.json", document.baseURI).href,
      landmarkModelUrl: new URL("vendor/landmark/model.json", document.baseURI).href,
    },
  );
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
        const predictions = await worker.estimateHands(input, { flipHorizontal: false });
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
