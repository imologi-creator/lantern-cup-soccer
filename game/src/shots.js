// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, with the
// autopilot playing the home side and the AI playing the away side, so the
// frame is what a short match really looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { autopilotMove } from './input.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 16;
const END_LIMIT_SECONDS = 400;
const GOAL_LIMIT_SECONDS = 150;

/** Advance the world one step with the autopilot on the home side. */
function autopilotStep(world) {
  const input = autopilotMove(world, 'home');
  return world.step(input, input);
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step({ move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, shootTarget: null, pause: false, confirm: false }, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.startMatch();
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) autopilotStep(world);
    return { screen: SCREEN_PLAY, best: world.state.goals };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : GOAL_LIMIT_SECONDS;
  let goalSeen = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = autopilotStep(world);
    if (events & EVENT_GOAL) {
      goalSeen = true;
      if (name === 'goal') break;
    }
    if (events & EVENT_OVER) break;
    if (name === 'goal' && goalSeen) break;
  }
  if (name === 'goal') {
    // Let the celebration breathe for a second so the crowd is mid-cheer.
    for (let index = 0; index < 1 / STEP; index += 1) autopilotStep(world);
    return { screen: SCREEN_GOAL, best: world.state.goals };
  }
  return { screen: SCREEN_OVER, best: world.state.goals };
}
