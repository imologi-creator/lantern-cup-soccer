// Everything the eye sees, drawn on one canvas: the floodlit pitch, the crowd,
// the teams in readable kits, the ball, the scoreboard and the clock, and the
// title, goal and full-time screens over the top of it.
import { FIELD, GOAL, PALETTE, PITCH, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

const CROWD = [];
for (let i = 0; i < 220; i += 1) {
  // Two rows of fans in the stand below the pitch, where the scoreboard
  // never covers them; they bounce higher the more excited the crowd is.
  CROWD.push({
    x: 30 + ((i * 137.5) % 1220),
    row: i % 2,
    colour: [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD][i % 4],
    phase: (i * 0.7) % (Math.PI * 2),
    size: 3 + (i % 3),
  });
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawCrowd(state) {
    const bounce = state.crowd;
    for (const fan of CROWD) {
      const y = 672 + fan.row * 22 + Math.abs(Math.sin(state.time * 6 + fan.phase)) * bounce * 14;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, y, fan.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mowing stripes.
    const stripes = 10;
    const stripeW = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    // Goals behind each line, with nets.
    for (const side of [-1, 1]) {
      const gx = side === -1 ? PITCH.left - GOAL.depth : PITCH.right;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(gx, GOAL.mouthTop, GOAL.depth, GOAL.mouthBottom - GOAL.mouthTop);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(gx, GOAL.mouthTop, GOAL.depth, GOAL.mouthBottom - GOAL.mouthTop);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let y = GOAL.mouthTop + 15; y < GOAL.mouthBottom; y += 15) {
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + GOAL.depth, y); ctx.stroke();
      }
    }
    // Markings: boundary, halfway line, centre circle and spot, boxes, arcs.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    ctx.beginPath();
    ctx.moveTo((PITCH.left + PITCH.right) / 2, PITCH.top);
    ctx.lineTo((PITCH.left + PITCH.right) / 2, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc((PITCH.left + PITCH.right) / 2, (PITCH.top + PITCH.bottom) / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc((PITCH.left + PITCH.right) / 2, (PITCH.top + PITCH.bottom) / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      const x0 = side === -1 ? PITCH.left : PITCH.right;
      const dir = side === -1 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 130), 190, 130, 340);
      ctx.strokeRect(Math.min(x0, x0 + dir * 52), 270, 52, 180);
      ctx.beginPath();
      ctx.arc(x0 + dir * 130, 360, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0, 360, 52, side === -1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === -1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const scale = 1 + ball.lift * 0.012;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 12 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    const y = ball.y - ball.lift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, y, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, y, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, y, 6.5 * scale, 0.4, 1.8);
    ctx.stroke();
  }

  function drawPlayers(state, controlled) {
    for (const player of state.players) {
      const team = TEAMS[player.team];
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 11, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = team.trim;
      ctx.stroke();
      ctx.fillStyle = '#10202e';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);
      if (player === controlled) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 21, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 30);
        ctx.lineTo(player.x - 6, player.y - 40);
        ctx.lineTo(player.x + 6, player.y - 40);
        ctx.closePath();
        ctx.fill();
        // Stamina bar under the controlled player.
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(player.x - 20, player.y + 24, 40, 5);
        ctx.fillStyle = player.stamina < 22 ? '#ff5d5d' : '#7ee787';
        ctx.fillRect(player.x - 20, player.y + 24, 40 * (player.stamina / 100), 5);
      }
    }
  }

  function drawScoreboard(state, screen) {
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.boardEdge;
    ctx.fillRect(0, 56, FIELD.width, 3);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏮 LANTERN CUP', 24, 29);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Night soccer · 5 v 5 · 2:00', 24, 47);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`LAN ${state.scoreHome} — ${state.scoreAway} TID`, FIELD.width / 2, 26);
    ctx.fillStyle = state.clock <= 15 && screen === SCREEN_PLAY ? '#ff8a8a' : PALETTE.muted;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`⏱ ${clockText(state.clock)}`, FIELD.width / 2, 47);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD move · SPACE pass · X shoot · SHIFT sprint', FIELD.width - 24, 29);
    const phaseNote = state.phase === 'play' ? 'First to the whistle wins'
      : state.phase === 'goal' ? 'The crowd is on its feet'
      : state.phase === 'over' ? 'Full time — press ENTER to play again'
      : 'Press ENTER to play';
    ctx.fillText(phaseNote, FIELD.width - 24, 47);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6,14,26,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent || PALETTE.gold;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(title, FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '22px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 352 + i * 34));
  }

  function draw(state, screen, controlled, best) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawPitch();
    drawCrowd(state);
    drawPlayers(state, screen === SCREEN_PLAY || screen === SCREEN_GOAL ? controlled : null);
    drawBall(state);
    drawScoreboard(state, screen);
    if (screen === SCREEN_TITLE) {
      overlay('🏮 LANTERN CUP', [
        'Lanterns vs Tide — a two-minute night match under the lights.',
        'Move with WASD or arrows · SPACE passes · X or click shoots · SHIFT sprints.',
        'Press ENTER to kick off. First whistle at 0:00 decides it.',
      ]);
    } else if (screen === SCREEN_GOAL) {
      const scorer = state.goalScorer === 'home' ? 'LANTERNS' : 'TIDE';
      overlay(`GOAL! ${scorer}`, [
        `${TEAMS.home.short} ${state.scoreHome} — ${state.scoreAway} ${TEAMS.away.short}`,
        'The crowd is on its feet.',
      ], '#7ee787');
    } else if (screen === SCREEN_OVER) {
      const winner = state.scoreHome > state.scoreAway ? 'LANTERNS WIN THE CUP'
        : state.scoreAway > state.scoreHome ? 'TIDE WIN THE CUP' : 'A DRAW UNDER THE LIGHTS';
      overlay('FULL TIME', [
        winner,
        `Lanterns ${state.scoreHome} — ${state.scoreAway} Tide · ${state.goals} goals · ${state.passes} passes · ${state.shots} shots`,
        `Best match: ${best} goals · Press ENTER to play again.`,
      ]);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P to carry on.'], PALETTE.text);
    }
  }

  return { draw };
}
