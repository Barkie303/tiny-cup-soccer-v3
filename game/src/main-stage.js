// Main stage: boots the canvas, routes keyboard and mouse input,
// moves between cover, bracket, match and end screens, and stages
// the deterministic screenshot scenes behind ?shot= parameters.

import { mulberryLane, seededFromQuery, shotNameFromQuery, clampNumber } from './dice-and-weather.js';
import { SQUAD_BOOK, DIFFICULTY_TIERS, makeCareer, quickFinalCareer, currentFixture, recordFixtureResult } from './teams-and-career.js';
import { createMatch, stepMatch, playerPass, playerShoot, switchControlled, startShootout, shootoutKickByPlayer, shootoutKickByOpponent, shootoutScore, PITCH } from './engine-room.js';
import { WhistleBox } from './whistle-audio.js';
import { drawCover, drawMatchFrame, drawShootoutFrame, drawBracketScreen, drawChampionScreen, drawEliminatedScreen } from './canvas-painter.js';

const canvas = document.getElementById('floodlit-pitch');
const ctx = canvas.getContext('2d');
const seed = seededFromQuery();
const shotMode = shotNameFromQuery();
const audio = new WhistleBox();

let screen = 'cover';
let playerKey = 'marmot';
let tierIndex = 1;
let career = makeCareer(playerKey, tierIndex, mulberryLane(seed));
let match = null;
let paused = false;
let charge = 0;
let charging = false;
let animTime = 0;
let lastStamp = 0;
const heldKeys = new Set();
const mouse = { x: 700, y: 286, down: false };

function refreshCareerPreview() {
  career = makeCareer(playerKey, tierIndex, mulberryLane(seed + tierIndex * 31 + (playerKey === 'penguin' ? 7 : 0)));
}

function beginCareer(quickFinal) {
  const rng = mulberryLane(seed + 101);
  career = quickFinal ? quickFinalCareer(playerKey, tierIndex, rng) : makeCareer(playerKey, tierIndex, rng);
  if (quickFinal) startMatch();
  else screen = 'bracket';
}
function startMatch() {
  const fixture = currentFixture(career);
  const matchRng = mulberryLane(seed + 500 + career.stageIndex * 97);
  match = createMatch({
    homeKey: fixture.home,
    awayKey: fixture.away,
    tier: DIFFICULTY_TIERS[career.tierIndex],
    stageLabel: fixture.stage,
    rng: matchRng,
  });
  paused = false;
  charge = 0;
  charging = false;
  screen = 'match';
  audio.whistle(false);
}

function settleFulltime() {
  if (!match || match.phase !== 'fulltime') return;
  const pensText = match.shootout ? `pens ${shootoutScore(match, 0)}-${shootoutScore(match, 1)}` : '';
  const scorerRows = match.scorers.map((s) => ({ name: s.name, teamKey: s.teamKey, minute: s.minute }));
  const outcome = recordFixtureResult(career, match.score[0], match.score[1], pensText, scorerRows, match.winner);
  if (outcome === 'champion') screen = 'champion';
  else if (outcome === 'eliminated') screen = 'eliminated';
  else screen = 'bracket';
}

function backToCover() {
  match = null;
  paused = false;
  refreshCareerPreview();
  screen = 'cover';
}

function moveInputFromKeys() {
  let x = 0;
  let y = 0;
  if (heldKeys.has('a') || heldKeys.has('arrowleft')) x -= 1;
  if (heldKeys.has('d') || heldKeys.has('arrowright')) x += 1;
  if (heldKeys.has('w') || heldKeys.has('arrowup')) y -= 1;
  if (heldKeys.has('s') || heldKeys.has('arrowdown')) y += 1;
  return { x, y, sprint: heldKeys.has('shift') };
}
function releaseShot() {
  if (!charging) return;
  charging = false;
  if (match && screen === 'match' && !paused) {
    playerShoot(match, Math.max(0.18, charge), PITCH.right, mouse.y, audio);
  }
  charge = 0;
}

function coverKey(key) {
  if (key === 't') {
    playerKey = playerKey === 'marmot' ? 'penguin' : 'marmot';
    refreshCareerPreview();
  }
  if (key === '1') { tierIndex = 0; refreshCareerPreview(); }
  if (key === '2') { tierIndex = 1; refreshCareerPreview(); }
  if (key === '3') { tierIndex = 2; refreshCareerPreview(); }
  if (key === 'enter') beginCareer(false);
  if (key === 'f') beginCareer(true);
}

