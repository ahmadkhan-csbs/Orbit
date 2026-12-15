# Orbit • Solar System

[Orbit kholo](https://orbit-lake-nu.vercel.app/) ya [tour chalao](https://orbit-lake-nu.vercel.app/#tour). Planets ki row se koi bhi planet chuno. Keyboard par 1 se 8 bhi use kar sakte ho. **Planet details** mein Origins, Climate aur Orbit now dekho. Venus ke clouds ke neeche uski surface bhi dekh sakte ho.

**Orbit now** mein distance aur speed JPL model se calculate hote hain. Solar wind ki reading NOAA se Earth ke paas ki hai. Earth ke Climate tab mein Get current estimate dabane par map ke center ke coordinates Open-Meteo ko jaate hain. Baaki planets ke liye climate ka scientific summary hai.

[Earth map](https://orbit-lake-nu.vercel.app/#map) mein Dhawadanga search karo. Satellite mein asli imagery aur Streets mein uske upar roads dikhenge. 3D ke liye Mount Everest try karo.

## Computer par kaise chalayein

1. ZIP extract karke Orbit folder VS Code mein kholo. Index file isi folder mein hai.
2. VS Code Live Server se index.html open karo. Python available hai to isi folder mein terminal se neeche wala command bhi chala sakte ho.

    python -m http.server 8000 --bind 127.0.0.1

3. Chrome ya Edge mein http://127.0.0.1:8000 kholo. Live Server use kiya hai to uska diya hua address kholo. Camera ke liye localhost ya HTTPS chahiye. File ko direct double-click karne se model aur map data block ho sakte hain.
4. Explore mein Kolkata kholo. Layers se Streets chuno, phir zoom karke roads aur landmarks dekho. India, Bihar, Gaya, Salt Lake Sector V aur coordinates se bhi search kar sakte ho. Mount Everest preset asli height data dikhata hai. Globe icon se space mein wapas aao.

## Haath se control

Hand controls par click karo, phir Enable camera dabao. Webcam ko seedha rakho. Move ke liye ek haath aur zoom ke liye dono haath camera ke andar rakho.

- Index finger se button par point karo aur 0.8 second ruko. Details scroll karne ke liye panel ke upar ya neeche point karo.
- Do ungliyon se V banao aur side mein swipe karo. Planet badalne ke baad haath neeche karke dobara swipe karo.
- Jab haath par neeli lines aur Move active dikhe, tab khuli hatheli ko move karo. Screen par globe saath mein ghoomega.
- Do khuli hatheliyan paas rakh kar Zoom active aane do. Dheere-dheere door le jao to zoom in hoga. Paas laane se zoom out hoga.
- Dono mutthiyan band karke apni position reset karo, phir hatheli kholo. Is tarah aur zoom kar sakte ho.
- Camera preview ke × se tracking band karo. Tab hide hone par bhi camera band hota hai.
- Mouse se drag, wheel aur double-click bhi chalte hain. Touchscreen par drag aur pinch karo. 3D view mein right-drag se angle badlo. Home dabane se globe reset hoga.

## Project kaise bana

Orbit ka source code [Ahmad Khan ke GitHub repo](https://github.com/ahmadkhan-csbs/Orbit) mein hai. Neeche har file ka kaam aur usme changes karne ka tareeka diya hai.

1. **Globe** — globe.js mein camera se sphere tak ray ka intersection nikala hai. Latitude aur longitude se Earth texture ka pixel milta hai. Clouds aur night lights ke liye alag images hain. Shader sunlight aur atmosphere ka effect banata hai. WebGL disabled ho to JavaScript same views draw karta hai.
2. **Zoom** — app.js current longitude, latitude aur zoom sambhalta hai. Near view mein projection gradually Web Mercator ban jaata hai. Har extra zoom level par world ka pixel size double hota hai. Poore planet ki ek huge photo download karne ki zaroorat nahi padti.
3. **Map** — atlas.js mein MapLibre GL JS satellite imagery ke upar OpenFreeMap ke vector labels, roads, administrative boundaries aur building footprints draw karta hai. Streets mode mein photo ke upar roads aur labels dikhte hain. 3D mode mein building height data available ho to blocks banaye jaate hain. WebGL 2 ke bina raster street tiles aur local labels use hote hain. Street tiles mein labels pehle se printed hote hain.
4. **Pahad** — Mapterhorn ke Terrarium format mein elevation = red × 256 + green + blue / 256 − 32768 metres. MapLibre terrain isi elevation se banta hai. relief.js software mode mein bhi measured elevations par satellite pixels project karta hai. Shape clear dikhane ke liye unchai ko thoda exaggerate kiya gaya hai. Space view par 3D shortcut seedha Everest dikhata hai.
5. **Search** — assets/places.json mein GeoNames ke 34,280 city records aur Natural Earth ke country aur regional records hain. Selected mountains, oceans aur landmarks app.js mein hain. Apni jagah ke liye popular list mein ['Place name', 'Region', longitude, latitude, zoom] add karo. Search box mein coordinates ka order latitude, longitude hai.
6. **Hand tracking** — tracker.js camera ki asli resolution se har frame ko sahi size ke canvas par draw karta hai. Phir MediaPipe Hands Lite ko TensorFlow.js WebAssembly backend par run karta hai. hands.js har haath ke 21 landmarks se khuli hatheli pehchanta hai. Wrist aur palm base ke points ka average movement ke liye use hota hai. Do haath ke beech ka distance zoom update karta hai. Motion smoother banane ke liye chhote changes filter hote hain. Gesture sensitivity adjust karne ke liye motion function mein zoom multiplier 20 aur movement multiplier 1.32 badlo.
7. **Design** — index.html, icons.js aur style.css mein controls, panels aur mobile layout hain. Vendor folder mein runtime, model weights, fonts ke licences aur map engine hain. Koi npm build ya personal API key chahiye nahi.

## Coverage aur privacy

- Internet required hai. Esri ki photos ki date aur sharpness location par depend karti hai. Maximum zoom par 256-pixel tiles ka level 18 use hota hai. Buildings ke actual facades, har ghar ki photo, har gali ka naam aur live video ka coverage guaranteed nahi hai. Streets mode close zoom par sabse useful hai.
- Camera frames aur searches isi browser mein process hote hain. Map providers ko visible area ke tile requests jaate hain. App video record ya upload nahi karta.
- Hardware acceleration on rakhne se smoother rotation aur vector buildings milti hain. Software mode mein flat street tiles aur terrain milta hai. 3D buildings ke liye WebGL 2 aur local map coverage chahiye.
- Camera blocked ho to site ko separate browser tab mein kholo, camera permission check karo aur dusri video call band karo. Camera optional hai. Slow laptop par pehle mouse controls try karo.
- Ye student project personal, noncommercial use ke liye hai. Traffic badhne par public tile providers ki usage policies check karo. Tile servers ko bulk download ya offline prefetch ke liye use mat karo.

## Data, code and acknowledgements

- Planet textures and rings © Solar System Scope by INOVE (CC BY 4.0, https://www.solarsystemscope.com/textures/). Orbit applies lighting and projection. NASA Science, JPL, NOAA and Open-Meteo references are in README.md and the app.
- World Imagery by Esri, Vantor, Earthstar Geographics, and the GIS User Community. See https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9 for terms.
- Earth textures are cropped, combined and color adjusted from Solar System Scope Earth Day, Night and Cloud maps (CC BY 4.0, https://www.solarsystemscope.com/textures/) and NASA Blue Marble via three-globe (https://github.com/vasturiano/three-globe). Illumination and clouds are artistic, not real time.
- EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025). The six resized destination thumbnails are covered by CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/. No commercial use of these layers without appropriate licensing.
- Streets and labels © OpenStreetMap contributors https://www.openstreetmap.org/copyright (ODbL), OpenFreeMap https://openfreemap.org and OpenMapTiles https://openmaptiles.org. Raster tile usage policy at https://operations.osmfoundation.org/policies/tiles/.
- Elevation © Mapterhorn and its data providers, https://mapterhorn.com/attribution.
- Search data are selected, reformatted GeoNames cities15000 records https://www.geonames.org/ (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) with public domain Natural Earth administrative data https://www.naturalearthdata.com. Boundaries are approximate and may be disputed.
- MapLibre GL JS 5.15.0 (BSD-3-Clause), TensorFlow.js 4.22.0 with WASM and hand-pose-detection 2.0.1, MediaPipe handpose-3d lite detector and landmark models v1 (Apache-2.0), Manrope (SIL OFL), fflate 0.8.2 (MIT). See vendor license files and notices. Model source https://www.kaggle.com/models/mediapipe/handpose-3d.
