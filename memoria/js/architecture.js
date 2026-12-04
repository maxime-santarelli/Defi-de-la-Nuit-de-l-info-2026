'use strict';
(() => {
  const { rooms, exhibits } = window.MemoriaData;
  const tau = Math.PI * 2;
  const atrium = { z: 5.85, radius: 5.85 };
  const opening = Math.asin(3 / atrium.radius);
  const corridor = { start: atrium.z + atrium.radius * Math.cos(opening), end: 54 };
  const arcade = { x: 0, z: corridor.end - 2.1 };
  const aisles = [
    { tint: '#efd0a0', stone: '#625342', dark: '#302620' },
    { tint: '#bbd7ab', stone: '#536759', dark: '#223731' },
    { tint: '#b2d8fa', stone: '#42556e', dark: '#20283f' },
    { tint: '#e1c2fa', stone: '#665677', dark: '#2b263e' },
    { tint: '#ffcb9c', stone: '#725440', dark: '#392a26' },
    { tint: '#f0bfb4', stone: '#755e62', dark: '#332831' },
  ];
  const rooms3d = rooms.map((room, i) => ({
    ...room,
    ...aisles[i],
    side: i % 2 ? 1 : -1,
    z: 13 + Math.floor(i / 2) * 14,
  }));
  const finishes = { floor: 1, stone: 2, brass: 3, light: 4, stars: 5, oculus: 9 };
  const brass = '#ad8c59',
    darkMetal = '#635440',
    limestone = '#867d66';
  const spawn = () => ({ x: 0, z: 1.25, yaw: 0, pitch: 0.085 });
  const roomLimit = (room, z) => 13.1 + 1.7 * Math.sqrt(Math.max(0, 1 - ((z - room.z - 5) / 5) ** 2));
  const anglePoints = (start, end, steps, point) =>
    Array.from({ length: steps + 1 }, (_, i) => point(start + ((end - start) * i) / steps));
  const ringPoint = (cx, cz, r, angle, y) => [cx + r * Math.sin(angle), y, cz + r * Math.cos(angle)];

  const domeBase = 4.13;
  const at = (point, y) => [point[0], y, point[2]];

  function band(face, inner, outer, y, color, finish, cx = 0, cz = atrium.z, steps = 36) {
    for (let i = 0; i < steps; i++) {
      const a = (i * tau) / steps,
        b = ((i + 1) * tau) / steps;
      const pa = ringPoint(cx, cz, inner, a, y),
        pb = ringPoint(cx, cz, outer, a, y);
      const pc = ringPoint(cx, cz, outer, b, y),
        pd = ringPoint(cx, cz, inner, b, y);
      face(pa, pb, pc, pd, color, finish);
    }
  }

  function arch(face, p, span, foot, rise, trim, color, finish, steps = 18) {
    const points = anglePoints(0, Math.PI, steps, (a) => {
      const ca = Math.cos(a),
        sa = Math.sin(a);
      return [p(span * ca, foot + rise * sa), p((span + trim) * ca, foot + (rise + trim) * sa)];
    });
    for (let i = 0; i < steps; i++) {
      const [a, d] = points[i],
        [b, c] = points[i + 1];
      face(a, b, c, d, color, finish);
    }
  }

  function tube(face, points, radius, sides, colors, finish = finishes.brass) {
    const rings = points.map((point, i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(i + 1, points.length - 1)];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        dz = b[2] - a[2];
      const length = Math.hypot(dx, dy, dz);
      const forward = [dx / length, dy / length, dz / length];
      const across =
        Math.abs(forward[1]) < 0.92 ? [forward[2], 0, -forward[0]] : [0, -forward[2], forward[1]];
      const acrossLength = Math.hypot(...across);
      const [x, y, z] = across.map((v) => v / acrossLength);
      const [fx, fy, fz] = forward;
      const perpendicular = [fy * z - fz * y, fz * x - fx * z, fx * y - fy * x];
      return anglePoints(0, tau, sides, (t) =>
        point.map((v, k) => v + radius * (Math.cos(t) * [x, y, z][k] + Math.sin(t) * perpendicular[k])),
      );
    });
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        face(
          rings[i][j],
          rings[i + 1][j],
          rings[i + 1][j + 1],
          rings[i][j + 1],
          colors[j % colors.length],
          finish,
        );
      }
    }
  }

  function orb(face, x, y, z, radius, colors) {
    for (let i = 0; i < 9; i++) {
      const latitude = (i * Math.PI) / 9,
        next = ((i + 1) * Math.PI) / 9;
      const point = (lat, t) => [
        x + Math.sin(lat) * Math.cos(t) * radius,
        y + Math.cos(lat) * radius,
        z + Math.sin(lat) * Math.sin(t) * radius,
      ];
      for (let j = 0; j < 14; j++) {
        const a = (j * tau) / 14,
          b = ((j + 1) * tau) / 14;
        const light = Math.max(0, Math.cos(a - 0.75) * 0.55 + Math.cos(latitude) * 0.62);
        const color = colors[Math.min(colors.length - 1, Math.floor(light * colors.length))];
        face(point(latitude, a), point(latitude, b), point(next, b), point(next, a), color);
      }
    }
  }

  function rotunda(scene) {
    const { face, band, wall, cylinder, arch, buildSculpture } = scene;
    const { z, radius } = atrium;
    band(0, radius, 0, '#45443f', finishes.floor);
    for (const r of [1.32, 1.43, 3.77, 5.52]) band(r, r + 0.027, 0.012, brass, finishes.brass);
    band(1.43, 1.77, 0.008, '#554735', finishes.floor);
    const rim = anglePoints(opening, tau - opening, 32, (a) => ringPoint(0, z, radius, a, 0));
    for (let i = 0; i < rim.length - 1; i++) {
      const a = rim[i],
        b = rim[i + 1];
      wall(a[0], a[2], b[0], b[2], '#484b43', 4.12, true, finishes.stone);
      face(at(a, 0.12), at(b, 0.12), at(b, 0.19), at(a, 0.19), darkMetal, finishes.brass);
      for (const y of [2.98, 3.2, 4.04]) {
        const aa = [a[0] * 0.992, y, z + (a[2] - z) * 0.992];
        const bb = [b[0] * 0.992, y, z + (b[2] - z) * 0.992];
        face(aa, bb, at(bb, y + 0.045), at(aa, y + 0.045), brass, finishes.brass);
      }
    }
    buildDome(scene);
    for (let i = 1; i < 12; i++) {
      const angle = (i * tau) / 12;
      if (angle < opening + 0.1 || angle > tau - opening - 0.1 || i === 2 || i === 10) continue;
      const [x, , cz] = ringPoint(0, z, radius - 0.34, angle, 0);
      cylinder(x, cz, 0, 0.35, 0.19, '#6d6658', '#877d68');
      cylinder(x, cz, 0.19, 0.23, 3.67, '#776f61', limestone);
      cylinder(x, cz, 3.86, 0.34, 0.15, darkMetal, brass);
      const lightX = x * 0.988,
        lightZ = z + (cz - z) * 0.988;
      cylinder(lightX, lightZ, 2.98, 0.28, 0.047, '#e6bc79', brass);
    }
    buildRotundaMurals(scene);
    const doorway = (u, y) => [u, y, corridor.start - 0.009];
    const profile = anglePoints(0, Math.PI, 24, (t) =>
      doorway(3 * Math.cos(t), 3.7 + 1.57 * Math.sin(t)),
    );
    const domeLevel = (x) =>
      domeBase + 3.53 * Math.sqrt(Math.max(0, 1 - (x * x + (corridor.start - z) ** 2) / radius ** 2));
    for (let i = 0; i < profile.length - 1; i++) {
      const a = profile[i],
        b = profile[i + 1];
      face(
        a,
        b,
        at(b, domeLevel(b[0]) + 0.035),
        at(a, domeLevel(a[0]) + 0.035),
        '#595244',
        finishes.stone,
      );
    }
    arch((u, y) => [u, y, corridor.start - 0.025], 2.96, 3.69, 1.54, 0.075, brass, finishes.brass);
    buildSculpture();
  }

  function buildDome({ face, band, quad, oculusTexture }) {
    const { z, radius } = atrium;
    function segment(points, color, finish) {
      const visible = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i],
          b = points[(i + 1) % points.length];
        const inside = a[2] <= corridor.start,
          nextInside = b[2] <= corridor.start;
        if (inside) visible.push(a);
        if (inside !== nextInside) {
          const t = (corridor.start - a[2]) / (b[2] - a[2]);
          visible.push(a.map((value, k) => value + (b[k] - value) * t));
        }
      }
      if (visible.length === 4) face(...visible, color, finish);
      else
        for (let j = 1; j < visible.length - 1; j++) {
          face(visible[0], visible[j], visible[j + 1], visible[j + 1], color, finish);
        }
    }
    for (let j = 0; j < 7; j++) {
      const spin = (j * 1.31) / 7,
        next = ((j + 1) * 1.31) / 7;
      const shell = (t, a) => ringPoint(0, z, radius * Math.cos(t), a, domeBase + 3.53 * Math.sin(t));
      for (let i = 0; i < 36; i++) {
        const a = (i * tau) / 36,
          b = ((i + 1) * tau) / 36;
        const color = ['#7a7464', '#676355', '#877d67'][i % 3];
        segment(
          [shell(spin, a), shell(spin, b), shell(next, b), shell(next, a)],
          color,
          finishes.stone,
        );
        if (i % 3 === 0) {
          const aa = a + 0.014;
          segment(
            [shell(spin, a), shell(spin, aa), shell(next, aa), shell(next, a)],
            brass,
            finishes.brass,
          );
        }
      }
    }
    const capR = radius * Math.cos(1.31),
      capY = domeBase + 3.53 * Math.sin(1.31);
    band(capR - 0.13, capR + 0.033, capY - 0.025, '#d6b77c', finishes.brass);
    band(0, capR - 0.13, capY + 0.01, '#abcbd4', finishes.light);
    const pane = capR - 0.113;
    const glass = capY + 0.001;
    quad(
      [-pane, glass, z - pane],
      [pane, glass, z - pane],
      [pane, glass, z + pane],
      [-pane, glass, z + pane],
      '#ffffff',
      oculusTexture(),
      finishes.oculus,
    );
    for (let i = 0; i < 36; i += 3) {
      const a = (i * tau) / 36,
        b = a + 0.031;
      face(
        ringPoint(0, z, capR, a, capY - 0.042),
        ringPoint(0, z, capR, b, capY - 0.042),
        [0, capY - 0.042, z],
        [0, capY - 0.042, z],
        darkMetal,
        finishes.brass,
      );
    }
  }

  function buildRotundaMurals({ face, muralTexture, quad, arch, cylinder }) {
    const { z, radius } = atrium;
    for (const [angle, asset] of [
      [1.03, 'rotunda-celestial'],
      [-1.03, 'rotunda-botanical'],
    ]) {
      const r = radius - 0.26;
      const niche = (u, y, depth = 0) => [
        (r - depth) * Math.sin(angle) + u * Math.cos(angle),
        y,
        z + (r - depth) * Math.cos(angle) - u * Math.sin(angle),
      ];
      const frame = (w, y, h, depth, color, finish) =>
        face(
          niche(-w, y, depth),
          niche(w, y, depth),
          niche(w, y + h, depth),
          niche(-w, y + h, depth),
          color,
          finish,
        );
      frame(1.48, 0.46, 2.51, 0.055, '#282e2a', finishes.stone);
      frame(1.38, 0.54, 2.39, 0.102, brass, finishes.brass);
      const art = muralTexture({ tint: '#a9946a' }, asset, true);
      quad(
        niche(-1.32, 0.6, 0.136),
        niche(1.32, 0.6, 0.136),
        niche(1.32, 2.87, 0.136),
        niche(-1.32, 2.87, 0.136),
        '#ffffff',
        art,
      );
      arch((u, y) => niche(u, y, 0.123), 1.37, 2.92, 0.74, 0.085, '#a2895e', finishes.brass);
      arch((u, y) => niche(u, y, 0.148), 1.36, 2.92, 0.735, 0.022, '#f1cc89', finishes.light);
      for (const x of [-1.46, 1.46]) {
        const [px, , pz] = niche(x, 0, 0.074);
        cylinder(px, pz, 0, 0.14, 2.94, darkMetal, brass);
      }
    }
  }

  function promenade(scene) {
    const { face, floor, wall, cylinder, panelX, panelZ, signTexture, arch, box } = scene;
    const { start, end } = corridor;
    floor(-3, start, 3, end, 0, '#45443d', finishes.floor);
    for (const x of [-2.57, -2.44, 2.44, 2.57])
      floor(x, start, x + 0.032, end, 0.009, '#b49966', finishes.brass);
    wall(-3, end, 3, end, '#54493d', 3.7, true, finishes.stone);
    for (const side of [-1, 1]) {
      let openFrom = start;
      for (const room of rooms3d.filter((r) => r.side === side)) {
        const a = room.z + 3,
          b = room.z + 7,
          center = (a + b) / 2;
        wall(side * 3, openFrom, side * 3, a, '#6d6455', 3.7, true, finishes.stone);
        panelX(
          side * 2.97,
          a - 1.35,
          1.83,
          2.05,
          0.94,
          side,
          signTexture(room.name, room.desc, room.tint),
        );
        openFrom = b;
        for (const edge of [a, b]) {
          cylinder(side * 2.97, edge, 0, 0.27, 0.15, darkMetal, brass);
          cylinder(side * 2.97, edge, 0.15, 0.16, 2.86, limestone, brass);
          cylinder(side * 2.97, edge, 3.01, 0.27, 0.13, darkMetal, brass);
        }
        const portal = (u, y) => [side * 2.94, y, center + u];
        arch(portal, 1.94, 2.96, 0.67, 0.23, '#817462', finishes.stone);
        arch(
          (u, y) => [side * 2.928, y, center + u],
          1.94,
          2.96,
          0.67,
          0.033,
          room.tint,
          finishes.light,
        );
        const outline = anglePoints(0, Math.PI, 18, (a) =>
          portal(1.98 * Math.cos(a), 2.96 + 0.67 * Math.sin(a)),
        );
        for (let i = 0; i < outline.length - 1; i++) {
          const a = outline[i],
            b = outline[i + 1];
          face(a, b, at(b, 3.77), at(a, 3.77), '#6d6455', finishes.stone);
        }
      }
      wall(side * 3, openFrom, side * 3, end, '#6d6455', 3.7, true, finishes.stone);
    }
    const vault = (angle, z) => [2.997 * Math.cos(angle), 3.7 + 1.57 * Math.sin(angle), z];
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 18,
        b = ((i + 1) * Math.PI) / 18;
      const endA = vault(a, end);
      const endB = vault(b, end);
      face(vault(a, start), vault(b, start), endB, endA, i % 2 ? '#5f574c' : '#746a59', finishes.stone);
      face(at(endA, 3.7), at(endB, 3.7), endB, endA, '#54493d', finishes.stone);
    }
    for (let z = start + 0.055; z < end; z += 3.48) {
      arch((u, y) => [u, y, z], 2.94, 3.64, 1.51, 0.12, '#7f705a', finishes.stone);
      arch((u, y) => [u, y, z - 0.012], 2.93, 3.64, 1.5, 0.025, brass, finishes.brass);
      box(0, z + 0.78, 1.25, 0.079, 0.095, '#d5b786', 4.82, finishes.light);
    }
    panelZ(
      end - 0.035,
      0,
      3.34,
      4.7,
      0.91,
      signTexture('Transmission de 2046', 'Un souvenir préservé peut encore être transmis.', '#edcf99'),
    );
  }

  function arcadeCabinet({ box, cylinder, floor, panelZ, signTexture, arcadeTexture, obstacles }) {
    const { x, z } = arcade;
    const wood = '#624335';
    const metal = '#252b2a';
    const mint = '#a0e3c2';
    obstacles.push({ x, z: z + 0.3, radius: 1.16 });
    floor(-1.28, z - 1.36, 1.28, z + 1.18, 0.012, '#40342b', finishes.floor);
    box(x, z + 0.4, 1.72, 1.02, 0.1, metal, 0.012, finishes.stone);
    box(x, z + 0.41, 1.62, 0.93, 0.97, wood, 0.112, finishes.stone);
    box(x, z - 0.095, 1.43, 0.055, 0.69, metal, 0.23, finishes.stone);
    box(x, z + 0.43, 1.59, 0.88, 1.43, metal, 1.09, finishes.stone);
    for (const side of [-1, 1]) {
      box(x + side * 0.79, z + 0.38, 0.12, 0.97, 2.43, wood, 0.101, finishes.stone);
      box(x + side * 0.79, z - 0.118, 0.039, 0.036, 1.29, mint, 1.18, finishes.light);
    }

    box(x, z + 0.01, 1.55, 0.095, 0.99, brass, 1.34, finishes.brass);
    panelZ(z - 0.041, x, 1.415, 1.41, 0.84, arcadeTexture());
    box(x, z + 0.045, 1.63, 0.16, 0.3, metal, 2.34, finishes.stone);
    panelZ(z - 0.039, x, 2.365, 1.53, 0.24, signTexture('Borne d’arcade', '', mint));
    box(x, z - 0.097, 1.55, 0.44, 0.13, metal, 1.06, finishes.stone);

    cylinder(x - 0.43, z - 0.17, 1.192, 0.085, 0.024, '#514f3f', brass);
    cylinder(x - 0.43, z - 0.17, 1.216, 0.022, 0.105, metal, '#b8a97d');
    cylinder(x - 0.43, z - 0.17, 1.321, 0.064, 0.06, '#783d35', '#d07159');
    for (const [offset, color] of [
      [0.21, mint],
      [0.39, '#e7b77a'],
      [0.57, '#da8d76'],
    ]) {
      cylinder(x + offset, z - 0.16, 1.192, 0.056, 0.028, metal, color, finishes.light);
    }
  }

  function installation(scene, room) {
    const { band, cylinder, obstacles, addProjection, buildProjectors } = scene;
    const x = room.side * 11.03,
      z = room.z + 6.19;
    obstacles.push({ x, z, radius: 0.96 });
    cylinder(x, z, 0, 0.86, 0.12, room.dark, room.stone);
    cylinder(x, z, 0.12, 0.68, 0.59, room.dark, room.stone);
    cylinder(x, z, 0.71, 0.72, 0.033, '#947649', brass);
    cylinder(x, z, 0.743, 0.7, 0.056, '#50483d', '#65594a');
    band(0.88, 0.91, 0.011, room.tint, finishes.brass, x, z, 20);
    const projection = {
      x,
      y: 1.67,
      z,
      tint: room.tint,
      phase: room.z / 14 + (room.side === 1 ? 0.55 : 0),
      speed: -room.side * 0.43,
    };
    buildProjectors(projection, 0.802, 0.58);
    addProjection(projection, (face) => installationModel(room, face));
  }

  function installationModel(room, face) {
    const pipe = (...args) => tube(face, ...args);
    const sphere = (...args) => orb(face, ...args);
    const metal = [brass, '#d2ad71', '#7d6546', '#554331'];
    const glass = [room.stone, room.tint, room.dark, room.tint];
    const loop = (radius, tilt, height, color, thickness = 0.038) => {
      pipe(
        anglePoints(0, tau, 30, (t) => [
          radius * Math.cos(t),
          height + radius * Math.sin(t) * Math.cos(tilt),
          radius * Math.sin(t) * Math.sin(tilt),
        ]),
        thickness,
        5,
        color,
      );
    };
    if (room.id === 'health') {
      for (const phase of [0, Math.PI]) {
        pipe(
          anglePoints(0, tau, 32, (t) => [
            0.42 * Math.cos(t + phase),
            -0.74 + t * 0.24,
            0.42 * Math.sin(t + phase),
          ]),
          0.049,
          5,
          phase ? metal : glass,
        );
      }
      for (let i = 0; i <= 9; i++) {
        const t = (i * tau) / 9,
          dx = 0.42 * Math.cos(t),
          dz = 0.42 * Math.sin(t),
          height = -0.74 + t * 0.24;
        pipe(
          [
            [-dx, height, -dz],
            [dx, height, dz],
          ],
          0.021,
          4,
          metal,
        );
      }
    } else if (room.id === 'space') {
      sphere(0, 0, 0, 0.51, ['#25324f', '#3e5a80', '#6388ae', '#badbec']);
      loop(0.88, 1.97, -0.025, metal);
      loop(0.75, 0.77, 0, glass, 0.024);
      sphere(-0.69, 0.3, 0, 0.11, ['#7f7055', '#b29a6c', '#ffe6ad']);
    } else if (room.id === 'ai') {
      pipe(
        anglePoints(0, tau, 64, (t) => {
          const r = 0.55 + 0.22 * Math.cos(3 * t);
          return [r * Math.cos(2 * t), r * Math.sin(2 * t), 0.36 * Math.sin(3 * t)];
        }),
        0.066,
        6,
        ['#bb9bd1', '#ead4ff', '#8664a8', '#594076', '#8e6db2', '#d2afe8'],
      );
    } else if (room.id === 'earth') {
      sphere(0, 0, 0, 0.51, ['#253c38', '#3e6557', '#77a082', '#bde0a1']);
      loop(0.72, 0.81, 0, metal, 0.031);
      loop(0.67, 1.76, -0.27, glass, 0.031);
      loop(0.67, 1.76, 0.27, glass, 0.031);
    } else if (room.id === 'energy') {
      sphere(0, 0, 0, 0.35, ['#a3573a', '#d78353', '#f7be74', '#ffedb7']);
      for (const tilt of [0.33, 1.36, 2.39]) loop(0.72, tilt, 0, metal, 0.06);
    } else {
      for (const [shift, tilt] of [
        [-0.25, 0.37],
        [0.25, -0.55],
      ]) {
        pipe(
          anglePoints(Math.PI, tau * 1.5, 28, (t) => [
            shift + Math.cos(t) * 0.48,
            Math.sin(t) * 0.66,
            Math.sin(t) * Math.sin(tilt),
          ]),
          0.07,
          6,
          shift < 0 ? metal : glass,
        );
      }
    }
  }

  function gallery(scene, room) {
    const { face, floor, wall, arch, panelZ, muralTexture, signTexture } = scene;
    const side = room.side,
      a = room.z,
      b = a + 10,
      center = a + 5;
    const apse = (t, y) => [side * (13.1 + 1.7 * Math.cos(t)), y, center + 5 * Math.sin(t)];
    const back = anglePoints(-Math.PI / 2, Math.PI / 2, 24, (t) => apse(t, 0));
    const left = Math.min(3 * side, 13.1 * side),
      right = Math.max(3 * side, 13.1 * side);
    floor(left, a, right, b, 0, room.dark, finishes.floor);
    for (let i = 0; i < back.length - 1; i++) {
      const [u, v] = [back[i], back[i + 1]];
      const inner = [side * 13.1, 0, center];
      face(inner, u, v, v, room.dark, finishes.floor);
      wall(u[0], u[2], v[0], v[2], room.stone, 4.06, true, finishes.stone);
      const uu = [u[0] - side * 0.021, 0.22, u[2]],
        vv = [v[0] - side * 0.021, 0.22, v[2]];
      face(uu, vv, at(vv, 0.263), at(uu, 0.263), darkMetal, finishes.brass);
      face(at(uu, 3.8), at(vv, 3.8), at(vv, 3.85), at(uu, 3.85), room.tint, finishes.brass);
    }
    for (const edge of [a, b])
      wall(side * 3, edge, side * 13.1, edge, room.stone, 4.06, true, finishes.stone);
    const ceiling = (t, x) => [side * x, 4.02 + 1.48 * Math.sin(t), center + 5 * Math.cos(t)];
    for (let i = 0; i < 24; i++) {
      const t = (i * Math.PI) / 24,
        next = ((i + 1) * Math.PI) / 24;
      const [u, v] = [ceiling(t, 13.1), ceiling(next, 13.1)];
      const [p, q] = [back[24 - i], back[23 - i]];
      const color = room.id === 'space' ? '#1c273f' : i % 2 ? room.stone : room.dark;
      const finish = room.id === 'space' ? finishes.stars : finishes.stone;
      face(ceiling(t, 3), u, v, ceiling(next, 3), color, finish);
      face(u, at(p, 4.055), at(q, 4.055), v, color, finish);
      const [start, end] = [ceiling(t, 3.012), ceiling(next, 3.012)];
      face(at(start, 3.69), at(end, 3.69), end, start, room.stone, finishes.stone);
    }
    for (const x of [3.15, 5.74, 8.32, 10.9, 13.05]) {
      arch((u, y) => [side * x, y, center + u], 4.94, 4.0, 1.43, 0.087, '#94826a', finishes.brass);
      arch(
        (u, y) => [side * x - side * 0.015, y, center + u],
        4.93,
        3.98,
        1.42,
        0.02,
        room.tint,
        finishes.light,
      );
    }
    for (const z of [a + 0.56, b - 0.56]) {
      floor(left, z, right, z + 0.035, 0.012, brass, finishes.brass);
      const pos = z < center ? a + 0.05 : b - 0.05;
      panelZ(
        pos,
        side * 7.72,
        1.05,
        5.75,
        2.25,
        muralTexture(room, room.id === 'space' && pos < center ? 'planetarium' : room.id),
        pos < center,
      );
    }
    panelZ(b - 0.05, side * 7.72, 3.44, 5.75, 0.53, signTexture(room.name, '', room.tint));

    hangExhibits(scene, room, apse);
    installation(scene, room);
  }

  function hangExhibits({ quad, white, exhibitTexture, panels }, room, apse) {
    const { side } = room;
    const list = exhibits.filter((exhibit) => exhibit.room === room.id);
    list.forEach((exhibit, i) => {
      const angle = ((i + 0.5) / list.length - 0.5) * (list.length === 2 ? 1.8 : 2.17);
      const [x, , z] = apse(angle, 0);
      const dz = 5 * Math.cos(angle),
        dx = -side * 1.7 * Math.sin(angle),
        len = Math.hypot(dx, dz);
      const tangent = [(side * dx) / len, (side * dz) / len];
      const inward = [(-side * dz) / len, (side * dx) / len];
      const w = Math.min(2.6, 8.85 / list.length - 0.14);
      const corner = (offset, y, depth) => [
        x + offset * tangent[0] + depth * inward[0],
        y,
        z + offset * tangent[1] + depth * inward[1],
      ];
      const screen = (left, right, bottom, top, depth, color, tex, finish) =>
        quad(
          corner(right, bottom, depth),
          corner(left, bottom, depth),
          corner(left, top, depth),
          corner(right, top, depth),
          color,
          tex,
          finish,
        );
      const half = w / 2;
      const frame = (edge, bottom, top, thickness, color, finish) => {
        const inner = edge - thickness;
        const strip = (left, right, low, high) =>
          screen(left, right, low, high, 0.21, color, white, finish);
        strip(-edge, edge, bottom, bottom + thickness);
        strip(-edge, edge, top - thickness, top);
        strip(-edge, -inner, bottom + thickness, top - thickness);
        strip(inner, edge, bottom + thickness, top - thickness);
      };
      frame(half + 0.12, 0.93, 3.47, 0.07, room.dark, finishes.stone);
      frame(half + 0.05, 1.0, 3.4, 0.05, brass, finishes.brass);
      screen(-half, half, 1.05, 3.35, 0.21, '#ffffff', exhibitTexture(exhibit, room.tint), 0);
      screen(-half - 0.03, half + 0.03, 0.86, 0.9, 0.16, room.tint, white, finishes.light);
      const p = corner(0, 1.65, 0.21);
      panels.push({ e: exhibit, x: p[0], z: p[2], side, inward });
    });
  }

  function build(api) {
    const face = (a, b, c, d, color, finish = 0) => api.quad(a, b, c, d, color, api.white, finish);
    const scene = {
      ...api,
      face,
      band: (...args) => band(face, ...args),
      arch: (...args) => arch(face, ...args),
    };
    rotunda(scene);
    promenade(scene);
    arcadeCabinet(scene);
    for (const room of rooms3d) gallery(scene, room);
  }

  window.MemoriaArchitecture = { atrium, corridor, arcade, rooms: rooms3d, roomLimit, spawn, build };
})();