function matchKey(key) {
  if (!match) return;
  if (key === 'p' || key === 'escape') { paused = !paused; return; }
  if (paused) return;
  if (match.phase === 'fulltime') {
    if (key === 'enter') settleFulltime();
    return;
  }
  if (key === 'r') { startMatch(); return; }
  if (match.phase === 'shootout') {
    if ((key === ' ' || key === 'enter') && match.shootout.state === 'aim') shootoutKickByPlayer(match, audio);
    if (match.shootout.state === 'dive') {
      if (key === 'a' || key === 'arrowleft') shootoutKickByOpponent(match, 0, audio);
      if (key === 's' || key === 'arrowdown') shootoutKickByOpponent(match, 1, audio);
      if (key === 'd' || key === 'arrowright') shootoutKickByOpponent(match, 2, audio);
    }
    return;
  }
  if (key === 'q' || key === 'tab') switchControlled(match);
  if (key === 'j' || key === ' ') playerPass(match, false, mouse.x, mouse.y, audio);
  if (key === 'k') playerPass(match, true, mouse.x, mouse.y, audio);
  if (key === 'x' && match.ball.owner === match.controlledId) { charging = true; charge = 0; }
}
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'tab'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  heldKeys.add(key);
  audio.wake();
  if (screen === 'cover') coverKey(key);
  else if (screen === 'bracket') { if (key === 'enter') startMatch(); }
  else if (screen === 'match') matchKey(key);
  else if (screen === 'champion' || screen === 'eliminated') { if (key === 'enter') backToCover(); }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  heldKeys.delete(key);
  if (key === 'x') releaseShot();
});

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(event);
  mouse.x = point.x;
  mouse.y = point.y;
});

canvas.addEventListener('mousedown', (event) => {
  audio.wake();
  const point = canvasPoint(event);
  mouse.x = point.x;
  mouse.y = point.y;
  mouse.down = true;
  if (screen === 'cover') { coverClick(point); return; }
  if (screen === 'bracket') { startMatch(); return; }
  if (screen === 'champion' || screen === 'eliminated') { backToCover(); return; }
  if (screen === 'match' && match && !paused) {
    if (match.phase === 'fulltime') { settleFulltime(); return; }
    if (match.phase === 'shootout') {
      if (match.shootout.state === 'aim') shootoutKickByPlayer(match, audio);
      return;
    }
    if (match.ball.owner === match.controlledId) { charging = true; charge = 0; }
  }
});

canvas.addEventListener('mouseup', () => {
  mouse.down = false;
  releaseShot();
});
function insideRect(point, x, y, w, h) {
  return point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;
}

function coverClick(point) {
  if (insideRect(point, 516, 446, 126, 26)) { playerKey = 'marmot'; refreshCareerPreview(); return; }
  if (insideRect(point, 652, 446, 126, 26)) { playerKey = 'penguin'; refreshCareerPreview(); return; }
  for (let i = 0; i < 3; i += 1) {
    if (insideRect(point, 516 + i * 108, 500, 98, 26)) { tierIndex = i; refreshCareerPreview(); return; }
  }
  if (insideRect(point, 796, 424, 140, 30)) { beginCareer(false); return; }
  if (insideRect(point, 796, 448, 140, 30)) { beginCareer(true); return; }
  beginCareer(false);
}

function renderFrame() {
  const view = { animTime, charge, paused, aimX: PITCH.right, aimY: mouse.y, career };
  if (screen === 'cover') {
    drawCover(ctx, { career, playerKey, tierIndex, animTime });
  } else if (screen === 'bracket') {
    drawBracketScreen(ctx, career, animTime);
  } else if (screen === 'match' && match) {
    if (match.phase === 'shootout') drawShootoutFrame(ctx, match, view);
    else drawMatchFrame(ctx, match, view);
  } else if (screen === 'champion' && match) {
    drawChampionScreen(ctx, career, match, animTime);
  } else if (screen === 'eliminated' && match) {
    drawEliminatedScreen(ctx, career, match, animTime);
  }
}

function frameLoop(stamp) {
  const dt = Math.min(0.033, Math.max(0.001, (stamp - lastStamp) / 1000 || 0.016));
  lastStamp = stamp;
  if (!shotMode) {
    animTime += dt;
    if (screen === 'match' && match && !paused) {
      if (charging) charge = clampNumber(charge + dt * 1.35, 0, 1);
      stepMatch(match, dt, moveInputFromKeys(), audio);
    }
  }
  renderFrame();
  window.requestAnimationFrame(frameLoop);
}
function placePlayer(matchRef, id, x, y) {
  matchRef.players[id].x = x;
  matchRef.players[id].y = y;
}

