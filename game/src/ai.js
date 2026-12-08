// Team shape and opponent brains: pressing, support runs, keeper positioning.
// The AI shapes a move instead of chasing the ball in a swarm: two press,
// the rest hold a formation that slides with play.

import { PITCH, clamp, distance, pitchX, pitchY } from './config.js';

export function homeSpot(player, state) {
  const attack = player.team === 0 ? 1 : -1;
  const ballPull = (state.ball.x - (PITCH.left + PITCH.right) / 2) / (PITCH.right - PITCH.left);
  const shift = clamp(ballPull * attack * 0.16, -0.14, 0.18);
  const fractionX = player.team === 0
    ? player.home.x + shift
    : 1 - player.home.x - shift;
  const fractionY = player.home.y + (state.ball.y - pitchY(0.5)) / (PITCH.bottom - PITCH.top) * 0.14;
  return { x: pitchX(clamp(fractionX, 0.02, 0.98)), y: pitchY(clamp(fractionY, 0.06, 0.94)) };
}

export function nearestPlayers(state, team, count) {
  return state.players
    .filter((p) => p.team === team && p.role !== 'keeper')
    .sort((a, b) => distance(a, state.ball) - distance(b, state.ball))
    .slice(0, count);
}

export function keeperTarget(player, state) {
  const ownGoalX = player.team === 0 ? PITCH.left : PITCH.right;
  const inward = player.team === 0 ? 1 : -1;
  const ballThreat = 1 - clamp(Math.abs(state.ball.x - ownGoalX) / 620, 0, 1);
  return {
    x: ownGoalX + inward * (26 + ballThreat * 54),
    y: clamp(
      pitchY(0.5) + (state.ball.y - pitchY(0.5)) * (0.35 + ballThreat * 0.45),
      PITCH.goalTop + 18,
      PITCH.goalBottom - 18,
    ),
  };
}

export function supportRun(player, state) {
  const spot = homeSpot(player, state);
  const carrier = state.ball.owner;
  if (!carrier || carrier.team !== player.team || carrier === player) return spot;
  const attack = player.team === 0 ? 1 : -1;
  // Forwards stretch the line, midfielders offer an angle, defenders stay home.
  if (player.role === 'forward') {
    return {
      x: clamp(carrier.x + attack * 230, PITCH.left + 40, PITCH.right - 40),
      y: clamp(spot.y + (carrier.y < pitchY(0.5) ? 90 : -90), PITCH.top + 36, PITCH.bottom - 36),
    };
  }
  if (player.role === 'midfielder') {
    return {
      x: clamp(carrier.x + attack * 110, PITCH.left + 40, PITCH.right - 40),
      y: clamp(spot.y, PITCH.top + 36, PITCH.bottom - 36),
    };
  }
  return spot;
}

export function choosePassTarget(carrier, state, aimAngle = null) {
  const mates = state.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'keeper');
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const gap = distance(carrier, mate);
    if (gap < 55 || gap > 460) continue;
    const attack = carrier.team === 0 ? 1 : -1;
    const forwardGain = (mate.x - carrier.x) * attack;
    const openness = Math.min(...state.players
      .filter((p) => p.team !== carrier.team)
      .map((p) => distance(p, mate)));
    let score = forwardGain * 0.55 + Math.min(openness, 150) * 0.8 - gap * 0.22;
    if (aimAngle !== null) {
      const angle = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
      let diff = Math.abs(angle - aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      score -= diff * 190;
    }
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function opponentDecision(carrier, state, difficulty) {
  const attack = carrier.team === 0 ? 1 : -1;
  const goal = {
    x: carrier.team === 0 ? PITCH.right : PITCH.left,
    y: pitchY(0.5),
  };
  const goalDistance = distance(carrier, goal);
  const pressure = Math.min(...state.players
    .filter((p) => p.team !== carrier.team)
    .map((p) => distance(p, carrier)));
  if (goalDistance < 300 && Math.abs(carrier.y - goal.y) < 190) {
    return { action: 'shoot', target: goal, power: clamp(1.15 - goalDistance / 420, 0.45, 0.95) };
  }
  if (pressure < 92 || Math.random() < difficulty.aiThink * 0.35) {
    const mate = choosePassTarget(carrier, state);
    if (mate) return { action: 'pass', target: mate };
  }
  // Dribble into the channel away from the nearest presser.
  const lane = carrier.y < pitchY(0.5) ? -46 : 46;
  return {
    action: 'dribble',
    target: {
      x: carrier.x + attack * 190,
      y: clamp(goal.y + lane * 0.4 + (carrier.y - goal.y) * 0.55, PITCH.top + 44, PITCH.bottom - 44),
    },
  };
}

export function pressTarget(player, state) {
  const carrier = state.ball.owner;
  if (!carrier) return { x: state.ball.x, y: state.ball.y };
  // First presser attacks the ball, second screens the passing lane.
  const pressers = nearestPlayers(state, player.team, 2);
  if (pressers[0] === player) return { x: carrier.x, y: carrier.y };
  const ownGoalX = player.team === 0 ? PITCH.left : PITCH.right;
  return {
    x: carrier.x + (ownGoalX - carrier.x) * 0.22,
    y: carrier.y + (pitchY(0.5) - carrier.y) * 0.3,
  };
}
