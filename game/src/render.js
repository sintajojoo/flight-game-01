// The renderer: one job — turn a world state into a golden-hour frame. Sky,
// sun, parallax ridges, terrain, water, rings, the lagoon, the plane, the HUD
// and every screen. Nothing here changes the simulation.
import { VIEW, WORLD, FLIGHT } from './config.js';
import { drawPlane } from './aircraft.js';
import { drawHud } from './hud.js';
import { groundAt } from './world.js';
import { mulberry32, makeNoise } from './random.js';

const SKY_TOP = '#2b1a4e';
const SKY_MID = '#c65a3c';
const SKY_LOW = '#ffb85c';

function skyGradient(ctx, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(0.45, SKY_MID);
  g.addColorStop(0.78, SKY_LOW);
  g.addColorStop(1, '#ffcf7d');
  return g;
}

function ridgePoints(seed, count, base, amp, width) {
  const rand = mulberry32(seed);
  const noise = makeNoise(rand, 18, 0, 1);
  const pts = [];
  for (let i = 0; i <= count; i += 1) {
    pts.push({ x: (i / count) * width, y: base - noise(i / count) * amp });
  }
  return pts;
}

function drawRidge(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, 730);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(1290, 730);
  ctx.closePath();
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let ridgeFar = null;
  let ridgeMid = null;
  let lastMission = null;

  function camera(state) {
    const px = state.x;
    const py = state.y;
    const camX = Math.max(0, px - 400);
    const camY = Math.max(-230, Math.min(-8, py - 380));
    return { x: camX, y: camY };
  }

  function drawScene(state, time) {
    const W = VIEW.width;
    const H = VIEW.height;
    const m = state.mission;
    if (m !== lastMission) {
      ridgeFar = ridgePoints(m.course.seed + 101, 24, 470, 150, W);
      ridgeMid = ridgePoints(m.course.seed + 202, 20, 520, 110, W);
      lastMission = m;
    }
    const cam = camera(state);

    // Sky + sun.
    ctx.fillStyle = skyGradient(ctx, H);
    ctx.fillRect(0, 0, W, H);
    const sunX = 980 - cam.x * 0.05;
    const sunY = 330 - cam.y * 0.05;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
    glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 176, 92, 0.55)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
    ctx.fillStyle = '#ffedbb';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();

    // Parallax ridges (far, then mid).
    ctx.save();
    ctx.translate(-cam.x * 0.15, -cam.y * 0.1);
    drawRidge(ctx, ridgeFar, 'rgba(84, 44, 84, 0.85)');
    ctx.restore();
    ctx.save();
    ctx.translate(-cam.x * 0.35, -cam.y * 0.2);
    drawRidge(ctx, ridgeMid, 'rgba(58, 28, 58, 0.9)');
    ctx.restore();

    // Water.
    const waterScreenY = WORLD.waterY - cam.y;
    const wg = ctx.createLinearGradient(0, waterScreenY, 0, H);
    wg.addColorStop(0, '#17808f');
    wg.addColorStop(0.35, '#0e5f6b');
    wg.addColorStop(1, '#083344');
    ctx.fillStyle = wg;
    ctx.fillRect(0, waterScreenY, W, H - waterScreenY);
    // Sun glitter on the water.
    ctx.fillStyle = 'rgba(255, 214, 130, 0.35)';
    for (let i = 0; i < 26; i += 1) {
      const gx = ((i * 173 + time * 12) % (W + 120)) - 60;
      const gy = waterScreenY + 8 + ((i * 53) % 90);
      ctx.fillRect(gx, gy, 34 + (i % 3) * 12, 2);
    }

    // Terrain (the course ground), dark silhouette with a sunlit rim. The
    // fill stops at the waterline — below it the sea shows, so islands read
    // as islands instead of the whole bottom going black.
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.beginPath();
    const startX = Math.max(0, cam.x - 100);
    const endX = cam.x + W + 100;
    ctx.moveTo(startX, WORLD.waterY + 2);
    for (let x = startX; x <= endX; x += 20) {
      ctx.lineTo(x, groundAt(m.ground, m.step, x));
    }
    ctx.lineTo(endX, WORLD.waterY + 2);
    ctx.closePath();
    ctx.fillStyle = '#241226';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 154, 92, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 20) {
      const y = groundAt(m.ground, m.step, x);
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Landing lagoon: buoys marking the runway water.
    ctx.fillStyle = '#ff7a3c';
    for (let x = m.lagoonStart + 80; x < m.lagoonStart + WORLD.lagoon; x += 220) {
      ctx.beginPath();
      ctx.moveTo(x, WORLD.waterY - 2);
      ctx.lineTo(x + 9, WORLD.waterY - 22);
      ctx.lineTo(x + 18, WORLD.waterY - 2);
      ctx.closePath();
      ctx.fill();
    }
    // Windsock at the lagoon entry.
    ctx.strokeStyle = '#f0e6d2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(m.lagoonStart + 20, WORLD.waterY);
    ctx.lineTo(m.lagoonStart + 20, WORLD.waterY - 64);
    ctx.stroke();
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.moveTo(m.lagoonStart + 20, WORLD.waterY - 64);
    ctx.lineTo(m.lagoonStart + 62, WORLD.waterY - 56 + Math.sin(time * 2) * 3);
    ctx.lineTo(m.lagoonStart + 20, WORLD.waterY - 48);
    ctx.closePath();
    ctx.fill();

    // Rings: gold, glowing; collected ones go quiet and green.
    for (const ring of m.rings) {
      ctx.save();
      ctx.translate(ring.x, ring.y);
      if (ring.hit) {
        ctx.strokeStyle = 'rgba(127, 212, 168, 0.75)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#7fd4a8';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-4, 12);
        ctx.lineTo(18, -12);
        ctx.stroke();
      } else {
        const pulse = 1 + Math.sin(time * 3 + ring.x) * 0.06;
        ctx.shadowColor = '#ffd76a';
        ctx.shadowBlur = 26;
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(0, 0, ring.r * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, ring.r * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // The plane.
    drawPlane(ctx, state.x, state.y, state.pitch, state.throttle, time);
    ctx.restore();

    // Next-ring arrow when the next ring is off-screen.
    const next = m.rings.find((r) => !r.hit);
    if (next && state.status === 'play') {
      const sx = next.x - cam.x;
      if (sx > W - 60 || sx < 60) {
        const ax = sx > W - 60 ? W - 70 : 70;
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.moveTo(ax, 70);
        ctx.lineTo(ax + (sx > W - 60 ? 26 : -26), 82);
        ctx.lineTo(ax, 94);
        ctx.closePath();
        ctx.fill();
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(Math.abs(next.x - state.x) / 40)}m`, ax, 112);
        ctx.textAlign = 'left';
      }
    }
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(16, 12, 26, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 130, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, courses) {
    ctx.fillStyle = 'rgba(20, 10, 30, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOLDEN HOUR MAIL', VIEW.width / 2, 128);
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '22px sans-serif';
    ctx.fillText('A seaplane airmail run — twelve golden rings, then a rated landing.', VIEW.width / 2, 168);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cbb98f';
    ctx.fillText('Fly with W/S or ↑/↓ to climb and dive · A/D or ←/→ throttle · P pause · Mouse: click a course', VIEW.width / 2, 198);
    const cw = 330;
    const gap = 24;
    const total = cw * 3 + gap * 2;
    const x0 = (VIEW.width - total) / 2;
    courses.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      panel(ctx, x, 240, cw, 250);
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`${i + 1}`, x + cw / 2, 282);
      ctx.fillStyle = '#f0e6d2';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(c.name, x + cw / 2, 316);
      ctx.font = '15px sans-serif';
      ctx.fillStyle = '#cbb98f';
      wrapText(ctx, c.tagline, x + cw / 2, 344, cw - 36, 20);
      wrapText(ctx, c.brief, x + cw / 2, 404, cw - 36, 20);
      ctx.fillStyle = '#7fd4a8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`${c.rings} RINGS · FUEL ×${c.fuelMul}`, x + cw / 2, 462);
    });
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '15px sans-serif';
    ctx.fillText('Pick a course to start the sortie. Landings are rated — smooth, on fuel, every ring.', VIEW.width / 2, 540);
    ctx.textAlign = 'left';
  }

  function drawBrief(state) {
    const c = state.mission.course;
    ctx.fillStyle = 'rgba(20, 10, 30, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 340, 170, 600, 330);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name.toUpperCase(), 640, 224);
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '17px sans-serif';
    wrapText(ctx, c.brief, 640, 262, 520, 26);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cbb98f';
    ctx.fillText('W/S climb & dive · A/D throttle · P pause', 640, 400);
    ctx.fillText('Through every ring, then put her down gently in the lagoon.', 640, 428);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO TAKE OFF', 640, 470);
    ctx.textAlign = 'left';
  }

  function drawResults(state) {
    const L = state.landing;
    ctx.fillStyle = 'rgba(20, 10, 30, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 390, 130, 500, 430);
    const colors = { S: '#ffd76a', A: '#7fd4a8', B: '#f6b73c', C: '#b8a888' };
    ctx.fillStyle = colors[L.rating] || '#f0e6d2';
    ctx.font = 'bold 120px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(L.rating, 640, 280);
    ctx.fillStyle = '#f0e6d2';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(L.smooth ? 'SILK LANDING' : 'DOWN SAFE', 640, 322);
    ctx.font = '16px sans-serif';
    const rows = [
      `Rings flown: ${state.ringsHit} / ${state.mission.rings.length}`,
      `Time: ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`,
      `Fuel left: ${L.fuelLeft}%`,
      `Touchdown: ${L.vs} px/s vertical`,
      `Score: ${state.score}`,
    ];
    rows.forEach((r, i) => ctx.fillText(r, 640, 362 + i * 28));
    ctx.fillStyle = '#cbb98f';
    ctx.font = '15px sans-serif';
    ctx.fillText('R — fly again · T — choose another course', 640, 528);
    ctx.textAlign = 'left';
  }

  function drawCrashed(state) {
    ctx.fillStyle = 'rgba(30, 8, 12, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 340, 190, 600, 300);
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SORTIE LOST', 640, 252);
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '17px sans-serif';
    wrapText(ctx, state.reason, 640, 292, 520, 26);
    ctx.font = '16px sans-serif';
    ctx.fillText(`Rings: ${state.ringsHit}/${state.mission.rings.length} · Score: ${state.score}`, 640, 380);
    ctx.fillStyle = '#cbb98f';
    ctx.font = '15px sans-serif';
    ctx.fillText('R — try again · T — choose another course', 640, 440);
    ctx.textAlign = 'left';
  }

  function wrapText(ctx, text, cx, y, maxW, lh) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cx, yy);
        line = w;
        yy += lh;
      } else line = test;
    }
    ctx.fillText(line, cx, yy);
  }

  return {
    draw(state, time, courses) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawScene(state, time);
      if (state.status === 'play' || state.status === 'paused') drawHud(ctx, state);
      if (state.toast && time < state.toast.until) {
        ctx.fillStyle = '#ffd76a';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(state.toast.text, VIEW.width / 2, 150);
        ctx.textAlign = 'left';
      }
      if (state.status === 'title') drawTitle(state, courses);
      else if (state.status === 'brief') drawBrief(state);
      else if (state.status === 'paused') {
        ctx.fillStyle = 'rgba(20, 10, 30, 0.5)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.fillStyle = '#f0e6d2';
        ctx.font = 'bold 44px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', VIEW.width / 2, 350);
        ctx.font = '17px sans-serif';
        ctx.fillText('P or click to resume', VIEW.width / 2, 392);
        ctx.textAlign = 'left';
      } else if (state.status === 'landed') drawResults(state);
      else if (state.status === 'crashed') drawCrashed(state);
    },
  };
}