function stagePlayScene() {
  career = makeCareer('marmot', 1, mulberryLane(seed + 40));
  career.fixtures[0].homeGoals = 2;
  career.fixtures[0].awayGoals = 0;
  career.fixtures[1].homeGoals = 1;
  career.fixtures[1].awayGoals = 0;
  career.stageIndex = 2;
  match = createMatch({ homeKey: 'marmot', awayKey: 'penguin', tier: DIFFICULTY_TIERS[1], stageLabel: 'Final', rng: mulberryLane(seed + 900) });
  match.elapsed = 44;
  match.clockSec = 44;
  match.minute = 44;
  match.weather.updateForMinute(44, 44);
  match.score = [2, 1];
  match.scorers = [
    { name: 'Moss', teamKey: 'marmot', team: 0, minute: 12 },
    { name: 'Nixie', teamKey: 'penguin', team: 1, minute: 27 },
    { name: 'Wicket', teamKey: 'marmot', team: 0, minute: 39 },
  ];
  match.stats = { possession: [26, 18], shots: [7, 5], saves: [2, 3], passes: [31, 26] };
  match.momentum = 0.38;
  placePlayer(match, 0, 92, 286);
  placePlayer(match, 1, 292, 214);
  placePlayer(match, 2, 298, 368);
  placePlayer(match, 3, 548, 362);
  placePlayer(match, 4, 642, 298);
  placePlayer(match, 5, 870, 268);
  placePlayer(match, 6, 764, 238);
  placePlayer(match, 7, 758, 344);
  placePlayer(match, 8, 664, 176);
  placePlayer(match, 9, 436, 304);
  match.ball.x = 657;
  match.ball.y = 303;
  match.ball.owner = 4;
  match.ball.lastTouch = 0;
  match.controlledId = 4;
  match.players[4].stamina = 72;
  match.boosts[0].turbo = 6;
  match.powerups = [
    { kind: 'turbo', x: 706, y: 332, ttl: 12 },
    { kind: 'stamina', x: 478, y: 176, ttl: 12 },
  ];
  match.bannerText = 'Rain arrives — the ball will skid';
  match.bannerUntil = 9999;
  screen = 'match';
}
function stageShootoutScene() {
  stagePlayScene();
  match.clockSec = 90;
  match.minute = 90;
  match.elapsed = 96;
  match.score = [2, 2];
  match.scorers.push({ name: 'Frost', teamKey: 'penguin', team: 1, minute: 88 });
  match.stats = { possession: [49, 41], shots: [11, 9], saves: [4, 5], passes: [58, 52] };
  match.weather.updateForMinute(90, 96);
  match.boosts = [{ turbo: 0, power: 0, stamina: 0 }, { turbo: 0, power: 0, stamina: 0 }];
  match.powerups = [];
  match.bannerText = '';
  match.bannerUntil = 0;
  startShootout(match);
  match.phase = 'shootout';
  match.shootout.kicks = [['goal', 'goal', 'miss'], ['goal', 'miss', 'goal']];
  match.shootout.turnTeam = 0;
  match.shootout.round = 4;
  match.shootout.state = 'aim';
  match.shootout.aimPos = 0.42;
  match.shootout.lastText = 'Frost levels the shootout — your kick';
  screen = 'match';
}

function stageEndScene() {
  const rng = mulberryLane(seed + 1200);
  career = quickFinalCareer('marmot', 1, rng);
  career.fixtures[2].homeGoals = 3;
  career.fixtures[2].awayGoals = 1;
  career.finished = true;
  career.champion = true;
  career.scorerLedger.push(
    { name: 'Moss', teamKey: 'marmot', minute: 12 },
    { name: 'Nixie', teamKey: 'penguin', minute: 27 },
    { name: 'Wicket', teamKey: 'marmot', minute: 39 },
    { name: 'Moss', teamKey: 'marmot', minute: 74 },
  );
  match = createMatch({ homeKey: 'marmot', awayKey: 'penguin', tier: DIFFICULTY_TIERS[1], stageLabel: 'Final', rng: mulberryLane(seed + 1300) });
  match.score = [3, 1];
  match.minute = 90;
  match.phase = 'fulltime';
  match.winner = 0;
  match.scorers = [
    { name: 'Moss', teamKey: 'marmot', team: 0, minute: 12 },
    { name: 'Nixie', teamKey: 'penguin', team: 1, minute: 27 },
    { name: 'Wicket', teamKey: 'marmot', team: 0, minute: 39 },
    { name: 'Moss', teamKey: 'marmot', team: 0, minute: 74 },
  ];
  match.stats = { possession: [52, 38], shots: [12, 8], saves: [3, 5], passes: [64, 55] };
  const colors = ['#ffb43a', '#ffd75e', '#ffffff', '#59c7ff'];
  for (let i = 0; i < 110; i += 1) {
    match.confetti.push({ x: 60 + rng() * 840, y: 130 + rng() * 300, vx: 0, vy: 0, size: 3 + rng() * 5, color: colors[i % colors.length], spin: rng() * 6.28, ttl: 99 });
  }
  screen = 'champion';
}
function stageShotScene(name) {
  animTime = 2.4;
  if (name === 'start') {
    playerKey = 'marmot';
    tierIndex = 1;
    refreshCareerPreview();
    screen = 'cover';
  } else if (name === 'play') {
    stagePlayScene();
  } else if (name === 'shootout') {
    stageShootoutScene();
  } else if (name === 'end') {
    stageEndScene();
  }
}

window.__tinyCup = {
  state() {
    return {
      screen,
      phase: match ? match.phase : '',
      score: match ? [...match.score] : [],
      minute: match ? Math.floor(match.minute) : 0,
      stage: career ? career.stageIndex : -1,
      shootout: match && match.shootout ? { kicks: match.shootout.kicks, state: match.shootout.state } : null,
    };
  },
  beginCareer,
  startMatch,
  settleFulltime,
};

if (shotMode) stageShotScene(shotMode);
window.requestAnimationFrame(frameLoop);
