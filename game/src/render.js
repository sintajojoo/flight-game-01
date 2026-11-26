// The renderer: one job — turn a world state into a golden-hour frame. Sky,
// sun, clouds, birds, parallax ridges, terrain, water, rings, the fuel cache,
// the lagoon, the plane, the HUD and every screen. Nothing here changes the
// simulation.
//
// v3 vs v2: the sky is no longer empty. A seeded cloud layer (golden-hour
// puffs, slow parallax) and a few drifting birds fill the top of the frame,
// which is what the v2 cover was missing — half its height was bare gradient.
// v4: the canyon wall in the cover's left third is no longer a black cut-out.
// The terrain is a warm vertical gradient instead of a flat fill, the crest
// carries a soft sunlit under-glow beneath its crisp rim, and the staged
// cover (zoomed camera only) gets a wash of reflected lagoon light on the
// left wall. The framing does not move: the flown ring and the plane stay
// exactly where v3 put them.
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
  ctx.moveTo(pts[0].x, 730);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1].x, 730);
  ctx.closePath();
  ctx.fill();
}

// Golden-hour clouds: seeded puffs, fixed per course so the same seed always
// paints the same sky. Each cloud is a cluster of ellipses, warm-lit below
// and pink above, drifting almost imperceptibly with time.
function cloudField(seed) {
  const rand = mulberry32(seed);
  const clouds = [];
  for (let i = 0; i < 15; i += 1) {
    const puffs = [];
    const n = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j += 1) {
      puffs.push({ dx: (j - n / 2) * 34 + (rand() - 0.5) * 18, dy: (rand() - 0.5) * 14, rx: 26 + rand() * 26, ry: 12 + rand() * 10 });
    }
    clouds.push({
      x: rand() * (VIEW.width + 600),
      y: 34 + rand() * 260,
      s: 0.7 + rand() * 0.9,
      puffs,
      tint: rand(),
    });
  }
  return clouds;
}

