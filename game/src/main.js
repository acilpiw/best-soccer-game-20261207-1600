// Lantern League: Rooftop Derby — match engine, input and ball physics.
// You run the teal Lanterns against the coral Harbour side: pass into
// space, press in pairs, mind the stamina bar, and beat the clock.

import { DIFFICULTY, FORMATION, PITCH, PLAYER_NAMES, TEAMS, VIEW, clamp, distance, pitchX, pitchY } from './config.js';
import {
  choosePassTarget, homeSpot, keeperTarget, nearestPlayers, opponentDecision, pressTarget, supportRun,
} from './ai.js';
import {
  drawAimAndPower, drawBall, drawBanner, drawCommentary, drawConfetti, drawPitch,
  drawPlayer, drawScoreboard, drawStadium,
} from './render.js';
import {
  goalCheer, isMuted, kickSound, passSound, postSound, setMuted, tackleSound, uiSound, whistleSound,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const startButton = document.getElementById('start-btn');
const difficultyButton = document.getElementById('difficulty-btn');
const lengthButton = document.getElementById('length-btn');
const statusLine = document.getElementById('status');

const keys = new Set();
const mouse = { x: pitchX(0.72), y: pitchY(0.5), down: false };
let difficultyKey = 'amateur';
let matchMinutes = 2;
let lastFrame = performance.now();
let elapsed = 0;

const state = {
  phase: 'title',
  paused: false,
  frozenShot: false,
  players: [],
  ball: freshBall(),
  score: [0, 0],
  clock: 0,
  matchSeconds: 120,
  difficultyLabel: DIFFICULTY[difficultyKey].label,
  activePlayer: null,
  aimAngle: 0,
  shotCharge: 0,
  charging: false,
  commentary: 'Lanterns in teal, Harbour in coral. Shape a move, do not chase it.',
  banner: null,
  bannerUntil: 0,
  excitement: 0.15,
  netRipple: [0, 0],
  confetti: [],
  stats: freshStats(),
  kickoffTeam: 0,
  goalTimer: 0,
  switchLockUntil: 0,
};

function freshBall() {
  return {
    x: pitchX(0.5), y: pitchY(0.5), vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, lastTouch: 0, intended: null, shotBy: null,
    spin: 0, trail: [], looseTimer: 0,
  };
}

function freshStats() {
  return {
    shots: [0, 0], passes: [0, 0], tackles: [0, 0], saves: [0, 0],
    possession: [0, 0],
  };
}

function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((slot, index) => {
      players.push({
        team,
        role: slot.role,
        number: slot.number,
        name: PLAYER_NAMES[team][index],
        home: slot,
        x: 0, y: 0, vx: 0, vy: 0, speed: 0,
        facing: team === 0 ? 0 : Math.PI,
        stamina: 1,
        skinIndex: index % TEAMS[team].skin.length,
        hair: ['#2b2118', '#111111', '#6b4423', '#d9c27a'][index % 4],
        phase: index * 1.37 + team * 2.1,
        decisionTimer: 0.4 + index * 0.07,
        tackleCooldown: 0,
        keeperHold: 0,
      });
    });
  }
  return players;
}

function resetPositions(kickoffTeam) {
  for (const player of state.players) {
    let fractionX = player.team === 0 ? player.home.x : 1 - player.home.x;
    // At kick-off the defending side waits in its own half.
    if (player.team !== kickoffTeam) {
      fractionX = player.team === 0 ? Math.min(fractionX, 0.42) : Math.max(fractionX, 0.58);
    }
    player.x = pitchX(fractionX);
    player.y = pitchY(player.home.y);
    player.vx = 0;
    player.vy = 0;
    player.speed = 0;
    player.keeperHold = 0;
  }
  state.ball = freshBall();
  const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'forward');
  taker.x = pitchX(0.5) + (kickoffTeam === 0 ? -18 : 18);
  taker.y = pitchY(0.5);
  giveBall(taker);
  state.activePlayer = kickoffTeam === 0
    ? taker
    : nearestPlayers(state, 0, 1)[0];
}

function giveBall(player) {
  state.ball.owner = player;
  state.ball.intended = null;
  state.ball.shotBy = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.lastTouch = player.team;
  placeBallAtFeet(player);
  if (player.team === 0 && player.role !== 'keeper') state.activePlayer = player;
}

