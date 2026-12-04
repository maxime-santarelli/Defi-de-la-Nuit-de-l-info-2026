'use strict';
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function distanceToWall(x, z, w) {
    const dx = w.x2 - w.x1,
      dz = w.z2 - w.z1,
      t = clamp(((x - w.x1) * dx + (z - w.z1) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - w.x1 - t * dx, z - w.z1 - t * dz);
  }

  function cameraFor(p, w, h) {
    return {
      x: p.x,
      z: p.z,
      w,
      h,
      eyeHeight: 1.65,
      focalScale: 1 / Math.tan((65 * Math.PI) / 360),
      sy: Math.sin(p.yaw),
      cy: Math.cos(p.yaw),
      sp: Math.sin(p.pitch),
      cp: Math.cos(p.pitch),
    };
  }

  function create(architecture, getScene) {
    const layout = architecture.rooms;
    const p = architecture.spawn();

    function allowed(x, z) {
      const { walls, obstacles } = getScene();
      const { atrium, corridor } = architecture;
      const inside =
        Math.hypot(x, z - atrium.z) < atrium.radius ||
        (Math.abs(x) < 3 && z >= corridor.start && z <= corridor.end) ||
        layout.some(
          (r) =>
            x * r.side >= 3 &&
            z >= r.z &&
            z <= r.z + 10 &&
            x * r.side <= architecture.roomLimit(r, z),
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

    function walk(dt, on) {
      const f =
        Number(on(['z', 'w', 'arrowup', 'forward'])) - Number(on(['s', 'arrowdown', 'back']));
      const s = Number(on(['d', 'strafeRight'])) - Number(on(['q', 'a', 'strafeLeft']));
      const turn = Number(on(['arrowright', 'right'])) - Number(on(['arrowleft', 'left']));
      p.yaw += turn * 1.85 * dt;
      const speed = (3.8 * dt) / (Math.hypot(f, s) || 1),
        sy = Math.sin(p.yaw),
        cy = Math.cos(p.yaw);
      if (f || s) move((sy * f + cy * s) * speed, (cy * f - sy * s) * speed);
    }

    function nearestArchive(room, sy, cy) {
      if (!room) return null;
      let best = null,
        score = Infinity;
      for (const panel of getScene().panels) {
        if (panel.e.room !== room.id) continue;
        const candidate = targetScore(panel, sy, cy, 7.36, 0.9);
        if (candidate < score) {
          best = panel;
          score = candidate;
        }
      }
      return best;
    }

    function targetScore(target, sy, cy, range, threshold) {
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const distance = Math.hypot(dx, dz);
      const alignment = (dx * sy + dz * cy) / Math.max(distance, 0.001);
      return distance < range && alignment > threshold ? distance * (1.55 - alignment) : Infinity;
    }

    function turnView(dx, dy, sensitivity) {
      p.yaw += dx * sensitivity;
      p.pitch = clamp(p.pitch - dy * sensitivity, -0.9, 0.9);
    }

    function roomView(room, width) {
      if (width >= 720) {
        return {
          x: room.side * 8.15,
          z: room.z + 4.83,
          yaw: (room.side * Math.PI) / 2,
          pitch: 0.055,
        };
      }
      const exhibitsInRoom = getScene().panels.filter((panel) => panel.e.room === room.id);
      const front = exhibitsInRoom[Math.floor((exhibitsInRoom.length - 1) / 2)];
      if (!front)
        return {
          x: room.side * 7,
          z: room.z + 5,
          yaw: (room.side * Math.PI) / 2,
          pitch: 0,
        };
      const distance = 5.76;
      return {
        x: front.x + front.inward[0] * distance,
        z: front.z + front.inward[1] * distance,
        yaw: Math.atan2(-front.inward[0], -front.inward[1]),
        pitch: 0.075,
      };
    }

    function arcadeView() {
      return { x: 0, z: architecture.arcade.z - 3.4, yaw: 0, pitch: 0 };
    }

    function jump(destination, width) {
      const room = layout.find((item) => item.id === destination);
      const pose =
        destination === 'arcade'
          ? arcadeView()
          : room
            ? roomView(room, width)
            : architecture.spawn();
      Object.assign(p, pose);
    }

    function inspect() {
      const room = roomAt();
      const station = architecture.arcade;
      const atArcade = !room && p.z > station.z - 5.4;
      const sy = Math.sin(p.yaw);
      const cy = Math.cos(p.yaw);
      let target = nearestArchive(room, sy, cy);
      if (atArcade && p.z < station.z && Number.isFinite(targetScore(station, sy, cy, 4.2, 0.83))) {
        target = station;
      }
      return {
        room,
        atArcade,
        target,
        throughRotunda: p.z < architecture.corridor.start,
      };
    }

    return { pose: p, walk, roomAt, inspect, turnView, jump };
  }

  window.MemoriaMuseumNavigation = { create, cameraFor };
})();
