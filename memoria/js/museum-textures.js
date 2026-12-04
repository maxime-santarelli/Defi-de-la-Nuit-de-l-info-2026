'use strict';
(() => {
  function paintOculus(context, width, height, image) {
    const center = width / 2;
    context.save();
    context.beginPath();
    context.arc(center, center, center - 4, 0, Math.PI * 2);
    context.clip();
    const sky = context.createRadialGradient(center, 120, 25, center, center, 340);
    sky.addColorStop(0, '#d7e9e5');
    sky.addColorStop(1, '#7199a1');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    if (image) {
      context.save();
      context.translate(width * 0.55, height * 0.8);
      context.rotate(0.13);
      context.filter = 'grayscale(72%) sepia(14%) saturate(78%) brightness(78%)';
      context.drawImage(image, -181, -268, 362, 429);
      context.restore();
      paintGlassStreaks(context);
    }
    const reflection = context.createLinearGradient(0, 0, width, height);
    reflection.addColorStop(0, '#c2faff42');
    reflection.addColorStop(0.44, '#ddf7ff06');
    reflection.addColorStop(0.52, '#edf9fc70');
    reflection.addColorStop(0.59, '#dcefff09');
    reflection.addColorStop(1, '#162c4673');
    context.fillStyle = reflection;
    context.fillRect(0, 0, width, height);
    context.restore();
  }

  function paintGlassStreaks(context) {
    context.fillStyle = '#601925d1';
    for (const [x, y, length, lean] of [
      [232, 223, 76, -9],
      [246, 232, 42, 3],
      [280, 274, 100, -8],
      [298, 271, 57, 14],
      [309, 279, 29, 11],
      [176, 380, 92, -15],
      [192, 387, 46, -9],
      [424, 317, 63, 24],
    ]) {
      context.beginPath();
      context.moveTo(x - 9, y);
      context.quadraticCurveTo(x + 13, y - 14, x + 7, y + 13);
      context.quadraticCurveTo(x + lean, y + length * 0.6, x + lean, y + length);
      context.quadraticCurveTo(x + lean - 7, y + length * 0.52, x - 9, y);
      context.fill();
    }
    context.fillStyle = '#841f31c4';
    for (const [x, y, radius] of [
      [213, 227, 6],
      [258, 297, 3],
      [299, 328, 5],
      [165, 360, 4],
      [453, 358, 7],
    ]) {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  function createPainters(makeTexture) {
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
        lineText(c, title, sub ? 27 : 38, 86, w - 70, 52, 2);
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
    const oculusTexture = () => makeTexture(512, 512, paintOculus, 'tux-oculus');
    return { signTexture, arcadeTexture, exhibitTexture, muralTexture, oculusTexture };
  }

  function loadIllustrations({ rooms }, exhibits) {
    const illustrations = new Map();
    const localFile = location.protocol === 'file:';
    const paths = [
      ...rooms.map((room) => room.id),
      'sculpture',
      'planetarium',
      'rotunda-celestial',
      'rotunda-botanical',
      'surface-atlas',
      'tux-oculus',
      ...exhibits.map((e) => 'event:' + e.id),
    ];
    for (const name of paths) {
      const image = new Image();
      illustrations.set(name, image);
      if (!localFile) image.src = 'assets/' + name.replace('event:', 'events/') + '.webp';
    }
    if (!localFile) return illustrations;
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
    return illustrations;
  }

  function createSource(gl, illustrations, invalidate) {
    let disposed = false;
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
      const target = gl ? gl.createTexture() : c;
      const repaint = () => {
        if (disposed) return;
        paint(brush, w, h, image?.naturalWidth ? image : null);
        invalidate();
        if (gl && !gl.isContextLost()) uploadTexture(target, c);
      };
      repaint();
      if (image && !image.naturalWidth) image.addEventListener('load', repaint, { once: true });
      return target;
    }

    return {
      makeTexture,
      dispose() {
        disposed = true;
      },
    };
  }

  window.MemoriaMuseumTextures = {
    createPainters,
    loadIllustrations,
    createSource,
  };
})();