function placeBallAtFeet(player) {
  state.ball.x = player.x + Math.cos(player.facing) * 17;
  state.ball.y = player.y + Math.sin(player.facing) * 13 + 8;
}

function startMatch() {
  state.players = makePlayers();
  state.score = [0, 0];
  state.clock = 0;
  state.matchSeconds = matchMinutes * 60;
  state.difficultyLabel = DIFFICULTY[difficultyKey].label;
  state.stats = freshStats();
  state.confetti = [];
  state.phase = 'play';
  state.paused = false;
  state.frozenShot = false;
  resetPositions(0);
  showBanner('KICK OFF', 'Lanterns to play — WASD move, Space pass, hold click to shoot');
  setCommentary('We are under way on the roof. Fen takes the first touch for the Lanterns.');
  overlay.hidden = true;
  whistleSound(false);
  announce('Match started. Lanterns nil, Harbour nil.');
}

function showBanner(title, subtitle, seconds = 2.2) {
  state.banner = { title, subtitle };
  state.bannerUntil = elapsed + seconds;
}

function setCommentary(text) {
  state.commentary = text;
}

function announce(text) {
  statusLine.textContent = text;
}

function moveToward(player, target, dt, speedScale = 1) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const gap = Math.hypot(dx, dy);
  const base = player.role === 'keeper' ? 205 : 238;
  const staminaFactor = 0.72 + player.stamina * 0.28;
  const speed = base * speedScale * staminaFactor;
  if (gap < 4) {
    player.vx *= 0.7;
    player.vy *= 0.7;
    player.speed = Math.hypot(player.vx, player.vy);
    return;
  }
  const desiredX = (dx / gap) * Math.min(speed, gap / Math.max(dt, 0.001));
  const desiredY = (dy / gap) * Math.min(speed, gap / Math.max(dt, 0.001));
  const blend = clamp(dt * 7, 0, 1);
  player.vx += (desiredX - player.vx) * blend;
  player.vy += (desiredY - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speed = Math.hypot(player.vx, player.vy);
  if (player.speed > 14) player.facing = Math.atan2(player.vy, player.vx);
  player.x = clamp(player.x, PITCH.left - 26, PITCH.right + 26);
  player.y = clamp(player.y, PITCH.top - 8, PITCH.bottom + 8);
}

function updateActivePlayer() {
  const owner = state.ball.owner;
  if (owner?.team === 0 && owner.role !== 'keeper') {
    state.activePlayer = owner;
    return;
  }
  if (elapsed < state.switchLockUntil && state.activePlayer) return;
  const nearest = nearestPlayers(state, 0, 1)[0];
  if (nearest) state.activePlayer = nearest;
}

function playerInput(dt) {
  const player = state.activePlayer;
  if (!player) return;
  let dx = 0;
  let dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const sprinting = (keys.has('shift')) && player.stamina > 0.04 && (dx || dy);
  if (sprinting) player.stamina = clamp(player.stamina - dt * 0.34, 0, 1);
  else player.stamina = clamp(player.stamina + dt * 0.075, 0, 1);
  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    const reach = sprinting ? 330 : 245;
    moveToward(player, {
      x: player.x + (dx / length) * reach,
      y: player.y + (dy / length) * reach,
    }, dt, sprinting ? 1.38 : 1.04);
  } else {
    player.vx *= Math.pow(0.0015, dt);
    player.vy *= Math.pow(0.0015, dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.speed = Math.hypot(player.vx, player.vy);
  }
  if (state.ball.owner === player) {
    state.aimAngle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    if (dx || dy) player.facing = Math.atan2(dy, dx);
    placeBallAtFeet(player);
  }
  if (state.charging) state.shotCharge = clamp(state.shotCharge + dt * 1.25, 0, 1);
}

function kickBall(from, angle, speed, options = {}) {
  const ball = state.ball;
  ball.owner = null;
  ball.intended = options.intended ?? null;
  ball.shotBy = options.shot ? from : null;
  ball.lastTouch = from.team;
  ball.x = from.x + Math.cos(angle) * 18;
  ball.y = from.y + Math.sin(angle) * 14 + 8;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = options.lift ?? 0;
  ball.z = Math.max(ball.z, 0);
  ball.looseTimer = 0;
  ball.trail = [];
}

