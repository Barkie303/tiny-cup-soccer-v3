// The match engine room: 5v5 simulation, role-based AI, weather
// effects on the ball, power-up pickups, goal replays and the
// penalty shootout that settles a level cup tie.

import { WeatherDeck, clampNumber, distanceBetween } from './dice-and-weather.js';
import { SQUAD_BOOK, ROLE_SLOTS } from './teams-and-career.js';

export const PITCH = { left: 74, right: 886, top: 96, bottom: 476 };
export const GOAL_MOUTH = { halfHeight: 47, depth: 16 };
export const MATCH_SECONDS = 90;

export const POWERUP_KINDS = [
  { key: 'turbo', label: 'Turbo Boots', color: '#ffd75e', glyph: 'T' },
  { key: 'power', label: 'Power Shot', color: '#ff8a5e', glyph: 'P' },
  { key: 'stamina', label: 'Stamina Surge', color: '#7dff9a', glyph: 'S' },
];

export function pitchCenterY() {
  return (PITCH.top + PITCH.bottom) / 2;
}

export function attackDirection(team) {
  return team === 0 ? 1 : -1;
}

export function goalLineX(team) {
  return team === 0 ? PITCH.right : PITCH.left;
}

export function ownGoalX(team) {
  return team === 0 ? PITCH.left : PITCH.right;
}

function buildSide(team, teamKey) {
  const book = SQUAD_BOOK[teamKey];
  const width = PITCH.right - PITCH.left;
  const height = PITCH.bottom - PITCH.top;
  return ROLE_SLOTS.map((slot, index) => {
    const x = team === 0 ? PITCH.left + slot.homeX * width : PITCH.right - slot.homeX * width;
    const y = PITCH.top + slot.homeY * height;
    return {
      id: team * 5 + index, team, role: slot.role, slotIndex: index,
      name: book.players[index], species: book.species, teamKey,
      x, y, vx: 0, vy: 0, homeX: slot.homeX, homeY: slot.homeY,
      stamina: 100, tackleCooldown: 0, decisionTimer: 0, facing: attackDirection(team),
    };
  });
}
export function createMatch(options) {
  const rng = options.rng;
  const players = [...buildSide(0, options.homeKey), ...buildSide(1, options.awayKey)];
  const match = {
    homeKey: options.homeKey, awayKey: options.awayKey,
    playerTeam: 0, tier: options.tier, stageLabel: options.stageLabel || 'Final',
    rng, players,
    ball: { x: 480, y: pitchCenterY(), vx: 0, vy: 0, owner: -1, lastTouch: 0, shotBy: -1, shotTeam: -1, receiver: -1, trail: [] },
    clockSec: 0, minute: 0, phase: 'play', phaseTimer: 0,
    score: [0, 0], controlledId: 3,
    stats: { possession: [0, 0], shots: [0, 0], saves: [0, 0], passes: [0, 0] },
    scorers: [], momentum: 0,
    weather: new WeatherDeck(rng),
    powerups: [], nextPowerupAt: 9,
    boosts: [{ turbo: 0, power: 0, stamina: 0 }, { turbo: 0, power: 0, stamina: 0 }],
    replayBuffer: [], replayData: [], replayIndex: 0,
    confetti: [], bannerText: '', bannerUntil: 0,
    lastGoal: null, shootout: null, winner: -1,
    elapsed: 0, kickoffTeam: 0, message: '',
  };
  resetKickoff(match, 0);
  return match;
}

export function playerById(match, id) {
  return match.players[id];
}

export function teamPlayers(match, team) {
  return match.players.filter((p) => p.team === team);
}
export function formationAnchor(match, player) {
  const width = PITCH.right - PITCH.left;
  const height = PITCH.bottom - PITCH.top;
  const ballShift = ((match.ball.x - PITCH.left) / width - 0.5) * 90 * attackDirection(player.team);
  let x = player.team === 0
    ? PITCH.left + player.homeX * width + ballShift
    : PITCH.right - player.homeX * width + ballShift;
  let y = PITCH.top + player.homeY * height;
  const ownBall = match.ball.owner >= 0 && match.players[match.ball.owner].team === player.team;
  if (player.role === 'FW' && ownBall) {
    x += attackDirection(player.team) * 70;
    y += (match.ball.y - y) * 0.25;
  }
  if (player.role === 'MF') y += (match.ball.y - y) * 0.18;
  return { x: clampNumber(x, PITCH.left + 16, PITCH.right - 16), y: clampNumber(y, PITCH.top + 14, PITCH.bottom - 14) };
}

