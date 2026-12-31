# Orbit · Interactive Solar System

**[Explore Orbit](https://orbit-lake-nu.vercel.app/) · [Play the tour](https://orbit-lake-nu.vercel.app/#tour) · [Earth map](https://orbit-lake-nu.vercel.app/#map) · [Hinglish guide](GUIDE-HI.md) · [Download the source](https://github.com/ahmadkhan-csbs/Orbit/archive/refs/heads/potfolio-webside.zip)**

Created by [Ahmad Khan](https://github.com/ahmadkhan-csbs).

Rotate Saturn until its rings pass edge-on, look beneath Venus’s clouds and fly down to a city on Earth. Orbit runs in the browser with an optional webcam, a mouse, a keyboard or a touchscreen.

[![Saturn with its rings and the eight-planet navigation tray](docs/preview.jpg)](https://orbit-lake-nu.vercel.app/)

## Try it

1. Pick a planet or press 1–8. **Planet details** covers formation, the interior, atmosphere, climate, moons, water, possible life and exploration. Try [Mars](https://orbit-lake-nu.vercel.app/#mars) or [Venus](https://orbit-lake-nu.vercel.app/#venus).
2. Open **[Orbits](https://orbit-lake-nu.vercel.app/#orbits)** and speed up time to compare the planets. Return to the current time to see estimated positions.
3. Open **Earth map** and try [Dhawadanga](https://orbit-lake-nu.vercel.app/#map=24.7319,87.7461,17), [Kolkata streets](https://orbit-lake-nu.vercel.app/#map=22.5725,88.3497,15,streets) or [Everest in 3D](https://orbit-lake-nu.vercel.app/#map=27.9881,86.925,11.75,3d). Right-drag to tilt with WebGL. A map link accepts latitude, longitude, zoom and an optional `streets` or `3d` mode.
4. Choose **Hand controls → Enable camera**. Allow access, show your whole hand and wait for the tracking outline. Use a well-lit background.

| Action | Hand controls | Mouse, keyboard or touch |
| --- | --- | --- |
| Choose planet | Swipe sideways with two fingers in a V | Click the planet or press 1–8 |
| Select | Point one index finger at a button for 0.8 seconds | Click or tap |
| Read more | Point near the top or bottom of a long panel | Scroll |
| Move | Move one open palm | Drag or press the arrow keys |
| Zoom in | Move two open palms apart | Scroll up, pinch out or press + |
| Zoom out | Bring two open palms closer | Scroll down, pinch in or press − |
| Pause | Close a hand into a fist | Release the map |
| Stop tracking | Use × in the camera preview | Select **Stop camera** |

Press **/** to search more than 34,000 cities, countries, regions and selected landmarks. Coordinates work in latitude, longitude order. Try `22.5726, 88.3639` or paste the map readout, such as `33.8700° S  151.2000° E`. The Earth map supports latitudes from 84° S to 84° N and longitudes up to 180° east or west.

## Run locally

A static web server is enough. The repository includes the JavaScript libraries, fonts, model weights and WebAssembly files. There is no build step or personal API key.

```sh
git clone https://github.com/ahmadkhan-csbs/Orbit.git
cd Orbit
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). If your system uses `python3`, use that command in place of `python`. VS Code Live Server also works.

Use HTTPS or localhost for the camera. Opening the HTML file directly can block model and data requests. If tracking stalls, open Orbit in a separate tab, check camera permission, close any other app using the camera and retry in good lighting.

## Science and observations

The [NASA](https://science.nasa.gov/solar-system/planets/) references for each world are in `assets/planet-facts.json`. Temperatures and weather descriptions are climate references. Under **Orbit now**, distances, speeds and light travel times are estimates calculated from [JPL orbital elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) for 1800–2050. The orbits diagram compresses scale. Lighting, spin speed and rings are illustrative.

[NOAA SWPC](https://www.spaceweather.gov/products/solar-wind) provides timestamped solar wind readings near Earth. **Climate → Get current estimate** on Earth sends the center of the Earth map to [Open-Meteo](https://open-meteo.com/) for modeled local weather. Other planets have no live weather feed in Orbit.

## What runs where

- `solar.js`, `solar.css` and `planet-renderer.js` provide navigation, WebGL rendering and a software fallback. `orbits.js` and `instruments.js` drive the orbital calculations and details.
- `air-controls.js` handles pointing and swipes. `hand-worker.js` runs hand detection off the main thread where supported.

- `globe.js` renders Earth, clouds, lighting and atmosphere. `atlas.js` and `relief.js` draw map layers and terrain.
- `app.js` handles navigation, search and the source ZIP. `index.html`, `style.css` and `icons.js` contain the interface.
- `tracker.js` sizes camera frames using their actual video resolution. `hands.js` converts hand landmarks into movement and zoom.
- `assets/` contains textures, a local place index, boundaries, destination previews and the font. `vendor/` contains MapLibre, TensorFlow.js, MediaPipe models, fflate and license notices.
- `files.json` lists the files for the in-app source download. Update it when adding project files.

Camera frames and searches stay in the browser. Orbit requests map tiles for the area in view. Detailed maps and elevation need an internet connection. Photography varies by place and date. The map stops at zoom 17, equivalent to level 18 for 256-pixel imagery tiles. Streets overlays the photography so areas with few mapped roads still have context. Building detail varies by location and requires WebGL 2. Devices without graphics acceleration can use the software rendering fallback.

## Test and publish

With Node.js installed, run `node tests/check.cjs` for offline checks of the source archive, maps and model files, simulated gestures and camera frame handling. For a hardware check, move one palm, then show two and change their distance. Confirm that closing the preview releases the camera.

Serve the repository root over HTTPS to publish. For GitHub Pages, use **Settings → Pages → Deploy from a branch**, select `potfolio-webside` and `/ (root)`, then save. Keep the file and folder names intact.

## License and credits

Copyright © 2026 Ahmad Khan. The original Orbit code is covered by the [MIT License](LICENSE). Keep the copyright and permission notice with copies or substantial portions of the code.

The third-party libraries, data and imagery have their own terms. The planetary textures and Saturn’s rings come from [Solar System Scope](https://www.solarsystemscope.com/textures/) (INOVE, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), displayed with custom shading, geometry and rotation.

Map imagery is streamed on demand from [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9), credited to Esri, Vantor, Earthstar Geographics, and the GIS User Community. No basemap tiles are included in this repository or its ZIP. Review the provider’s terms before reuse.

The six Earth destination previews use [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH, with modified Copernicus Sentinel data 2025, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). These assets are for noncommercial use under that license.

See the [data sources and acknowledgements](GUIDE-HI.md#data-code-and-acknowledgements) for Solar System Scope, NASA, GeoNames, Natural Earth, OpenStreetMap contributors, OpenFreeMap, OpenMapTiles, Mapterhorn and library credits. Review the tile providers’ usage policies before deploying at scale.