function passBall(carrier, through = false) {
  const aim = carrier.team === 0 ? state.aimAngle : null;
  const mate = choosePassTarget(carrier, state, aim);
  if (!mate) return false;
  const attack = carrier.team === 0 ? 1 : -1;
  const lead = through ? 120 : 34;
  const target = {
    x: clamp(mate.x + attack * lead + mate.vx * 0.35, PITCH.left + 24, PITCH.right - 24),
    y: clamp(mate.y + mate.vy * 0.35, PITCH.top + 24, PITCH.bottom - 24),
  };
  const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
  const gap = distance(carrier, target);
  kickBall(carrier, angle, clamp(gap * 2.15, 300, 720), { intended: mate });
  state.stats.passes[carrier.team] += 1;
  passSound();
  setCommentary(through
    ? `${carrier.name} slides it into space for ${mate.name} to chase.`
    : `${carrier.name} keeps it moving, finding ${mate.name}.`);
  return true;
}

function shootBall(carrier, power, angleOverride = null) {
  const goalX = carrier.team === 0 ? PITCH.right : PITCH.left;
  const corner = carrier.y < pitchY(0.5) ? PITCH.goalBottom - 24 : PITCH.goalTop + 24;
  const aimY = carrier.team === 0
    ? clamp(mouse.y, PITCH.goalTop + 14, PITCH.goalBottom - 14)
    : corner;
  const angle = angleOverride ?? Math.atan2(aimY - carrier.y, goalX - carrier.x);
  kickBall(carrier, angle, 520 + power * 620, {
    shot: true,
    lift: power * 150,
  });
  state.stats.shots[carrier.team] += 1;
  state.excitement = clamp(state.excitement + 0.35, 0, 1);
  kickSound(power);
  setCommentary(power > 0.72
    ? `${carrier.name} lets fly — the whole roof holds its breath!`
    : `${carrier.name} shoots toward the far corner!`);
}

function attemptTackle(player) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === player.team || player.tackleCooldown > 0) return;
  player.tackleCooldown = 0.75;
  const gap = distance(player, carrier);
  tackleSound();
  if (gap < 52 && Math.random() < 0.82) {
    state.stats.tackles[player.team] += 1;
    giveBall(player);
    setCommentary(`${player.name} steps in and wins it cleanly for the ${TEAMS[player.team].name.toLowerCase()}.`);
    state.excitement = clamp(state.excitement + 0.18, 0, 1);
  } else if (gap < 78) {
    // A lunging miss knocks the ball loose for either side to chase.
    const angle = Math.atan2(state.ball.y - player.y, state.ball.x - player.x);
    kickBall(carrier, angle, 260, {});
    state.ball.lastTouch = player.team;
    setCommentary(`${player.name} lunges in and the ball squirts loose!`);
  } else {
    setCommentary(`${player.name} presses, but ${carrier.name} shields the ball.`);
  }
}

function updateTeammates(dt) {
  for (const player of state.players) {
    if (player.team !== 0 || player === state.activePlayer) continue;
    if (player.role === 'keeper') {
      keeperBehaviour(player, dt);
      continue;
    }
    let target = supportRun(player, state);
    if (!state.ball.owner && state.ball.intended === player) {
      target = { x: state.ball.x + state.ball.vx * 0.18, y: state.ball.y + state.ball.vy * 0.18 };
    } else if (state.ball.owner?.team === 1 && nearestPlayers(state, 0, 2).includes(player)) {
      target = pressTarget(player, state);
      if (distance(player, state.ball.owner) < 44 && Math.random() < dt * 2.2) attemptTackle(player);
    }
    player.stamina = clamp(player.stamina + dt * 0.05, 0, 1);
    moveToward(player, target, dt, 0.94);
  }
}

