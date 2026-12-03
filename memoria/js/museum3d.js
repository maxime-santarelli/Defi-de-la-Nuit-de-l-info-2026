/* Native WebGL gallery: independent renderer, geometry, movement and existing archive UI. */
'use strict';
(() => {
  const { exhibits } = window.MemoriaData;
  const architecture = window.MemoriaArchitecture,
    layout = architecture.rooms;
  const $ = (id) => document.getElementById(id),
    root = $('museum3d'),
    canvas = $('museum-view');
  const map = $('m3-map'),
    mapCtx = map.getContext('2d');
  const arcadeDialog = $('arcade-dialog'),
    arcadeFrame = $('arcade-frame'),
    arcadeExit = $('arcade-exit');
  const walls = [],
    panels = [],
    obstacles = [],
    meshes = [],
    beams = [],
    projections = [],
    keys = new Set(),
    held = new Set();
  const batches = new Map(),
    illustrations = new Map();
  let gl,
    ctx,
    program,
    loc,
    white,
    surfaceAtlas,
    active = false,
    origin,
    raf,
    last = 0,
    near = null,
    nearArcade = false,
    drag = null,
    initialized = false,
    previousRoom = '';
  let p = architecture.spawn(),
    softwareView = '';
  const sculpturePosition = { x: 0, y: 1.75, z: architecture.atrium.z };
  const projectionFinish = { hologram: 7, beam: 8 };
  let projectionTime = 0;
  let surfaceReady = false;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rgb(s) {
    return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  }
  function faceNormal(a, b, c) {
    const [ux, uy, uz] = b.map((value, i) => value - a[i]);
    const [vx, vy, vz] = c.map((value, i) => value - a[i]);
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...normal) || 1;
    return normal.map((value) => value / length);
  }
  function blendedColor(base, tint, opacity) {
    const channels = base.map((value, index) => Math.round((value * 0.41 + tint[index] * 0.59) * 255));
    return `rgba(${channels.join(',')},${opacity})`;
  }
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function uploadTexture(t, c) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function makeTexture(w, h, paint, asset) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const brush = c.getContext('2d');
    const image = asset && illustrations.get(asset);
    const renderer = gl;
    const target = renderer ? renderer.createTexture() : c;
    const repaint = () => {
      paint(brush, w, h, image?.naturalWidth ? image : null);
      softwareView = '';
      if (renderer && gl === renderer && !gl.isContextLost()) uploadTexture(target, c);
    };
    repaint();
    if (image && !image.naturalWidth) image.addEventListener('load', repaint, { once: true });
    return target;
  }
  function loadIllustrations() {
    if (illustrations.size) return;
    const localFile = location.protocol === 'file:';
    const paths = [
      ...layout.map((room) => room.id),
      'sculpture',
      'planetarium',
      'rotunda-celestial',
      'rotunda-botanical',
      'surface-atlas',
      ...exhibits.map((e) => 'event:' + e.id),
    ];
    for (const name of paths) {
      const image = new Image();
      illustrations.set(name, image);
      if (!localFile) image.src = 'assets/' + name.replace('event:', 'events/') + '.webp';
    }
    if (!localFile) return;
    // Browsers block uploading file:// images to WebGL as textures.
    const bundle = document.createElement('script');
    bundle.src = 'assets/local-textures.js';
    bundle.onload = () => {
      for (const [name, image] of illustrations) {
        const source = window.MemoriaLocalTextures?.[name];
        if (source) image.src = source;
      }
      delete window.MemoriaLocalTextures;
      bundle.remove();
    };
    document.head.append(bundle);
  }

  function makeSurfaceAtlas() {
    return makeTexture(
      1024,
      1024,
      (brush, width, height, image) => {
        if (image) brush.drawImage(image, 0, 0, width, height);
        else {
          brush.fillStyle = '#808080';
          brush.fillRect(0, 0, width, height);
        }
        surfaceReady = Boolean(image);
      },
      'surface-atlas',
    );
  }
  function quad(a, b, c, d, color, tex = white, finish = 0, cullBackfaces = false) {
    if (gl) {
      const materials = batches.get(tex) ?? new Map();
      if (!batches.has(tex)) batches.set(tex, materials);
      const key = color + '/' + finish;
      const batch = materials.get(key) ?? { data: [], color: rgb(color), finish };
      if (!materials.has(key)) materials.set(key, batch);
      const n = faceNormal(a, b, c);
      batch.data.push(
        ...a,
        0,
        0,
        ...n,
        ...b,
        1,
        0,
        ...n,
        ...c,
        1,
        1,
        ...n,
        ...a,
        0,
        0,
        ...n,
        ...c,
        1,
        1,
        ...n,
        ...d,
        0,
        1,
        ...n,
      );
      return;
    }
    const beam = finish === projectionFinish.beam;
    const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const step = tex === white ? 1.62 : 0.69;
    const nx = Math.max(1, Math.ceil(Math.hypot(...a.map((v, i) => v - b[i])) / step));
    const ny = Math.max(1, Math.ceil(Math.hypot(...a.map((v, i) => v - d[i])) / step));
    const pt = (u, v) => [...lerp(lerp(a, b, u), lerp(d, c, u), v), u, v];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const verts = [
          pt(i / nx, j / ny),
          pt((i + 1) / nx, j / ny),
          pt((i + 1) / nx, (j + 1) / ny),
          pt(i / nx, (j + 1) / ny),
        ];
        meshes.push({
          verts,
          color: beam ? blendedColor(rgb(color), rgb(color), 0.16) : color,
          beam,
          cullBackfaces,
          tex,
          minZ: Math.min(...verts.map((v) => v[2])),
          maxZ: Math.max(...verts.map((v) => v[2])),
        });
      }
  }
  function sealGeometry() {
    for (const [tex, materials] of batches) {
      for (const { data, color, finish } of materials.values()) {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        const collection = finish === projectionFinish.beam ? beams : meshes;
        collection.push({ buf, color, tex, finish, count: data.length / 8 });
      }
    }
    batches.clear();
  }
  function floor(x1, z1, x2, z2, y, color, finish = 0) {
    quad([x1, y, z1], [x2, y, z1], [x2, y, z2], [x1, y, z2], color, white, finish);
  }
  function wall(x1, z1, x2, z2, color, height, solid, finish = 0) {
    quad([x1, 0, z1], [x2, 0, z2], [x2, height, z2], [x1, height, z1], color, white, finish);
    if (solid) walls.push({ x1, z1, x2, z2 });
  }
  function box(x, z, w, d, h, color, y = 0, finish = 0) {
    const a = x - w / 2,
      b = x + w / 2,
      c = z - d / 2,
      e = z + d / 2;
    quad([a, y, c], [b, y, c], [b, y + h, c], [a, y + h, c], color, white, finish);
    quad([b, y, c], [b, y, e], [b, y + h, e], [b, y + h, c], color, white, finish);
    quad([b, y, e], [a, y, e], [a, y + h, e], [b, y + h, e], color, white, finish);
    quad([a, y, e], [a, y, c], [a, y + h, c], [a, y + h, e], color, white, finish);
    floor(a, c, b, e, y + h, color, finish);
    if (y > 0) floor(a, c, b, e, y, color, finish);
  }
  function lineText(ctx, text, x, y, max, lineHeight, maxLines = 3) {
    let line = '',
      n = 0;
    for (const word of text.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > max && line) {
        ctx.fillText(line, x, y);
        y += lineHeight;
        n++;
        line = word;
        if (n >= maxLines) return y;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, y);
    return y + lineHeight;
  }
  function signTexture(title, sub, tint) {
    return makeTexture(sub ? 512 : 1024, sub ? 256 : 128, (c, w, h) => {
      c.fillStyle = '#242426';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = tint;
      c.lineWidth = 2;
      c.strokeRect(9, 9, w - 18, h - 18);
      c.fillStyle = '#f6eee0';
      c.font = sub ? '46px Georgia, serif' : '64px Georgia, serif';
      lineText(c, title, sub ? 27 : 38, sub ? 86 : 86, w - 70, 52, 2);
      if (sub) {
        c.fillStyle = tint;
        c.font = '23px sans-serif';
        lineText(c, sub, 29, 183, w - 58, 27, 2);
      }
    });
  }
  function arcadeTexture() {
    return makeTexture(512, 256, (c, w, h) => {
      c.fillStyle = '#111d21';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#466d64';
      c.lineWidth = 2;
      c.strokeRect(12, 12, w - 24, h - 24);
      c.fillStyle = '#9bdbc2';
      c.textAlign = 'center';
      c.font = '26px monospace';
      c.fillText('JEU DE PLATEFORME', w / 2, 57);
      for (const [x, y, width] of [
        [48, 176, 120],
        [184, 139, 114],
        [319, 102, 139],
      ]) {
        c.fillStyle = '#2c5355';
        c.fillRect(x, y, width, 16);
        c.fillStyle = '#9bdbc2';
        c.fillRect(x, y, width, 4);
      }
      c.fillStyle = '#e6bb7c';
      c.fillRect(267, 118, 16, 21);
      c.font = '20px monospace';
      c.fillText('E / JOUER', w / 2, 225);
    });
  }
  function drawCover(c, image, x, y, w, h, anchor = 0.47) {
    const cropW = Math.min(image.width, (image.height * w) / h);
    const cropH = Math.min(image.height, (image.width * h) / w);
    c.drawImage(
      image,
      (image.width - cropW) / 2,
      (image.height - cropH) * anchor,
      cropW,
      cropH,
      x,
      y,
      w,
      h,
    );
  }
  function exhibitTexture(e, tint) {
    return makeTexture(
      512,
      512,
      (c, w, h, image) => {
        const gradient = c.createLinearGradient(0, 0, 0, h);
        gradient.addColorStop(0, '#2c2726');
        gradient.addColorStop(1, '#181b21');
        c.fillStyle = gradient;
        c.fillRect(0, 0, w, h);
        if (image) drawCover(c, image, 10, 10, 492, 271);
        const status = e.era === 'future' ? 'Futur imaginé' : 'Fait documenté';
        c.fillStyle = tint;
        c.font = 'bold 19px sans-serif';
        c.fillText(status, 25, 313);
        c.fillStyle = '#f6f0e2';
        c.font = '46px Georgia, serif';
        c.fillText(e.year, 25, 363);
        c.font = '32px Georgia, serif';
        lineText(c, e.title, 25, 406, w - 50, 33, 3);
      },
      'event:' + e.id,
    );
  }
  function muralTexture(room, asset, square = false) {
    return makeTexture(
      512,
      square ? 512 : 256,
      (c, w, h, image) => {
        c.fillStyle = '#232125';
        c.fillRect(0, 0, w, h);
        if (image) drawCover(c, image, 6, 6, w - 12, h - 12);
        c.strokeStyle = room.tint;
        c.lineWidth = 2;
        c.strokeRect(5, 5, w - 10, h - 10);
      },
      asset,
    );
  }
  function panelX(x, z, y, w, h, side, tex) {
    const a = z + (side * w) / 2,
      b = z - (side * w) / 2;
    quad([x, y, a], [x, y, b], [x, y + h, b], [x, y + h, a], '#ffffff', tex);
  }
  function panelZ(z, x, y, w, h, tex, reversed = false) {
    const direction = reversed ? -1 : 1,
      a = x - (direction * w) / 2,
      b = x + (direction * w) / 2;
    quad([a, y, z], [b, y, z], [b, y + h, z], [a, y + h, z], '#ffffff', tex);
  }
  const sculptureScale = 1.72;
  const decode = (base64) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  function cylinder(x, z, y, radius, height, side, top, finish = 3) {
    const segments = 16;
    for (let i = 0; i < segments; i++) {
      const angle = (i * 2 * Math.PI) / segments,
        next = ((i + 1) * 2 * Math.PI) / segments;
      const a = x + Math.sin(angle) * radius,
        b = z + Math.cos(angle) * radius;
      const c = x + Math.sin(next) * radius,
        d = z + Math.cos(next) * radius;
      quad([a, y, b], [c, y, d], [c, y + height, d], [a, y + height, b], side, white, 2, true);
      quad(
        [x, y + height, z],
        [a, y + height, b],
        [c, y + height, d],
        [c, y + height, d],
        top,
        white,
        finish,
        true,
      );
    }
  }

  function buildProjectors(projection, deck, radius) {
    const { x, y, z, tint } = projection;
    for (let i = 0; i < 3; i++) {
      const angle = 0.35 + (i * 2 * Math.PI) / 3;
      const dx = Math.sin(angle),
        dz = Math.cos(angle);
      const emitterX = x + dx * radius,
        emitterZ = z + dz * radius;
      cylinder(emitterX, emitterZ, deck, 0.089, 0.085, '#283639', '#84795f');
      cylinder(emitterX, emitterZ, deck + 0.085, 0.061, 0.023, '#3a5358', tint, 4);
      const origin = [emitterX, deck + 0.111, emitterZ];
      const target = [x + dx * 0.16, y + 0.06, z + dz * 0.16];
      projectBeam(origin, target, [dz, 0, -dx], tint);
      projectBeam(origin, target, [dx, 0, dz], tint);
    }
  }

  function projectBeam(origin, target, direction, tint) {
    const edge = (point, width) => point.map((value, index) => value + direction[index] * width);
    quad(
      edge(origin, -0.02),
      edge(origin, 0.02),
      edge(target, 0.098),
      edge(target, -0.098),
      tint,
      white,
      projectionFinish.beam,
    );
  }

  function addProjection(placement, draw) {
    const vertices = [],
      faces = [];
    const tint = rgb(placement.tint);
    draw((a, b, c, d, color) => {
      const base = rgb(color);
      if (gl) {
        const normal = faceNormal(a, b, c);
        for (const point of [a, b, c, a, c, d]) vertices.push(...point, ...normal, ...base);
      } else {
        faces.push({
          verts: [a, b, c, d],
          tex: white,
          hologram: true,
          color: blendedColor(base, tint, 0.61),
        });
      }
    });
    const projection = { ...placement, tint, tex: white, faces, count: vertices.length / 9 };
    if (gl) {
      projection.vertices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, projection.vertices);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    }
    projections.push(projection);
  }

  function buildSculpture() {
    const model = window.MemoriaSculpture;
    if (!model) return;
    const { x, z } = sculpturePosition;
    obstacles.push({ x, z, radius: 1.24 });
    cylinder(x, z, 0, 0.91, 0.12, '#293631', '#39453b');
    cylinder(x, z, 0.12, 0.72, 0.47, '#28342e', '#39453b');
    cylinder(x, z, 0.59, 0.78, 0.045, '#b99964', '#d1b785');
    cylinder(x, z, 0.635, 0.77, 0.072, '#313b33', '#4b5647');
    const placement = {
      ...sculpturePosition,
      tint: '#95ebee',
      phase: 0.34,
      speed: 0.38,
      scale: sculptureScale,
    };
    buildProjectors(placement, 0.708, 0.63);
    const tint = rgb(placement.tint);

    if (gl) {
      const vertices = gl.createBuffer(),
        indices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, decode(model.vertices), gl.STATIC_DRAW);
      const indexData = decode(model.indices);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexData, gl.STATIC_DRAW);
      const tex = makeTexture(
        512,
        512,
        (c, w, h, image) => {
          c.fillStyle = '#bc9d65';
          c.fillRect(0, 0, w, h);
          if (image) c.drawImage(image, 0, 0, w, h);
        },
        'sculpture',
      );
      projections.push({ ...placement, tint, vertices, indices, tex, count: indexData.byteLength / 2 });
      return;
    }
    const data = new DataView(decode(model.software).buffer),
      faces = [];
    for (let offset = 0; offset < data.byteLength; offset += 21) {
      const verts = Array.from({ length: 3 }, (_, vertex) =>
        Array.from(
          { length: 3 },
          (_, axis) => (data.getInt16(offset + 6 * vertex + 2 * axis, true) / 32767) * sculptureScale,
        ),
      );
      const base = [18, 19, 20].map((index) => data.getUint8(offset + index) / 255);
      faces.push({
        verts,
        color: blendedColor(base, tint, 0.74),
        tex: white,
        cullBackfaces: true,
        hologram: true,
      });
    }
    projections.push({ ...placement, tint, faces });
  }
  function projectionPose(projection) {
    const angle = projection.phase + projectionTime * projection.speed;
    return {
      x: projection.x,
      y: projection.y + Math.sin(projectionTime * 1.55) * 0.045,
      z: projection.z,
      sin: Math.sin(angle),
      cos: Math.cos(angle),
    };
  }
  function build() {
    white = makeTexture(2, 2, (c) => {
      c.fillStyle = 'white';
      c.fillRect(0, 0, 2, 2);
    });
    architecture.build({
      quad,
      floor,
      wall,
      box,
      cylinder,
      white,
      panelX,
      panelZ,
      signTexture,
      arcadeTexture,
      exhibitTexture,
      muralTexture,
      buildSculpture,
      addProjection,
      buildProjectors,
      panels,
      obstacles,
    });
    if (gl) sealGeometry();
  }
  const VERTEX_SOURCE = `
      attribute vec3 pos;
      attribute vec2 uv;
      attribute vec3 normal;
      attribute vec3 vertexTint;
      uniform vec3 right, up, forward, translation;
      uniform mediump vec3 eye;
      uniform vec2 scale, rotation;
      uniform float modelScale;
      varying vec2 vUV;
      varying float depth;
      varying vec3 worldPos;
      varying vec3 faceNormal;
      varying vec3 meshTint;
      void main(){
        vec3 world = vec3(pos.x * rotation.x + pos.z * rotation.y,
                          pos.y, pos.z * rotation.x - pos.x * rotation.y);
        worldPos = world * modelScale + translation;
        vec3 d = worldPos - eye;
        depth = dot(d, forward);
        vUV = uv;
        faceNormal = vec3(normal.x * rotation.x + normal.z * rotation.y,
                          normal.y, normal.z * rotation.x - normal.x * rotation.y);
        meshTint = vertexTint;
        gl_Position = vec4(dot(d,right)*scale.x,dot(d,up)*scale.y,1.001*depth-.10005,depth);
      }
    `;
  const FRAGMENT_SOURCE = `
      precision mediump float;
      uniform sampler2D image, surfaceAtlas;
      uniform bool useSurfaceAtlas;
      uniform vec3 color, hologramTint;
      uniform mediump vec3 eye;
      uniform float finish, scanPhase;
      varying vec2 vUV;
      varying float depth;
      varying vec3 worldPos;
      varying vec3 faceNormal;
      varying vec3 meshTint;
      float hash(vec2 p){
        p = fract(p * vec2(.1031,.11369));
        p += dot(p,p.yx+19.19);
        return fract((p.x+p.y)*p.x);
      }
      float noise(vec2 p){
        vec2 i = floor(p);
        vec2 u = smoothstep(vec2(0.0),vec2(1.0),fract(p));
        return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),
                   mix(hash(i+vec2(0.0,1.0)),hash(i+1.0),u.x),u.y);
      }
      vec3 materialTexel(vec2 uv, vec2 tile){
        vec2 mirrored = 1.0 - abs(mod(uv, 2.0) - 1.0);
        return texture2D(surfaceAtlas, tile * .5 + .012 + mirrored * .476).rgb;
      }
      float luminance(vec3 rgb){
        return dot(rgb, vec3(.299, .587, .114));
      }
      vec3 addSurface(vec3 base, vec3 p){
        if(finish > .5 && finish < 1.5){
          vec3 marble = materialTexel(p.xz * .65, vec2(0, 1));
          return mix(base, marble * (.62 + luminance(base) * 2.02), .72);
        }
        if(finish > 1.5 && finish < 2.5){
          vec2 uv = vec2(p.x + p.z * .57, p.y + (p.z - p.x) * .17) * .91;
          vec3 stone = materialTexel(uv, vec2(1, 1));
          return base * clamp(1.0 + (stone - vec3(.70, .65, .56)) * 1.20, .58, 1.35);
        }
        if(finish > 2.5 && finish < 3.5){
          vec3 brass = materialTexel(vec2(p.x + p.z * .5, p.y + .15 * p.z) * 1.7, vec2(0, 0));
          return base * clamp(.57 + .83 * luminance(brass), .74, 1.23);
        }
        if(finish > 5.5 && finish < 6.5){
          float mineral = smoothstep(.06, .25, max(base.b, base.g) - base.r);
          vec3 brass = materialTexel(vUV * 3.1, vec2(0, 0));
          vec3 crystal = materialTexel(vUV * 2.0, vec2(1, 0));
          return base * mix(.65 + .72 * luminance(brass), .65 + .92 * luminance(crystal), mineral);
        }
        return base;
      }
      vec4 hologram(vec3 base, vec3 point){
        vec3 viewRay = normalize(eye - point);
        vec3 normal = normalize(faceNormal + vec3(.0001));
        float rim = pow(1.0 - abs(dot(viewRay, normal)), 1.7);
        float line = smoothstep(.18,.36,fract(point.y*30.0-scanPhase));
        float grain = noise(vec2(point.y*93.0, point.x*49.0+point.z*71.0));
        vec3 emitted = hologramTint * (.53 + .22*luminance(base) + .25*rim);
        emitted += vec3(.16,.27,.25) * (.31*line + .67*rim) + base * .20;
        emitted *= .81 + line*.19 + grain*.10;
        return vec4(min(vec3(1),emitted), .49 + .19*line + .18*rim);
      }
      void main(){
        vec3 base = texture2D(image, vUV).rgb * color * meshTint;
        vec3 p = worldPos;
        if(finish > 7.5){
          float core = smoothstep(.0,.44,1.0-abs(2.0*vUV.x-1.0));
          gl_FragColor = vec4(color, .145 * core * (1.0-vUV.y*.83));
          return;
        }
        if(finish > 6.5){
          gl_FragColor = hologram(base,p);
          return;
        }
        if(useSurfaceAtlas) base = addSurface(base, p);
        if(finish > .5 && finish < 1.5){
          vec2 tiling = p.xz * .65;
          vec2 edge = fract(tiling);
          float seam = min(min(edge.x,1.0-edge.x),min(edge.y,1.0-edge.y));
          float grout = mix(.72,1.0,smoothstep(.008,.025,seam));
          float veining = sin(p.x*8.6+p.z*6.2+sin(p.z*3.1)*1.9+sin(p.x*16.0)*.35);
          float sheen = pow(.5+.5*veining,16.0);
          float ripple = pow(max(0.0,cos((p.z-1.6)*1.78)),3.0);
          float oculus = exp(-dot(vec2(p.x,p.z-5.85),vec2(p.x,p.z-5.85))*.095);
          float variegation = .91+.10*hash(floor(tiling))+(useSurfaceAtlas ? .025 : .080)*sheen;
          base *= grout * variegation * (1.0+.12*ripple+.28*oculus);
          base += vec3(.045,.037,.025)*ripple*exp(-abs(p.x)*.38);
        }else if(finish > 1.5 && finish < 2.5){
          vec2 pos = p.xz + p.y * vec2(.74,-.45);
          float mottling = .085*noise(pos*3.4) + .045*noise(pos*14.0) + .02*noise(pos*33.0);
          float directional = .79 + .24*abs(dot(faceNormal, vec3(.32,.68,.60)));
          float softShading = .66 + .24*smoothstep(.1,3.8,p.y) + .052*sin(p.z*1.9+p.x*.98);
          base *= (softShading + mottling) * directional;
          base += vec3(.027,.018,.009)*smoothstep(3.1,5.3,p.y);
        }else if(finish > 2.5 && finish < 3.5){
          float brushed = .76 + .31*abs(dot(faceNormal,vec3(.32,.68,.6)))
                          + .10 * pow(.5+.5*sin(p.z*17.0+p.y*19.0+p.x*11.0),3.0);
          base *= brushed;
          base += vec3(.041,.032,.019);
        }else if(finish > 3.5 && finish < 4.5){
          base = min(base*1.25,vec3(1.0));
        }else if(finish > 4.5 && finish < 5.5){
          vec2 cell = p.xz * 9.0;
          float value = hash(floor(cell));
          float star = step(.962,value) * (1.0 - smoothstep(.055,.22,length(fract(cell)-.5)));
          base += vec3(.62,.67,.85)*star;
        }
        float fog = clamp((depth - 17.0) / 43.0, 0.0, .61);
        gl_FragColor = vec4(mix(base, vec3(.093,.084,.085), fog), 1.0);
      }
    `;

  function init() {
    loadIllustrations();
    gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) {
      ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Canvas indisponible');
    } else {
      program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX_SOURCE));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      loc = {};
      for (const n of [
        'eye',
        'right',
        'up',
        'forward',
        'scale',
        'image',
        'surfaceAtlas',
        'useSurfaceAtlas',
        'color',
        'translation',
        'rotation',
        'modelScale',
        'finish',
        'hologramTint',
        'scanPhase',
      ]) {
        loc[n] = gl.getUniformLocation(program, n);
      }
      for (const n of ['pos', 'uv', 'normal']) {
        loc[n] = gl.getAttribLocation(program, n);
        gl.enableVertexAttribArray(loc[n]);
      }
      loc.vertexTint = gl.getAttribLocation(program, 'vertexTint');
      gl.vertexAttrib3f(loc.vertexTint, 1, 1, 1);
      gl.uniform1i(loc.image, 0);
      gl.uniform1i(loc.surfaceAtlas, 1);
      surfaceAtlas = makeSurfaceAtlas();
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0.093, 0.084, 0.085, 1);
    }
    build();
    initialized = true;
  }
  function distanceToWall(x, z, w) {
    const dx = w.x2 - w.x1,
      dz = w.z2 - w.z1,
      t = clamp(((x - w.x1) * dx + (z - w.z1) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - w.x1 - t * dx, z - w.z1 - t * dz);
  }
  function allowed(x, z) {
    const { atrium, corridor } = architecture;
    const inside =
      Math.hypot(x, z - atrium.z) < atrium.radius ||
      (Math.abs(x) < 3 && z >= corridor.start && z <= corridor.end) ||
      layout.some(
        (r) =>
          x * r.side >= 3 && z >= r.z && z <= r.z + 10 && x * r.side <= architecture.roomLimit(r, z),
      );
    return (
      inside &&
      !obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius) &&
      !walls.some((w) => distanceToWall(x, z, w) < 0.33)
    );
  }
  function move(dx, dz) {
    if (allowed(p.x + dx, p.z)) p.x += dx;
    if (allowed(p.x, p.z + dz)) p.z += dz;
  }
  function roomAt() {
    return layout.find((r) => p.x * r.side > 3 && p.z >= r.z && p.z <= r.z + 10);
  }
  function update(dt) {
    if (window.MemoriaUI.isModalOpen() || !$('m3-intro').hidden) return;
    const on = (names) => names.some((n) => keys.has(n) || held.has(n));
    const f = Number(on(['z', 'w', 'arrowup', 'forward'])) - Number(on(['s', 'arrowdown', 'back']));
    const s = Number(on(['d', 'strafeRight'])) - Number(on(['q', 'a', 'strafeLeft']));
    const turn = Number(on(['arrowright', 'right'])) - Number(on(['arrowleft', 'left']));
    p.yaw += turn * 1.85 * dt;
    const speed = (3.8 * dt) / (Math.hypot(f, s) || 1),
      sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw);
    if (f || s) move((sy * f + cy * s) * speed, (cy * f - sy * s) * speed);
    const room = roomAt();
    const arcadeDistance = targetScore(architecture.arcade, sy, cy, 4.2, 0.83);
    const atArcade = !room && p.z > architecture.arcade.z - 5.4;
    const label =
      room?.name ??
      (atArcade
        ? 'Borne d’arcade'
        : p.z < architecture.corridor.start
          ? 'Rotonde des archives'
          : 'Galerie centrale');
    const locationChanged = label !== previousRoom;
    if (locationChanged) {
      $('m3-location').textContent = label;
      $('m3-jump').value = room?.id ?? (atArcade ? 'arcade' : 'hall');
      previousRoom = label;
    }
    let best = null,
      score = Infinity;
    for (const panel of panels) {
      if (panel.e.room !== room?.id) continue;
      const candidate = targetScore(panel, sy, cy, 7.36, 0.9);
      if (candidate < score) {
        best = panel;
        score = candidate;
      }
    }
    const canPlay = atArcade && p.z < architecture.arcade.z && Number.isFinite(arcadeDistance);
    if (best !== near || canPlay !== nearArcade || locationChanged) {
      near = best;
      nearArcade = canPlay;
      $('m3-read').disabled = !near && !nearArcade;
      $('m3-action').textContent = nearArcade ? 'Jouer' : 'Lire l’archive';
      $('m3-hint').textContent = nearArcade
        ? 'Jeu de plateforme'
        : near
          ? `${near.e.year} · ${near.e.title}`
          : room
            ? 'Regardez une archive pour la lire.'
            : atArcade
              ? 'Tournez-vous vers la borne pour jouer.'
              : 'Choisissez une salle sur le plan ou avancez sous la voûte.';
    }
  }
  function targetScore(target, sy, cy, range, threshold) {
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const distance = Math.hypot(dx, dz);
    const alignment = (dx * sy + dz * cy) / Math.max(distance, 0.001);
    return distance < range && alignment > threshold ? distance * (1.55 - alignment) : Infinity;
  }
  function projectedNearby(projection) {
    return Math.hypot(p.x - projection.x, p.z - projection.z) < 27;
  }

  function viewDimensions() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h };
  }

  function configureCamera(w, h) {
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw),
      sp = Math.sin(p.pitch),
      cp = Math.cos(p.pitch);
    gl.uniform3f(loc.eye, p.x, 1.65, p.z);
    gl.uniform3f(loc.right, cy, 0, -sy);
    gl.uniform3f(loc.up, -sy * sp, cp, -cy * sp);
    gl.uniform3f(loc.forward, sy * cp, sp, cy * cp);
    const f = 1 / Math.tan((65 * Math.PI) / 360);
    gl.uniform2f(loc.scale, (f * h) / w, f);
    gl.uniform3f(loc.translation, 0, 0, 0);
    gl.uniform2f(loc.rotation, 1, 0);
    gl.uniform1f(loc.modelScale, 1);
    gl.uniform1f(loc.scanPhase, (projectionTime * 0.85) % 1);
    gl.uniform1i(loc.useSurfaceAtlas, Number(surfaceReady));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, surfaceAtlas);
    gl.activeTexture(gl.TEXTURE0);
  }

  function drawArchitecture(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(loc.normal, 3, gl.FLOAT, false, 32, 20);
    gl.uniform3fv(loc.color, mesh.color);
    gl.uniform1f(loc.finish, mesh.finish);
    gl.bindTexture(gl.TEXTURE_2D, mesh.tex);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  function drawHologram(projection) {
    const pose = projectionPose(projection);
    gl.uniform3f(loc.translation, pose.x, pose.y, pose.z);
    gl.uniform2f(loc.rotation, pose.cos, pose.sin);
    gl.uniform1f(loc.modelScale, projection.scale ?? 1);
    gl.uniform3fv(loc.hologramTint, projection.tint);
    gl.bindTexture(gl.TEXTURE_2D, projection.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, projection.vertices);
    if (projection.indices) {
      gl.disableVertexAttribArray(loc.vertexTint);
      gl.disableVertexAttribArray(loc.normal);
      gl.vertexAttrib3f(loc.normal, 0, 1, 0);
      gl.enableVertexAttribArray(loc.uv);
      gl.vertexAttribPointer(loc.pos, 3, gl.SHORT, true, 10, 0);
      gl.vertexAttribPointer(loc.uv, 2, gl.UNSIGNED_SHORT, true, 10, 6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, projection.indices);
      gl.drawElements(gl.TRIANGLES, projection.count, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.disableVertexAttribArray(loc.uv);
      gl.vertexAttrib2f(loc.uv, 0, 0);
      gl.enableVertexAttribArray(loc.normal);
      gl.enableVertexAttribArray(loc.vertexTint);
      gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(loc.normal, 3, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(loc.vertexTint, 3, gl.FLOAT, false, 36, 24);
      gl.drawArrays(gl.TRIANGLES, 0, projection.count);
    }
  }

  function drawProjections(visible) {
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (const mesh of beams) drawArchitecture(mesh);

    gl.uniform1f(loc.finish, projectionFinish.hologram);
    gl.uniform3f(loc.color, 1, 1, 1);
    // Keep only the nearest hologram surface, then blend it over the scene.
    gl.depthMask(true);
    gl.colorMask(false, false, false, false);
    for (const projection of visible) drawHologram(projection);
    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const projection of visible) drawHologram(projection);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  function render() {
    const { w, h } = viewDimensions();
    const visible = projections.filter(projectedNearby);
    if (!gl) {
      const animating = visible.length ? Math.floor(projectionTime * 25) : 0;
      const view = [w, h, p.x, p.z, p.yaw, p.pitch, animating].join('/');
      if (softwareView !== view) {
        renderSoftware(w, h, visible);
        softwareView = view;
      }
      return;
    }
    configureCamera(w, h);
    gl.enableVertexAttribArray(loc.normal);
    gl.enableVertexAttribArray(loc.uv);
    gl.disableVertexAttribArray(loc.vertexTint);
    for (const mesh of meshes) drawArchitecture(mesh);
    if (visible.length) drawProjections(visible);
  }
  // Software perspective renderer for browsers without WebGL. Near-plane clipping and depth sorting.
  function drawPolygonPath(q) {
    ctx.beginPath();
    ctx.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]);
    ctx.closePath();
  }
  function drawTextureTriangle(a, b, c, img) {
    const u0 = a[2] * img.width,
      v0 = (1 - a[3]) * img.height,
      u1 = b[2] * img.width,
      v1 = (1 - b[3]) * img.height,
      u2 = c[2] * img.width,
      v2 = (1 - c[3]) * img.height;
    const du1 = u1 - u0,
      dv1 = v1 - v0,
      du2 = u2 - u0,
      dv2 = v2 - v0,
      det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 0.001) return;
    const x1 = b[0] - a[0],
      x2 = c[0] - a[0],
      y1 = b[1] - a[1],
      y2 = c[1] - a[1];
    const A = (x1 * dv2 - x2 * dv1) / det,
      C = (x2 * du1 - x1 * du2) / det,
      B = (y1 * dv2 - y2 * dv1) / det,
      D = (y2 * du1 - y1 * du2) / det;
    ctx.save();
    drawPolygonPath([a, b, c]);
    ctx.clip();
    ctx.transform(A, B, C, D, a[0] - A * u0 - C * v0, a[1] - B * u0 - D * v0);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function renderSoftware(w, h, visible) {
    const sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw),
      sp = Math.sin(p.pitch),
      cp = Math.cos(p.pitch);
    const f = h / (2 * Math.tan((65 * Math.PI) / 360));
    ctx.fillStyle = '#0e1b17';
    ctx.fillRect(0, 0, w, h);
    const out = [];
    function view(v) {
      const x = v[0] - p.x,
        y = v[1] - 1.65,
        z = v[2] - p.z;
      return [
        x * cy - z * sy,
        -x * sy * sp + y * cp - z * cy * sp,
        x * sy * cp + y * sp + z * cy * cp,
        v[3],
        v[4],
      ];
    }
    function clip(poly) {
      const result = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length],
          ina = a[2] >= 0.09,
          inb = b[2] >= 0.09;
        if (ina) result.push(a);
        if (ina !== inb) {
          const t = (0.09 - a[2]) / (b[2] - a[2]);
          result.push(a.map((x, j) => x + (b[j] - x) * t));
        }
      }
      return result;
    }
    function enqueue(m, verts) {
      const viewed = clip(verts.map(view));
      if (viewed.length < 3) return;
      const q = viewed.map((v) => [w / 2 + (f * v[0]) / v[2], h / 2 - (f * v[1]) / v[2], v[3], v[4]]);
      if (
        q.every((a) => a[0] < 0) ||
        q.every((a) => a[0] > w) ||
        q.every((a) => a[1] < 0) ||
        q.every((a) => a[1] > h)
      )
        return;
      if (m.cullBackfaces) {
        const [a, b, c] = q;
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) return;
      }
      out.push({ q, z: viewed.reduce((sum, v) => sum + v[2], 0) / viewed.length, m });
    }
    for (const m of meshes) if (m.minZ < p.z + 36 && m.maxZ > p.z - 36) enqueue(m, m.verts);
    for (const projection of visible) {
      const pose = projectionPose(projection);
      for (const face of projection.faces) {
        const verts = face.verts.map(([x, y, z]) => [
          pose.x + x * pose.cos + z * pose.sin,
          pose.y + y,
          pose.z + z * pose.cos - x * pose.sin,
        ]);
        enqueue(face, verts);
      }
    }
    out.sort((a, b) => b.z - a.z);
    for (const { q, m } of out) {
      if (m.tex === white) {
        drawPolygonPath(q);
        ctx.fillStyle = m.color;
        ctx.fill();
        if (!m.beam) {
          ctx.strokeStyle = m.color;
          ctx.lineWidth = m.hologram ? 0.35 : 0.6;
          ctx.stroke();
        }
      } else {
        for (let i = 1; i < q.length - 1; i++) drawTextureTriangle(q[0], q[i], q[i + 1], m.tex);
      }
    }
  }
  function drawMap() {
    const c = mapCtx,
      { atrium, corridor, arcade } = architecture;
    const sx = (x) => 120 + x * 6.8,
      sz = (z) => 287 - z * 5.12;
    c.clearRect(0, 0, 240, 300);
    c.fillStyle = '#85775d';
    c.fillRect(sx(-3), sz(corridor.end), sx(3) - sx(-3), sz(corridor.start) - sz(corridor.end));
    c.beginPath();
    c.ellipse(sx(0), sz(atrium.z), atrium.radius * 6.8, atrium.radius * 5.12, 0, 0, 2 * Math.PI);
    c.fill();
    layout.forEach((room, i) => {
      const a = room.z,
        b = a + 10,
        center = a + 5;
      c.beginPath();
      c.moveTo(sx(room.side * 3), sz(a));
      c.lineTo(sx(room.side * 13.1), sz(a));
      for (let j = 1; j <= 16; j++) {
        const t = (j * Math.PI) / 16;
        c.lineTo(sx(room.side * (13.1 + 1.7 * Math.sin(t))), sz(center - 5 * Math.cos(t)));
      }
      c.lineTo(sx(room.side * 3), sz(b));
      c.closePath();
      c.fillStyle = room.stone;
      c.fill();
      c.fillStyle = room.tint;
      c.font = 'bold 14px sans-serif';
      c.textAlign = 'center';
      c.fillText(String(i + 1), sx(room.side * 8.6), sz(center) + 5);
    });
    c.fillStyle = '#a0e3c2';
    c.fillRect(sx(arcade.x) - 6, sz(arcade.z) - 4, 12, 8);
    c.fillStyle = '#ffedbe';
    c.beginPath();
    c.arc(sx(p.x), sz(p.z), 5, 0, 2 * Math.PI);
    c.fill();
    c.strokeStyle = '#ffedbe';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sx(p.x), sz(p.z));
    c.lineTo(sx(p.x) + Math.sin(p.yaw) * 12, sz(p.z) - Math.cos(p.yaw) * 12);
    c.stroke();
  }
  function loop(t) {
    if (!active || arcadeDialog.open) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    if (window.MemoriaUI.reducedMotion()) projectionTime = 0;
    else if (!window.MemoriaUI.isModalOpen()) projectionTime += dt;
    update(dt);
    render();
    drawMap();
    raf = requestAnimationFrame(loop);
  }
  function release() {
    keys.clear();
    held.clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    drag = null;
  }

  function inertPage(value) {
    for (const element of document.querySelectorAll(
      'body > header, body > main, body > footer, body > .skip',
    )) {
      element.inert = value;
    }
  }

  function showIntro(visible) {
    $('m3-intro').hidden = !visible;
    canvas.inert = visible;
    for (const control of root.querySelectorAll('.m3-top, .m3-map, .m3-bottom, .m3-caption')) {
      control.inert = visible;
    }
    (visible ? $('m3-start') : canvas).focus();
  }

  function open(event) {
    if (active) return;
    origin = event.currentTarget;
    root.hidden = false;
    document.body.classList.add('m3-open');
    try {
      if (!initialized) init();
    } catch (error) {
      root.hidden = true;
      document.body.classList.remove('m3-open');
      alert('La visite 3D est indisponible sur cet appareil.');
      console.error(error);
      return;
    }
    $('m3-plan').open = canvas.clientWidth > 700;
    inertPage(true);
    active = true;
    last = 0;
    showIntro(true);
    raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    release();
    if (arcadeDialog.open) closeArcade();
    root.hidden = true;
    document.body.classList.remove('m3-open');
    inertPage(false);
    origin?.focus();
  }

  function interact() {
    if (window.MemoriaUI.isModalOpen() || !$('m3-intro').hidden) return;
    release();
    if (nearArcade) openArcade();
    else if (near) window.MemoriaUI.openExhibit(near.e.id);
  }

  function openArcade() {
    cancelAnimationFrame(raf);
    arcadeDialog.showModal();
    arcadeFrame.src = $('arcade-link').href;
  }

  function closeArcade() {
    arcadeDialog.close();
    resumeFromArcade();
  }

  function resumeFromArcade() {
    if (!arcadeFrame.hasAttribute('src') || arcadeDialog.open) return;
    arcadeFrame.removeAttribute('src');
    if (!active) return;
    release();
    last = 0;
    canvas.focus();
    raf = requestAnimationFrame(loop);
  }

  function bindArcade() {
    arcadeExit.addEventListener('click', closeArcade);
    arcadeFrame.addEventListener('load', () => {
      if (!arcadeDialog.open) return;
      arcadeFrame.contentDocument?.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          closeArcade();
        },
        { capture: true },
      );
      if (document.activeElement === arcadeExit) arcadeFrame.focus();
    });
    arcadeDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeArcade();
    });
    arcadeDialog.addEventListener('close', resumeFromArcade);
  }

  function roomView(room) {
    if (canvas.clientWidth >= 720) {
      return { x: room.side * 8.15, z: room.z + 4.83, yaw: (room.side * Math.PI) / 2, pitch: 0.055 };
    }
    const exhibitsInRoom = panels.filter((panel) => panel.e.room === room.id);
    const front = exhibitsInRoom[Math.floor((exhibitsInRoom.length - 1) / 2)];
    if (!front) return { x: room.side * 7, z: room.z + 5, yaw: (room.side * Math.PI) / 2, pitch: 0 };
    const distance = 5.76;
    return {
      x: front.x + front.inward[0] * distance,
      z: front.z + front.inward[1] * distance,
      yaw: Math.atan2(-front.inward[0], -front.inward[1]),
      pitch: 0.075,
    };
  }

  function jumpToRoom(event) {
    release();
    const room = layout.find((item) => item.id === event.target.value);
    if (event.target.value === 'arcade') p = { x: 0, z: architecture.arcade.z - 3.4, yaw: 0, pitch: 0 };
    else p = room ? roomView(room) : architecture.spawn();
    if (canvas.clientWidth <= 700) $('m3-plan').open = false;
    canvas.focus();
  }

  const movementKeys = new Set([
    'z',
    'q',
    's',
    'd',
    'w',
    'a',
    'arrowup',
    'arrowdown',
    'arrowleft',
    'arrowright',
  ]);
  function handleKeyDown(event) {
    if (!active || window.MemoriaUI.isModalOpen()) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && document.pointerLockElement !== canvas) {
      close();
      return;
    }
    if (!$('m3-intro').hidden || event.target.tagName === 'SELECT') return;
    if (key !== 'e' && !movementKeys.has(key)) return;
    event.preventDefault();
    if (movementKeys.has(key)) keys.add(key);
    else if (!event.repeat && (near || nearArcade)) interact();
  }

  function turnView(dx, dy, sensitivity) {
    p.yaw += dx * sensitivity;
    p.pitch = clamp(p.pitch - dy * sensitivity, -0.9, 0.9);
  }

  function bindPointer() {
    canvas.addEventListener('pointerdown', (event) => {
      if (document.pointerLockElement === canvas) return;
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, y: event.clientY };
      canvas.focus();
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!drag) return;
      turnView(event.clientX - drag.x, event.clientY - drag.y, 0.006);
      drag = { x: event.clientX, y: event.clientY };
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(name, () => {
        drag = null;
      });
    }
    document.addEventListener('mousemove', (event) => {
      if (active && !window.MemoriaUI.isModalOpen() && document.pointerLockElement === canvas) {
        turnView(event.movementX, event.movementY, 0.0025);
      }
    });
  }

  function bindMovementPad() {
    for (const button of root.querySelectorAll('[data-move]')) {
      const key = button.dataset.move;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        held.add(key);
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
        button.addEventListener(name, () => held.delete(key));
      }
      button.addEventListener('keydown', (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        held.add(key);
      });
      button.addEventListener('keyup', (event) => {
        if (event.key === ' ' || event.key === 'Enter') held.delete(key);
      });
    }
  }

  async function lockPointer() {
    try {
      await canvas.requestPointerLock?.();
    } catch {
      // The scene remains operable by dragging if capture is unavailable.
    }
    canvas.focus();
  }

  function resetRenderer(event) {
    event.preventDefault();
    close();
    initialized = false;
    meshes.length = walls.length = panels.length = obstacles.length = 0;
    beams.length = projections.length = 0;
    softwareView = '';
    alert(
      'Contexte graphique interrompu. Vous pouvez relancer la visite ou utiliser la version classique.',
    );
  }

  function verifyGallery(event) {
    release();
    const snapshot = window.MemoriaUI.auditSnapshot({ room: roomAt()?.id ?? 'all' });
    window.MemoriaDetective.open(snapshot, event.currentTarget);
  }

  function bindControls() {
    for (const button of document.querySelectorAll('[data-enter-3d]'))
      button.addEventListener('click', open);
    $('m3-exit').addEventListener('click', close);
    $('m3-cancel').addEventListener('click', close);
    $('m3-start').addEventListener('click', () => showIntro(false));
    $('m3-read').addEventListener('click', interact);
    $('m3-carnet').addEventListener('click', () => {
      release();
      window.MemoriaUI.openCarnet();
    });
    $('m3-lock').addEventListener('click', lockPointer);
    $('m3-verify').addEventListener('click', verifyGallery);
    $('m3-jump').append(...layout.map((room) => new Option(room.name, room.id)));
    $('m3-jump').append(new Option('Borne d’arcade', 'arcade'));
    $('m3-jump').addEventListener('change', jumpToRoom);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', release);
    canvas.addEventListener('webglcontextlost', resetRenderer);
    bindPointer();
    bindMovementPad();
    bindArcade();
  }

  bindControls();
})();
