'use strict';
(() => {
  const { VERTEX_SOURCE, FRAGMENT_SOURCE } = window.MemoriaMuseumShaders;
  const { buildScene, projectionPose, projectionFinish } = window.MemoriaMuseumScene;
  const { createSource, loadIllustrations } = window.MemoriaMuseumTextures;
  const { cameraFor } = window.MemoriaMuseumNavigation;

  function viewDimensions(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h };
  }

  function create(canvas, architecture, exhibits) {
    let illustrations;
    let gl;
    let ctx;
    let loc;
    let surfaceAtlas;
    let surfaceReady = false;
    let textures;
    let scene;
    let softwareView = '';

    function init() {
      if (scene) return;
      illustrations ??= loadIllustrations(architecture, exhibits);
      gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) {
        ctx = canvas.getContext('2d');
        if (!ctx) throw Error('Canvas indisponible');
      }
      textures = createSource(gl, illustrations, () => {
        softwareView = '';
      });
      if (gl) initializeWebGL();
      scene = buildScene(gl, architecture, textures.makeTexture);
    }

    function reset() {
      textures?.dispose();
      scene = null;
      softwareView = '';
    }

    function shader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }

    function initializeWebGL() {
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX_SOURCE));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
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
      surfaceAtlas = makeSurfaceAtlas(textures.makeTexture);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0.093, 0.084, 0.085, 1);
    }

    function makeSurfaceAtlas(makeTexture) {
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

    function configureCamera(camera, time) {
      const { w, h, x, z, eyeHeight, sy, cy, sp, cp, focalScale } = camera;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(loc.eye, x, eyeHeight, z);
      gl.uniform3f(loc.right, cy, 0, -sy);
      gl.uniform3f(loc.up, -sy * sp, cp, -cy * sp);
      gl.uniform3f(loc.forward, sy * cp, sp, cy * cp);
      gl.uniform2f(loc.scale, (focalScale * h) / w, focalScale);
      gl.uniform3f(loc.translation, 0, 0, 0);
      gl.uniform2f(loc.rotation, 1, 0);
      gl.uniform1f(loc.modelScale, 1);
      gl.uniform1f(loc.scanPhase, (time * 0.85) % 1);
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

    function drawHologram(projection, time) {
      const pose = projectionPose(projection, time);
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

    function drawProjections(beams, visible, time) {
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const mesh of beams) drawArchitecture(mesh);

      gl.uniform1f(loc.finish, projectionFinish.hologram);
      gl.uniform3f(loc.color, 1, 1, 1);
      // Keep only the nearest hologram surface, then blend it over the scene.
      gl.depthMask(true);
      gl.colorMask(false, false, false, false);
      for (const projection of visible) drawHologram(projection, time);
      gl.colorMask(true, true, true, true);
      gl.depthMask(false);
      gl.depthFunc(gl.LEQUAL);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const projection of visible) drawHologram(projection, time);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function render(view, time) {
      const { w, h } = viewDimensions(canvas);
      const visible = scene.projections.filter(
        (projection) => Math.hypot(view.x - projection.x, view.z - projection.z) < 27,
      );
      const camera = cameraFor(view, w, h);
      if (!gl) {
        const animating = visible.length ? Math.floor(time * 25) : 0;
        const frame = [w, h, view.x, view.z, view.yaw, view.pitch, animating].join('/');
        if (softwareView !== frame) {
          window.MemoriaMuseumCanvas.render(ctx, scene, camera, visible, time);
          softwareView = frame;
        }
        return;
      }
      configureCamera(camera, time);
      gl.enableVertexAttribArray(loc.normal);
      gl.enableVertexAttribArray(loc.uv);
      gl.disableVertexAttribArray(loc.vertexTint);
      for (const mesh of scene.meshes) drawArchitecture(mesh);
      if (visible.length) drawProjections(scene.beams, visible, time);
    }

    return {
      init,
      reset,
      render,
      get scene() {
        return scene;
      },
    };
  }

  window.MemoriaMuseumRenderer = { create };
})();
