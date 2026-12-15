// Inference runs entirely on-device. Pixel buffers are transferred, not copied
// between threads. The next frame is requested only after this one finishes.
importScripts("vendor/tf.js", "vendor/tf-wasm.js", "vendor/hands-tf.js", "tracker.js?v=4");
let detector, previousWidth, previousHeight;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      tf.wasm.setWasmPaths(new URL("./vendor/", self.location.href).href);
      if (!(await tf.setBackend("wasm"))) throw Error("WASM unavailable");
      await tf.ready();
      detector = await makeDetector(self.location.href);
      self.postMessage({ ready: true });
      return;
    }
    const { width, height, pixels } = data;
    if (width !== previousWidth || height !== previousHeight) {
      detector.reset();
      previousWidth = width;
      previousHeight = height;
    }
    const input = { width, height, data: new Uint8Array(pixels) };
    const result = await detector.estimateHands(input, { flipHorizontal: false });
    self.postMessage({
      result: result.map(({ keypoints }) => ({ keypoints: keypoints.map(({ x, y }) => ({ x, y })) })),
    });
  } catch (e) {
    self.postMessage({ error: e.message || "Worker failed" });
  }
};
