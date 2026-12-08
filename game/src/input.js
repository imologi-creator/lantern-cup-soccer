// Keyboard and mouse input, read as one snapshot per frame: a held direction
// vector, edge-triggered pass / shoot / pause presses, and the mouse point a
// click shoots toward. Keys are tracked by code so WASD and arrows agree.
import { FIELD } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let mouse = null;
  let mousePressed = false;

  function onKeyDown(event) {
    if (MOVE_KEYS[event.code] || event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (FIELD.width / rect.width),
      y: (event.clientY - rect.top) * (FIELD.height / rect.height),
    };
    mousePressed = true;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function direction() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const vector = MOVE_KEYS[code];
      if (vector) { x += vector[0]; y += vector[1]; }
    }
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  return {
    // One frame's worth of input; call once per rendered frame.
    poll() {
      const snapshot = {
        move: direction(),
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
        pass: pressed.has('Space'),
        shoot: pressed.has('KeyX') || pressed.has('Enter') || mousePressed,
        shootTarget: mouse,
        pause: pressed.has('KeyP') || pressed.has('Escape'),
        confirm: pressed.has('Enter') || pressed.has('Space'),
      };
      pressed.clear();
      mousePressed = false;
      return snapshot;
    },
  };
}

// The autopilot that stages screenshots: it plays the controlled side with
// the same pass / shoot / dribble decisions a hurried player makes.
export function autopilotMove(world, team) {
  const carrier = world.ballCarrier();
  const controlled = world.controlledPlayer(team);
  if (!controlled) return { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, shootTarget: null, pause: false, confirm: false };
  const ball = world.state.ball;
  if (carrier && carrier.team === team) {
    const goalX = team === 'home' ? 1216 : 64;
    const goalY = 360;
    const dx = goalX - ball.x;
    const dy = goalY - ball.y;
    const dist = Math.hypot(dx, dy);
    const toward = { x: dx / (dist || 1), y: dy / (dist || 1) };
    const nearestFoe = world.nearestOpponent(ball.x, ball.y, team);
    const pressed = nearestFoe && Math.hypot(nearestFoe.x - ball.x, nearestFoe.y - ball.y) < 70;
    return {
      move: toward,
      sprint: dist > 220,
      pass: pressed && dist > 200,
      shoot: dist < 380,
      shootTarget: { x: goalX, y: goalY + (world.state.random() - 0.5) * 60 },
      pause: false,
      confirm: false,
    };
  }
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const dist = Math.hypot(dx, dy);
  return {
    move: dist > 8 ? { x: dx / dist, y: dy / dist } : { x: 0, y: 0 },
    sprint: dist > 160,
    pass: false,
    shoot: false,
    shootTarget: null,
    pause: false,
    confirm: false,
  };
}
