'use strict';
(() => {
  const {rooms, exhibits} = window.MemoriaData;
  const tau = Math.PI * 2;
  const atrium = {z: 5.85, radius: 5.85};
  const opening = Math.asin(3 / atrium.radius);
  const corridor = {start: atrium.z + atrium.radius * Math.cos(opening), end: 54};
  const aisles = [
    {tint: '#efd0a0', stone: '#625342', dark: '#302620'},
    {tint: '#bbd7ab', stone: '#536759', dark: '#223731'},
    {tint: '#b2d8fa', stone: '#42556e', dark: '#20283f'},
    {tint: '#e1c2fa', stone: '#665677', dark: '#2b263e'},
    {tint: '#ffcb9c', stone: '#725440', dark: '#392a26'},
    {tint: '#f0bfb4', stone: '#755e62', dark: '#332831'}
  ];
  const rooms3d = rooms.map((room, i) => ({
    ...room, ...aisles[i], side: i % 2 ? 1 : -1, z: 13 + Math.floor(i / 2) * 14
  }));
  const finishes = {floor: 1, stone: 2, brass: 3, light: 4, stars: 5};
  const brass = '#ad8c59', darkMetal = '#635440', limestone = '#867d66';
  const spawn = () => ({x: 0, z: 1.25, yaw: 0, pitch: .085});
  const roomLimit = (room, z) => 13.1 + 1.7 * Math.sqrt(Math.max(0, 1 - ((z - room.z - 5) / 5) ** 2));
  const anglePoints = (start, end, steps, point) =>
    Array.from({length: steps + 1}, (_, i) => point(start + (end - start) * i / steps));
  const ringPoint = (cx, cz, r, angle, y) => [cx + r * Math.sin(angle), y, cz + r * Math.cos(angle)];

  function build(api) {
    const {
      quad, floor, wall, box, cylinder, white, panelX, panelZ,
      signTexture, exhibitTexture, muralTexture, buildSculpture, panels, obstacles
    } = api;
    const face = (a, b, c, d, color, finish = 0) => quad(a, b, c, d, color, white, finish);
    const at = (point, y) => [point[0], y, point[2]];

    function band(inner, outer, y, color, finish, cx = 0, cz = atrium.z, steps = 36) {
      for (let i = 0; i < steps; i++) {
        const a = i * tau / steps, b = (i + 1) * tau / steps;
        const pa = ringPoint(cx, cz, inner, a, y), pb = ringPoint(cx, cz, outer, a, y);
        const pc = ringPoint(cx, cz, outer, b, y), pd = ringPoint(cx, cz, inner, b, y);
        face(pa, pb, pc, pd, color, finish);
      }
    }

    function arch(p, span, foot, rise, trim, color, finish, steps = 18) {
      const points = anglePoints(0, Math.PI, steps, a => {
        const ca = Math.cos(a), sa = Math.sin(a);
        return [p(span * ca, foot + rise * sa), p((span + trim) * ca, foot + (rise + trim) * sa)];
      });
      for (let i = 0; i < steps; i++) {
        const [a, d] = points[i], [b, c] = points[i + 1];
        face(a, b, c, d, color, finish);
      }
    }

    function tube(points, radius, sides, colors, finish = finishes.brass) {
      const rings = points.map((point, i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(i + 1, points.length - 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const length = Math.hypot(dx, dy, dz);
        const forward = [dx / length, dy / length, dz / length];
        const across = Math.abs(forward[1]) < .92 ? [forward[2], 0, -forward[0]] : [0, -forward[2], forward[1]];
        const acrossLength = Math.hypot(...across);
        const [x, y, z] = across.map(v => v / acrossLength);
        const [fx, fy, fz] = forward;
        const perpendicular = [fy * z - fz * y, fz * x - fx * z, fx * y - fy * x];
        return anglePoints(0, tau, sides, t => point.map((v, k) =>
          v + radius * (Math.cos(t) * [x, y, z][k] + Math.sin(t) * perpendicular[k])));
      });
      for (let i = 0; i < rings.length - 1; i++) {
        for (let j = 0; j < sides; j++) {
          face(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1], colors[j % colors.length], finish);
        }
      }
    }

    function orb(x, y, z, radius, colors) {
      for (let i = 0; i < 9; i++) {
        const latitude = i * Math.PI / 9, next = (i + 1) * Math.PI / 9;
        const point = (lat, t) => [
          x + Math.sin(lat) * Math.cos(t) * radius, y + Math.cos(lat) * radius,
          z + Math.sin(lat) * Math.sin(t) * radius
        ];
        for (let j = 0; j < 14; j++) {
          const a = j * tau / 14, b = (j + 1) * tau / 14;
          const light = Math.max(0, Math.cos(a - .75) * .55 + Math.cos(latitude) * .62);
          const color = colors[Math.min(colors.length - 1, Math.floor(light * colors.length))];
          face(point(latitude, a), point(latitude, b), point(next, b), point(next, a), color);
        }
      }
    }

    function rotunda() {
      const {z, radius} = atrium;
      band(0, radius, 0, '#45443f', finishes.floor);
      for (const r of [1.32, 1.43, 3.77, 5.52])band(r, r + .027, .012, brass, finishes.brass);
      band(1.43, 1.77, .008, '#554735', finishes.floor);
      const rim = anglePoints(opening, tau - opening, 32, a => ringPoint(0, z, radius, a, 0));
      for (let i = 0; i < rim.length - 1; i++) {
        const a = rim[i], b = rim[i + 1];
        wall(a[0], a[2], b[0], b[2], '#484b43', 4.12, true, finishes.stone);
        face(at(a, .12), at(b, .12), at(b, .19), at(a, .19), darkMetal, finishes.brass);
        for (const y of [2.98, 3.2, 4.04]){
          const aa = [a[0] * .992, y, z + (a[2] - z) * .992];
          const bb = [b[0] * .992, y, z + (b[2] - z) * .992];
          face(aa, bb, at(bb, y + .045), at(aa, y + .045), brass, finishes.brass);
        }
      }
      const domeY = 4.13;
      function segment(points,color,finish) {
        const visible=[];
        for(let i=0;i<points.length;i++){
          const a=points[i],b=points[(i+1)%points.length];
          const inside=a[2]<=corridor.start,nextInside=b[2]<=corridor.start;
          if(inside)visible.push(a);
          if(inside!==nextInside){
            const t=(corridor.start-a[2])/(b[2]-a[2]);
            visible.push(a.map((value,k)=>value+(b[k]-value)*t));
          }
        }
        if(visible.length===4)face(...visible,color,finish);
        else for(let j=1;j<visible.length-1;j++){
          face(visible[0],visible[j],visible[j+1],visible[j+1],color,finish);
        }
      }
      for (let j = 0; j < 7; j++) {
        const spin = j * 1.31 / 7, next = (j + 1) * 1.31 / 7;
        const shell = (t, a) => ringPoint(0, z, radius * Math.cos(t), a, domeY + 3.53 * Math.sin(t));
        for (let i = 0; i < 36; i++) {
          const a = i * tau / 36, b = (i + 1) * tau / 36;
          const color = ['#7a7464', '#676355', '#877d67'][i % 3];
          segment([shell(spin,a),shell(spin,b),shell(next,b),shell(next,a)],color,finishes.stone);
          if (i % 3 === 0) {
            const aa = a + .014;
            segment([shell(spin,a),shell(spin,aa),shell(next,aa),shell(next,a)],brass,finishes.brass);
          }
        }
      }
      const capR = radius * Math.cos(1.31), capY = domeY + 3.53 * Math.sin(1.31);
      band(capR - .13, capR + .033, capY - .025, '#d6b77c', finishes.brass);
      band(0, capR - .13, capY + .01, '#abcbd4', finishes.light);
      for (let i = 0; i < 36; i += 3) {
        const a = i * tau / 36, b = a + .031;
        face(ringPoint(0, z, capR, a, capY - .042), ringPoint(0, z, capR, b, capY - .042),
          [0, capY - .042, z], [0, capY - .042, z], darkMetal, finishes.brass);
      }
      for (let i = 1; i < 12; i++) {
        const angle = i * tau / 12;
        if (angle < opening + .10 || angle > tau - opening - .10 || i===2 || i===10)continue;
        const [x, , cz] = ringPoint(0, z, radius - .34, angle, 0);
        cylinder(x, cz, 0, .35, .19, '#6d6658', '#877d68');
        cylinder(x, cz, .19, .23, 3.67, '#776f61', limestone);
        cylinder(x, cz, 3.86, .34, .15, darkMetal, brass);
        const lightX = x * .988, lightZ = z + (cz - z) * .988;
        cylinder(lightX, lightZ, 2.98, .28, .047, '#e6bc79', brass);
      }
      for (const [angle,asset] of [[1.03,'rotunda-celestial'],[-1.03,'rotunda-botanical']]){
        const r=radius-.26;
        const niche=(u,y,depth=0)=>[
          (r-depth)*Math.sin(angle)+u*Math.cos(angle),y,
          z+(r-depth)*Math.cos(angle)-u*Math.sin(angle)
        ];
        const frame=(w,y,h,depth,color,finish)=>
          face(niche(-w,y,depth),niche(w,y,depth),niche(w,y+h,depth),niche(-w,y+h,depth),color,finish);
        frame(1.48,.46,2.51,.055,'#282e2a',finishes.stone);
        frame(1.38,.54,2.39,.102,brass,finishes.brass);
        const art=muralTexture({tint:'#a9946a'},asset,true);
        quad(niche(-1.32,.60,.136),niche(1.32,.60,.136),
          niche(1.32,2.87,.136),niche(-1.32,2.87,.136),'#ffffff',art);
        arch((u,y)=>niche(u,y,.123),1.37,2.92,.74,.085,'#a2895e',finishes.brass);
        arch((u,y)=>niche(u,y,.148),1.36,2.92,.735,.022,'#f1cc89',finishes.light);
        for(const x of [-1.46,1.46]){
          const [px,,pz]=niche(x,0,.074);
          cylinder(px,pz,0,.14,2.94,darkMetal,brass);
        }
      }
      const doorway=(u,y)=>[u,y,corridor.start-.009];
      const profile=anglePoints(0,Math.PI,24,t=>doorway(3*Math.cos(t),3.7+1.57*Math.sin(t)));
      const domeLevel=x=>domeY+3.53*Math.sqrt(Math.max(0,1-(x*x+(corridor.start-z)**2)/radius**2));
      for(let i=0;i<profile.length-1;i++){
        const a=profile[i],b=profile[i+1];
        face(a,b,at(b,domeLevel(b[0])+.035),at(a,domeLevel(a[0])+.035),'#595244',finishes.stone);
      }
      arch((u,y)=>[u,y,corridor.start-.025],2.96,3.69,1.54,.075,brass,finishes.brass);
      buildSculpture();
    }

    function promenade() {
      const {start, end} = corridor;
      floor(-3, start, 3, end, 0, '#45443d', finishes.floor);
      for (const x of [-2.57, -2.44, 2.44, 2.57])floor(x, start, x + .032, end, .009, '#b49966', finishes.brass);
      wall(-3, end, 3, end, '#54493d', 4.5, true, finishes.stone);
      for (const side of [-1, 1]) {
        let openFrom = start;
        for (const room of rooms3d.filter(r => r.side === side)) {
          const a = room.z + 3, b = room.z + 7, center = (a + b) / 2;
          wall(side * 3, openFrom, side * 3, a, '#6d6455', 3.7, true, finishes.stone);
          panelX(side * 2.97, a - 1.35, 1.83, 2.05, .94, side, signTexture(room.name, 'COLLECTION', room.tint));
          openFrom = b;
          for (const edge of [a, b]) {
            cylinder(side * 2.97, edge, 0, .27, .15, darkMetal, brass);
            cylinder(side * 2.97, edge, .15, .16, 2.86, limestone, brass);
            cylinder(side * 2.97, edge, 3.01, .27, .13, darkMetal, brass);
          }
          const portal = (u, y) => [side * 2.94, y, center + u];
          arch(portal, 1.94, 2.96, .67, .23, '#817462', finishes.stone);
          arch((u, y) => [side * 2.928, y, center + u], 1.94, 2.96, .67, .033, room.tint, finishes.light);
          const outline = anglePoints(0, Math.PI, 18, a => portal(1.98 * Math.cos(a), 2.96 + .67 * Math.sin(a)));
          for (let i = 0; i < outline.length - 1; i++) {
            const a = outline[i], b = outline[i + 1];
            face(a, b, at(b, 3.77), at(a, 3.77), '#6d6455', finishes.stone);
          }
        }
        wall(side * 3, openFrom, side * 3, end, '#6d6455', 3.7, true, finishes.stone);
      }
      const vault = (angle, z) => [2.997 * Math.cos(angle), 3.7 + 1.57 * Math.sin(angle), z];
      for (let i = 0; i < 18; i++) {
        const a = i * Math.PI / 18, b = (i + 1) * Math.PI / 18;
        face(vault(a, start), vault(b, start), vault(b, end), vault(a, end), i % 2 ? '#5f574c' : '#746a59', finishes.stone);
      }
      for (let z = start + .055; z < end; z += 3.48) {
        arch((u, y) => [u, y, z], 2.94, 3.64, 1.51, .12, '#7f705a', finishes.stone);
        arch((u, y) => [u, y, z - .012], 2.93, 3.64, 1.50, .025, brass, finishes.brass);
        box(0, z + .78, 1.25, .079, .095, '#d5b786', 4.82, finishes.light);
      }
      panelZ(end - .035, 0, 1.14, 4.7, 2.24, signTexture('2046', 'Préservez les archives de MÉMORIA.', '#edcf99'));
    }

    function installation(room) {
      const x = room.side * 11.03, z = room.z + 6.19;
      const y = 1.67;
      obstacles.push({x, z, radius: .96});
      cylinder(x, z, 0, .86, .12, room.dark, room.stone);
      cylinder(x, z, .12, .68, .59, room.dark, room.stone);
      cylinder(x, z, .71, .72, .033, '#947649', brass);
      cylinder(x, z, .743, .70, .056, '#50483d', '#65594a');
      band(.88, .91, .011, room.tint, finishes.brass, x, z, 20);
      const metal = [brass, '#d2ad71', '#7d6546', '#554331'];
      const glass = [room.stone, room.tint, room.dark, room.tint];
      const loop = (radius, tilt, height, color, thickness = .038) => {
        tube(anglePoints(0, tau, 30, t => [
          x + radius * Math.cos(t), y + height + radius * Math.sin(t) * Math.cos(tilt),
          z + radius * Math.sin(t) * Math.sin(tilt)
        ]), thickness, 5, color);
      };
      if (room.id === 'health') {
        for (const phase of [0, Math.PI]) {
          tube(anglePoints(0, tau, 32, t => [x + .42 * Math.cos(t + phase), y - .74 + t * .24,
            z + .42 * Math.sin(t + phase)]), .049, 5, phase ? metal : glass);
        }
        for (let i = 0; i <= 9; i++) {
          const t = i * tau / 9, dx = .42 * Math.cos(t), dz = .42 * Math.sin(t), height = y - .74 + t * .24;
          tube([[x - dx, height, z - dz], [x + dx, height, z + dz]], .021, 4, metal);
        }
      } else if (room.id === 'space') {
        orb(x, y, z, .51, ['#25324f', '#3e5a80', '#6388ae', '#badbec']);
        loop(.88, 1.97, -.025, metal);
        loop(.75, .77, 0, glass, .024);
        orb(x - .69, y + .30, z, .11, ['#7f7055', '#b29a6c', '#ffe6ad']);
      } else if (room.id === 'ai') {
        tube(anglePoints(0, tau, 64, t => {
          const r = .55 + .22 * Math.cos(3 * t);
          return [x + r * Math.cos(2 * t), y + r * Math.sin(2 * t), z + .36 * Math.sin(3 * t)];
        }), .066, 6, ['#bb9bd1', '#ead4ff', '#8664a8', '#594076', '#8e6db2', '#d2afe8']);
      } else if (room.id === 'earth') {
        orb(x, y, z, .51, ['#253c38', '#3e6557', '#77a082', '#bde0a1']);
        loop(.72, .81, 0, metal, .031);
        loop(.67, 1.76, -.27, glass, .031);
        loop(.67, 1.76, .27, glass, .031);
      } else if (room.id === 'energy') {
        orb(x, y, z, .35, ['#a3573a', '#d78353', '#f7be74', '#ffedb7']);
        for (const tilt of [.33, 1.36, 2.39])loop(.72, tilt, 0, metal, .060);
      } else {
        for (const [shift, tilt] of [[-.25, .37], [.25, -.55]]) {
          tube(anglePoints(Math.PI, tau * 1.5, 28, t => [x + shift + Math.cos(t) * .48,
            y + Math.sin(t) * .66, z + Math.sin(t) * Math.sin(tilt)]), .07, 6, shift < 0 ? metal : glass);
        }
      }
    }

    function gallery(room) {
      const side = room.side, a = room.z, b = a + 10, center = a + 5;
      const apse = (t, y) => [side * (13.1 + 1.7 * Math.cos(t)), y, center + 5 * Math.sin(t)];
      const back = anglePoints(-Math.PI / 2, Math.PI / 2, 24, t => apse(t, 0));
      const left = Math.min(3 * side, 13.1 * side), right = Math.max(3 * side, 13.1 * side);
      floor(left, a, right, b, 0, room.dark, finishes.floor);
      for (let i = 0; i < back.length - 1; i++) {
        const [u, v] = [back[i], back[i + 1]];
        const inner = [side * 13.1, 0, center];
        face(inner, u, v, v, room.dark, finishes.floor);
        wall(u[0], u[2], v[0], v[2], room.stone, 4.06, true, finishes.stone);
        const uu = [u[0] - side * .021, .22, u[2]], vv = [v[0] - side * .021, .22, v[2]];
        face(uu, vv, at(vv, .263), at(uu, .263), darkMetal, finishes.brass);
        face(at(uu, 3.8), at(vv, 3.8), at(vv, 3.85), at(uu, 3.85), room.tint, finishes.brass);
      }
      for (const edge of [a, b])wall(side * 3, edge, side * 13.1, edge, room.stone, 4.06, true, finishes.stone);
      const ceiling = (t, x) => [side * x, 4.02 + 1.48 * Math.sin(t), center + 5 * Math.cos(t)];
      for (let i = 0; i < 24; i++) {
        const t = i * Math.PI / 24, next = (i + 1) * Math.PI / 24;
        const [u, v] = [ceiling(t, 13.1), ceiling(next, 13.1)];
        const [p, q] = [back[24 - i], back[23 - i]];
        const color = room.id === 'space' ? '#1c273f' : i % 2 ? room.stone : room.dark;
        const finish = room.id === 'space' ? finishes.stars : finishes.stone;
        face(ceiling(t, 3), u, v, ceiling(next, 3), color, finish);
        face(u, at(p, 4.055), at(q, 4.055), v, color, finish);
        const [start,end]=[ceiling(t,3.012),ceiling(next,3.012)];
        face(at(start,3.69),at(end,3.69),end,start,room.stone,finishes.stone);
      }
      for (const x of [3.15, 5.74, 8.32, 10.9, 13.05]) {
        arch((u, y) => [side * x, y, center + u], 4.94, 4.0, 1.43, .087, '#94826a', finishes.brass);
        arch((u, y) => [side * x - side * .015, y, center + u], 4.93, 3.98, 1.42, .02, room.tint, finishes.light);
      }
      for (const z of [a + .56, b - .56]) {
        floor(left, z, right, z + .035, .012, brass, finishes.brass);
        const pos = z < center ? a + .05 : b - .05;
        panelZ(pos, side * 7.72, 1.05, 5.75, 2.25, muralTexture(room, room.id === 'space' && pos < center ? 'planetarium' : room.id), pos < center);
      }
      panelZ(b - .05, side * 7.72, 3.44, 5.75, .53, signTexture(room.name, '', room.tint));

      const list = exhibits.filter(exhibit => exhibit.room === room.id);
      list.forEach((exhibit, i) => {
        const angle = ((i + .5) / list.length - .5) * (list.length===2?1.80:2.17);
        const [x, , z] = apse(angle, 0);
        const dz = 5 * Math.cos(angle), dx = -side * 1.70 * Math.sin(angle), len = Math.hypot(dx, dz);
        const tangent = [side * dx / len, side * dz / len];
        const inward = [-side * dz / len, side * dx / len];
        const w = Math.min(2.6, 8.85 / list.length - .14);
        const corner = (offset, y, depth) => [x + offset * tangent[0] + depth * inward[0], y,
          z + offset * tangent[1] + depth * inward[1]];
        const screen = (half, bottom, top, depth, color, tex, finish) =>
          quad(corner(half, bottom, depth), corner(-half, bottom, depth),
            corner(-half, top, depth), corner(half, top, depth), color, tex, finish);
        screen(w / 2 + .12, .93, 3.46, .13, room.dark, white, finishes.stone);
        screen(w / 2 + .050, 1.00, 3.40, .18, brass, white, finishes.brass);
        screen(w / 2, 1.05, 3.35, .21, '#ffffff', exhibitTexture(exhibit, room.tint), 0);
        screen(w / 2 + .03, .86, .90, .16, room.tint, white, finishes.light);
        const p = corner(0, 1.65, .21);
        panels.push({e: exhibit, x: p[0], z: p[2], side, inward});
      });
      installation(room);
    }

    rotunda();
    promenade();
    for (const room of rooms3d) gallery(room);
  }
  window.MemoriaArchitecture = {atrium, corridor, rooms: rooms3d, roomLimit, spawn, build};
})();
