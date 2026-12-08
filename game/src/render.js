// Painting the rooftop stadium: dusk sky, lantern strings, crowd, pitch,
// goals with nets, animated players, a ball that rises, and the scoreboard.

import { PITCH, TEAMS, VIEW, clamp, pitchX, pitchY } from './config.js';

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function drawStadium(ctx, state, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1b2340');
  sky.addColorStop(0.45, '#3a2f5c');
  sky.addColorStop(0.72, '#7a4a63');
  sky.addColorStop(1, '#2c2138');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Rooftop silhouettes and lit windows behind the far stand.
  ctx.fillStyle = '#171c30';
  const roofs = [[0, 88, 180], [150, 70, 150], [980, 76, 170], [1120, 92, 160]];
  for (const [x, y, w] of roofs) ctx.fillRect(x, y, w, 70);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.75)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 173) % VIEW.width;
    const y = 78 + ((i * 37) % 44);
    if ((i * 7) % 3) ctx.fillRect(x, y, 5, 7);
  }

  drawCrowdBand(ctx, 0, 104, VIEW.width, 26, time, state.excitement);
  drawCrowdBand(ctx, 0, 652, VIEW.width, 52, time + 9, state.excitement);
  drawLanternStrings(ctx, time);
  drawFloodlight(ctx, 58, 104);
  drawFloodlight(ctx, VIEW.width - 58, 104);
}