function drawClouds(ctx, clouds, cam, time) {
  ctx.save();
  ctx.translate(-cam.x * 0.08, -cam.y * 0.04);
  for (const c of clouds) {
    // A slow drift so a live game breathes; the drift is tiny next to the
    // frame, so a staged screenshot is stable to the second.
    const cx = c.x + Math.sin(time * 0.05 + c.y) * 8;
    const cy = c.y;
    for (const p of c.puffs) {
      ctx.fillStyle = c.tint > 0.5 ? 'rgba(255, 183, 138, 0.5)' : 'rgba(232, 146, 164, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx + p.dx * c.s, cy + p.dy * c.s, p.rx * c.s, p.ry * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit underside: a warm gold stroke under each cloud.
    ctx.fillStyle = 'rgba(255, 214, 130, 0.35)';
    for (const p of c.puffs) {
      ctx.beginPath();
      ctx.ellipse(cx + p.dx * c.s, cy + p.dy * c.s + p.ry * c.s * 0.55, p.rx * c.s * 0.9, p.ry * c.s * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBirds(ctx, seed, time) {
  const rand = mulberry32(seed + 77);
  ctx.save();
  ctx.strokeStyle = 'rgba(43, 26, 46, 0.85)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const bx = ((rand() * 1200 + time * (6 + i * 2)) % 1400) - 60;
    const by = 90 + rand() * 160 + Math.sin(time * 0.8 + i * 2) * 8;
    const flap = Math.sin(time * 6 + i * 3) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by - flap);
    ctx.quadraticCurveTo(bx, by + 3, bx, by);
    ctx.quadraticCurveTo(bx, by + 3, bx + 9, by - flap);
    ctx.stroke();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let ridgeFar = null;
  let ridgeMid = null;
  let clouds = null;
  let lastMission = null;

  function camera(state) {
    const px = state.x;
    const py = state.y;
    // camXOff lets a staged cover sit the plane right of centre (the flown
    // ring stays in frame behind it) instead of the usual left-third framing.
    const camX = Math.max(0, px - (400 + (state.camXOff || 0)));
    // camBias lets a staged cover look down more (plane lower in frame, the
    // lagoon water visible at the bottom) instead of centring the plane.
    const camY = Math.max(-230, Math.min(-8, py - (state.camBias || 380)));
    return { x: camX, y: camY };
  }

  function drawScene(state, time) {
    const W = VIEW.width;
    const H = VIEW.height;
    const m = state.mission;
    if (m !== lastMission) {
      // Ridges span past the frame edges so a zoomed camera never sees a gap.
      ridgeFar = ridgePoints(m.course.seed + 101, 24, 470, 150, W + 600);
      ridgeMid = ridgePoints(m.course.seed + 202, 20, 520, 110, W + 600);
      ridgeFar.forEach((p) => { p.x -= 300; });
      ridgeMid.forEach((p) => { p.x -= 300; });
      clouds = cloudField(m.course.seed + 303);
      lastMission = m;
    }
    const cam = camera(state);

    // Cover zoom: staged shots may pull the camera closer (state.zoom > 1)
    // so the plane reads big in the frame; normal play stays at 1.
    const z = state.zoom || 1;
    const px = state.x - cam.x;
    const py = state.y - cam.y;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(z, z);
    ctx.translate(-px, -py);

    // Sky + sun (oversized so the zoom never shows an unpainted edge).
    ctx.fillStyle = skyGradient(ctx, H);
    ctx.fillRect(-400, -400, W + 800, H + 800);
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

    // Clouds, then birds — the sky is a place now, not a gradient.
    drawClouds(ctx, clouds, cam, time);
    drawBirds(ctx, m.course.seed, time);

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
    // v4: the fill is a warm vertical gradient (plum crest, near-black base)
    // instead of one flat near-black, so a tall canyon wall reads as rock in
    // low sun rather than a black cut-out.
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
    const tg = ctx.createLinearGradient(0, cam.y - 120, 0, WORLD.waterY);
    tg.addColorStop(0, '#38203e');
    tg.addColorStop(0.6, '#281428');
    tg.addColorStop(1, '#1d0f20');
    ctx.fillStyle = tg;
    ctx.fill();
    // Sunlit rim: a soft wide under-glow first, then the crisp rim line.
    ctx.strokeStyle = 'rgba(255, 154, 92, 0.22)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 20) {
      const y = groundAt(m.ground, m.step, x);
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 154, 92, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 20) {
      const y = groundAt(m.ground, m.step, x);
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Cover only: golden bounce light on the left wall. The staged cover
    // sits the plane right of centre, so the left third is canyon wall in
    // shadow — a soft wash of reflected lagoon light lifts it without moving
    // the frame, the ring or the plane. World coords, so it tracks the wall.
    if (z > 1) {
      const gx = cam.x + 210;
      const gy = 430;
      const bounce = ctx.createRadialGradient(gx, gy, 20, gx, gy, 430);
      bounce.addColorStop(0, 'rgba(255, 170, 90, 0.24)');
      bounce.addColorStop(0.55, 'rgba(255, 150, 70, 0.12)');
      bounce.addColorStop(1, 'rgba(255, 150, 70, 0)');
      ctx.fillStyle = bounce;
      ctx.fillRect(gx - 430, gy - 430, 860, 860);
    }

    // Beach rim: where the ground meets the water, a sand edge — islands get
    // a shoreline and the lagoon shores read as coastline, not black cut-out.
    ctx.strokeStyle = 'rgba(232, 201, 138, 0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    let pen = false;
    for (let x = startX; x <= endX; x += 10) {
      const y = groundAt(m.ground, m.step, x);
      if (y > WORLD.waterY - 26 && y < WORLD.waterY - 2) {
        if (!pen) { ctx.moveTo(x, y); pen = true; }
        else ctx.lineTo(x, y);
      } else pen = false;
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

    // Fuel cache: one green ring per course, glowing teal with a fuel-drop
    // glyph and a FUEL +30 label, so it reads as a pickup at a glance and
    // cannot be mistaken for a golden ring. Collected, it goes quiet green.
    const cache = m.cache;
    if (cache) {
      ctx.save();
      ctx.translate(cache.x, cache.y);
      if (cache.hit) {
        ctx.strokeStyle = 'rgba(127, 212, 168, 0.6)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, cache.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const pulse = 1 + Math.sin(time * 3 + cache.x) * 0.07;
        ctx.shadowColor = '#4de8b0';
        ctx.shadowBlur = 24;
        ctx.strokeStyle = '#4de8b0';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, cache.r * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#d2fff0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, cache.r * pulse, 0, Math.PI * 2);
        ctx.stroke();
        // Fuel drop glyph.
        ctx.fillStyle = '#d2fff0';
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.quadraticCurveTo(11, 0, 11, 6);
        ctx.quadraticCurveTo(11, 15, 0, 15);
        ctx.quadraticCurveTo(-11, 15, -11, 6);
        ctx.quadraticCurveTo(-11, 0, 0, -16);
        ctx.closePath();
        ctx.fill();
        // Label above the ring.
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4de8b0';
        ctx.fillText('FUEL +30', 0, -cache.r - 10);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }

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
    ctx.restore(); // close the cover zoom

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
    ctx.fillText('GOLDEN HOUR MAIL', VIEW.width / 2, 116);
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '22px sans-serif';
    ctx.fillText('A seaplane airmail run — twelve golden rings, then a rated landing.', VIEW.width / 2, 154);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('3 COURSES  ·  36 GOLDEN RINGS  ·  3 FUEL CACHES  ·  FUEL & HULL STAKES  ·  LANDINGS RATED S / A / B / C', VIEW.width / 2, 190);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cbb98f';
    ctx.fillText('Fly with W/S or ↑/↓ to climb and dive · A/D or ←/→ throttle · P pause · R retry · Mouse: click a course', VIEW.width / 2, 218);
    const cw = 330;
    const gap = 24;
    const total = cw * 3 + gap * 2;
    const x0 = (VIEW.width - total) / 2;
    courses.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      panel(ctx, x, 246, cw, 252);
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`${i + 1}`, x + cw / 2, 286);
      ctx.fillStyle = '#f0e6d2';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(c.name, x + cw / 2, 320);
      ctx.font = '15px sans-serif';
      ctx.fillStyle = '#cbb98f';
      wrapText(ctx, c.tagline, x + cw / 2, 348, cw - 36, 20);
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`${c.difficulty} · ${c.windLabel}`, x + cw / 2, 398);
      ctx.fillStyle = '#cbb98f';
      ctx.font = '15px sans-serif';
      wrapText(ctx, c.brief, x + cw / 2, 424, cw - 36, 19);
      ctx.fillStyle = '#4de8b0';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`1 FUEL CACHE · +30 FUEL`, x + cw / 2, 468);
      ctx.fillStyle = '#7fd4a8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`${c.rings} RINGS · FUEL ×${c.fuelMul} · CEILING ${c.ceiling} FT`, x + cw / 2, 492);
    });
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '15px sans-serif';
    ctx.fillText('Press 1, 2 or 3 — or click a card — to start the sortie. Smooth, on fuel, every ring: that is an S.', VIEW.width / 2, 540);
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
    ctx.fillStyle = '#4de8b0';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Green ring past ring 6: a fuel cache, +30 fuel.', 640, 452);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO TAKE OFF', 640, 482);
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
      `Fuel caches: ${state.cachesHit} / 1`,
      `Time: ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`,
      `Fuel left: ${L.fuelLeft}%`,
      `Touchdown: ${L.vs} px/s vertical`,
      `Score: ${state.score}`,
    ];
    rows.forEach((r, i) => ctx.fillText(r, 640, 360 + i * 26));
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${state.mission.course.name.toUpperCase()} · ${state.mission.course.difficulty}`, 640, 522);
    ctx.fillStyle = '#cbb98f';
    ctx.font = '15px sans-serif';
    ctx.fillText('R — fly again · T — choose another course', 640, 546);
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
