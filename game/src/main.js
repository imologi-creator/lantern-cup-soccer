// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The match moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the match's random pattern. ?shot=start|play|goal|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_OVER } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.controlledPlayer('home'), scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.startMatch();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(false);
    announce(`Kick off. Lanterns versus Tide, two minutes.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    if (world.state.goals > best) {
      best = world.state.goals;
      saveBest(best);
    }
    const result = world.state.scoreHome > world.state.scoreAway ? 'Lanterns win'
      : world.state.scoreAway > world.state.scoreHome ? 'Tide win' : 'A draw';
    announce(`Full time. ${result}, ${world.state.scoreHome} to ${world.state.scoreAway}.`);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const snapshot = input.poll();
    if (snapshot.pause && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
    if (screen === SCREEN_TITLE && snapshot.confirm) startGame();
    else if (screen === SCREEN_OVER && snapshot.confirm) startGame();
    else if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = world.step(snapshot, null);
        if (events & EVENT_GOAL) {
          audio.goalCheer();
          announce(`Goal! ${world.state.scoreHome} to ${world.state.scoreAway}.`);
          screen = SCREEN_GOAL;
          setTimeout(() => { if (screen === SCREEN_GOAL) screen = SCREEN_PLAY; }, 2600);
        }
        if (events & EVENT_OVER) endGame();
      }
    }
    if (screen === SCREEN_GOAL) {
      // The celebration plays on behind the overlay: keep the world moving.
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        world.step(snapshot, null);
      }
    }
    const phaseScreen = world.state.phase === 'goal' && screen === SCREEN_PLAY ? SCREEN_GOAL : screen;
    renderer.draw(world.state, phaseScreen, world.controlledPlayer('home'), best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
