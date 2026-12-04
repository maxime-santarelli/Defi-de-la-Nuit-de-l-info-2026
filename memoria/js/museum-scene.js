'use strict';
(() => {
  const projectionFinish = { hologram: 7, beam: 8 };
  const { createPainters } = window.MemoriaMuseumTextures;

  function projectionPose(projection, time) {
    const angle = projection.phase + time * projection.speed;
    return {
      x: projection.x,
      y: projection.y + Math.sin(time * 1.55) * 0.045,
      z: projection.z,
      sin: Math.sin(angle),
      cos: Math.cos(angle),
    };
  }

  function buildScene(gl, architecture, makeTexture) {
    const walls = [];
    const panels = [];
    const obstacles = [];
    const meshes = [];
    const beams = [];
    const projections = [];
    const batches = new Map();
    const sculpturePosition = { x: 0, y: 1.75, z: architecture.atrium.z };
    const white = makeTexture(2, 2, (context) => {
      context.fillStyle = 'white';
      context.fillRect(0, 0, 2, 2);
    });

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
      const channels = base.map((value, index) =>
        Math.round((value * 0.41 + tint[index] * 0.59) * 255),
      );
      return `rgba(${channels.join(',')},${opacity})`;
    }

    function quad(a, b, c, d, color, tex = white, finish = 0, cullBackfaces = false) {
      if (gl) {
        const materials = batches.get(tex) ?? new Map();
        if (!batches.has(tex)) batches.set(tex, materials);
        const key = color + '/' + finish;
        const batch = materials.get(key) ?? {
          data: [],
          color: rgb(color),
          finish,
        };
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
    const decode = (base64) =>
      Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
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
      const projection = {
        ...placement,
        tint,
        tex: white,
        faces,
        count: vertices.length / 9,
      };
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
        projections.push({
          ...placement,
          tint,
          vertices,
          indices,
          tex,
          count: indexData.byteLength / 2,
        });
        return;
      }
      const data = new DataView(decode(model.software).buffer),
        faces = [];
      for (let offset = 0; offset < data.byteLength; offset += 21) {
        const verts = Array.from({ length: 3 }, (_, vertex) =>
          Array.from(
            { length: 3 },
            (_, axis) =>
              (data.getInt16(offset + 6 * vertex + 2 * axis, true) / 32767) * sculptureScale,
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

    function build() {
      architecture.build({
        quad,
        floor,
        wall,
        box,
        cylinder,
        white,
        panelX,
        panelZ,
        buildSculpture,
        addProjection,
        buildProjectors,
        ...createPainters(makeTexture),
        panels,
        obstacles,
      });
      if (gl) sealGeometry();
    }

    build();
    return { walls, panels, obstacles, meshes, beams, projections, white };
  }

  window.MemoriaMuseumScene = { buildScene, projectionPose, projectionFinish };
})();