function drawCrowdBand(ctx, x, y, width, height, time, excitement) {
  ctx.fillStyle = '#232946';
  ctx.fillRect(x, y, width, height);
  const colours = ['#ffd166', '#0fb5a8', '#ff6b5e', '#f4f1de', '#8ecae6', '#e07a5f'];
  const rows = Math.max(1, Math.floor(height / 13));
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < width / 15; i++) {
      const seed = i * 31 + row * 101;
      const bounce = Math.sin(time * (3 + excitement * 7) + seed) * (1 + excitement * 4);
      ctx.fillStyle = colours[seed % colours.length];
      ctx.beginPath();
      ctx.arc(x + 8 + i * 15 + (row % 2) * 6, y + 8 + row * 13 + bounce, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLanternStrings(ctx, time) {
  for (const [y, sag] of [[96, 22], [676, 16]]) {
    ctx.strokeStyle = 'rgba(20, 16, 34, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.quadraticCurveTo(VIEW.width / 2, y + sag * 2, VIEW.width + 10, y);
    ctx.stroke();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = -10 + t * (VIEW.width + 20);
      const ly = y + Math.sin(t * Math.PI) * sag * 1.55;
      const glow = 0.65 + Math.sin(time * 2.4 + i * 1.7) * 0.2;
      ctx.fillStyle = i % 3 === 0 ? `rgba(255, 107, 94, ${glow})` : `rgba(255, 209, 102, ${glow})`;
      ctx.beginPath();
      ctx.ellipse(x, ly + 7, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFloodlight(ctx, x, y) {
  const beam = ctx.createRadialGradient(x, y, 4, x, y, 330);
  beam.addColorStop(0, 'rgba(255, 244, 200, 0.34)');
  beam.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(x - 330, y - 40, 660, 560);
  ctx.fillStyle = '#101426';
  ctx.fillRect(x - 3, y, 6, 54);
  ctx.fillStyle = '#fff6d8';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.beginPath();
      ctx.arc(x - 14 + col * 14, y - 8 + row * 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawPitch(ctx, state) {
  const { left, right, top, bottom } = PITCH;
  // Mown stripes running across the rooftop.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e9e5b' : '#35b267';
    ctx.fillRect(left + (i * (right - left)) / stripes, top, (right - left) / stripes + 1, bottom - top);
  }
  const shade = ctx.createLinearGradient(0, top, 0, bottom);
  shade.addColorStop(0, 'rgba(10, 30, 60, 0.20)');
  shade.addColorStop(0.5, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(10, 30, 60, 0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(left, top, right - left, bottom - top);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  line(ctx, pitchX(0.5), top, pitchX(0.5), bottom);
  ctx.beginPath();
  ctx.arc(pitchX(0.5), pitchY(0.5), 74, 0, Math.PI * 2);
  ctx.stroke();
  spot(ctx, pitchX(0.5), pitchY(0.5));

  drawBox(ctx, left, 1);
  drawBox(ctx, right, -1);
  drawCornerArcs(ctx);
  drawGoal(ctx, left, -1, state.netRipple[0]);
  drawGoal(ctx, right, 1, state.netRipple[1]);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function spot(ctx, x, y) {
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBox(ctx, goalX, inward) {
  const midY = pitchY(0.5);
  ctx.strokeRect(
    inward > 0 ? goalX : goalX - 150,
    midY - 132,
    150,
    264,
  );
  ctx.strokeRect(
    inward > 0 ? goalX : goalX - 62,
    midY - 66,
    62,
    132,
  );
  spot(ctx, goalX + inward * 104, midY);
  ctx.beginPath();
  ctx.arc(goalX + inward * 150, midY, 52, inward > 0 ? -0.95 : Math.PI - 0.95, inward > 0 ? 0.95 : Math.PI + 0.95);
  ctx.stroke();
}

function drawCornerArcs(ctx) {
  const corners = [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ];
  for (const [x, y, start] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 16, start, start + Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - 2, y - 14, 4, 14);
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 14);
    ctx.lineTo(x + 15, y - 10);
    ctx.lineTo(x + 2, y - 5);
    ctx.fill();
  }
}

function drawGoal(ctx, goalX, outward, ripple) {
  const { goalTop, goalBottom, goalDepth } = PITCH;
  const backX = goalX + outward * goalDepth;
  ctx.fillStyle = 'rgba(240, 248, 255, 0.20)';
  ctx.fillRect(Math.min(goalX, backX), goalTop, goalDepth, goalBottom - goalTop);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 7; i++) {
    const y = goalTop + ((goalBottom - goalTop) * i) / 7;
    const bulge = Math.sin(ripple * Math.PI) * outward * 7 * Math.sin((i / 7) * Math.PI);
    line(ctx, goalX, y, backX + bulge, y);
  }
  for (let i = 0; i <= 3; i++) {
    const x = goalX + (outward * goalDepth * i) / 3;
    line(ctx, x, goalTop, x, goalBottom);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  line(ctx, goalX, goalTop, goalX, goalBottom);
  line(ctx, goalX, goalTop, backX, goalTop);
  line(ctx, goalX, goalBottom, backX, goalBottom);
  ctx.fillStyle = '#ffd166';
  spot(ctx, goalX, goalTop);
  spot(ctx, goalX, goalBottom);
}

export function drawPlayer(ctx, player, state, time) {
  const kit = TEAMS[player.team];
  const runCycle = player.speed > 8 ? Math.sin(time * 13 + player.phase) : 0;
  const bob = Math.abs(runCycle) * 2.2;

  ctx.fillStyle = 'rgba(8, 30, 24, 0.35)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 17, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player === state.activePlayer && state.phase === 'play') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 16, 21, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x - 7, player.y - 43 + Math.sin(time * 6) * 2);
    ctx.lineTo(player.x + 7, player.y - 43 + Math.sin(time * 6) * 2);
    ctx.lineTo(player.x, player.y - 33 + Math.sin(time * 6) * 2);
    ctx.closePath();
    ctx.fill();
  }

  // Legs first, swinging with the run, then shorts, shirt and head.
  ctx.strokeStyle = kit.skin[player.skinIndex];
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  line(ctx, player.x - 5, player.y + 6 - bob, player.x - 7 + runCycle * 8, player.y + 17);
  line(ctx, player.x + 5, player.y + 6 - bob, player.x + 7 - runCycle * 8, player.y + 17);
  ctx.fillStyle = kit.shorts;
  roundedRect(ctx, player.x - 10, player.y - 1 - bob, 20, 11, 4);
  ctx.fill();

  const body = ctx.createLinearGradient(player.x - 13, player.y, player.x + 13, player.y);
  body.addColorStop(0, kit.shirtDark);
  body.addColorStop(0.5, kit.shirt);
  body.addColorStop(1, kit.shirtDark);
  ctx.fillStyle = body;
  roundedRect(ctx, player.x - 13, player.y - 24 - bob, 26, 25, 9);
  ctx.fill();
  ctx.fillStyle = kit.trim;
  ctx.fillRect(player.x - 13, player.y - 13 - bob, 26, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), player.x, player.y - 15 - bob);

  ctx.strokeStyle = kit.skin[player.skinIndex];
  ctx.lineWidth = 5;
  const armSwing = player.role === 'keeper' ? 12 : runCycle * 6;
  line(ctx, player.x - 12, player.y - 19 - bob, player.x - 18, player.y - 7 - bob + armSwing * 0.4);
  line(ctx, player.x + 12, player.y - 19 - bob, player.x + 18, player.y - 7 - bob - armSwing * 0.4);
  if (player.role === 'keeper') {
    ctx.fillStyle = '#ffd166';
    spot(ctx, player.x - 18, player.y - 7 - bob + armSwing * 0.4);
    spot(ctx, player.x + 18, player.y - 7 - bob - armSwing * 0.4);
  }

  ctx.fillStyle = kit.skin[player.skinIndex];
  ctx.beginPath();
  ctx.arc(player.x, player.y - 31 - bob, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 34 - bob, 8.5, Math.PI, Math.PI * 2);
  ctx.fill();

  if (player === state.activePlayer && state.phase === 'play') {
    ctx.fillStyle = 'rgba(10, 20, 34, 0.65)';
    roundedRect(ctx, player.x - 20, player.y + 22, 40, 6, 3);
    ctx.fill();
    ctx.fillStyle = player.stamina > 0.3 ? '#7bf1a8' : '#ff8fa3';
    roundedRect(ctx, player.x - 19, player.y + 23, 38 * clamp(player.stamina, 0, 1), 4, 2);
    ctx.fill();
  }
}

export function drawBall(ctx, state, time) {
  const ball = state.ball;
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.16})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z, 5 + point.z * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(8, 30, 24, 0.38)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 9 - clamp(ball.z * 0.05, 0, 4), 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const radius = 9 + ball.z * 0.075;
  const y = ball.y - ball.z;
  const shell = ctx.createRadialGradient(ball.x - 3, y - 4, 1, ball.x, y, radius + 2);
  shell.addColorStop(0, '#ffffff');
  shell.addColorStop(1, '#c9d4e3');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.arc(ball.x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33415c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#232946';
  for (let i = 0; i < 5; i++) {
    const angle = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.58, y + Math.sin(angle) * radius * 0.58, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, y, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

export function drawAimAndPower(ctx, state) {
  if (state.phase !== 'play' || state.ball.owner?.team !== 0) return;
  const owner = state.ball.owner;
  const angle = state.aimAngle;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 7]);
  line(ctx, owner.x + Math.cos(angle) * 24, owner.y + Math.sin(angle) * 24,
    owner.x + Math.cos(angle) * 76, owner.y + Math.sin(angle) * 76);
  ctx.setLineDash([]);
  if (state.shotCharge > 0) {
    ctx.fillStyle = 'rgba(10, 20, 34, 0.7)';
    roundedRect(ctx, owner.x - 34, owner.y - 58, 68, 10, 5);
    ctx.fill();
    const gradient = ctx.createLinearGradient(owner.x - 34, 0, owner.x + 34, 0);
    gradient.addColorStop(0, '#7bf1a8');
    gradient.addColorStop(0.65, '#ffd166');
    gradient.addColorStop(1, '#ff6b5e');
    ctx.fillStyle = gradient;
    roundedRect(ctx, owner.x - 32, owner.y - 56, 64 * clamp(state.shotCharge, 0, 1), 6, 3);
    ctx.fill();
  }
}

export function formatClock(state) {
  const scaled = (state.clock / state.matchSeconds) * 90 * 60;
  const minutes = Math.floor(scaled / 60);
  const seconds = Math.floor(scaled % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, state) {
  ctx.fillStyle = 'rgba(13, 18, 38, 0.94)';
  roundedRect(ctx, 318, 14, 644, 66, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(TEAMS[0].name, 452, 44);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].name, 828, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]} - ${state.score[1]}`, 640, 52);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 21px ui-monospace, monospace';
  ctx.fillText(formatClock(state), 640, 74);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`shots ${state.stats.shots[0]} · possession ${possessionText(state)}`, 452, 68);
  ctx.fillText(`shots ${state.stats.shots[1]} · ${state.difficultyLabel}`, 828, 68);
}

function possessionText(state) {
  const total = state.stats.possession[0] + state.stats.possession[1];
  if (!total) return '50%';
  return `${Math.round((state.stats.possession[0] / total) * 100)}%`;
}

export function drawCommentary(ctx, state) {
  ctx.fillStyle = 'rgba(13, 18, 38, 0.88)';
  roundedRect(ctx, 292, 676, 696, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#f4f1de';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.commentary, 640, 698);
}

export function drawBanner(ctx, state, time) {
  if (!state.banner || state.bannerUntil < time) return;
  const alpha = clamp((state.bannerUntil - time) / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(13, 18, 38, 0.78)';
  roundedRect(ctx, 390, 278, 500, 118, 22);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.title, 640, 338);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(state.banner.subtitle, 640, 372);
  ctx.restore();
}

export function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rotation);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}