function updateOpponents(dt) {
  const difficulty = DIFFICULTY[difficultyKey];
  for (const player of state.players) {
    if (player.team !== 1) continue;
    if (player.role === 'keeper') {
      keeperBehaviour(player, dt);
      continue;
    }
    player.stamina = clamp(player.stamina + dt * 0.045, 0, 1);
    if (state.ball.owner === player) {
      player.decisionTimer -= dt;
      const decision = opponentDecision(player, state, difficulty);
      if (decision.action === 'shoot' && player.decisionTimer <= 0) {
        shootBall(player, decision.power);
      } else if (decision.action === 'pass' && player.decisionTimer <= 0) {
        passBall(player, Math.random() < 0.3);
        player.decisionTimer = difficulty.aiThink + Math.random() * 0.35;
      } else {
        moveToward(player, decision.target, dt, difficulty.aiSpeed * 1.02);
        placeBallAtFeet(player);
      }
      continue;
    }
    let target = homeSpot(player, state);
    if (!state.ball.owner && state.ball.intended === player) {
      target = { x: state.ball.x + state.ball.vx * 0.18, y: state.ball.y + state.ball.vy * 0.18 };
    } else if (state.ball.owner?.team === 0 && nearestPlayers(state, 1, 2).includes(player)) {
      target = pressTarget(player, state);
      if (distance(player, state.ball.owner) < 42 && Math.random() < dt * (difficultyKey === 'pro' ? 1.9 : 0.85)) {
        attemptTackle(player);
      }
    } else if (state.ball.owner?.team === 1) {
      target = supportRun(player, state);
    }
    moveToward(player, target, dt, difficulty.aiSpeed);
  }
}

function keeperBehaviour(player, dt) {
  if (state.ball.owner === player) {
    player.keeperHold += dt;
    placeBallAtFeet(player);
    if (player.keeperHold > 0.85) {
      player.keeperHold = 0;
      const mate = choosePassTarget(player, state) ||
        state.players.find((p) => p.team === player.team && p.role === 'midfielder');
      if (mate) {
        const angle = Math.atan2(mate.y - player.y, mate.x - player.x);
        kickBall(player, angle, 560, { intended: mate, lift: 90 });
        setCommentary(`${player.name} rolls it out and the ${TEAMS[player.team].name.toLowerCase()} build again.`);
      }
    }
    return;
  }
  const target = keeperTarget(player, state);
  const reach = DIFFICULTY[difficultyKey].keeperReach;
  moveToward(player, target, dt, player.team === 1 ? reach * 1.18 : 1.12);
}

function separatePlayers() {
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const gap = Math.hypot(dx, dy);
      if (gap > 0 && gap < 24) {
        const push = (24 - gap) / 2;
        a.x -= (dx / gap) * push;
        a.y -= (dy / gap) * push;
        b.x += (dx / gap) * push;
        b.y += (dy / gap) * push;
      }
    }
  }
}

function updateBall(dt) {
  const ball = state.ball;
  if (ball.owner) {
    placeBallAtFeet(ball.owner);
    ball.trail = [];
    return;
  }
  ball.looseTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = ball.vz < -90 ? -ball.vz * 0.42 : 0;
  }
  const friction = Math.pow(ball.z > 2 ? 0.72 : 0.42, dt);
  ball.vx *= friction;
  ball.vy *= friction;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.035;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  bounceOffPosts();
  if (checkGoal()) return;
  if (checkOutOfBounds()) return;
  collectLooseBall();
}

function bounceOffPosts() {
  const ball = state.ball;
  const posts = [
    { x: PITCH.left, y: PITCH.goalTop }, { x: PITCH.left, y: PITCH.goalBottom },
    { x: PITCH.right, y: PITCH.goalTop }, { x: PITCH.right, y: PITCH.goalBottom },
  ];
  for (const post of posts) {
    if (distance(ball, post) < 13 && ball.z < 46) {
      ball.vx = -ball.vx * 0.62;
      ball.vy += (ball.y < post.y ? -70 : 70);
      ball.x += ball.vx * 0.03;
      postSound();
      setCommentary('Off the post! The lanterns rattle all around the roof.');
      state.excitement = 1;
    }
  }
}

function checkGoal() {
  if (state.phase !== 'play') return false;
  const ball = state.ball;
  const inMouth = ball.y > PITCH.goalTop + 6 && ball.y < PITCH.goalBottom - 6 && ball.z < 58;
  if (!inMouth) return false;
  if (ball.x > PITCH.right + 8) return scoreGoal(0);
  if (ball.x < PITCH.left - 8) return scoreGoal(1);
  return false;
}

function scoreGoal(team) {
  state.score[team] += 1;
  state.phase = 'goal';
  state.goalTimer = 2.6;
  state.excitement = 1;
  state.netRipple[team === 0 ? 1 : 0] = 1;
  const scorer = state.ball.shotBy?.name ?? 'The striker';
  showBanner('GOAL!', `${scorer} scores for the ${TEAMS[team].name} — ${state.score[0]}-${state.score[1]}`, 2.5);
  setCommentary(`GOAL! ${scorer} finds the net and the rooftop crowd erupts!`);
  announce(`Goal for ${TEAMS[team].name}. Score ${state.score[0]} to ${state.score[1]}.`);
  goalCheer();
  whistleSound(false);
  spawnConfetti(team);
  state.ball.vx *= 0.25;
  state.ball.vy *= 0.25;
  return true;
}

