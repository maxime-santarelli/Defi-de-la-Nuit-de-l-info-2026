'use strict';
(() => {
  // GLSL materials for the gallery, projections and projector beams.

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
        if(finish > 8.5){
          vec4 pane = texture2D(image, vUV);
          if(pane.a < .5) discard;
          gl_FragColor = vec4(pane.rgb, 1.0);
          return;
        }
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

  window.MemoriaMuseumShaders = { VERTEX_SOURCE, FRAGMENT_SOURCE };
})();
