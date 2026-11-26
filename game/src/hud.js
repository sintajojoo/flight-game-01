// The HUD: one job — every gauge and readout the pilot flies by. Dials with
// needles (not plain text) so the instruments look flown, not drawn.
// v3: the objective strip also names the fuel cache while it is still ahead,
// so a still frame always shows the new mechanic in play.
import { FLIGHT } from './config.js';

function dial(ctx, cx, cy, r, label, value, max, unit, accent) {
  ctx.save();
  ctx.translate(cx, cy);
  // Face.
  ctx.fillStyle = 'rgba(16, 12, 26, 0.78)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 130, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Ticks.
  ctx.strokeStyle = 'rgba(240, 230, 210, 0.75)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i += 1) {
    const a = (-225 + i * 27) * Math.PI / 180;
    const x1 = Math.cos(a) * (r - 8);
    const y1 = Math.sin(a) * (r - 8);
    const x2 = Math.cos(a) * (r - (i % 5 === 0 ? 16 : 12));
    const y2 = Math.sin(a) * (r - (i % 5 === 0 ? 16 : 12));
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  // Needle.
  const frac = Math.max(0, Math.min(1, value / max));
  const ang = (-225 + frac * 270) * Math.PI / 180;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(ang) * (r - 14), Math.sin(ang) * (r - 14));
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Label + digital readout.
  ctx.fillStyle = '#f0e6d2';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, r * 0.42);
  ctx.font = 'bold 15px monospace';
  ctx.fillText(String(Math.round(value)), 0, r * 0.68);
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#b8a888';
  ctx.fillText(unit, 0, r * 0.88);
  ctx.restore();
}

function bar(ctx, x, y, w, h, label, frac, color, text) {
  ctx.fillStyle = 'rgba(16, 12, 26, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 6);
  if (inner > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, inner, h - 6, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#f0e6d2';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(16, 12, 26, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeText(label, x + 8, y + h / 2 + 4);
  ctx.fillText(label, x + 8, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.strokeText(text, x + w - 8, y + h / 2 + 4);
  ctx.fillText(text, x + w - 8, y + h / 2 + 4);
  ctx.textAlign = 'left';
}

export function drawHud(ctx, state) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const st = state;

  // Top strip: course, rings, score, time.
  ctx.fillStyle = 'rgba(16, 12, 26, 0.72)';
  ctx.fillRect(0, 0, W, 44);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(st.mission.course.name.toUpperCase(), 16, 29);
  ctx.fillStyle = '#f0e6d2';
  ctx.font = '15px sans-serif';
  const ringText = `RINGS ${st.ringsHit}/${st.mission.rings.length}`;
  const scoreText = `SCORE ${st.score}`;
  const timeText = `${Math.floor(st.time / 60)}:${String(Math.floor(st.time % 60)).padStart(2, '0')}`;
  ctx.fillText(ringText, 300, 28);
  ctx.fillText(scoreText, 470, 28);
  ctx.textAlign = 'right';
  ctx.fillText(`TIME ${timeText}`, W - 16, 28);
  ctx.textAlign = 'left';

  // Objective strip (always on): the mission and the next goal, so every
  // frame of play states what winning takes — rings first, lagoon last.
  // While the fuel cache is still ahead, it is named here too.
  ctx.fillStyle = 'rgba(16, 12, 26, 0.6)';
  ctx.fillRect(0, 44, W, 26);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('DELIVER THE MAIL — FLY 12 RINGS, THEN LAND IN THE LAGOON', 16, 62);
  const nextRing = st.mission.rings.find((r) => !r.hit);
  const cache = st.mission.cache;
  ctx.fillStyle = '#f0e6d2';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  let nextText;
  if (!cache.hit && cache.x > st.x - 50 && (!nextRing || cache.x < nextRing.x + 400)) {
    nextText = `FUEL CACHE AHEAD · ${Math.max(0, Math.round((cache.x - st.x) / 40))}m · +30 FUEL`;
  } else if (nextRing) {
    nextText = `NEXT: RING ${st.ringsHit + 1} · ${Math.max(0, Math.round((nextRing.x - st.x) / 40))}m`;
  } else {
    nextText = 'ALL RINGS FLOWN — HEAD FOR THE LAGOON';
  }
  ctx.fillText(nextText, W - 16, 62);
  ctx.textAlign = 'left';

  // Dials, bottom left: airspeed (knots) and altitude (feet).
  const knots = st.speed * 1.05;
  const feet = Math.max(0, (596 - st.y) * 4.2);
  dial(ctx, 78, H - 78, 58, 'AIRSPEED', knots, 220, 'KT', '#ffd76a');
  dial(ctx, 208, H - 78, 58, 'ALTITUDE', feet, 3000, 'FT', '#7fd4ff');

  // Heading strip, bottom centre: a compass tape with the current heading.
  const heading = Math.round((st.x / 40) % 360);
  ctx.fillStyle = 'rgba(16, 12, 26, 0.72)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 130, H - 52, 260, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#f0e6d2';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(heading).padStart(3, '0')}°`, W / 2, H - 30);
  ctx.textAlign = 'left';

  // Fuel + hull bars, bottom right — lifted off the frame edge with room to
  // breathe (v1 parked the throttle bar 18 px from the bottom and it read as
  // clipped). All three rows share the same bar so the labels stay legible.
  const fuelColor = st.fuel > 30 ? '#7fd4a8' : st.fuel > 15 ? '#f6b73c' : '#ff6b5e';
  const hullColor = st.hull > 50 ? '#7fd4a8' : st.hull > 25 ? '#f6b73c' : '#ff6b5e';
  bar(ctx, W - 250, H - 118, 234, 24, 'FUEL', st.fuel / FLIGHT.fuelCapacity, fuelColor, `${Math.round(st.fuel)}%`);
  bar(ctx, W - 250, H - 86, 234, 24, 'HULL', st.hull / FLIGHT.hullMax, hullColor, `${Math.round(st.hull)}%`);
  bar(ctx, W - 250, H - 54, 234, 24, 'THR', st.throttle, '#ffd76a', `${Math.round(st.throttle * 100)}%`);

  // Control legend, bottom centre above the heading tape: one line on a dark
  // pill, so a still frame always shows how the game is played.
  const legend = 'W/S CLIMB & DIVE  ·  A/D THROTTLE  ·  P PAUSE  ·  R RETRY';
  ctx.font = '12px sans-serif';
  const lw = ctx.measureText(legend).width;
  ctx.fillStyle = 'rgba(16, 12, 26, 0.72)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - lw / 2 - 14, H - 80, lw + 28, 22, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 230, 210, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText(legend, W / 2, H - 64);
  ctx.textAlign = 'left';

  // Warnings.
  if (st.fuel <= 15 && st.fuel > 0) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — FLY CLEAN, LAND SOON', W / 2, 84);
    ctx.textAlign = 'left';
  }
  if (st.speed < FLIGHT.stallSpeed && st.status === 'play') {
    ctx.fillStyle = '#ffb03c';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN, ADD THROTTLE', W / 2, 112);
    ctx.textAlign = 'left';
  }
}