function spawnConfetti(team) {
  const colours = [TEAMS[team].shirt, TEAMS[team].trim, '#ffffff', '#ffd166'];
  for (let i = 0; i < 80; i++) {
    state.confetti.push({
      x: VIEW.width / 2 + (Math.random() - 0.5) * 620,
      y: 120 + Math.random() * 80,
      vx: (Math.random() - 0.5) * 90,
      vy: 45 + Math.random() * 130,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 7,
      colour: colours[i % colours.length],
    });
  }
}

function checkOutOfBounds() {
  const ball = state.ball;
  if (ball.y < PITCH.top - 6 || ball.y > PITCH.bottom + 6) {
    const team = ball.lastTouch === 0 ? 1 : 0;
    ball.y = clamp(ball.y, PITCH.top + 14, PITCH.bottom - 14);
    ball.x = clamp(ball.x, PITCH.left + 30, PITCH.right - 30);
    awardPossession(team, ball.x, ball.y, `Throw-in to the ${TEAMS[team].name.toLowerCase()}.`);
    return true;
  }
  const behindRight = ball.x > PITCH.right + 16;
  const behindLeft = ball.x < PITCH.left - 16;
  if (behindRight || behindLeft) {
    const attackingTeam = behindRight ? 0 : 1;
    if (ball.lastTouch === attackingTeam) {
      const keeper = state.players.find((p) => p.team !== attackingTeam && p.role === 'keeper');
      giveBall(keeper);
      setCommentary(`Goal kick. ${keeper.name} gathers and resets the ${TEAMS[keeper.team].name.toLowerCase()}.`);
    } else {
      const cornerX = behindRight ? PITCH.right - 24 : PITCH.left + 24;
      const cornerY = ball.y < pitchY(0.5) ? PITCH.top + 24 : PITCH.bottom - 24;
      awardPossession(attackingTeam, cornerX, cornerY, `Corner to the ${TEAMS[attackingTeam].name.toLowerCase()} — everyone up!`);
    }
    return true;
  }
  return false;
}

function awardPossession(team, x, y, message) {
  const taker = state.players
    .filter((p) => p.team === team && p.role !== 'keeper')
    .sort((a, b) => distance(a, { x, y }) - distance(b, { x, y }))[0];
  taker.x = x;
  taker.y = y;
  taker.facing = team === 0 ? 0 : Math.PI;
  giveBall(taker);
  setCommentary(message);
}

function collectLooseBall() {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of state.players) {
    const gap = distance(player, ball);
    const reach = player.role === 'keeper' ? 34 : 25;
    if (gap > reach || ball.z > 52) continue;
    if (player.role === 'keeper' && ball.shotBy && ball.shotBy.team !== player.team) {
      const saveChance = player.team === 1
        ? DIFFICULTY[difficultyKey].keeperReach
        : 0.92;
      if (speed > 780 && Math.random() > saveChance) continue;
      state.stats.saves[player.team] += 1;
      giveBall(player);
      setCommentary(`Saved! ${player.name} gets strong hands to it and holds on.`);
      state.excitement = clamp(state.excitement + 0.4, 0, 1);
      return;
    }
    if (speed < 430 || ball.intended === player || Math.random() < 0.24) {
      const intercepted = ball.intended && ball.intended.team !== player.team;
      giveBall(player);
      if (intercepted) setCommentary(`${player.name} reads the pass and intercepts!`);
      return;
    }
    // A fast ball cannons off a defender and stays loose.
    ball.vx = -ball.vx * 0.35 + (Math.random() - 0.5) * 120;
    ball.vy = -ball.vy * 0.35 + (Math.random() - 0.5) * 160;
    ball.lastTouch = player.team;
    ball.intended = null;
    setCommentary(`Blocked by ${player.name}! The ball spins away.`);
    return;
  }
}

