'use strict';
(() => {
  // The plan follows the player's position and heading.

  function draw(c, architecture, p) {
    const { atrium, corridor, arcade, rooms } = architecture;
    const sx = (x) => 120 + x * 6.8,
      sz = (z) => 287 - z * 5.12;
    c.clearRect(0, 0, 240, 300);
    c.fillStyle = '#85775d';
    c.fillRect(sx(-3), sz(corridor.end), sx(3) - sx(-3), sz(corridor.start) - sz(corridor.end));
    c.beginPath();
    c.ellipse(sx(0), sz(atrium.z), atrium.radius * 6.8, atrium.radius * 5.12, 0, 0, 2 * Math.PI);
    c.fill();
    rooms.forEach((room, i) => {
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

  window.MemoriaMuseumMap = { draw };
})();
