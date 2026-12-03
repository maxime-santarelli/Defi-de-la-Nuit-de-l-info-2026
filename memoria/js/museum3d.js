/* Native WebGL gallery: independent renderer, geometry, movement and existing archive UI. */
'use strict';
(()=>{
const {exhibits}=window.MemoriaData;
const architecture=window.MemoriaArchitecture,layout=architecture.rooms;
const $=id=>document.getElementById(id),root=$('museum3d'),canvas=$('museum-view');
const map=$('m3-map'),mapCtx=map.getContext('2d');
const walls=[],panels=[],obstacles=[],meshes=[],keys=new Set(),held=new Set();
const batches=new Map(),illustrations=new Map();
let gl,ctx,program,loc,white,active=false,origin,raf,last=0,near=null,drag=null,initialized=false,previousRoom='';
let p=architecture.spawn(),softwareView='';
const sculpturePosition={x:0,y:1.75,z:architecture.atrium.z};
let sculpture=null, sculptureTime=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rgb(s){return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255)}
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function uploadTexture(t,c){
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
}
function makeTexture(w,h,paint,asset){
  const c=document.createElement('canvas');
  c.width=w;
  c.height=h;
  const brush=c.getContext('2d');
  const image=asset&&illustrations.get(asset);
  const renderer=gl;
  const target=renderer?renderer.createTexture():c;
  const repaint=()=>{
    paint(brush,w,h,image?.naturalWidth?image:null);
    softwareView='';
    if(renderer&&gl===renderer&&!gl.isContextLost())uploadTexture(target,c);
  };
  repaint();
  if(image&&!image.naturalWidth)image.addEventListener('load',repaint,{once:true});
  return target;
}
function loadIllustrations(){
  if(illustrations.size)return;
  const localFile=location.protocol==='file:';
  const paths=[...layout.map(room=>room.id),'sculpture','planetarium','rotunda-celestial','rotunda-botanical',
    ...exhibits.map(e=>'event:'+e.id)];
  for(const name of paths){
    const image=new Image();
    illustrations.set(name,image);
    if(!localFile)image.src='assets/'+name.replace('event:','events/')+'.webp';
  }
  if(!localFile)return;
  // Browsers block uploading file:// images to WebGL as textures.
  const bundle=document.createElement('script');
  bundle.src='assets/local-textures.js';
  bundle.onload=()=>{
    for(const [name,image] of illustrations){
      const source=window.MemoriaLocalTextures?.[name];
      if(source)image.src=source;
    }
    delete window.MemoriaLocalTextures;
    bundle.remove();
  };
  document.head.append(bundle);
}
function quad(a,b,c,d,color,tex=white,finish=0){
  if(gl){
    const materials=batches.get(tex)??new Map();
    if(!batches.has(tex))batches.set(tex,materials);
    const key=color+'/'+finish;
    const batch=materials.get(key)??{data:[],color:rgb(color),finish};
    if(!materials.has(key))materials.set(key,batch);
    const [ux,uy,uz]=b.map((value,i)=>value-a[i]);
    const [vx,vy,vz]=c.map((value,i)=>value-a[i]);
    const normal=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
    const length=Math.hypot(...normal)||1;
    const n=normal.map(v=>v/length);
    batch.data.push(...a,0,0,...n,...b,1,0,...n,...c,1,1,...n,...a,0,0,...n,...c,1,1,...n,...d,0,1,...n);
    return;
  }
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const step=tex===white?1.62:.69;
  const nx=Math.max(1,Math.ceil(Math.hypot(...a.map((v,i)=>v-b[i]))/step));
  const ny=Math.max(1,Math.ceil(Math.hypot(...a.map((v,i)=>v-d[i]))/step));
  const pt=(u,v)=>[...lerp(lerp(a,b,u),lerp(d,c,u),v),u,v];
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    const verts=[pt(i/nx,j/ny),pt((i+1)/nx,j/ny),pt((i+1)/nx,(j+1)/ny),pt(i/nx,(j+1)/ny)];
    meshes.push({verts,color,tex,minZ:Math.min(...verts.map(v=>v[2])),maxZ:Math.max(...verts.map(v=>v[2]))});
  }
}
function sealGeometry(){
  for(const [tex,materials] of batches){
    for(const {data,color,finish} of materials.values()){
      const buf=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      meshes.push({buf,color,tex,finish,count:data.length/8});
    }
  }
  batches.clear();
}
function floor(x1,z1,x2,z2,y,color,finish=0){
  quad([x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2],color,white,finish);
}
function wall(x1,z1,x2,z2,color,height,solid,finish=0){
  quad([x1,0,z1],[x2,0,z2],[x2,height,z2],[x1,height,z1],color,white,finish);
  if(solid)walls.push({x1,z1,x2,z2});
}
function box(x,z,w,d,h,color,y=0,finish=0){
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
  quad([a,y,c],[b,y,c],[b,y+h,c],[a,y+h,c],color,white,finish);
  quad([b,y,c],[b,y,e],[b,y+h,e],[b,y+h,c],color,white,finish);
  quad([b,y,e],[a,y,e],[a,y+h,e],[b,y+h,e],color,white,finish);
  quad([a,y,e],[a,y,c],[a,y+h,c],[a,y+h,e],color,white,finish);
  floor(a,c,b,e,y+h,color,finish);
  if(y>0)floor(a,c,b,e,y,color,finish);
}
function lineText(ctx,text,x,y,max,lineHeight,maxLines=3){let line='',n=0;for(const word of text.split(' ')){const test=line?line+' '+word:word;if(ctx.measureText(test).width>max&&line){ctx.fillText(line,x,y);y+=lineHeight;n++;line=word;if(n>=maxLines)return y}else line=test}if(line)ctx.fillText(line,x,y);return y+lineHeight}
function signTexture(title,sub,tint){
  return makeTexture(sub?512:1024,sub?256:128,(c,w,h)=>{
    c.fillStyle='#242426';
    c.fillRect(0,0,w,h);
    c.strokeStyle=tint;
    c.lineWidth=2;
    c.strokeRect(9,9,w-18,h-18);
    c.fillStyle='#f6eee0';
    c.font=sub?'46px Georgia, serif':'64px Georgia, serif';
    lineText(c,title,sub?27:38,sub?86:86,w-70,52,2);
    if(sub){
      c.fillStyle=tint;
      c.font='23px sans-serif';
      lineText(c,sub,29,183,w-58,27,2);
    }
  });
}
function drawCover(c,image,x,y,w,h,anchor=.47){
  const cropW=Math.min(image.width,image.height*w/h);
  const cropH=Math.min(image.height,image.width*h/w);
  c.drawImage(image,(image.width-cropW)/2,(image.height-cropH)*anchor,cropW,cropH,x,y,w,h);
}
function exhibitTexture(e,tint){
  return makeTexture(512,512,(c,w,h,image)=>{
    const gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#2c2726');
    gradient.addColorStop(1,'#181b21');
    c.fillStyle=gradient;
    c.fillRect(0,0,w,h);
    if(image)drawCover(c,image,10,10,492,271);
    const status=e.era==='future'?'FICTION / PROJECTION':'ARCHIVE HISTORIQUE';
    c.fillStyle=tint;
    c.font='bold 19px sans-serif';
    c.fillText(status,25,313);
    c.fillStyle='#f6f0e2';
    c.font='46px Georgia, serif';
    c.fillText(e.year,25,363);
    c.font='bold 31px sans-serif';
    lineText(c,e.title,25,406,w-50,31,3);
  },'event:'+e.id);
}
function muralTexture(room,asset,square=false){
  return makeTexture(512,square?512:256,(c,w,h,image)=>{
    c.fillStyle='#232125';
    c.fillRect(0,0,w,h);
    if(image)drawCover(c,image,6,6,w-12,h-12);
    c.strokeStyle=room.tint;
    c.lineWidth=2;
    c.strokeRect(5,5,w-10,h-10);
  },asset);
}
function panelX(x,z,y,w,h,side,tex){
  const a=z+side*w/2,b=z-side*w/2;
  quad([x,y,a],[x,y,b],[x,y+h,b],[x,y+h,a],'#ffffff',tex);
}
function panelZ(z,x,y,w,h,tex,reversed=false){
  const direction=reversed?-1:1,a=x-direction*w/2,b=x+direction*w/2;
  quad([a,y,z],[b,y,z],[b,y+h,z],[a,y+h,z],'#ffffff',tex);
}
const sculptureScale=1.72;
const decode=base64=>Uint8Array.from(atob(base64),character=>character.charCodeAt(0));
function cylinder(x,z,y,radius,height,side,top){
  const segments=16;
  for(let i=0;i<segments;i++){
    const angle=i*2*Math.PI/segments,next=(i+1)*2*Math.PI/segments;
    const a=x+Math.sin(angle)*radius,b=z+Math.cos(angle)*radius;
    const c=x+Math.sin(next)*radius,d=z+Math.cos(next)*radius;
    quad([a,y,b],[c,y,d],[c,y+height,d],[a,y+height,b],side,white,2);
    quad([x,y+height,z],[a,y+height,b],[c,y+height,d],[c,y+height,d],top,white,3);
  }
}
function buildSculpture(){
  const model=window.MemoriaSculpture;
  if(!model)return;
  const {x,z}=sculpturePosition;
  obstacles.push({x,z,radius:1.24});
  cylinder(x,z,0,.91,.12,'#293631','#39453b');
  cylinder(x,z,.12,.72,.47,'#28342e','#39453b');
  cylinder(x,z,.59,.78,.045,'#b99964','#d1b785');
  cylinder(x,z,.635,.77,.072,'#313b33','#4b5647');

  if(gl){
    const vertices=gl.createBuffer(),indices=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bufferData(gl.ARRAY_BUFFER,decode(model.vertices),gl.STATIC_DRAW);
    const indexData=decode(model.indices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indexData,gl.STATIC_DRAW);
    const tex=makeTexture(512,512,(c,w,h,image)=>{
      c.fillStyle='#bc9d65';
      c.fillRect(0,0,w,h);
      if(image)c.drawImage(image,0,0,w,h);
    },'sculpture');
    sculpture={vertices,indices,tex,count:indexData.byteLength/2};
    return;
  }
  const data=new DataView(decode(model.software).buffer),faces=[];
  for(let offset=0;offset<data.byteLength;offset+=21){
    const verts=Array.from({length:3},(_,vertex)=>
      Array.from({length:3},(_,axis)=>data.getInt16(offset+6*vertex+2*axis,true)/32767*sculptureScale));
    const color=`rgb(${data.getUint8(offset+18)}, ${data.getUint8(offset+19)}, ${data.getUint8(offset+20)})`;
    faces.push({verts,color,tex:white,sculpture:true});
  }
  sculpture={faces};
}
function sculpturePose(){
  const angle=.34+sculptureTime*.34;
  return {
    x:sculpturePosition.x,y:sculpturePosition.y+Math.sin(sculptureTime*1.65)*.09,
    z:sculpturePosition.z,sin:Math.sin(angle),cos:Math.cos(angle)
  };
}
function build(){
  white=makeTexture(2,2,c=>{c.fillStyle='white';c.fillRect(0,0,2,2)});
  architecture.build({quad,floor,wall,box,cylinder,white,panelX,panelZ,
    signTexture,exhibitTexture,muralTexture,buildSculpture,panels,obstacles});
  if(gl)sealGeometry();
}
function init(){
  loadIllustrations();
  gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl){
    ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas indisponible');
  }else{
    program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      attribute vec3 pos;
      attribute vec2 uv;
      attribute vec3 normal;
      uniform vec3 eye, right, up, forward, translation;
      uniform vec2 scale, rotation;
      uniform float modelScale;
      varying vec2 vUV;
      varying float depth;
      varying vec3 worldPos;
      varying vec3 faceNormal;
      void main(){
        vec3 world = vec3(pos.x * rotation.x + pos.z * rotation.y,
                          pos.y, pos.z * rotation.x - pos.x * rotation.y);
        worldPos = world * modelScale + translation;
        vec3 d = worldPos - eye;
        depth = dot(d, forward);
        vUV = uv;
        faceNormal = normal;
        gl_Position = vec4(dot(d,right)*scale.x,dot(d,up)*scale.y,1.001*depth-.10005,depth);
      }
    `));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform sampler2D image;
      uniform vec3 color;
      uniform float finish;
      varying vec2 vUV;
      varying float depth;
      varying vec3 worldPos;
      varying vec3 faceNormal;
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
      void main(){
        vec3 base = texture2D(image, vUV).rgb * color;
        vec3 p = worldPos;
        if(finish > .5 && finish < 1.5){
          vec2 tiling = p.xz * .65;
          vec2 edge = fract(tiling);
          float seam = min(min(edge.x,1.0-edge.x),min(edge.y,1.0-edge.y));
          float grout = mix(.72,1.0,smoothstep(.008,.025,seam));
          float veining = sin(p.x*8.6+p.z*6.2+sin(p.z*3.1)*1.9+sin(p.x*16.0)*.35);
          float sheen = pow(.5+.5*veining,16.0);
          float ripple = pow(max(0.0,cos((p.z-1.6)*1.78)),3.0);
          float oculus = exp(-dot(vec2(p.x,p.z-5.85),vec2(p.x,p.z-5.85))*.095);
          float variegation = .91+.10*hash(floor(tiling))+.080*sheen;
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
        }else if(finish > 4.5){
          vec2 cell = p.xz * 9.0;
          float value = hash(floor(cell));
          float star = step(.962,value) * (1.0 - smoothstep(.055,.22,length(fract(cell)-.5)));
          base += vec3(.62,.67,.85)*star;
        }
        float fog = clamp((depth - 17.0) / 43.0, 0.0, .61);
        gl_FragColor = vec4(mix(base, vec3(.093,.084,.085), fog), 1.0);
      }
    `));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    loc={};
    for(const n of ['eye','right','up','forward','scale','image','color','translation','rotation','modelScale','finish']){
      loc[n]=gl.getUniformLocation(program,n);
    }
    for(const n of ['pos','uv','normal']){
      loc[n]=gl.getAttribLocation(program,n);
      gl.enableVertexAttribArray(loc[n]);
    }
    gl.uniform1i(loc.image,0);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.093,.084,.085,1);
  }
  build();
  initialized=true;
}
function distanceToWall(x,z,w){const dx=w.x2-w.x1,dz=w.z2-w.z1,t=clamp(((x-w.x1)*dx+(z-w.z1)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-w.x1-t*dx,z-w.z1-t*dz)}
function allowed(x,z){
  const {atrium,corridor}=architecture;
  const inside=Math.hypot(x,z-atrium.z)<atrium.radius
    || (Math.abs(x)<3&&z>=corridor.start&&z<=corridor.end)
    || layout.some(r=>x*r.side>=3&&z>=r.z&&z<=r.z+10&&x*r.side<=architecture.roomLimit(r,z));
  return inside
    && !obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius)
    && !walls.some(w=>distanceToWall(x,z,w)<.33);
}
function move(dx,dz){if(allowed(p.x+dx,p.z))p.x+=dx;if(allowed(p.x,p.z+dz))p.z+=dz}
function roomAt(){return layout.find(r=>p.x*r.side>3&&p.z>=r.z&&p.z<=r.z+10)}
function update(dt){
  if(window.MemoriaUI.isModalOpen()||!$('m3-intro').hidden)return;
  const on=names=>names.some(n=>keys.has(n)||held.has(n));
  const f=Number(on(['z','w','arrowup','forward']))-Number(on(['s','arrowdown','back']));
  const s=Number(on(['d','strafeRight']))-Number(on(['q','a','strafeLeft']));
  const turn=Number(on(['arrowright','right']))-Number(on(['arrowleft','left']));
  p.yaw+=turn*1.85*dt;
  const speed=3.8*dt/(Math.hypot(f,s)||1),sy=Math.sin(p.yaw),cy=Math.cos(p.yaw);
  if(f||s)move((sy*f+cy*s)*speed,(cy*f-sy*s)*speed);
  const room=roomAt();
  const label=room?.name??(p.z<architecture.corridor.start?'Rotonde des archives':'Galerie centrale');
  const locationChanged=label!==previousRoom;
  if(locationChanged){
    $('m3-location').textContent=label;
    $('m3-jump').value=room?.id??'hall';
    previousRoom=label;
  }
  let best=null,score=Infinity;
  for(const panel of panels){
    if(panel.e.room!==room?.id)continue;
    const dx=panel.x-p.x,dz=panel.z-p.z,dist=Math.hypot(dx,dz);
    const dot=(dx*sy+dz*cy)/Math.max(dist,.001);
    const candidate=dist*(.55+1-dot);
    if(dist<7.36&&dot>.90&&candidate<score){best=panel;score=candidate}
  }
  if(best!==near||locationChanged){
    near=best;
    $('m3-read').disabled=!near;
    $('m3-hint').textContent=near?`${near.e.year} · ${near.e.title}`:room?'Regardez une archive pour la lire.':'Choisissez une salle sur le plan ou avancez sous la voûte.';
  }
}
function render(){
  const dpr=Math.min(devicePixelRatio||1,1.5);
  const w=Math.max(1,Math.floor(canvas.clientWidth*dpr)),h=Math.max(1,Math.floor(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  if(!gl){
    const animating=Math.abs(p.z-sculpturePosition.z)<20?Math.floor(sculptureTime*25):0;
    const view=[w,h,p.x,p.z,p.yaw,p.pitch,animating].join('/');
    if(softwareView!==view){renderSoftware(w,h);softwareView=view}
    return;
  }
  gl.viewport(0,0,w,h);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch);
  gl.uniform3f(loc.eye,p.x,1.65,p.z);
  gl.uniform3f(loc.right,cy,0,-sy);
  gl.uniform3f(loc.up,-sy*sp,cp,-cy*sp);
  gl.uniform3f(loc.forward,sy*cp,sp,cy*cp);
  const f=1/Math.tan(65*Math.PI/360);
  gl.uniform2f(loc.scale,f*h/w,f);
  gl.uniform3f(loc.translation,0,0,0);
  gl.uniform2f(loc.rotation,1,0);
  gl.uniform1f(loc.modelScale,1);
  gl.enableVertexAttribArray(loc.normal);
  for(const m of meshes){
    gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);
    gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,32,0);
    gl.vertexAttribPointer(loc.uv,2,gl.FLOAT,false,32,12);
    gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,32,20);
    gl.uniform3fv(loc.color,m.color);
    gl.uniform1f(loc.finish,m.finish);
    gl.bindTexture(gl.TEXTURE_2D,m.tex);
    gl.drawArrays(gl.TRIANGLES,0,m.count);
  }
  if(sculpture){
    const pose=sculpturePose();
    gl.disableVertexAttribArray(loc.normal);
    gl.vertexAttrib3f(loc.normal,0,1,0);
    gl.uniform3f(loc.translation,pose.x,pose.y,pose.z);
    gl.uniform2f(loc.rotation,pose.cos,pose.sin);
    gl.uniform1f(loc.modelScale,sculptureScale);
    gl.uniform3f(loc.color,1,1,1);
    gl.uniform1f(loc.finish,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,sculpture.vertices);
    gl.vertexAttribPointer(loc.pos,3,gl.SHORT,true,10,0);
    gl.vertexAttribPointer(loc.uv,2,gl.UNSIGNED_SHORT,true,10,6);
    gl.bindTexture(gl.TEXTURE_2D,sculpture.tex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sculpture.indices);
    gl.drawElements(gl.TRIANGLES,sculpture.count,gl.UNSIGNED_SHORT,0);
  }
}
// Software perspective renderer for browsers without WebGL. Near-plane clipping and depth sorting.
function renderSoftware(w,h){
  const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch);
  const f=h/(2*Math.tan(65*Math.PI/360));
  ctx.fillStyle='#0e1b17';
  ctx.fillRect(0,0,w,h);
  const out=[];
  function view(v){
    const x=v[0]-p.x,y=v[1]-1.65,z=v[2]-p.z;
    return [x*cy-z*sy,-x*sy*sp+y*cp-z*cy*sp,x*sy*cp+y*sp+z*cy*cp,v[3],v[4]];
  }
  function clip(poly){
    const result=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],ina=a[2]>=.09,inb=b[2]>=.09;
      if(ina)result.push(a);
      if(ina!==inb){
        const t=(.09-a[2])/(b[2]-a[2]);
        result.push(a.map((x,j)=>x+(b[j]-x)*t));
      }
    }
    return result;
  }
  function enqueue(m,verts){
    const viewed=clip(verts.map(view));
    if(viewed.length<3)return;
    const q=viewed.map(v=>[w/2+f*v[0]/v[2],h/2-f*v[1]/v[2],v[3],v[4]]);
    if(q.every(a=>a[0]<0)||q.every(a=>a[0]>w)||q.every(a=>a[1]<0)||q.every(a=>a[1]>h))return;
    if(m.sculpture){
      const [a,b,c]=q;
      if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=0)return;
    }
    out.push({q,z:viewed.reduce((sum,v)=>sum+v[2],0)/viewed.length,m});
  }
  for(const m of meshes)if(m.minZ<p.z+36&&m.maxZ>p.z-36)enqueue(m,m.verts);
  if(sculpture&&Math.hypot(p.x-sculpturePosition.x,p.z-sculpturePosition.z)<25){
    const pose=sculpturePose();
    for(const face of sculpture.faces){
      const verts=face.verts.map(([x,y,z])=>[pose.x+x*pose.cos+z*pose.sin,pose.y+y,pose.z+z*pose.cos-x*pose.sin]);
      enqueue(face,verts);
    }
  }
  out.sort((a,b)=>b.z-a.z);
  function path(q){
    ctx.beginPath();
    ctx.moveTo(q[0][0],q[0][1]);
    for(let i=1;i<q.length;i++)ctx.lineTo(q[i][0],q[i][1]);
    ctx.closePath();
  }
  function textured(a,b,c,img){
    const u0=a[2]*img.width,v0=(1-a[3])*img.height,u1=b[2]*img.width,v1=(1-b[3])*img.height,u2=c[2]*img.width,v2=(1-c[3])*img.height;
    const du1=u1-u0,dv1=v1-v0,du2=u2-u0,dv2=v2-v0,det=du1*dv2-du2*dv1;
    if(Math.abs(det)<.001)return;
    const x1=b[0]-a[0],x2=c[0]-a[0],y1=b[1]-a[1],y2=c[1]-a[1];
    const A=(x1*dv2-x2*dv1)/det,C=(x2*du1-x1*du2)/det,B=(y1*dv2-y2*dv1)/det,D=(y2*du1-y1*du2)/det;
    ctx.save();
    path([a,b,c]);
    ctx.clip();
    ctx.transform(A,B,C,D,a[0]-A*u0-C*v0,a[1]-B*u0-D*v0);
    ctx.drawImage(img,0,0);
    ctx.restore();
  }
  for(const {q,m} of out){
    if(m.tex===white){
      path(q);
      ctx.fillStyle=m.color;
      ctx.fill();
      ctx.strokeStyle=m.color;
      ctx.lineWidth=.6;
      ctx.stroke();
    }else{
      for(let i=1;i<q.length-1;i++)textured(q[0],q[i],q[i+1],m.tex);
    }
  }
}
function drawMap(){
  const c=mapCtx,{atrium,corridor}=architecture;
  const sx=x=>120+x*6.8,sz=z=>287-z*5.12;
  c.clearRect(0,0,240,300);
  c.fillStyle='#85775d';
  c.fillRect(sx(-3),sz(corridor.end),sx(3)-sx(-3),sz(corridor.start)-sz(corridor.end));
  c.beginPath();
  c.ellipse(sx(0),sz(atrium.z),atrium.radius*6.8,atrium.radius*5.12,0,0,2*Math.PI);
  c.fill();
  layout.forEach((room,i)=>{
    const a=room.z,b=a+10,center=a+5;
    c.beginPath();
    c.moveTo(sx(room.side*3),sz(a));
    c.lineTo(sx(room.side*13.1),sz(a));
    for(let j=1;j<=16;j++){
      const t=j*Math.PI/16;
      c.lineTo(sx(room.side*(13.1+1.7*Math.sin(t))),sz(center-5*Math.cos(t)));
    }
    c.lineTo(sx(room.side*3),sz(b));
    c.closePath();
    c.fillStyle=room.stone;
    c.fill();
    c.fillStyle=room.tint;
    c.font='bold 14px sans-serif';
    c.textAlign='center';
    c.fillText(String(i+1),sx(room.side*8.6),sz(center)+5);
  });
  c.fillStyle='#ffedbe';
  c.beginPath();
  c.arc(sx(p.x),sz(p.z),5,0,2*Math.PI);
  c.fill();
  c.strokeStyle='#ffedbe';
  c.lineWidth=2;
  c.beginPath();
  c.moveTo(sx(p.x),sz(p.z));
  c.lineTo(sx(p.x)+Math.sin(p.yaw)*12,sz(p.z)-Math.cos(p.yaw)*12);
  c.stroke();
}
function loop(t){
  if(!active)return;
  const dt=Math.min(.05,(t-(last||t))/1000);
  last=t;
  if(window.MemoriaUI.reducedMotion())sculptureTime=0;
  else if(!window.MemoriaUI.isModalOpen())sculptureTime+=dt;
  update(dt);
  render();
  drawMap();
  raf=requestAnimationFrame(loop);
}
function release(){keys.clear();held.clear();if(document.pointerLockElement===canvas)document.exitPointerLock();drag=null}
function inertPage(value){for(const e of document.querySelectorAll('body > header,body > main,body > footer,body > .skip'))e.inert=value}
function open(){if(active)return;origin=document.activeElement;root.hidden=false;document.body.classList.add('m3-open');try{if(!initialized)init()}catch(e){root.hidden=true;document.body.classList.remove('m3-open');alert('La visite 3D nécessite WebGL. La version classique reste disponible.');console.error(e);return}inertPage(true);active=true;last=0;$('m3-intro').hidden=false;$('m3-start').focus();raf=requestAnimationFrame(loop)}
function close(){if(!active)return;active=false;cancelAnimationFrame(raf);release();root.hidden=true;document.body.classList.remove('m3-open');inertPage(false);origin?.focus()}
function read(){if(!near||window.MemoriaUI.isModalOpen()||!$('m3-intro').hidden)return;release();window.MemoriaUI.openExhibit(near.e.id)}
for(const b of document.querySelectorAll('[data-enter-3d]'))b.addEventListener('click',open);$('m3-exit').onclick=close;$('m3-cancel').onclick=close;$('m3-start').onclick=()=>{$('m3-intro').hidden=true;canvas.focus()};$('m3-read').onclick=read;$('m3-carnet').onclick=()=>{release();window.MemoriaUI.openCarnet()};$('m3-lock').onclick=()=>{try{const promise=canvas.requestPointerLock?.();promise?.catch?.(()=>{});canvas.focus()}catch{canvas.focus()}};
$('m3-verify').addEventListener('click',event=>{
  release();
  const snapshot=window.MemoriaUI.auditSnapshot({room:roomAt()?.id??'all'});
  window.MemoriaDetective.open(snapshot,event.currentTarget);
});
for(const r of layout){
  const option=document.createElement('option');
  option.value=r.id;
  option.textContent=r.name;
  $('m3-jump').append(option);
}
$('m3-jump').addEventListener('change',event=>{
  release();
  const room=layout.find(r=>r.id===event.target.value);
  if(room){
    const exhibitsInRoom=panels.filter(panel=>panel.e.room===room.id);
    const front=exhibitsInRoom[Math.floor((exhibitsInRoom.length-1)/2)];
    if(canvas.clientWidth>=720){
      p={x:room.side*8.15,z:room.z+4.83,yaw:room.side*Math.PI/2,pitch:.055};
    }else if(front){
      const distance=5.76;
      p={x:front.x+front.inward[0]*distance,z:front.z+front.inward[1]*distance,
        yaw:Math.atan2(-front.inward[0],-front.inward[1]),pitch:.075};
    }else{
      p={x:room.side*7,z:room.z+5,yaw:room.side*Math.PI/2,pitch:0};
    }
  }else{
    p=architecture.spawn();
  }
  canvas.focus();
});
const keyset=new Set(['z','q','s','d','w','a','arrowup','arrowdown','arrowleft','arrowright','e']);window.addEventListener('keydown',e=>{if(!active||window.MemoriaUI.isModalOpen()||!$('m3-intro').hidden||e.target.tagName==='SELECT')return;const k=e.key.toLowerCase();if(k==='escape'&&document.pointerLockElement!==canvas){close();return}if(!keyset.has(k))return;e.preventDefault();if(k==='e'){if(!e.repeat)read()}else keys.add(k)});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',release);
canvas.addEventListener('pointerdown',e=>{if(document.pointerLockElement===canvas)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY};canvas.focus()});canvas.addEventListener('pointermove',e=>{if(!drag)return;p.yaw+=(e.clientX-drag.x)*.006;p.pitch=clamp(p.pitch-(e.clientY-drag.y)*.006,-.9,.9);drag={x:e.clientX,y:e.clientY}});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);document.addEventListener('mousemove',e=>{if(active&&document.pointerLockElement===canvas){p.yaw+=e.movementX*.0025;p.pitch=clamp(p.pitch-e.movementY*.0025,-.9,.9)}});for(const b of root.querySelectorAll('[data-move]')){const k=b.dataset.move;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(k)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>held.delete(k));b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();held.add(k)}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')held.delete(k)})}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();close();initialized=false;meshes.length=walls.length=panels.length=obstacles.length=0;sculpture=null;softwareView='';alert('Contexte graphique interrompu. Vous pouvez relancer la visite ou utiliser la version classique.')});
})();