function finishMatch() {
  state.phase = 'fulltime';
  whistleSound(true);
  const [lantern, harbour] = state.score;
  const headline = lantern > harbour
    ? 'Lanterns win the Rooftop Derby!'
    : harbour > lantern
      ? 'Harbour take the Rooftop Derby.'
      : 'Honours even on the roof.';
  overlayTitle.textContent = `Full time · ${lantern} - ${harbour}`;
  overlayText.innerHTML =
    `${headline}<br>Shots ${state.stats.shots[0]}-${state.stats.shots[1]} · ` +
    `Passes ${state.stats.passes[0]}-${state.stats.passes[1]} · ` +
    `Tackles ${state.stats.tackles[0]}-${state.stats.tackles[1]} · ` +
    `Saves ${state.stats.saves[0]}-${state.stats.saves[1]}`;
  startButton.textContent = 'Play the rematch';
  overlay.hidden = false;
  setCommentary(`Full time on the roof: Lanterns ${lantern}, Harbour ${harbour}.`);
  announce(`Full time. Lanterns ${lantern}, Harbour ${harbour}.`);
}

function update(dt) {
  state.excitement = clamp(state.excitement - dt * 0.16, 0.12, 1);
  state.netRipple = state.netRipple.map((value) => clamp(value - dt * 0.7, 0, 1));
  for (const piece of state.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.rotation += piece.spin * dt;
  }
  state.confetti = state.confetti.filter((piece) => piece.y < VIEW.height + 20);
  for (const player of state.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  }

  if (state.phase === 'goal') {
    if (state.frozenShot) return;
    state.goalTimer -= dt;
    updateBall(dt);
    if (state.goalTimer <= 0 && !state.frozenShot) {
      state.phase = 'play';
      resetPositions(state.score[0] > state.score[1] ? 1 : 0);
      setCommentary('Back to the centre spot. The derby rolls on.');
      whistleSound(false);
    }
    return;
  }
  if (state.phase !== 'play' || state.paused || state.frozenShot) return;

  state.clock += dt;
  if (state.ball.owner) state.stats.possession[state.ball.owner.team] += dt;
  updateActivePlayer();
  playerInput(dt);
  updateTeammates(dt);
  updateOpponents(dt);
  separatePlayers();
  updateBall(dt);
  if (state.clock >= state.matchSeconds && state.phase === 'play') finishMatch();
}

function draw() {
  drawStadium(ctx, state, elapsed);
  drawPitch(ctx, state);
  drawAimAndPower(ctx, state);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, state, elapsed);
  drawBall(ctx, state, elapsed);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawCommentary(ctx, state);
  drawBanner(ctx, state, elapsed);
  if (state.paused && state.phase === 'play') {
    ctx.fillStyle = 'rgba(10, 14, 30, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to resume · M for sound', VIEW.width / 2, VIEW.height / 2 + 42);
  }
}