export function resetKickoff(match, kickoffTeam) {
  match.kickoffTeam = kickoffTeam;
  for (const player of match.players) {
    const anchor = formationAnchor(match, player);
    player.x = anchor.x;
    player.y = anchor.y;
    player.vx = 0;
    player.vy = 0;
    player.tackleCooldown = 0;
  }
  const centerY = pitchCenterY();
  match.ball.x = 480;
  match.ball.y = centerY;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.shotBy = -1;
  match.ball.shotTeam = -1;
  match.ball.receiver = -1;
  match.ball.trail = [];
  const taker = teamPlayers(match, kickoffTeam).find((p) => p.role === 'MF');
  taker.x = 480 - attackDirection(kickoffTeam) * 10;
  taker.y = centerY;
  match.ball.owner = taker.id;
  match.ball.lastTouch = kickoffTeam;
  if (kickoffTeam === match.playerTeam) match.controlledId = taker.id;
  else switchControlled(match);
  match.replayBuffer = [];
}
export function switchControlled(match) {
  const mates = teamPlayers(match, match.playerTeam).filter((p) => p.role !== 'GK');
  let best = mates[0];
  let bestDist = Infinity;
  for (const mate of mates) {
    const d = distanceBetween(mate.x, mate.y, match.ball.x, match.ball.y);
    if (d < bestDist) { bestDist = d; best = mate; }
  }
  match.controlledId = best.id;
  return best;
}

function steerToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 3) { player.vx = 0; player.vy = 0; return; }
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  if (Math.abs(dx) > 2) player.facing = dx > 0 ? 1 : -1;
}

function speedFor(match, player, sprinting) {
  let speed = player.role === 'GK' ? 168 : 152;
  if (player.team !== match.playerTeam) speed *= match.tier.aiSpeed;
  if (match.boosts[player.team].turbo > 0) speed *= player.team === match.playerTeam ? 1.3 : 1.16;
  if (sprinting && player.stamina > 2) speed *= 1.38;
  return speed;
}

function nearestOpponent(match, player) {
  let best = null;
  let bestDist = Infinity;
  for (const other of match.players) {
    if (other.team === player.team) continue;
    const d = distanceBetween(player.x, player.y, other.x, other.y);
    if (d < bestDist) { bestDist = d; best = other; }
  }
  return { player: best, dist: bestDist };
}
function looseBallTo(match, fromPlayer, tx, ty, speed, receiverId) {
  const dx = tx - match.ball.x;
  const dy = ty - match.ball.y;
  const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  match.ball.vx = (dx / dist) * speed;
  match.ball.vy = (dy / dist) * speed;
  match.ball.owner = -1;
  match.ball.receiver = receiverId;
  match.ball.lastTouch = fromPlayer.team;
  match.ball.shotBy = -1;
  match.ball.shotTeam = -1;
}

