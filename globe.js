// Earth is rendered directly from a ray/sphere intersection. At high magnification
// each pixel gradually switches to inverse Web Mercator for a matched map transition.
const $ = (id) => document.getElementById(id),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  D = Math.PI / 180;
const wrap = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
const my = (y) => Math.asinh(Math.tan(clamp(y, -85.05, 85.05) * D)),
  inv = (y) => Math.atan(Math.sinh(y)) / D;
function smooth(a, b, v) {
  let t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
const W = () => innerWidth,
  H = () => innerHeight;
const baseRadius = () =>
  Math.min(
    W() * (W() < 600 ? 0.413 : 0.396),
    H() * (W() < 600 ? 0.302 : 0.36),
    Math.max(100, H() / 2 - (W() < 600 ? 174 : 106)),
    460,
  );
const homeZ = () => Math.log2((baseRadius() * Math.PI * 2) / 512);
const state = {
  x: 76,
  y: 18,
  z: homeZ(),
  pitch: 0,
  bearing: 0,
  clouds: true,
  labels: true,
  terrain: false,
  streets: false,
};
const world = () => 512 * Math.pow(2, state.z);
const radius = () => world() / (Math.PI * 2);
function globePoint(x, y) {
  const xx = (x - W() / 2) / radius(),
    yy = (H() / 2 - y) / radius(),
    zl = xx * xx + yy * yy;
  if (zl > 1) return null;
  const zz = Math.sqrt(1 - zl),
    a = state.y * D;
  const lon = Math.atan2(xx, zz * Math.cos(a) - yy * Math.sin(a)) / D;
  const lat = Math.asin(clamp(yy * Math.cos(a) + zz * Math.sin(a), -1, 1)) / D;
  const t = smooth(homeZ() + 0.23, Math.max(3.6, homeZ() + 1.15), state.z);
  return [wrap(state.x + lon * (1 - t) + (xx / D) * t), lat * (1 - t) + inv(my(state.y) + yy) * t];
}
function drawSpace() {
  const c = $("stars"),
    k = Math.min(devicePixelRatio, 2),
    w = W(),
    h = H();
  c.width = w * k;
  c.height = h * k;
  const a = c.getContext("2d");
  a.scale(k, k);
  let seed = 517;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const spot = (x, y, r, g) => {
    const p = a.createRadialGradient(x, y, 0, x, y, r);
    p.addColorStop(0, g);
    p.addColorStop(1, "transparent");
    a.fillStyle = p;
    a.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 420; i++) {
    let x = rnd() * w,
      y = h * 0.93 - (0.87 * h * x) / w + (rnd() + rnd() + rnd() - 1.5) * h * 0.34;
    spot(x, y, 30 + rnd() * 160, i % 5 ? "rgba(48,87,164,.036)" : "rgba(115,94,164,.045)");
  }
  for (let i = 0; i < (w * h) / 185; i++) {
    let x = rnd() * w,
      y = rnd() * h;
    if (i % 3 === 0) y = h * 0.93 - (0.87 * h * x) / w + (rnd() + rnd() + rnd() - 1.5) * h * 0.34;
    const bright = Math.pow(rnd(), 8),
      r = 0.22 + 0.83 * bright;
    if (r > 0.9 && rnd() > 0.73) spot(x, y, 6, "rgba(118,180,255,.46)");
    a.beginPath();
    a.arc(x, y, r, 0, Math.PI * 2);
    a.fillStyle =
      "rgba(" +
      (rnd() < 0.25 ? "171,205,255" : "235,242,255") +
      "," +
      (0.14 + rnd() * 0.46 + bright * 0.28) +
      ")";
    a.fill();
  }
}
const globe = (() => {
  const c = $("earth");
  let gl,
    pg,
    images,
    ready = false,
    cpu,
    buffer,
    tex = [],
    drawn = "",
    slots = {},
    fallback = false;
  const shader = `precision highp float;
 uniform vec2 viewport,center;
 uniform float radius,clouds,flatness;
 uniform sampler2D day,weather,night;
 const float PI=3.14159265359;
 void main(){
   vec2 p=(gl_FragCoord.xy-viewport*.5)/radius;
   float rr=dot(p,p);if(rr>1.0)discard;
   vec3 n=vec3(p,sqrt(1.-rr));
   float s=sin(center.y),c=cos(center.y);
   vec2 geo=vec2(atan(n.x,n.z*c-n.y*s),asin(clamp(n.y*c+n.z*s,-1.,1.)));
   float m=log(tan(PI*.25+center.y*.5));
   geo=mix(geo,vec2(p.x,2.*atan(exp(m+p.y))-PI*.5),flatness);
   vec2 uv=vec2(fract(.5+(center.x+geo.x)/(2.*PI)),.5-geo.y/PI);
   vec3 land=texture2D(day,uv).rgb;
   float cloud=texture2D(weather,uv).r*clouds*(1.-flatness);
   float shadow=texture2D(weather,uv+vec2(-.0025,-.0015)).r*clouds*(1.-flatness);
   float lit=dot(normalize(vec3(-.79,.38,.58)),n);
   float sun=mix(smoothstep(-.14,.26,lit),1.,flatness);
   vec3 surface=pow(land,vec3(1.09,1.04,.98))*vec3(.94,.99,1.055);
   float ocean=smoothstep(.09,.35,land.b-land.r);
   float spec=pow(max(0.,dot(n,normalize(vec3(-.39,.23,1.)))),31.);
   surface+=ocean*(vec3(.005,.04,.095)+spec*vec3(.17,.23,.26))*(1.-flatness);
   surface*=1.-shadow*.34;
   surface=mix(surface,vec3(.98,.998,1.),clamp(pow(cloud,.83)*1.18,0.,.995));
   surface*=mix(.57+.40*max(lit,0.),1.,flatness);
   float lights=texture2D(night,uv).r;
   vec3 city=vec3(1.,.64,.235)*pow(lights,.8)*1.43;
   vec3 dark=vec3(.003,.011,.034)+vec3(.04,.055,.082)*land+city+cloud*vec3(.03,.05,.078);
   vec3 color=mix(dark,surface,sun);
   float rim=pow(1.-n.z,2.8);
   color+=vec3(.12,.48,1.)*rim*(.58+.63*sun)+vec3(.46,.74,1.)*pow(1.-n.z,11.);
   color+=vec3(.018,.062,.135)*sun*pow(1.-n.z,1.18);
   gl_FragColor=vec4(color,clamp((1.-rr)*radius,0.,1.));
 }`;
  function boot() {
    gl = c.getContext("webgl", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw Error("No WebGL");
    pg = gl.createProgram();
    for (let [type, src] of [
      [gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"],
      [gl.FRAGMENT_SHADER, shader],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(pg, s);
    }
    gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw Error("Globe link error");
    gl.useProgram(pg);
    let loc = gl.getAttribLocation(pg, "a");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc);
    for (const k of ["viewport", "center", "radius", "clouds", "flatness", "day", "weather", "night"])
      slots[k] = gl.getUniformLocation(pg, k);
    for (let i = 0; i < 3; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      let t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      let im = images[i];
      if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < im.width) {
        const sm = document.createElement("canvas");
        sm.width = 2048;
        sm.height = 1024;
        sm.getContext("2d").drawImage(im, 0, 0, 2048, 1024);
        im = sm;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(slots[["day", "weather", "night"][i]], i);
    }
  }
  function cpuBoot() {
    fallback = true;
    let el = c.cloneNode();
    c.replaceWith(el);
    cpu = el.getContext("2d");
    tex = images.map((im) => {
      const b = document.createElement("canvas");
      b.width = 4096;
      b.height = 2048;
      let a = b.getContext("2d");
      a.drawImage(im, 0, 0, 4096, 2048);
      return a.getImageData(0, 0, 4096, 2048).data;
    });
  }
  function renderCPU(el, r, flat) {
    const w = el.width,
      h = el.height;
    if (!buffer || buffer.width !== w || buffer.height !== h) buffer = cpu.createImageData(w, h);
    const data = buffer.data,
      ca = Math.cos(state.y * D),
      sa = Math.sin(state.y * D),
      merc = my(state.y),
      k = 2048 / Math.PI;
    data.fill(0);
    for (let j = Math.max(0, Math.floor(h / 2 - r)); j < Math.min(h, h / 2 + r); j++) {
      const y = (h / 2 - j - 0.5) / r,
        dx = Math.sqrt(Math.max(0, 1 - y * y)) * r,
        fy = inv(merc + y) * D;
      for (let i = Math.max(0, Math.floor(w / 2 - dx)); i < Math.min(w, w / 2 + dx); i++) {
        let x = (i + 0.5 - w / 2) / r,
          z = Math.sqrt(Math.max(0, 1 - y * y - x * x));
        const u =
          (2048 + (((state.x * D + Math.atan2(x, z * ca - y * sa) * (1 - flat) + x * flat) * k) | 0)) &
          4095;
        const v = clamp(
          1024 - (((Math.asin(clamp(y * ca + z * sa, -1, 1)) * (1 - flat) + fy * flat) * k) | 0),
          0,
          2047,
        );
        const t = 4 * (v * 4096 + u),
          l = -0.79 * x + 0.38 * y + 0.58 * z,
          day = flat + (1 - flat) * smooth(-0.14, 0.26, l),
          rim = (1 - z) ** 2.9;
        const cloud = state.clouds ? Math.min(1, tex[1][t] / 222) * (1 - flat) : 0,
          lit = tex[2][t] * (1 - day) * 1.4,
          at = (j * w + i) * 4;
        const f = day * (flat + (1 - flat) * (0.58 + 0.37 * Math.max(0, l)));
        data[at] = f * (tex[0][t] * (1 - cloud) + cloud * 249) + lit + rim * 63;
        data[at + 1] =
          f * (tex[0][t + 1] * (1 - cloud) * 1.035 + cloud * 254) + lit * 0.65 + rim * 146 + 4;
        data[at + 2] =
          f * (tex[0][t + 2] * (1 - cloud) * 1.095 + cloud * 255) + lit * 0.3 + rim * 255 + 11;
        data[at + 3] = 255;
      }
    }
    cpu.putImageData(buffer, 0, 0);
  }
  function paint(moving = false) {
    if (!ready) return;
    const r = radius(),
      f = smooth(homeZ() + 0.23, Math.max(3.6, homeZ() + 1.15), state.z);
    const ratio = fallback
      ? Math.min(1, (moving ? 580 : 1640) / Math.max(W(), H()))
      : Math.min(2, Math.max(1.25, devicePixelRatio));
    const id = [W(), H(), ratio, state.x, state.y, state.z, state.clouds].join(":");
    if (id === drawn) return;
    drawn = id;
    const el = $("earth"),
      w = Math.round(W() * ratio),
      h = Math.round(H() * ratio);
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    if (state.z <= 3.4)
      Object.assign($("glow").style, {
        width: 2 * r + "px",
        height: 2 * r + "px",
        left: "50%",
        top: "50%",
      });
    if (fallback) return renderCPU(el, r * ratio, f);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(slots.viewport, w, h);
    gl.uniform2f(slots.center, state.x * D, state.y * D);
    gl.uniform1f(slots.radius, r * ratio);
    gl.uniform1f(slots.clouds, +state.clouds);
    gl.uniform1f(slots.flatness, f);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  async function init() {
    drawSpace();
    images = await Promise.all(
      ["surface", "clouds", "lights"].map((n) => {
        const im = new Image();
        im.src = "assets/" + n + ".jpg";
        return im.decode().then(() => im);
      }),
    );
    try {
      boot();
    } catch (e) {
      if (e.message !== "No WebGL") console.warn(e);
      cpuBoot();
    }
    ready = true;
    paint();
    $("loader").hidden = true;
  }
  return { init, paint, software: () => fallback };
})();
