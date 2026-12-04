'use strict';
(() => {
  const { projectionPose } = window.MemoriaMuseumScene;

  function drawPolygonPath(ctx, q) {
    ctx.beginPath();
    ctx.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]);
    ctx.closePath();
  }
  function drawTextureTriangle(ctx, a, b, c, img) {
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
    drawPolygonPath(ctx, [a, b, c]);
    ctx.clip();
    ctx.transform(A, B, C, D, a[0] - A * u0 - C * v0, a[1] - B * u0 - D * v0);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function render(ctx, scene, camera, visible, time) {
    const { meshes, white } = scene;
    const { w, h, x: eyeX, z: eyeZ, eyeHeight, sy, cy, sp, cp, focalScale } = camera;
    const f = (h * focalScale) / 2;
    ctx.fillStyle = '#0e1b17';
    ctx.fillRect(0, 0, w, h);
    const out = [];
    function view(v) {
      const x = v[0] - eyeX,
        y = v[1] - eyeHeight,
        z = v[2] - eyeZ;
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
      const q = viewed.map((v) => [
        w / 2 + (f * v[0]) / v[2],
        h / 2 - (f * v[1]) / v[2],
        v[3],
        v[4],
      ]);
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
      out.push({
        q,
        z: viewed.reduce((sum, v) => sum + v[2], 0) / viewed.length,
        m,
      });
    }
    for (const m of meshes) if (m.minZ < eyeZ + 36 && m.maxZ > eyeZ - 36) enqueue(m, m.verts);
    for (const projection of visible) {
      const pose = projectionPose(projection, time);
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
        drawPolygonPath(ctx, q);
        ctx.fillStyle = m.color;
        ctx.fill();
        if (!m.beam) {
          ctx.strokeStyle = m.color;
          ctx.lineWidth = m.hologram ? 0.35 : 0.6;
          ctx.stroke();
        }
      } else {
        for (let i = 1; i < q.length - 1; i++)
          drawTextureTriangle(ctx, q[0], q[i], q[i + 1], m.tex);
      }
    }
  }

  window.MemoriaMuseumCanvas = { render };
})();