export function playerPass(match, through, aimX, aimY, audio) {
  const owner = match.players[match.ball.owner];
  if (!owner || owner.team !== match.playerTeam) return false;
  const mates = teamPlayers(match, owner.team).filter((p) => p.id !== owner.id && p.role !== 'GK');
  const aimDx = aimX - owner.x;
  const aimDy = aimY - owner.y;
  const aimLen = Math.max(1, Math.sqrt(aimDx * aimDx + aimDy * aimDy));
  let best = mates[0];
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - owner.x;
    const dy = mate.y - owner.y;
    const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    const alignment = (dx / dist) * (aimDx / aimLen) + (dy / dist) * (aimDy / aimLen);
    const forwardBonus = (dx * attackDirection(owner.team)) / 400;
    const score = alignment * 2 + forwardBonus - dist / 900 + (through && mate.role === 'FW' ? 0.5 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  let tx = best.x + best.vx * 0.25;
  let ty = best.y + best.vy * 0.25;
  if (through) {
    tx += attackDirection(owner.team) * 95;
    ty += (pitchCenterY() - ty) * 0.15;
  }
  tx = clampNumber(tx, PITCH.left + 12, PITCH.right - 12);
  ty = clampNumber(ty, PITCH.top + 10, PITCH.bottom - 10);
  const dist = distanceBetween(owner.x, owner.y, tx, ty);
  looseBallTo(match, owner, tx, ty, through ? 330 : 270 + dist * 0.35, best.id);
  match.stats.passes[owner.team] += 1;
  match.controlledId = best.id;
  if (audio) audio.bootKick(0.3);
  return true;
}
export function unleashShot(match, shooter, power, aimY, audio) {
  const targetX = goalLineX(shooter.team) + attackDirection(shooter.team) * 24;
  const clampedY = clampNumber(aimY, pitchCenterY() - GOAL_MOUTH.halfHeight - 14, pitchCenterY() + GOAL_MOUTH.halfHeight + 14);
  const boost = match.boosts[shooter.team].power > 0 ? 1.35 : 1;
  const speed = (370 + power * 280) * boost;
  looseBallTo(match, shooter, targetX, clampedY, speed, -1);
  match.ball.shotBy = shooter.id;
  match.ball.shotTeam = shooter.team;
  match.stats.shots[shooter.team] += 1;
  match.momentum = clampNumber(match.momentum + (shooter.team === match.playerTeam ? 0.16 : -0.16), -1, 1);
  if (audio) audio.bootKick(0.5 + power * 0.5);
}

export function playerShoot(match, power, aimX, aimY, audio) {
  const owner = match.players[match.ball.owner];
  if (!owner || owner.team !== match.playerTeam) return false;
  const goalY = pitchCenterY();
  const aimFromMouse = clampNumber(aimY, goalY - 70, goalY + 70);
  const blendY = aimX === undefined ? goalY : aimFromMouse;
  unleashShot(match, owner, clampNumber(power, 0.15, 1), blendY, audio);
  return true;
}

function aiPass(match, owner, audio) {
  const mates = teamPlayers(match, owner.team).filter((p) => p.id !== owner.id);
  let best = mates[0];
  let bestScore = -Infinity;
  for (const mate of mates) {
    const open = nearestOpponent(match, mate).dist;
    const forward = (mate.x - owner.x) * attackDirection(owner.team);
    const score = open * 0.8 + forward * 0.45 + match.rng() * 30;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  const through = best.role === 'FW' && match.rng() < 0.4;
  let tx = best.x + best.vx * 0.3;
  let ty = best.y + best.vy * 0.3;
  if (through) tx += attackDirection(owner.team) * 85;
  looseBallTo(match, owner, clampNumber(tx, PITCH.left + 10, PITCH.right - 10), ty, through ? 320 : 265, best.id);
  match.stats.passes[owner.team] += 1;
  if (audio) audio.bootKick(0.25);
}
function keeperBrain(match, keeper, dt) {
  const ball = match.ball;
  const lineX = ownGoalX(keeper.team);
  const dir = attackDirection(keeper.team);
  const incoming = ball.shotTeam >= 0 && ball.shotTeam !== keeper.team;
  if (incoming) {
    const timeToLine = Math.abs(lineX - ball.x) / Math.max(60, Math.abs(ball.vx));
    const predictedY = clampNumber(ball.y + ball.vy * timeToLine, pitchCenterY() - GOAL_MOUTH.halfHeight, pitchCenterY() + GOAL_MOUTH.halfHeight);
    const react = keeper.team === match.playerTeam ? 1 : match.tier.keeperReact;
    steerToward(keeper, lineX + dir * 10, predictedY, 230 * react, dt);
    return;
  }
  const ballDist = Math.abs(ball.x - lineX);
  const out = ballDist < 190 ? 42 : 14;
  const angleY = pitchCenterY() + (ball.y - pitchCenterY()) * 0.55;
  steerToward(keeper, lineX + dir * out, clampNumber(angleY, pitchCenterY() - 60, pitchCenterY() + 60), 165, dt);
}

function pressIntensity(match, team) {
  let press = team === match.playerTeam ? 0.95 : match.tier.press;
  const trailing = match.score[team] < match.score[1 - team];
  if (trailing && match.minute > 58) press += 0.35;
  if (match.minute > 78) press += 0.15;
  return press;
}

function defenderBrain(match, player, dt) {
  const ball = match.ball;
  const carrier = ball.owner >= 0 ? match.players[ball.owner] : null;
  const press = pressIntensity(match, player.team);
  const mates = teamPlayers(match, player.team).filter((p) => p.role !== 'GK');
  const sorted = [...mates].sort((a, b) => distanceBetween(a.x, a.y, ball.x, ball.y) - distanceBetween(b.x, b.y, ball.x, ball.y));
  const isClosest = sorted[0].id === player.id;
  const secondClosest = sorted[1] && sorted[1].id === player.id;
  if (carrier && carrier.team !== player.team && (isClosest || (secondClosest && press > 1.05))) {
    steerToward(player, carrier.x, carrier.y, speedFor(match, player, press > 1.1), dt);
    return;
  }
  if (!carrier && isClosest) {
    steerToward(player, ball.x, ball.y, speedFor(match, player, false), dt);
    return;
  }
  const anchor = formationAnchor(match, player);
  if (player.role === 'DF') {
    const markTarget = teamPlayers(match, 1 - player.team).find((p) => p.role === 'FW');
    if (markTarget && ball.owner >= 0 && carrier && carrier.team !== player.team) {
      const mx = (markTarget.x + ownGoalX(player.team)) / 2;
      const my = (markTarget.y + pitchCenterY()) / 2;
      steerToward(player, mx, my, speedFor(match, player, false) * 0.92, dt);
      return;
    }
  }
  steerToward(player, anchor.x, anchor.y, speedFor(match, player, false) * 0.9, dt);
}
function carrierBrain(match, carrier, dt, audio) {
  const goalX = goalLineX(carrier.team);
  const distToGoal = Math.abs(goalX - carrier.x);
  const near = nearestOpponent(match, carrier);
  carrier.decisionTimer -= dt;
  if (carrier.decisionTimer <= 0) {
    carrier.decisionTimer = 0.22 + match.rng() * 0.15;
    const shootRange = carrier.team === match.playerTeam ? 215 : 235;
    if (distToGoal < shootRange && match.rng() < 0.72) {
      const corner = pitchCenterY() + (match.rng() < 0.5 ? -1 : 1) * (22 + match.rng() * 20);
      unleashShot(match, carrier, 0.55 + match.rng() * 0.4, corner, audio);
      return;
    }
    if (near.dist < 58 && match.rng() < 0.62) {
      aiPass(match, carrier, audio);
      return;
    }
    if (distToGoal > 320 && match.rng() < 0.3) {
      aiPass(match, carrier, audio);
      return;
    }
  }
  const weave = Math.sin(match.elapsed * 2.1 + carrier.id) * 26;
  let tx = goalX;
  let ty = pitchCenterY() + weave * 0.4;
  if (near.player && near.dist < 70) {
    ty = carrier.y + (carrier.y < near.player.y ? -46 : 46);
    tx = carrier.x + attackDirection(carrier.team) * 70;
  }
  steerToward(carrier, tx, clampNumber(ty, PITCH.top + 18, PITCH.bottom - 18), speedFor(match, carrier, distToGoal < 240), dt);
}

function supportBrain(match, player, dt) {
  const ball = match.ball;
  if (ball.owner === -1 && ball.receiver === player.id) {
    steerToward(player, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, speedFor(match, player, true), dt);
    return;
  }
  if (ball.owner === -1 && ball.shotTeam === -1) {
    const mates = teamPlayers(match, player.team).filter((p) => p.role !== 'GK');
    const sorted = [...mates].sort((a, b) => distanceBetween(a.x, a.y, ball.x, ball.y) - distanceBetween(b.x, b.y, ball.x, ball.y));
    if (sorted[0].id === player.id) {
      steerToward(player, ball.x, ball.y, speedFor(match, player, true), dt);
      return;
    }
  }
  const anchor = formationAnchor(match, player);
  steerToward(player, anchor.x, anchor.y, speedFor(match, player, false) * 0.92, dt);
}
function gainPossession(match, player) {
  match.ball.owner = player.id;
  match.ball.receiver = -1;
  match.ball.shotBy = -1;
  match.ball.shotTeam = -1;
  match.ball.lastTouch = player.team;
  match.ball.vx = 0;
  match.ball.vy = 0;
  if (player.team === match.playerTeam && player.role !== 'GK') match.controlledId = player.id;
  if (player.role === 'GK') {
    player.decisionTimer = 0.7;
  }
}

function tryTackles(match, dt, audio) {
  const ball = match.ball;
  if (ball.owner < 0) return;
  const carrier = match.players[ball.owner];
  for (const challenger of match.players) {
    if (challenger.team === carrier.team || challenger.role === 'GK') continue;
    challenger.tackleCooldown -= dt;
    const d = distanceBetween(challenger.x, challenger.y, carrier.x, carrier.y);
    if (d < 17 && challenger.tackleCooldown <= 0) {
      const press = pressIntensity(match, challenger.team);
      const chance = clampNumber(0.34 * press, 0.12, 0.55);
      challenger.tackleCooldown = 0.9;
      if (match.rng() < chance) {
        gainPossession(match, challenger);
        carrier.tackleCooldown = 0.6;
        if (audio) audio.bootKick(0.2);
        return;
      }
      carrier.x += attackDirection(carrier.team) * 4;
    }
  }
}

function keeperSaveCheck(match, audio) {
  const ball = match.ball;
  if (ball.shotTeam < 0) return;
  const keeper = teamPlayers(match, 1 - ball.shotTeam).find((p) => p.role === 'GK');
  const d = distanceBetween(keeper.x, keeper.y, ball.x, ball.y);
  const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (d < 21 && ballSpeed > 90) {
    match.stats.saves[keeper.team] += 1;
    match.momentum = clampNumber(match.momentum + (keeper.team === match.playerTeam ? 0.1 : -0.1), -1, 1);
    const deflectY = ball.y + (ball.y < pitchCenterY() ? -1 : 1) * 120;
    looseBallTo(match, keeper, keeper.x + attackDirection(keeper.team) * 170, clampNumber(deflectY, PITCH.top + 20, PITCH.bottom - 20), 250, -1);
    if (audio) audio.bootKick(0.4);
  }
}
function spawnConfetti(match, team) {
  const colors = team === 0 ? ['#ffb43a', '#ffd75e', '#ffffff'] : ['#59c7ff', '#b79bff', '#ffffff'];
  for (let i = 0; i < 90; i += 1) {
    match.confetti.push({
      x: 200 + match.rng() * 560, y: 60 + match.rng() * 60,
      vx: (match.rng() - 0.5) * 60, vy: 40 + match.rng() * 90,
      size: 3 + match.rng() * 5, color: colors[i % colors.length],
      spin: match.rng() * 6.28, ttl: 2.6 + match.rng(),
    });
  }
}

function registerGoal(match, scoringTeam, audio) {
  match.score[scoringTeam] += 1;
  const scorer = match.ball.shotBy >= 0 ? match.players[match.ball.shotBy] : match.players[match.ball.owner];
  const scorerName = scorer ? scorer.name : 'Unknown';
  const minute = Math.max(1, Math.floor(match.minute));
  match.scorers.push({ name: scorerName, teamKey: scorer ? scorer.teamKey : '', team: scoringTeam, minute });
  match.lastGoal = { team: scoringTeam, scorer: scorerName, minute, scorerId: scorer ? scorer.id : -1 };
  match.replayData = match.replayBuffer.slice();
  match.replayIndex = 0;
  match.phase = 'goal';
  match.phaseTimer = 1.8;
  spawnConfetti(match, scoringTeam);
  match.momentum = clampNumber(match.momentum + (scoringTeam === match.playerTeam ? 0.3 : -0.3), -1, 1);
  if (audio) { audio.goalRoar(); audio.whistle(false); }
}

function ballBoundsAndGoals(match, audio) {
  const ball = match.ball;
  if (ball.y < PITCH.top + 6) { ball.y = PITCH.top + 6; ball.vy = Math.abs(ball.vy) * 0.72; }
  if (ball.y > PITCH.bottom - 6) { ball.y = PITCH.bottom - 6; ball.vy = -Math.abs(ball.vy) * 0.72; }
  const inMouth = Math.abs(ball.y - pitchCenterY()) < GOAL_MOUTH.halfHeight;
  if (ball.x > PITCH.right + 4) {
    if (inMouth) { registerGoal(match, 0, audio); return; }
    if (audio) audio.postClang();
    restartFromDeadBall(match, 1, ball.lastTouch === 0 ? 'goalkick' : 'corner');
    return;
  }
  if (ball.x < PITCH.left - 4) {
    if (inMouth) { registerGoal(match, 1, audio); return; }
    if (audio) audio.postClang();
    restartFromDeadBall(match, 0, ball.lastTouch === 1 ? 'goalkick' : 'corner');
  }
}
function restartFromDeadBall(match, defendingTeam, kind) {
  const ball = match.ball;
  if (kind === 'goalkick') {
    const keeper = teamPlayers(match, defendingTeam).find((p) => p.role === 'GK');
    ball.x = keeper.x + attackDirection(defendingTeam) * 22;
    ball.y = keeper.y;
    gainPossession(match, keeper);
    match.bannerText = 'Goal kick';
  } else {
    const attackingTeam = 1 - defendingTeam;
    const cornerX = goalLineX(attackingTeam) - attackDirection(attackingTeam) * 18;
    const cornerY = ball.y < pitchCenterY() ? PITCH.top + 16 : PITCH.bottom - 16;
    ball.x = cornerX;
    ball.y = cornerY;
    const taker = teamPlayers(match, attackingTeam).find((p) => p.role === 'MF');
    taker.x = cornerX;
    taker.y = cornerY;
    gainPossession(match, taker);
    match.bannerText = 'Corner kick';
  }
  match.bannerUntil = match.elapsed + 1.6;
  ball.vx = 0;
  ball.vy = 0;
}

function stepBall(match, dt, audio) {
  const ball = match.ball;
  if (ball.owner >= 0) {
    const owner = match.players[ball.owner];
    const aheadX = owner.x + (owner.vx !== 0 ? Math.sign(owner.vx) : owner.facing) * 13;
    const aheadY = owner.y + (owner.vy !== 0 ? Math.sign(owner.vy) * 7 : 5);
    ball.x += (aheadX - ball.x) * Math.min(1, dt * 18);
    ball.y += (aheadY - ball.y) * Math.min(1, dt * 18);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
  } else {
    const friction = Math.pow(match.weather.ballFriction(), dt * 60);
    ball.vx *= friction;
    ball.vy *= friction;
    ball.vx += match.weather.windPush(match.elapsed) * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    keeperSaveCheck(match, audio);
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    for (const player of match.players) {
      const d = distanceBetween(player.x, player.y, ball.x, ball.y);
      const canTrap = ball.receiver === player.id || speed < 230 || player.role === 'GK';
      if (d < 15 && canTrap && ball.shotTeam !== player.team) {
        if (player.role === 'GK' && ball.shotTeam >= 0) continue;
        gainPossession(match, player);
        break;
      }
    }
    ballBoundsAndGoals(match, audio);
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 24) ball.trail.shift();
}
function stepPowerups(match, dt, audio) {
  if (match.elapsed >= match.nextPowerupAt && match.powerups.length < 2) {
    const kind = POWERUP_KINDS[Math.floor(match.rng() * POWERUP_KINDS.length)];
    match.powerups.push({
      kind: kind.key,
      x: PITCH.left + 90 + match.rng() * (PITCH.right - PITCH.left - 180),
      y: PITCH.top + 50 + match.rng() * (PITCH.bottom - PITCH.top - 100),
      ttl: 13,
    });
    match.nextPowerupAt = match.elapsed + 11 + match.rng() * 5;
  }
  match.powerups = match.powerups.filter((p) => (p.ttl -= dt) > 0);
  for (const item of [...match.powerups]) {
    for (const player of match.players) {
      if (distanceBetween(player.x, player.y, item.x, item.y) < 17) {
        const boost = match.boosts[player.team];
        if (item.kind === 'turbo') boost.turbo = 8;
        if (item.kind === 'power') boost.power = 10;
        if (item.kind === 'stamina') {
          boost.stamina = 8;
          for (const mate of teamPlayers(match, player.team)) mate.stamina = Math.min(100, mate.stamina + 45);
        }
        match.powerups.splice(match.powerups.indexOf(item), 1);
        if (player.team === match.playerTeam) {
          match.bannerText = `${POWERUP_KINDS.find((k) => k.key === item.kind).label} picked up`;
          match.bannerUntil = match.elapsed + 1.8;
          if (audio) audio.pickupChime();
        }
        break;
      }
    }
  }
  for (const boost of match.boosts) {
    boost.turbo = Math.max(0, boost.turbo - dt);
    boost.power = Math.max(0, boost.power - dt);
    boost.stamina = Math.max(0, boost.stamina - dt);
  }
}

function recordReplayFrame(match) {
  match.replayBuffer.push({
    players: match.players.map((p) => ({ x: p.x, y: p.y })),
    ball: { x: match.ball.x, y: match.ball.y },
  });
  if (match.replayBuffer.length > 260) match.replayBuffer.shift();
}

function stepConfetti(match, dt) {
  for (const piece of match.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.spin += dt * 4;
    piece.ttl -= dt;
  }
  match.confetti = match.confetti.filter((p) => p.ttl > 0 && p.y < 560);
}
function stepStamina(match, controlled, sprinting, dt) {
  for (const player of match.players) {
    const regen = match.boosts[player.team].stamina > 0 ? 20 : 9;
    if (player.id === controlled.id && sprinting && player.stamina > 0) {
      player.stamina = Math.max(0, player.stamina - 24 * dt);
    } else {
      player.stamina = Math.min(100, player.stamina + regen * dt);
    }
  }
}

function stepGoalAndReplay(match, dt, audio) {
  stepConfetti(match, dt);
  match.phaseTimer -= dt;
  if (match.phase === 'goal') {
    const scorer = match.lastGoal && match.lastGoal.scorerId >= 0 ? match.players[match.lastGoal.scorerId] : null;
    if (scorer) {
      for (const mate of teamPlayers(match, scorer.team)) {
        if (mate.id !== scorer.id) steerToward(mate, scorer.x + (mate.id % 3 - 1) * 20, scorer.y + (mate.slotIndex - 2) * 13, 120, dt);
      }
    }
    if (match.phaseTimer <= 0) {
      match.phase = 'replay';
      match.phaseTimer = 3.4;
      match.replayIndex = 0;
    }
    return;
  }
  if (match.phase === 'replay') {
    match.replayIndex += dt * 27;
    if (match.phaseTimer <= 0 || match.replayIndex >= match.replayData.length) {
      if (match.clockSec >= MATCH_SECONDS) { finishMatch(match, audio); return; }
      resetKickoff(match, match.lastGoal ? 1 - match.lastGoal.team : 0);
      match.phase = 'play';
      if (audio) audio.whistle(false);
    }
  }
}

export function finishMatch(match, audio) {
  if (match.score[0] === match.score[1]) {
    startShootout(match);
    match.phase = 'shootout';
    if (audio) audio.whistle(true);
    return;
  }
  match.winner = match.score[0] > match.score[1] ? 0 : 1;
  match.phase = 'fulltime';
  if (audio) audio.whistle(true);
}
export function stepMatch(match, dt, moveInput, audio) {
  match.elapsed += dt;
  if (match.phase === 'goal' || match.phase === 'replay') {
    stepGoalAndReplay(match, dt, audio);
    return;
  }
  if (match.phase === 'shootout') {
    stepShootout(match, dt);
    stepConfetti(match, dt);
    return;
  }
  if (match.phase !== 'play') return;

  match.clockSec += dt;
  match.minute = match.clockSec;
  if (match.weather.updateForMinute(match.minute, match.elapsed)) {
    match.bannerText = match.weather.bannerText;
    match.bannerUntil = match.elapsed + 3.2;
  }
  match.weather.stepDrops(dt, PITCH);

  const controlled = match.players[match.controlledId];
  const sprinting = moveInput.sprint && controlled.stamina > 2;
  stepStamina(match, controlled, sprinting, dt);

  const moveLen = Math.sqrt(moveInput.x * moveInput.x + moveInput.y * moveInput.y);
  if (moveLen > 0.05) {
    const speed = speedFor(match, controlled, sprinting);
    steerToward(controlled, controlled.x + (moveInput.x / moveLen) * 40, controlled.y + (moveInput.y / moveLen) * 40, speed, dt);
  } else {
    controlled.vx = 0;
    controlled.vy = 0;
  }

  for (const player of match.players) {
    if (player.id === match.controlledId) continue;
    if (player.role === 'GK') {
      if (match.ball.owner === player.id) {
        player.decisionTimer -= dt;
        if (player.decisionTimer <= 0) aiPass(match, player, audio);
      } else keeperBrain(match, player, dt);
      continue;
    }
    if (match.ball.owner === player.id) { carrierBrain(match, player, dt, audio); continue; }
    const carrierTeam = match.ball.owner >= 0 ? match.players[match.ball.owner].team : -1;
    if (carrierTeam >= 0 && carrierTeam !== player.team) defenderBrain(match, player, dt);
    else supportBrain(match, player, dt);
  }

  tryTackles(match, dt, audio);
  stepBall(match, dt, audio);
  if (match.phase !== 'play') return;
  stepPowerups(match, dt, audio);

  const ownerTeam = match.ball.owner >= 0 ? match.players[match.ball.owner].team : match.ball.lastTouch;
  match.stats.possession[ownerTeam] += dt;
  match.momentum = clampNumber(match.momentum + (ownerTeam === match.playerTeam ? dt * 0.02 : -dt * 0.02), -1, 1);
  recordReplayFrame(match);

  if (match.clockSec >= MATCH_SECONDS) finishMatch(match, audio);
}
export function startShootout(match) {
  match.shootout = {
    kicks: [[], []],
    turnTeam: 0,
    round: 1,
    state: 'aim',
    aimPos: -0.6,
    aimDir: 1,
    resultTimer: 0,
    lastText: 'Best of five, then sudden death',
    lastZone: -1,
    keeperZone: -1,
    decided: -1,
  };
}

export function shootoutScore(match, team) {
  return match.shootout.kicks[team].filter((k) => k === 'goal').length;
}

function shootoutShooterName(match, team) {
  const order = [4, 3, 2, 1, 0];
  const index = order[match.shootout.kicks[team].length % order.length];
  return teamPlayers(match, team)[index].name;
}

export function currentShooterName(match) {
  return shootoutShooterName(match, match.shootout.turnTeam);
}

function checkShootoutDecided(match) {
  const so = match.shootout;
  const taken0 = so.kicks[0].length;
  const taken1 = so.kicks[1].length;
  const score0 = shootoutScore(match, 0);
  const score1 = shootoutScore(match, 1);
  if (taken0 <= 5 && taken1 <= 5) {
    const remain0 = 5 - taken0;
    const remain1 = 5 - taken1;
    if (score0 > score1 + remain1) return 0;
    if (score1 > score0 + remain0) return 1;
    if (taken0 === 5 && taken1 === 5 && score0 !== score1) return score0 > score1 ? 0 : 1;
    return -1;
  }
  if (taken0 === taken1 && score0 !== score1) return score0 > score1 ? 0 : 1;
  return -1;
}
function settleKick(match, shootingTeam, outcome, audio) {
  const so = match.shootout;
  so.kicks[shootingTeam].push(outcome);
  const shooter = shootoutShooterName(match, shootingTeam);
  if (outcome === 'goal') {
    so.lastText = `${shooter} scores`;
    match.scorers.push({ name: shooter, teamKey: shootingTeam === 0 ? match.homeKey : match.awayKey, team: shootingTeam, minute: 90 });
    if (audio) audio.goalRoar();
  } else if (outcome === 'save') {
    so.lastText = `${shooter} is denied by the keeper`;
    if (audio) audio.bootKick(0.5);
  } else {
    so.lastText = `${shooter} drags it wide`;
    if (audio) audio.postClang();
  }
  so.decided = checkShootoutDecided(match);
  so.state = 'result';
  so.resultTimer = 1.6;
  if (so.decided >= 0) {
    match.winner = so.decided;
    spawnConfetti(match, so.decided);
  }
}

export function shootoutKickByPlayer(match, audio) {
  const so = match.shootout;
  if (!so || so.state !== 'aim' || so.turnTeam !== match.playerTeam) return false;
  const zone = so.aimPos < -0.34 ? 0 : so.aimPos > 0.34 ? 2 : 1;
  const keeperGuess = Math.floor(match.rng() * 3);
  so.lastZone = zone;
  so.keeperZone = keeperGuess;
  let outcome = zone === keeperGuess ? 'save' : 'goal';
  if (Math.abs(so.aimPos) > 0.94 && match.rng() < 0.55) outcome = 'miss';
  settleKick(match, match.playerTeam, outcome, audio);
  return true;
}

export function shootoutKickByOpponent(match, diveZone, audio) {
  const so = match.shootout;
  if (!so || so.state !== 'dive' || so.turnTeam === match.playerTeam) return false;
  const opponentTeam = 1 - match.playerTeam;
  const aimZone = Math.floor(match.rng() * 3);
  so.lastZone = aimZone;
  so.keeperZone = diveZone;
  let outcome = aimZone === diveZone ? 'save' : 'goal';
  if (match.rng() < 0.12) outcome = 'miss';
  settleKick(match, opponentTeam, outcome, audio);
  return true;
}
function stepShootout(match, dt) {
  const so = match.shootout;
  if (!so) return;
  if (so.state === 'aim') {
    so.aimPos += so.aimDir * dt * 1.7;
    if (so.aimPos > 1) { so.aimPos = 1; so.aimDir = -1; }
    if (so.aimPos < -1) { so.aimPos = -1; so.aimDir = 1; }
    return;
  }
  if (so.state === 'result') {
    so.resultTimer -= dt;
    if (so.resultTimer <= 0) {
      if (so.decided >= 0) {
        match.phase = 'fulltime';
        return;
      }
      so.turnTeam = 1 - so.turnTeam;
      so.round = Math.max(so.kicks[0].length, so.kicks[1].length) + 1;
      so.state = so.turnTeam === match.playerTeam ? 'aim' : 'dive';
      so.aimPos = -0.6;
      so.aimDir = 1;
      so.lastZone = -1;
      so.keeperZone = -1;
    }
  }
}

export function possessionPercent(match, team) {
  const total = match.stats.possession[0] + match.stats.possession[1];
  if (total <= 0) return 50;
  return Math.round((match.stats.possession[team] / total) * 100);
}

export function activeBoostLabel(match, team) {
  const boost = match.boosts[team];
  if (boost.turbo > 0) return `Turbo Boots ${Math.ceil(boost.turbo)}s`;
  if (boost.power > 0) return `Power Shot ${Math.ceil(boost.power)}s`;
  if (boost.stamina > 0) return `Stamina Surge ${Math.ceil(boost.stamina)}s`;
  return '';
}
