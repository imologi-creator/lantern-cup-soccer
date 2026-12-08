// The match itself, with no drawing and no browser in it: players, the ball,
// passing, shooting, stamina, the AI for both teams, goals and the clock.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react (sounds, screens) without the world knowing about them.
import { AI, BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS, TEAM_SIZE } from './config.js';

export const EVENT_PASS = 1;
export const EVENT_SHOOT = 2;
export const EVENT_GOAL = 4;
export const EVENT_TACKLE = 8;
export const EVENT_OVER = 16;
export const EVENT_KICKOFF = 32;

const PHASE_TITLE = 'title';
const PHASE_PLAY = 'play';
const PHASE_GOAL = 'goal';
const PHASE_OVER = 'over';

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function pitchX(team, fraction) {
  const x = PITCH.left + fraction * (PITCH.right - PITCH.left);
  return team === 'home' ? x : PITCH.right - (x - PITCH.left);
}

export function createWorld(random) {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let i = 0; i < TEAM_SIZE; i += 1) {
      players.push({
        team, role: i, number: i + 1,
        x: 0, y: 0, vx: 0, vy: 0,
        stamina: PLAYER.staminaMax, tackleTimer: 0, passCooldown: 0, shotCooldown: 0,
        homeX: 0, homeY: 0, facing: team === 'home' ? 1 : -1,
      });
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, lift: 0, liftVelocity: 0, lastTouch: 'home' };
  const state = {
    players, ball, random,
    phase: PHASE_TITLE,
    scoreHome: 0, scoreAway: 0,
    clock: MATCH_SECONDS,
    goalTimer: 0, goalScorer: null,
    crowd: 0.25, crowdTarget: 0.25,
    kickoffTeam: 'home',
    time: 0, shots: 0, passes: 0, goals: 0,
  };

  function formationSpot(player) {
    const slot = FORMATION[player.role];
    return { x: pitchX(player.team, slot.x), y: PITCH.top + slot.y * (PITCH.bottom - PITCH.top) };
  }

  function resetPositions(kickoffTeam) {
    for (const player of players) {
      const spot = formationSpot(player);
      player.x = spot.x; player.y = spot.y;
      player.homeX = spot.x; player.homeY = spot.y;
      player.vx = 0; player.vy = 0;
      player.stamina = PLAYER.staminaMax;
      player.facing = player.team === 'home' ? 1 : -1;
    }
    // The kickoff team's forward takes the ball at his feet, so the match
    // restarts with a carrier instead of a loose ball at the centre spot.
    const taker = players.find((p) => p.team === kickoffTeam && p.role === 3) ?? players[0];
    ball.x = taker.x + TEAMS[kickoffTeam].attack * -BALL.dribbleOffset;
    ball.y = taker.y;
    ball.vx = 0; ball.vy = 0; ball.lift = 0; ball.liftVelocity = 0;
    ball.lastTouch = kickoffTeam;
    state.kickoffTeam = kickoffTeam;
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.phase = PHASE_TITLE;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.crowd = 0.25;
    state.crowdTarget = 0.25;
    state.time = 0;
    state.shots = 0;
    state.passes = 0;
    state.goals = 0;
    resetPositions('home');
  }

  function startMatch() {
    state.phase = PHASE_PLAY;
    state.clock = MATCH_SECONDS;
    resetPositions('home');
    return EVENT_KICKOFF;
  }

  function ballCarrier() {
    let best = null;
    let bestDistance = Infinity;
    for (const player of players) {
      const d = distance(player, ball) - (player.team === ball.lastTouch ? 0 : 6);
      if (ball.lift < 12 && d < 26 && d < bestDistance) { best = player; bestDistance = d; }
    }
    return best;
  }

  function nearestOpponent(x, y, team) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of players) {
      if (player.team === team) continue;
      const d = Math.hypot(player.x - x, player.y - y);
      if (d < bestDistance) { best = player; bestDistance = d; }
    }
    return best;
  }

  function controlledPlayer(team) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of players) {
      if (player.team !== team) continue;
      const d = distance(player, ball);
      if (d < bestDistance) { best = player; bestDistance = d; }
    }
    return best;
  }

  function bestPassTarget(carrier) {
    let best = null;
    let bestScore = -Infinity;
    const attack = TEAMS[carrier.team].attack;
    for (const mate of players) {
      if (mate.team !== carrier.team || mate === carrier) continue;
      const forward = (mate.x - carrier.x) * attack;
      const leadX = mate.x + mate.vx * BALL.passLead;
      const leadY = mate.y + mate.vy * BALL.passLead;
      const foe = nearestOpponent(leadX, leadY, carrier.team);
      const foeDistance = foe ? Math.hypot(foe.x - leadX, foe.y - leadY) : 999;
      const score = forward * 0.9 + foeDistance * 1.4 - distance(carrier, mate) * 0.25;
      if (score > bestScore) { bestScore = score; best = { player: mate, x: leadX, y: leadY }; }
    }
    return best;
  }

  function passBall(carrier) {
    const target = bestPassTarget(carrier);
    if (!target) return 0;
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.min(BALL.passSpeed, 340 + dist * 0.55);
    ball.vx = (dx / dist) * speed;
    ball.vy = (dy / dist) * speed;
    ball.lastTouch = carrier.team;
    state.passes += 1;
    return EVENT_PASS;
  }

  function shootBall(carrier, target) {
    const attack = TEAMS[carrier.team].attack;
    const goalX = attack === 1 ? PITCH.right : PITCH.left;
    const aimY = target
      ? clamp(target.y, GOAL.mouthTop + 14, GOAL.mouthBottom - 14)
      : GOAL.mouthTop + 18 + random() * (GOAL.mouthBottom - GOAL.mouthTop - 36);
    const aimX = target ? target.x : goalX;
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / dist) * BALL.shootSpeed;
    ball.vy = (dy / dist) * BALL.shootSpeed;
    ball.liftVelocity = BALL.liftOnShot;
    ball.lastTouch = carrier.team;
    state.shots += 1;
    return EVENT_SHOOT;
  }

  function supportSpot(player, ballX, ballY) {
    const spot = formationSpot(player);
    const shift = AI.supportShift * (ballX - (PITCH.left + PITCH.right) / 2);
    const attack = TEAMS[player.team].attack;
    return {
      x: clamp(spot.x + shift * attack, PITCH.left + 24, PITCH.right - 24),
      y: clamp(spot.y + (ballY - spot.y) * 0.22, PITCH.top + 24, PITCH.bottom - 24),
    };
  }

  function aiTarget(player, carrier) {
    const attack = TEAMS[player.team].attack;
    const goalX = attack === 1 ? PITCH.right : PITCH.left;
    if (player.role === 0) {
      // Goalkeeper: hold his own line, track the ball, rush it when it is close.
      const ownGoalX = attack === 1 ? PITCH.left : PITCH.right;
      const rush = distance(ball, { x: ownGoalX, y: ball.y }) < AI.keeperRushDistance ? 0.16 : 0.05;
      const lineX = attack === 1 ? PITCH.left + 10 : PITCH.right - 10;
      return {
        x: lineX + (attack === 1 ? 1 : -1) * Math.abs(ball.x - ownGoalX) * rush * 0.4,
        y: clamp(ball.y, GOAL.mouthTop - 26, GOAL.mouthBottom + 26),
      };
    }
    if (carrier && carrier.team === player.team) {
      if (carrier === player) {
        // Dribble at goal, sprinting while it is far off, shoot only from
        // close range and only with the ball under control, pass when pressed.
        const dist = Math.hypot(goalX - ball.x, 360 - ball.y);
        const ballSpeed = Math.hypot(ball.vx, ball.vy);
        return { x: goalX, y: 360, dribble: true, sprint: dist > 200, shootAt: dist < AI.shootDistance && ballSpeed < 400 };
      }
      return supportSpot(player, ball.x, ball.y);
    }
    if (carrier) {
      // Defending: nearest outfield player presses, the rest go goal-side.
      const presser = players
        .filter((p) => p.team === player.team && p.role !== 0)
        .sort((a, b) => distance(a, ball) - distance(b, ball))[0];
      if (presser === player) return { x: ball.x, y: ball.y, press: true };
      const spot = supportSpot(player, ball.x, ball.y);
      return { x: spot.x - attack * 40, y: spot.y };
    }
    // Loose ball: the nearest outfield player on each team chases where it
    // is going, the rest hold their shape.
    const chaser = players
      .filter((p) => p.team === player.team && p.role !== 0)
      .sort((a, b) => distance(a, ball) - distance(b, ball))[0];
    if (chaser === player) {
      return { x: ball.x + ball.vx * 0.3, y: ball.y + ball.vy * 0.3, press: true };
    }
    return supportSpot(player, ball.x, ball.y);
  }

  function movePlayer(player, targetX, targetY, sprint) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy);
    let speed = PLAYER.walkSpeed;
    if (sprint && player.stamina > 0) {
      speed = PLAYER.sprintSpeed;
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * STEP);
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * STEP);
    }
    if (player.stamina < PLAYER.staminaTiredBelow) speed = PLAYER.tiredSpeed;
    if (dist < 4) {
      player.vx *= 0.8;
      player.vy *= 0.8;
    } else {
      const wantX = (dx / dist) * speed;
      const wantY = (dy / dist) * speed;
      player.vx += clamp(wantX - player.vx, -PLAYER.accel * STEP, PLAYER.accel * STEP);
      player.vy += clamp(wantY - player.vy, -PLAYER.accel * STEP, PLAYER.accel * STEP);
      if (Math.abs(player.vx) > 12) player.facing = player.vx > 0 ? 1 : -1;
    }
    player.x = clamp(player.x + player.vx * STEP, PITCH.left + 12, PITCH.right - 12);
    player.y = clamp(player.y + player.vy * STEP, PITCH.top + 12, PITCH.bottom - 12);
    if (player.tackleTimer > 0) player.tackleTimer -= STEP;
  }

  function stepBall() {
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    const damp = Math.exp(-BALL.friction * STEP);
    ball.vx *= damp;
    ball.vy *= damp;
    if (ball.lift > 0 || ball.liftVelocity > 0) {
      ball.liftVelocity -= BALL.liftGravity * STEP;
      ball.lift += ball.liftVelocity * STEP;
      if (ball.lift <= 0) { ball.lift = 0; ball.liftVelocity = 0; }
    }
    const inMouth = ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom;
    // A goal needs the ball's centre over the line, so a keeper standing on
    // his line can still reach it; off the mouth it bounces off the line.
    if (ball.x < PITCH.left) {
      if (inMouth && ball.vx < 0) return 'goal-away';
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > PITCH.right) {
      if (inMouth && ball.vx > 0) return 'goal-home';
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    if (ball.y - BALL.radius < PITCH.top) { ball.y = PITCH.top + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; }
    if (ball.y + BALL.radius > PITCH.bottom) { ball.y = PITCH.bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; }
    return null;
  }

  function step(input, autopilot) {
    let events = 0;
    state.time += STEP;
    state.crowd += (state.crowdTarget - state.crowd) * STEP * 0.8;
    if (state.phase === PHASE_GOAL) {
      state.goalTimer -= STEP;
      state.crowdTarget = 0.95;
      for (const player of players) {
        const spot = formationSpot(player);
        movePlayer(player, spot.x, spot.y, false);
      }
      stepBall();
      if (state.goalTimer <= 0) {
        state.phase = PHASE_PLAY;
        state.crowdTarget = 0.4;
        resetPositions(state.kickoffTeam === 'home' ? 'away' : 'home');
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase !== PHASE_PLAY) return events;
    state.clock -= STEP;
    state.crowdTarget = Math.max(0.3, state.crowdTarget - STEP * 0.02);

    const carrier = ballCarrier();
    const controlled = controlledPlayer('home');
    const human = autopilot || input;

    for (const player of players) {
      if (player.passCooldown > 0) player.passCooldown -= STEP;
      if (player.shotCooldown > 0) player.shotCooldown -= STEP;
      if (player.team === 'home' && player === controlled && !autopilot) {
        // Human controlled: run where the keys point, sprint on Shift.
        const move = human.move;
        const tx = player.x + move.x * 60;
        const ty = player.y + move.y * 60;
        movePlayer(player, tx, ty, human.sprint);
      } else if (player.team === 'home' && player === controlled && autopilot) {
        const auto = human;
        const tx = player.x + auto.move.x * 60;
        const ty = player.y + auto.move.y * 60;
        movePlayer(player, tx, ty, auto.sprint);
      } else {
        const target = aiTarget(player, carrier);
        movePlayer(player, target.x, target.y, target.press === true || target.sprint === true);
        // A goalkeeper who collects the ball distributes it at once instead
        // of standing on it.
        if (carrier === player && player.role === 0 && player.passCooldown <= 0) {
          events |= passBall(player);
          player.passCooldown = 1.0;
        } else if (carrier === player && carrier.team === 'away' && target.shootAt && player.shotCooldown <= 0) {
          events |= shootBall(player, null);
          player.shotCooldown = 1.5;
        } else if (carrier === player && carrier.team === 'away') {
          const foe = nearestOpponent(ball.x, ball.y, 'away');
          if (foe && distance(foe, ball) < AI.passWhenPressedWithin && player.passCooldown <= 0) {
            events |= passBall(player);
            player.passCooldown = 1.0;
          }
        }
      }
      // A defender who reaches a loose ball or a carrier wins it back, and
      // the ball stops with him instead of running on through.
      if (player.tackleTimer <= 0 && carrier && carrier.team !== player.team) {
        if (distance(player, ball) < 24 && ball.lift < 12) {
          ball.lastTouch = player.team;
          ball.vx *= 0.2;
          ball.vy *= 0.2;
          ball.lift = 0;
          ball.liftVelocity = 0;
          player.tackleTimer = PLAYER.tackleCooldown;
          events |= EVENT_TACKLE;
        }
      }
    }

    // The controlled player's actions: pass to the best teammate, shoot.
    // A short cooldown after a pass stops one held pass turning into a rally,
    // and a shot needs the ball under control, not already flying.
    if (carrier && carrier.team === 'home' && carrier === controlled) {
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (human.pass && carrier.passCooldown <= 0 && ballSpeed < 400) {
        events |= passBall(carrier);
        carrier.passCooldown = 0.8;
      } else if (human.shoot && ballSpeed < 400 && carrier.shotCooldown <= 0) {
        events |= shootBall(carrier, human.shootTarget || null);
        carrier.shotCooldown = 1.5;
      }
    }
    // Dribble and trap: the ball rides just ahead of its carrier, and a pass
    // arriving below a shot's pace is trapped instead of running through.
    // A dribbled ball never crosses the line on its own: only a struck ball
    // (too fast to trap) can score, so no keeper dribbles in an own goal.
    const carrierNow = ballCarrier();
    if (carrierNow && Math.hypot(ball.vx, ball.vy) < 560) {
      const lead = carrierNow.facing;
      ball.x += ((carrierNow.x + lead * BALL.dribbleOffset) - ball.x) * 0.35;
      ball.y += ((carrierNow.y) - ball.y) * 0.35;
      ball.x = clamp(ball.x, PITCH.left + BALL.radius, PITCH.right - BALL.radius);
      ball.y = clamp(ball.y, PITCH.top + BALL.radius, PITCH.bottom - BALL.radius);
      ball.vx = carrierNow.vx * 0.9;
      ball.vy = carrierNow.vy * 0.9;
    }

    // Goalkeeper save: a shot heading for his goal, low enough and close
    // enough, is parried away instead of flying through him.
    for (const team of ['home', 'away']) {
      const keeper = players.find((p) => p.team === team && p.role === 0);
      const ownGoalX = TEAMS[team].attack === 1 ? PITCH.left : PITCH.right;
      const headingForGoal = (team === 'home' && ball.vx < -200) || (team === 'away' && ball.vx > 200);
      if (keeper && headingForGoal && ball.lift < 14) {
        const dx = ball.x - keeper.x;
        const dy = ball.y - keeper.y;
        const towardGoal = (team === 'home' && dx > 0) || (team === 'away' && dx < 0);
        // Even a well-placed keeper does not save everything: a hard, well
        // aimed shot beats him a little under half the time.
        if (towardGoal && Math.hypot(dx, dy) < 40 && random() < 0.6) {
          ball.vx = -ball.vx * 0.7;
          ball.vy = (random() - 0.5) * 520;
          ball.lift = 8;
          ball.liftVelocity = 10;
          ball.lastTouch = team;
          state.crowdTarget = Math.max(state.crowdTarget, 0.6);
        }
      }
    }

    const goal = stepBall();
    if (goal === 'goal-home' || goal === 'goal-away') {
      const scorer = goal === 'goal-home' ? 'home' : 'away';
      if (scorer === 'home') state.scoreHome += 1; else state.scoreAway += 1;
      state.goals += 1;
      state.goalScorer = scorer;
      state.goalTimer = 3;
      state.phase = PHASE_GOAL;
      state.crowdTarget = 1;
      state.kickoffTeam = scorer === 'home' ? 'away' : 'home';
      events |= EVENT_GOAL;
      return events;
    }

    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = PHASE_OVER;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    startMatch,
    step,
    ballCarrier,
    controlledPlayer,
    nearestOpponent,
    passBall,
    shootBall,
    PHASE_TITLE,
    PHASE_PLAY,
    PHASE_GOAL,
    PHASE_OVER,
  };
}
