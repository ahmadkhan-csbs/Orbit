// Orthographic ray / oblate spheroid intersection. The ring plane is tested
// against the near surface, so the far half disappears behind the planet.
const planetRenderer = (() => {
  const profiles = [
    [25, 8, 4, 0, [0.33, 0.3, 0.27]],
    [-15, -12, -8, 0, [1, 0.58, 0.19]],
    [71, 15, 13, 0.003, [0.14, 0.55, 1]],
    [-41, 11, 13, 0.006, [0.92, 0.31, 0.12]],
    [-34, -4, -7, 0.065, [0.65, 0.45, 0.3]],
    [8, 17, 23, 0.096, [0.92, 0.69, 0.37]],
    [23, 14, 76, 0.023, [0.16, 0.77, 0.96]],
    [-50, -14, -20, 0.017, [0.13, 0.32, 1]],
  ];
  const paths = [
    "mercury",
    "venus",
    "earth",
    "mars",
    "jupiter",
    "saturn",
    "uranus",
    "neptune",
    "venus-surface",
    "rings",
  ];
  const src = (i) =>
    i === 2 ? "assets/surface.jpg" : "assets/planets/" + paths[i] + (i === 9 ? ".png" : ".jpg");
  const cache = new Map();
  function load(i) {
    if (!cache.has(i)) {
      const im = new Image();
      im.decoding = "async";
      im.src = src(i);
      cache.set(
        i,
        im
          .decode()
          .then(() => im)
          .catch((e) => {
            cache.delete(i);
            throw e;
          }),
      );
    }
    return cache.get(i);
  }
  const light = [-0.767, 0.524, 0.37];
  // The color and orientation are chosen to expose surface relief and cloud bands.
  const fragment = `precision highp float;
 uniform vec2 size,tilt,latitude;
 uniform float radius,longitude,shape,ringed,earth,rock;
 uniform vec3 glow;
 uniform sampler2D land,band;
 const vec3 sun=vec3(-.767,.524,.37);
 const float PI=3.14159265359;
 void main(){
 vec2 xy=(gl_FragCoord.xy-size*.5)/radius;
 float x=dot(xy,tilt),y=dot(xy,vec2(-tilt.y,tilt.x));
 float c=latitude.x,s=latitude.y;
 float k=1./((1.-shape)*(1.-shape))-1.;
 float q=1.+k*s*s;
 float B=k*y*c*s;
 float disc=B*B-q*(x*x+y*y*(1.+k*c*c)-1.);
 vec3 color=vec3(0.);float alpha=0.,z=-10.;
 float sy=dot(sun.xy,vec2(-tilt.y,tilt.x)),sx=dot(sun.xy,tilt);
 float elev=sy*c+sun.z*s;
 if(disc>=0.){
   z=(sqrt(disc)-B)/q;
   float v=y*c+z*s;
   vec3 n=normalize(vec3(x,y+k*c*v,z+k*s*v));
   vec2 uv=vec2(fract(.5+(longitude+atan(x,z*c-y*s))/(2.*PI)),.5-asin(clamp(v/(1.-shape),-1.,1.))/PI);
   vec3 t=texture2D(land,uv).rgb;
   float l=dot(n,vec3(sx,sy,sun.z));
   float light=.055+1.14*pow(max(0.,l),.60)+.056*smoothstep(-.15,.2,l);
   float rim=pow(max(0.,1.-n.z),3.);
   if(ringed>.5 && v*elev<0. && abs(elev)>.01){
     vec3 p=vec3(x,y,z)-vec3(sx,sy,sun.z)*v/elev;
     float u=(length(p)-1.205)/1.09;
     if(u>0. && u<1.) light*=1.-.65*texture2D(band,vec2(u,.5)).a;
   }
   t=mix(vec3(dot(t,vec3(.25,.62,.13))),t,1.16);
   if(earth>.5) t+=vec3(.0,.07,.13)*smoothstep(.03,.3,t.b-t.r);
   color=t*light+glow*(rim*(.055+max(0.,l)*.52)+.015)*rock;
   color+=vec3(.002,.005,.012);
   alpha=clamp(disc*radius*.58,0.,1.);
 }
 if(ringed>.5 && abs(s)>.0001){
   float rz=-y*c/s;
   float d=length(vec3(x,y,rz));
   if(d>=1.205 && d<2.295 && rz>z){
      vec4 ring=texture2D(band,vec2((d-1.205)/1.09,.5));
      float side=dot(vec3(x,y,rz),vec3(sx,sy,sun.z));
      float shadow=side<0.?smoothstep(.91,1.04,sqrt(max(0.,d*d-side*side))):1.;
      float a=1.-pow(1.-ring.a,clamp(.68/abs(s),1.,4.));
      float lit=mix(.18,1.,shadow)*(.92+.90*sqrt(abs(elev)));
      vec3 rgb=ring.rgb*lit*vec3(1.14,1.085,1.);
      float full=a+alpha*(1.-a);
      color=(rgb*a+color*alpha*(1.-a))/max(.0001,full);
      alpha=full;
   }
 }
 if(alpha<=0.)discard;
 gl_FragColor=vec4(color,alpha);
 }`;
  let canvas = $("world"),
    gl = null,
    program,
    slots = {},
    textures = [],
    cpu = null,
    active = -1,
    loaded = null,
    ring = null;
  function gpu() {
    gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      depth: false,
    });
    if (!gl) throw Error("Software rendering");
    program = gl.createProgram();
    for (const [kind, code] of [
      [gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const sh = gl.createShader(kind);
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program, sh);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const attr = gl.getAttribLocation(program, "v");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
    for (const key of "size tilt latitude radius longitude shape ringed glow earth rock".split(" "))
      slots[key] = gl.getUniformLocation(program, key);
    for (let j = 0; j < 2; j++) {
      gl.activeTexture(gl.TEXTURE0 + j);
      textures[j] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, textures[j]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, j ? gl.CLAMP_TO_EDGE : gl.REPEAT);
      gl.uniform1i(gl.getUniformLocation(program, j ? "band" : "land"), j);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        software();
        window.dispatchEvent(new Event("resize"));
      },
      { once: true },
    );
  }
  function pixels(img, width, height) {
    const a = document.createElement("canvas");
    a.width = width;
    a.height = height;
    const ctx = a.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);
    const result = ctx.getImageData(0, 0, width, height).data;
    a.width = 0;
    return result;
  }
  let mapped, ringPixels, buffer;
  function software() {
    if (gl) {
      let next = canvas.cloneNode();
      canvas.replaceWith(next);
      canvas = next;
    }
    gl = null;
    cpu = canvas.getContext("2d");
    if (loaded) mapped = pixels(loaded, 2048, 1024);
  }
  // The same projection runs in software on browsers where WebGL is unavailable.
  function raster(out, id, map, wide, r, lon, lat, angle) {
    const { width: w, height: h, data } = out;
    const p = profiles[id],
      obl = p[3],
      tint = p[4],
      c = Math.cos(lat),
      s = Math.sin(lat),
      a = Math.cos(angle),
      b = Math.sin(angle);
    const k = 1 / (1 - obl) ** 2 - 1,
      q = 1 + k * s * s;
    const sx = light[0] * a + light[1] * b,
      sy = -light[0] * b + light[1] * a,
      sz = light[2],
      elev = sy * c + sz * s;
    const rings = id === 5 && ringPixels,
      sc = wide / (Math.PI * 2);
    data.fill(0);
    for (let j = 0; j < h; j++) {
      const dy = (h / 2 - j - 0.5) / r;
      for (let i = 0; i < w; i++) {
        const dx = (i + 0.5 - w / 2) / r,
          x = dx * a + dy * b,
          y = -dx * b + dy * a;
        if (!rings && dx * dx + dy * dy > 1) continue;
        const B = k * y * c * s,
          dd = B * B - q * (x * x + y * y * (1 + k * c * c) - 1);
        let z = -10,
          red = 0,
          green = 0,
          blue = 0,
          alpha = 0;
        if (dd >= 0) {
          z = (Math.sqrt(dd) - B) / q;
          const v = y * c + z * s,
            ny = y + k * c * v,
            nz = z + k * s * v,
            norm = 1 / Math.sqrt(x * x + ny * ny + nz * nz);
          const u = ((wide * 0.5 + (lon + Math.atan2(x, z * c - y * s)) * sc) | 0) & (wide - 1);
          const m = clamp(
            (wide * 0.25 - Math.asin(clamp(v / (1 - obl), -1, 1)) * sc) | 0,
            0,
            wide / 2 - 1,
          );
          const o = (m * wide + u) * 4,
            l = (x * sx + ny * sy + nz * sz) * norm;
          let bright = 0.052 + 1.19 * Math.sqrt(Math.max(0, l));
          if (rings && v * elev < 0 && Math.abs(elev) > 0.01) {
            const f = v / elev,
              d = Math.sqrt((x - f * sx) ** 2 + (y - f * sy) ** 2 + (z - f * sz) ** 2);
            if (d > 1.205 && d < 2.295)
              bright *= 1 - (0.65 * ringPixels[4 * Math.floor((2048 * (d - 1.205)) / 1.09) + 3]) / 255;
          }
          const edge = (1 - nz * norm) ** 3 * (0.055 + Math.max(0, l) * 0.52) * 255 + 3;
          const grey = (map[o] + map[o + 1] * 2 + map[o + 2]) * 0.04,
            sea = id === 2 && map[o + 2] - map[o] > 26 ? bright : 0;
          red = (map[o] * 1.16 - grey) * bright + tint[0] * edge + 1;
          green = (map[o + 1] * 1.16 - grey) * bright + tint[1] * edge + sea * 17 + 2;
          blue = (map[o + 2] * 1.16 - grey) * bright + tint[2] * edge + sea * 33 + 3;
          alpha = clamp(dd * r * 0.58, 0, 1);
        }
        if (rings && Math.abs(s) > 0.0001) {
          const rz = (-y * c) / s,
            d2 = x * x + y * y + rz * rz;
          if (rz > z && d2 > 1.205 ** 2 && d2 < 2.295 ** 2) {
            const u = 4 * Math.floor(((Math.sqrt(d2) - 1.205) * 2048) / 1.09);
            const side = x * sx + y * sy + rz * sz;
            const shadow = side < 0 ? smooth(0.91, 1.04, Math.sqrt(Math.max(0, d2 - side * side))) : 1;
            const opacity = 1 - (1 - ringPixels[u + 3] / 255) ** clamp(0.68 / Math.abs(s), 1, 4);
            const blend = alpha * (1 - opacity),
              lit = (0.18 + shadow * 0.82) * (0.92 + 0.9 * Math.sqrt(Math.abs(elev))) * opacity;
            alpha = opacity + blend;
            if (alpha <= 0) continue;
            red = (ringPixels[u] * 1.14 * lit + red * blend) / alpha;
            green = (ringPixels[u + 1] * 1.085 * lit + green * blend) / alpha;
            blue = (ringPixels[u + 2] * lit + blue * blend) / alpha;
          }
        }
        if (alpha <= 0) continue;
        const off = (j * w + i) * 4;
        data[off] = red;
        data[off + 1] = green;
        data[off + 2] = blue;
        data[off + 3] = 255 * alpha;
      }
    }
  }
  async function get(id) {
    const [img, band] = await Promise.all([load(id), id === 5 ? load(9) : null]);
    if (band && !ring) {
      ring = band;
      ringPixels = pixels(ring, 2048, 1);
    }
    return img;
  }
  function select(id, img) {
    active = id;
    loaded = img;
    if (!cpu && !gl)
      try {
        gpu();
      } catch (e) {
        if (gl) console.warn(e);
        software();
      }
    if (gl) {
      for (const [j, im] of [img, id === 5 ? ring : null].entries()) {
        if (!im) continue;
        gl.activeTexture(gl.TEXTURE0 + j);
        if (im.width > 2048) {
          const sm = document.createElement("canvas");
          sm.width = 2048;
          sm.height = 1024;
          sm.getContext("2d").drawImage(im, 0, 0, 2048, 1024);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sm);
        } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      }
    } else mapped = pixels(img, 2048, 1024);
  }
  function draw(lon, lat, zoom, moving) {
    if (active < 0) return;
    const id = active === 8 ? 1 : active,
      p = profiles[id],
      angle = p[2] * D;
    const sw = canvas.clientWidth,
      sh = canvas.clientHeight;
    if (!sw || !sh) return;
    const radius = zoom * (id === 5 ? Math.min(sw / 4.39, sh / 2.48) : Math.min(sw * 0.402, sh * 0.449));
    const scale = gl
      ? Math.min(devicePixelRatio, 1.65, 1850 / Math.max(sw, sh))
      : Math.min(1.6, (moving ? 542 : 1230) / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale)),
      h = Math.max(1, Math.round(sh * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (!gl) {
      if (!buffer || buffer.width !== w || buffer.height !== h) buffer = cpu.createImageData(w, h);
      raster(buffer, id, mapped, 2048, radius * scale, lon * D, lat * D, angle);
      cpu.putImageData(buffer, 0, 0);
      return;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(slots.size, w, h);
    gl.uniform2f(slots.tilt, Math.cos(angle), Math.sin(angle));
    gl.uniform2f(slots.latitude, Math.cos(lat * D), Math.sin(lat * D));
    gl.uniform1f(slots.radius, radius * scale);
    gl.uniform1f(slots.longitude, lon * D);
    gl.uniform1f(slots.shape, p[3]);
    gl.uniform1f(slots.ringed, +(id === 5));
    gl.uniform1f(slots.earth, +(id === 2));
    gl.uniform1f(slots.rock, id === 0 ? 0.38 : 1);
    gl.uniform3fv(slots.glow, p[4]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  async function thumb(i, c) {
    const img = await get(i),
      p = profiles[i],
      ctx = c.getContext("2d");
    c.width = 192;
    c.height = 128;
    const frame = ctx.createImageData(192, 128);
    raster(frame, i, pixels(img, 512, 256), 512, i === 5 ? 44 : 55, p[0] * D, p[1] * D, p[2] * D);
    ctx.putImageData(frame, 0, 0);
  }
  return { profiles, select, get, draw, thumb, software: () => !!cpu };
})();
