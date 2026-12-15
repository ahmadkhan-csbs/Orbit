# Orbit · Earth Explorer

**[Open Orbit](https://orbit-earth-ahmad-3d.seasonalmuffin66.chatgpt.site/) · [Hinglish guide](GUIDE-HI.md) · [Download the project](https://github.com/ahmadkhan-csbs/Orbit/archive/refs/heads/potfolio-webside.zip)**

Created by [Ahmad Khan](https://github.com/ahmadkhan-csbs).

Rotate Earth with an open palm, spread both hands to zoom in, then switch to street maps or 3D terrain. You can also use a mouse, keyboard or touchscreen without granting camera access.

## Try it

1. Open **Explore** and choose **Kolkata**. In **Layers**, select **Streets** to see roads and landmarks.
2. Search for **Mount Everest** and enable **3D** to see the terrain. Press **Home** to return to Earth.
3. Choose **Hand controls → Enable camera**. Allow camera access in your browser and hold your whole palm in view. Wait for the blue outline before moving.

| Action | Hand controls | Mouse, keyboard or touch |
| --- | --- | --- |
| Move | Move one open palm | Drag or press the arrow keys |
| Zoom in | Move two open palms apart | Scroll up, pinch out or press + |
| Zoom out | Bring two open palms closer | Scroll down, pinch in or press − |
| Pause | Close a hand into a fist | Release the map |
| Stop tracking | Use × in the camera preview | Select **Stop camera** |

Press **/** to search more than 34,000 cities, countries, regions and selected landmarks. Coordinates work in latitude, longitude order. Try `22.5726, 88.3639`.

## Run locally

A static web server is enough. The repository includes the JavaScript libraries, fonts, model weights and WebAssembly files. There is no build step or personal API key.

```sh
git clone https://github.com/ahmadkhan-csbs/Orbit.git
cd Orbit
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). If your system uses `python3`, use that command in place of `python`. VS Code Live Server also works.

Use HTTPS or localhost for the camera. Opening the HTML file directly can block model and data requests. If tracking stalls, open Orbit in a separate tab, check camera permission, close any other app using the camera and retry in good lighting.

## What runs where

- `globe.js` renders Earth, clouds, lighting and atmosphere. `atlas.js` and `relief.js` draw map layers and terrain.
- `app.js` handles navigation, search and the source ZIP. `index.html`, `style.css` and `icons.js` contain the interface.
- `tracker.js` sizes camera frames using their actual video resolution. `hands.js` converts hand landmarks into movement and zoom.
- `assets/` contains textures, a local place index, boundaries, destination previews and the font. `vendor/` contains MapLibre, TensorFlow.js, MediaPipe models, fflate and license notices.
- `files.json` lists the files for the in-app source download. Update it when adding project files.

Camera frames and searches stay in the browser. Orbit requests map tiles for the area in view. Detailed maps and elevation need an internet connection. Satellite imagery is a 2025 mosaic. Building detail varies by location and requires WebGL 2. Devices without graphics acceleration can use the software rendering fallback.

## Test and publish

With Node.js installed, run `node tests/check.cjs` for offline checks of the source archive, maps and model files, simulated gestures and camera frame handling. For a hardware check, move one palm, then show two and change their distance. Confirm that closing the preview releases the camera.

Serve the repository root over HTTPS to publish. For GitHub Pages, use **Settings → Pages → Deploy from a branch**, select `potfolio-webside` and `/ (root)`, then save. Keep the file and folder names intact.

## License and credits

Copyright © 2026 Ahmad Khan. The original Orbit code is covered by the [MIT License](LICENSE). Keep the copyright and permission notice with copies or substantial portions of the code.

The third-party libraries, data and imagery have their own terms. The satellite layer and destination previews use [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH, with modified Copernicus Sentinel data 2025, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). These assets are for noncommercial use under that license.

See the [data sources and acknowledgements](GUIDE-HI.md#data-code-and-acknowledgements) for Solar System Scope, NASA, GeoNames, Natural Earth, OpenStreetMap contributors, OpenFreeMap, OpenMapTiles, Mapterhorn and library credits. Review the tile providers’ usage policies before deploying at scale.
