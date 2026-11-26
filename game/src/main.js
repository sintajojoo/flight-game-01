// Golden Hour Mail v4 — bootstrap and game loop. One job: own the screens,
// run the fixed-step simulation, and hand the state to the renderer every frame.
import { VIEW, COURSES, STEP } from './config.js';
import { buildMission, newState, stepWorld, STATUS } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const renderer = createRenderer(canvas);
const audio = createAudio();
let state = newState(buildMission(COURSES[1]));
let time = 0;
let last = performance.now();
let acc = 0;
let throttle = 0.35; // the lever: holding D/A moves it, the world reads it

// Tiny debug handle for automated playtests (harmless in normal play).
window.__mail = { state: () => state, time: () => time };

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function toast(text) {
  state.toast = { text, until: time + 1.6 };
}

function startCourse(index) {
  state = newState(buildMission(COURSES[index]));
  throttle = 0.35;
  state.status = STATUS.BRIEF;
  announce(`${COURSES[index].name}. ${COURSES[index].brief}`);
}

function beginFlight() {
  if (state.status !== STATUS.BRIEF) return;
  audio.unlock();
  state.status = STATUS.PLAY;
  announce('Takeoff. Fly through the golden rings, then land in the lagoon.');
}

function togglePause() {
  if (state.status === STATUS.PLAY) { state.status = STATUS.PAUSED; announce('Paused.'); }
  else if (state.status === STATUS.PAUSED) { state.status = STATUS.PLAY; announce('Resumed.'); }
}

const input = createInput(canvas, {
  onPause: togglePause,
  onConfirm() {
    audio.unlock();
    if (state.status === STATUS.BRIEF) beginFlight();
    else if (state.status === STATUS.PAUSED) togglePause();
    else if (state.status === STATUS.LANDED || state.status === STATUS.CRASHED) startCourse(COURSES.indexOf(state.mission.course));
  },
  onCourse(i) {
    audio.unlock();
    if (state.status === STATUS.TITLE) startCourse(i);
  },
  onRestart() {
    if (state.status === STATUS.LANDED || state.status === STATUS.CRASHED || state.status === STATUS.PLAY) {
      startCourse(COURSES.indexOf(state.mission.course));
    }
  },
  onTitle() {
    state = newState(buildMission(COURSES[1]));
    state.status = STATUS.TITLE;
  },
  onMute() { audio.toggleMute(); },
  onClick(nx, ny) {
    audio.unlock();
    if (state.status === STATUS.TITLE) {
      // Course cards: three columns across the middle of the screen.
      if (ny > 0.33 && ny < 0.70) {
        const col = Math.floor(nx * 3);
        startCourse(Math.max(0, Math.min(2, col)));
      }
      return;
    }
    if (state.status === STATUS.BRIEF) beginFlight();
    else if (state.status === STATUS.PAUSED) togglePause();
    else if (state.status === STATUS.LANDED || state.status === STATUS.CRASHED) startCourse(COURSES.indexOf(state.mission.course));
  },
});

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (state.status === STATUS.PLAY) {
    const ctl = input.read();
    if (ctl.throttleUp) throttle = Math.min(1, throttle + dt * 0.6);
    if (ctl.throttleDown) throttle = Math.max(0, throttle - dt * 0.6);
    acc += dt;
    while (acc >= STEP) {
      const events = stepWorld(state, { pitch: ctl.pitch, throttle }, STEP);
      for (const ev of events) {
        if (ev === 'ring') { audio.ring(); toast(`RING ${state.ringsHit}/${state.mission.rings.length}  +${100 + Math.round(state.speed)}`); }
        if (ev === 'cache') { audio.cache(); toast(`FUEL CACHE  +30 FUEL`); }
        if (ev === 'damage') { audio.damage(); toast('HULL HIT!'); }
        if (ev === 'stall') toast('STALL!');
        if (ev === 'land') { audio.land(); announce(`Landed. Rating ${state.landing.rating}.`); }
      }
      acc -= STEP;
      if (state.status !== STATUS.PLAY) { acc = 0; break; }
    }
    audio.engine(state.throttle, true);
  } else {
    audio.engine(0, false);
  }
  renderer.draw(state, time, COURSES);
  requestAnimationFrame(frame);
}

// Screenshot mode: ?shot=cover|courses|landing|coast stages a real played
// scene and freezes it, so the cover is a frame the game itself produced.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state);
  renderer.draw(state, shot === 'cover' ? 12 : 4, COURSES);
  announce(`Screenshot scene: ${shot}.`);
} else {
  requestAnimationFrame(frame);
}