function frame(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
  lastFrame = now;
  elapsed += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function stageShot(name) {
  startMatch();
  state.frozenShot = true;
  state.banner = null;
  overlay.hidden = true;
  if (name === 'play') {
    state.score = [2, 1];
    state.clock = state.matchSeconds * 0.70;
    state.stats.shots = [7, 5];
    state.stats.possession = [52, 31];
    const fen = state.players.find((p) => p.name === 'Fen');
    fen.x = pitchX(0.76);
    fen.y = pitchY(0.44);
    fen.facing = -0.25;
    const juno = state.players.find((p) => p.name === 'Juno');
    juno.x = pitchX(0.66);
    juno.y = pitchY(0.72);
    const gull = state.players.find((p) => p.name === 'Gull');
    gull.x = pitchX(0.84);
    gull.y = pitchY(0.52);
    const lio = state.players.find((p) => p.name === 'Lio');
    lio.x = pitchX(0.80);
    lio.y = pitchY(0.30);
    giveBall(fen);
    state.activePlayer = fen;
    mouse.x = PITCH.right;
    mouse.y = PITCH.goalTop + 34;
    state.aimAngle = Math.atan2(mouse.y - fen.y, mouse.x - fen.x);
    state.shotCharge = 0.62;
    setCommentary('Fen shapes to shoot — Juno is free at the far post if he slips it across.');
  } else if (name === 'goal') {
    state.score = [3, 1];
    state.clock = state.matchSeconds * 0.86;
    state.stats.shots = [9, 6];
    state.stats.possession = [61, 39];
    const fen = state.players.find((p) => p.name === 'Fen');
    fen.x = pitchX(0.82);
    fen.y = pitchY(0.42);
    fen.facing = 0;
    state.ball.owner = null;
    state.ball.shotBy = fen;
    state.ball.x = PITCH.right + 18;
    state.ball.y = PITCH.goalTop + 42;
    state.ball.z = 18;
    state.ball.trail = [
      { x: pitchX(0.84), y: pitchY(0.44), z: 8 },
      { x: pitchX(0.90), y: pitchY(0.42), z: 20 },
      { x: pitchX(0.96), y: pitchY(0.40), z: 24 },
    ];
    state.phase = 'goal';
    state.excitement = 1;
    state.netRipple[1] = 0.9;
    showBanner('GOAL!', 'Fen scores for the LANTERN — 3-1', 999);
    setCommentary('GOAL! Fen finds the top corner and the rooftop crowd erupts!');
    spawnConfetti(0);
    for (const piece of state.confetti) piece.y += Math.random() * 260;
  } else if (name === 'end') {
    state.score = [3, 2];
    state.clock = state.matchSeconds;
    state.stats.shots = [11, 9];
    state.stats.passes = [64, 51];
    state.stats.tackles = [12, 10];
    state.stats.saves = [4, 5];
    state.stats.possession = [58, 42];
    finishMatch();
    state.frozenShot = true;
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key === ' ' ? 'space' : key);
  if (key === 'm') {
    setMuted(!isMuted());
    setCommentary(isMuted() ? 'Sound off. The crowd hums in silence.' : 'Sound on — hear that rooftop crowd.');
    return;
  }
  if (key === 'p' && state.phase === 'play') {
    state.paused = !state.paused;
    return;
  }
  if (key === 'enter' && state.phase !== 'play') {
    startMatch();
    return;
  }
  if (state.phase !== 'play' || state.paused) return;
  const active = state.activePlayer;
  if (key === ' ' || key === 'space') {
    if (state.ball.owner?.team === 0) passBall(state.ball.owner, false);
    else if (active) attemptTackle(active);
  }
  if (key === 'j' && state.ball.owner?.team === 0) passBall(state.ball.owner, true);
  if (key === 'e' && active) attemptTackle(active);
  if (key === 'q' || key === 'tab') {
    event.preventDefault();
    const candidates = nearestPlayers(state, 0, 4);
    const index = candidates.indexOf(state.activePlayer);
    state.activePlayer = candidates[(index + 1) % candidates.length];
    state.switchLockUntil = elapsed + 1.4;
  }
  if (key === 'k' && state.ball.owner?.team === 0) {
    state.charging = true;
    state.shotCharge = 0.08;
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key === ' ' ? 'space' : key);
  if (key === 'k' && state.charging) {
    state.charging = false;
    if (state.ball.owner?.team === 0 && state.phase === 'play') {
      shootBall(state.ball.owner, Math.max(state.shotCharge, 0.25));
    }
    state.shotCharge = 0;
  }
});

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
});

canvas.addEventListener('mousedown', (event) => {
  mouse.down = true;
  if (state.phase === 'play' && !state.paused && state.ball.owner?.team === 0) {
    state.charging = true;
    state.shotCharge = 0.08;
  }
  void event;
});

window.addEventListener('mouseup', () => {
  if (mouse.down && state.charging && state.phase === 'play' && state.ball.owner?.team === 0) {
    shootBall(state.ball.owner, Math.max(state.shotCharge, 0.25));
  }
  mouse.down = false;
  state.charging = false;
  state.shotCharge = 0;
});

startButton.addEventListener('click', () => {
  uiSound();
  startMatch();
});

difficultyButton.addEventListener('click', () => {
  difficultyKey = difficultyKey === 'amateur' ? 'pro' : 'amateur';
  difficultyButton.textContent = `Difficulty: ${DIFFICULTY[difficultyKey].label}`;
  uiSound();
});

lengthButton.addEventListener('click', () => {
  matchMinutes = matchMinutes >= 3 ? 1 : matchMinutes + 1;
  lengthButton.textContent = `Match: ${matchMinutes} minute${matchMinutes > 1 ? 's' : ''} (90 on the clock)`;
  uiSound();
});

state.players = makePlayers();
resetPositions(0);
state.phase = 'title';
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) stageShot(shot);

window.__lanternLeague = { state, startMatch, stageShot };
requestAnimationFrame(frame);
