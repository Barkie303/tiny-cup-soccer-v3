// Canvas painter for Tiny Cup: night stadium art, animal mascots,
// the golden trophy, match HUD, bracket boards and end screens.
// Everything is drawn with plain canvas paths — no image assets.

import { mulberryLane, clampNumber, formatMinute } from './dice-and-weather.js';
import { SQUAD_BOOK, DIFFICULTY_TIERS, topScorersList } from './teams-and-career.js';
import { PITCH, GOAL_MOUTH, POWERUP_KINDS, pitchCenterY, possessionPercent, activeBoostLabel, shootoutScore, currentShooterName } from './engine-room.js';

export const VIEW_W = 960;
export const VIEW_H = 540;

function roundedPanel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function panelBox(ctx, x, y, w, h, fill, stroke) {
  roundedPanel(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function writeText(ctx, text, x, y, size, color, align, weight) {
  ctx.font = `${weight || 'bold'} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const crowdDots = (() => {
  const rng = mulberryLane(987654);
  const dots = [];
  const palette = ['#ffd75e', '#59c7ff', '#ff8a5e', '#eaf6ff', '#b79bff', '#7dff9a'];
  for (let row = 0; row < 7; row += 1) {
    for (let i = 0; i < 110; i += 1) {
      dots.push({ x: 24 + rng() * 912, y: 18 + row * 13 + rng() * 6, r: 2 + rng() * 2.2, c: palette[Math.floor(rng() * palette.length)] });
    }
  }
  return dots;
})();
function drawFloodlight(ctx, x, y, aimX, aimY, animTime) {
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 90);
  glow.addColorStop(0, 'rgba(255,250,200,0.85)');
  glow.addColorStop(1, 'rgba(255,250,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 90, 0, Math.PI * 2);
  ctx.fill();
  const flicker = 0.16 + Math.sin(animTime * 7 + x) * 0.012;
  ctx.fillStyle = `rgba(255,246,180,${flicker})`;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(aimX - 130, aimY + 40);
  ctx.lineTo(aimX + 130, aimY + 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(x - 3, y, 6, 46);
  ctx.fillStyle = '#fff6b0';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 11, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#8fa8c4';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 20, y - 12, 40, 16);
}

export function drawStadiumBackdrop(ctx, animTime, dimCrowd) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#061631');
  sky.addColorStop(0.55, '#0a2c4f');
  sky.addColorStop(1, '#0b2a1c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(10,24,48,0.9)';
  ctx.fillRect(0, 8, VIEW_W, 108);
  for (const dot of crowdDots) {
    ctx.globalAlpha = dimCrowd ? 0.35 : 0.85;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#123a6e';
  ctx.fillRect(0, 112, VIEW_W, 8);
  drawFloodlight(ctx, 62, 128, 300, 330, animTime);
  drawFloodlight(ctx, 898, 128, 660, 330, animTime);
  drawFloodlight(ctx, 62, 470, 320, 360, animTime);
  drawFloodlight(ctx, 898, 470, 640, 360, animTime);
}
export function drawTrophy(ctx, x, y, scale, animTime) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, -10, 6, 0, -10, 95);
  glow.addColorStop(0, 'rgba(255,215,94,0.55)');
  glow.addColorStop(1, 'rgba(255,215,94,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -10, 95, 0, Math.PI * 2);
  ctx.fill();
  const gold = ctx.createLinearGradient(-40, -70, 40, 60);
  gold.addColorStop(0, '#ffe98a');
  gold.addColorStop(0.5, '#f5b921');
  gold.addColorStop(1, '#b97d0a');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-42, -62);
  ctx.lineTo(42, -62);
  ctx.quadraticCurveTo(40, -6, 12, 12);
  ctx.lineTo(-12, 12);
  ctx.quadraticCurveTo(-40, -6, -42, -62);
  ctx.fill();
  ctx.strokeStyle = '#8a5c06';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-46, -38, 17, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(46, -38, 17, Math.PI * 1.5, Math.PI * 0.6);
  ctx.stroke();
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(-42, -68, 84, 9);
  ctx.fillStyle = gold;
  ctx.fillRect(-7, 12, 14, 22);
  ctx.fillRect(-26, 34, 52, 10);
  ctx.fillStyle = '#6e4a05';
  ctx.fillRect(-32, 44, 64, 12);
  writeText(ctx, 'TINY CUP', 0, -32, 13, '#6e4a05');
  ctx.fillStyle = '#fffbe0';
  for (let i = 0; i < 6; i += 1) {
    const sx = Math.sin(animTime * 2 + i * 1.7) * 62;
    const sy = -58 + ((i * 23 + Math.floor(animTime * 14)) % 90);
    ctx.fillRect(sx, sy, 3, 3);
  }
  ctx.restore();
}
function ellipsePath(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawMascot(ctx, species, x, y, scale, flip, shirt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip * scale, scale);
  if (species === 'marmot') {
    ctx.fillStyle = '#8a5a28';
    ellipsePath(ctx, -30, -66, 11, 11);
    ellipsePath(ctx, 30, -66, 11, 11);
    ctx.fillStyle = '#b07a3f';
    ellipsePath(ctx, 0, -6, 40, 52);
    ctx.fillStyle = '#e8c491';
    ellipsePath(ctx, 0, 8, 25, 34);
    ctx.fillStyle = shirt;
    ctx.fillRect(-40, -26, 80, 16);
    ctx.fillStyle = '#b07a3f';
    ellipsePath(ctx, 0, -58, 30, 26);
    ctx.fillStyle = '#e8c491';
    ellipsePath(ctx, 8, -48, 16, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, -44, 5, 9);
    ctx.fillRect(13, -44, 5, 9);
    ctx.fillStyle = '#201408';
    ellipsePath(ctx, -9, -62, 4, 5);
    ellipsePath(ctx, 12, -62, 4, 5);
    ellipsePath(ctx, 9, -52, 5, 3.4);
    ctx.fillStyle = '#8a5a28';
    ellipsePath(ctx, -42, 2, 9, 20);
    ellipsePath(ctx, 42, 2, 9, 20);
    ellipsePath(ctx, -18, 48, 13, 6);
    ellipsePath(ctx, 18, 48, 13, 6);
  }
  if (species === 'penguin') {
    ctx.fillStyle = '#16283e';
    ellipsePath(ctx, 0, -4, 38, 54);
    ctx.fillStyle = '#eaf6ff';
    ellipsePath(ctx, 0, 4, 24, 38);
    ctx.fillStyle = shirt;
    ctx.fillRect(-38, -30, 76, 15);
    ctx.fillStyle = '#16283e';
    ellipsePath(ctx, 0, -60, 27, 24);
    ctx.fillStyle = '#eaf6ff';
    ellipsePath(ctx, -8, -60, 9, 12);
    ellipsePath(ctx, 10, -60, 9, 12);
    ctx.fillStyle = '#201408';
    ellipsePath(ctx, -8, -62, 3.6, 4.6);
    ellipsePath(ctx, 10, -62, 3.6, 4.6);
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.lineTo(9, -48);
    ctx.lineTo(0, -44);
    ctx.lineTo(-9, -48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#16283e';
    ellipsePath(ctx, -42, 0, 8, 24);
    ellipsePath(ctx, 42, 0, 8, 24);
    ctx.fillStyle = '#ff9d2e';
    ellipsePath(ctx, -15, 50, 12, 5);
    ellipsePath(ctx, 15, 50, 12, 5);
  }
  if (species === 'fox') {
    ctx.fillStyle = '#e8641f';
    ctx.beginPath();
    ctx.moveTo(-34, -20);
    ctx.quadraticCurveTo(-70, 10, -52, 44);
    ctx.quadraticCurveTo(-30, 30, -28, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8641f';
    ellipsePath(ctx, 0, -2, 36, 50);
    ctx.fillStyle = '#fff1dd';
    ellipsePath(ctx, 0, 12, 21, 30);
    ctx.fillStyle = shirt;
    ctx.fillRect(-36, -24, 72, 15);
    ctx.fillStyle = '#e8641f';
    ctx.beginPath();
    ctx.moveTo(-26, -76); ctx.lineTo(-12, -94); ctx.lineTo(-4, -72); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, -76); ctx.lineTo(12, -94); ctx.lineTo(4, -72); ctx.closePath(); ctx.fill();
    ellipsePath(ctx, 0, -58, 27, 24);
    ctx.fillStyle = '#fff1dd';
    ellipsePath(ctx, 6, -46, 14, 9);
    ctx.fillStyle = '#201408';
    ellipsePath(ctx, -9, -62, 3.6, 4.6);
    ellipsePath(ctx, 11, -62, 3.6, 4.6);
    ellipsePath(ctx, 13, -48, 4.6, 3.2);
    ellipsePath(ctx, -16, 48, 12, 5.5);
    ellipsePath(ctx, 16, 48, 12, 5.5);
  }
  if (species === 'owl') {
    ctx.fillStyle = '#8a6a3b';
    ellipsePath(ctx, 0, -2, 37, 52);
    ctx.fillStyle = '#e6d7b8';
    ellipsePath(ctx, 0, 12, 23, 32);
    ctx.fillStyle = shirt;
    ctx.fillRect(-37, -26, 74, 15);
    ctx.fillStyle = '#8a6a3b';
    ctx.beginPath();
    ctx.moveTo(-24, -78); ctx.lineTo(-14, -92); ctx.lineTo(-6, -76); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(24, -78); ctx.lineTo(14, -92); ctx.lineTo(6, -76); ctx.closePath(); ctx.fill();
    ellipsePath(ctx, 0, -58, 28, 25);
    ctx.fillStyle = '#fff6dd';
    ellipsePath(ctx, -11, -60, 10, 11);
    ellipsePath(ctx, 11, -60, 10, 11);
    ctx.fillStyle = '#201408';
    ellipsePath(ctx, -11, -60, 4.6, 5.6);
    ellipsePath(ctx, 11, -60, 4.6, 5.6);
    ctx.fillStyle = '#ffb43a';
    ctx.beginPath();
    ctx.moveTo(-5, -50); ctx.lineTo(5, -50); ctx.lineTo(0, -42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e5226';
    ellipsePath(ctx, -40, 2, 8, 22);
    ellipsePath(ctx, 40, 2, 8, 22);
    ctx.fillStyle = '#ffb43a';
    ellipsePath(ctx, -14, 50, 11, 5);
    ellipsePath(ctx, 14, 50, 11, 5);
  }
  ctx.restore();
}

function drawBallAt(ctx, x, y, radius, spin) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22314a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#22314a';
  for (let i = 0; i < 5; i += 1) {
    const a = spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * radius * 0.58, y + Math.sin(a) * radius * 0.58, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
}
function fixtureLine(fixture) {
  const home = SQUAD_BOOK[fixture.home].short;
  const away = SQUAD_BOOK[fixture.away].short;
  if (fixture.homeGoals === null) return `${fixture.stage}: ${home} vs ${away}`;
  const pens = fixture.pens ? ` (${fixture.pens})` : '';
  return `${fixture.stage}: ${home} ${fixture.homeGoals}-${fixture.awayGoals} ${away}${pens}`;
}

export function drawBracketPanel(ctx, career, x, y, w, h) {
  panelBox(ctx, x, y, w, h, 'rgba(5,18,36,0.88)', '#ffd75e');
  writeText(ctx, 'ROAD TO THE TROPHY', x + w / 2, y + 20, 15, '#ffd75e');
  career.fixtures.forEach((fixture, index) => {
    const isNext = !career.finished && index === career.stageIndex;
    const color = isNext ? '#7dff9a' : fixture.homeGoals === null ? '#cfe6ff' : '#9fc3e8';
    const marker = isNext ? '▶ ' : fixture.homeGoals === null ? '· ' : '✓ ';
    writeText(ctx, marker + fixtureLine(fixture), x + 16, y + 42 + index * 20, 13, color, 'left');
  });
  const other = career.otherSemi;
  writeText(ctx, `Other semi: ${SQUAD_BOOK[other.home].short} ${other.homeGoals}-${other.awayGoals} ${SQUAD_BOOK[other.away].short}`, x + 16, y + h - 11, 11, '#8fb6dd', 'left');
}

function selectionChip(ctx, x, y, w, label, active) {
  panelBox(ctx, x, y, w, 26, active ? '#ffd75e' : 'rgba(20,44,76,0.9)', active ? '#fff3b0' : '#4d739e');
  writeText(ctx, label, x + w / 2, y + 14, 12.5, active ? '#3a2703' : '#d9ecff');
}
export function drawCover(ctx, view) {
  const animTime = view.animTime;
  drawStadiumBackdrop(ctx, animTime, false);
  ctx.fillStyle = '#0e5c33';
  ctx.beginPath();
  ctx.moveTo(110, 348);
  ctx.lineTo(850, 348);
  ctx.lineTo(930, 540);
  ctx.lineTo(30, 540);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 8; i += 2) ctx.fillRect(60 + i * 110, 340, 55, 200);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(480, 452, 120, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(480, 348);
  ctx.lineTo(480, 540);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#3a2703';
  ctx.lineWidth = 8;
  ctx.font = 'bold 68px Verdana, Geneva, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('TINY CUP', 480, 168);
  ctx.fillStyle = '#ffd75e';
  ctx.fillText('TINY CUP', 480, 168);
  writeText(ctx, 'F L O O D L I G H T   C H A M P I O N S', 480, 210, 21, '#ffffff');
  writeText(ctx, 'Marmots vs Penguins · Foxes and Owls stand in the way', 480, 236, 13.5, '#bfe0ff');
  drawMascot(ctx, 'marmot', 238, 356, 1.18, 1, SQUAD_BOOK.marmot.shirt);
  drawMascot(ctx, 'penguin', 722, 356, 1.18, -1, SQUAD_BOOK.penguin.shirt);
  drawBallAt(ctx, 352, 398, 15, animTime * 1.4);
  drawBallAt(ctx, 608, 398, 15, -animTime * 1.4);
  drawTrophy(ctx, 480, 338, 1.05, animTime);
  ctx.fillStyle = '#e63950';
  ctx.beginPath();
  ctx.arc(480, 262, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  writeText(ctx, 'VS', 480, 263, 19, '#ffffff');

  drawBracketPanel(ctx, view.career, 34, 414, 430, 112);
  panelBox(ctx, 496, 414, 430, 112, 'rgba(5,18,36,0.88)', '#ffd75e');
  writeText(ctx, 'YOUR SIDE  [T]', 516, 434, 12.5, '#ffd75e', 'left');
  selectionChip(ctx, 516, 446, 126, 'Marmots', view.playerKey === 'marmot');
  selectionChip(ctx, 652, 446, 126, 'Penguins', view.playerKey === 'penguin');
  writeText(ctx, 'DIFFICULTY  [1/2/3]', 516, 490, 12.5, '#ffd75e', 'left');
  DIFFICULTY_TIERS.forEach((tier, index) => {
    selectionChip(ctx, 516 + index * 108, 500, 98, tier.label, view.tierIndex === index);
  });
  writeText(ctx, 'ENTER  Cup run', 798, 438, 12.5, '#7dff9a', 'left');
  writeText(ctx, 'F  Quick final', 798, 462, 12.5, '#7dff9a', 'left');
  writeText(ctx, 'Click works too', 798, 486, 11, '#9fc3e8', 'left');
}

function drawPitchSurface(ctx, match, animTime) {
  ctx.fillStyle = '#0a1f3d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const stripeW = (PITCH.right - PITCH.left) / 10;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#11703c' : '#0d6334';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  if (match.weather.phase().key === 'rain') {
    for (const puddle of match.weather.puddles) {
      ctx.fillStyle = 'rgba(140,200,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,225,255,0.5)';
      ctx.lineWidth = 1;
      const splash = 3 + ((animTime * 18 + puddle.x) % 7);
      ctx.beginPath();
      ctx.ellipse(puddle.x, puddle.y, splash, splash * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(480, PITCH.top);
  ctx.lineTo(480, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(480, pitchCenterY(), 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(480, pitchCenterY(), 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeRect(PITCH.left, pitchCenterY() - 92, 96, 184);
  ctx.strokeRect(PITCH.right - 96, pitchCenterY() - 92, 96, 184);
  ctx.strokeRect(PITCH.left, pitchCenterY() - 46, 40, 92);
  ctx.strokeRect(PITCH.right - 40, pitchCenterY() - 46, 40, 92);
  drawGoalFrame(ctx, PITCH.left - GOAL_MOUTH.depth, -1);
  drawGoalFrame(ctx, PITCH.right, 1);
}
function drawGoalFrame(ctx, x, dir) {
  const cy = pitchCenterY();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, cy - GOAL_MOUTH.halfHeight, GOAL_MOUTH.depth, GOAL_MOUTH.halfHeight * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, cy - GOAL_MOUTH.halfHeight, GOAL_MOUTH.depth, GOAL_MOUTH.halfHeight * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + (GOAL_MOUTH.depth / 4) * i, cy - GOAL_MOUTH.halfHeight);
    ctx.lineTo(x + (GOAL_MOUTH.depth / 4) * i, cy + GOAL_MOUTH.halfHeight);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd75e';
  ctx.fillRect(dir > 0 ? x : x + GOAL_MOUTH.depth - 4, cy - GOAL_MOUTH.halfHeight - 3, 4, 6);
  ctx.fillRect(dir > 0 ? x : x + GOAL_MOUTH.depth - 4, cy + GOAL_MOUTH.halfHeight - 3, 4, 6);
}

function drawCornerFlags(ctx, match) {
  const lean = match.weather.phase().key === 'wind' ? clampNumber(match.weather.gust * 0.22, -9, 9) : 2;
  const corners = [[PITCH.left, PITCH.top], [PITCH.right, PITCH.top], [PITCH.left, PITCH.bottom], [PITCH.right, PITCH.bottom]];
  for (const [x, y] of corners) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 16);
    ctx.stroke();
    ctx.fillStyle = '#e63950';
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x + 12 + lean, y - 12);
    ctx.lineTo(x, y - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPowerupToken(ctx, item, animTime) {
  const kind = POWERUP_KINDS.find((k) => k.key === item.kind);
  const bob = Math.sin(animTime * 4 + item.x) * 3;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(item.x, item.y + bob, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kind.color;
  ctx.beginPath();
  ctx.arc(item.x, item.y + bob, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  writeText(ctx, kind.glyph, item.x, item.y + bob + 1, 13, '#1c1402');
  writeText(ctx, kind.label, item.x, item.y + bob + 24, 9.5, '#ffffff');
}
function drawPlayerToken(ctx, player, pos, isControlled, hasBall) {
  const book = SQUAD_BOOK[player.teamKey];
  const x = pos.x;
  const y = pos.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 24);
    ctx.lineTo(x + 6, y - 24);
    ctx.lineTo(x, y - 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = book.shirt;
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = book.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (player.species === 'marmot') {
    ctx.fillStyle = '#8a5a28';
    ctx.beginPath(); ctx.arc(x - 7, y - 8, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 7, y - 8, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c491';
    ctx.beginPath(); ctx.arc(x, y - 2, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (player.species === 'penguin') {
    ctx.fillStyle = '#16283e';
    ctx.beginPath(); ctx.arc(x, y - 2, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath(); ctx.arc(x, y - 1, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    ctx.fillRect(x - 2, y + 1, 4, 2.4);
  }
  if (player.species === 'fox') {
    ctx.fillStyle = '#e8641f';
    ctx.beginPath(); ctx.moveTo(x - 8, y - 6); ctx.lineTo(x - 4, y - 13); ctx.lineTo(x - 1, y - 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 8, y - 6); ctx.lineTo(x + 4, y - 13); ctx.lineTo(x + 1, y - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff1dd';
    ctx.beginPath(); ctx.arc(x, y - 1, 5.4, 0, Math.PI * 2); ctx.fill();
  }
  if (player.species === 'owl') {
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath(); ctx.arc(x - 3.4, y - 3, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3.4, y - 3, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#201408';
    ctx.beginPath(); ctx.arc(x - 3.4, y - 3, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3.4, y - 3, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  writeText(ctx, player.role, x, y + 7.5, 7.5, '#14202f');
  if (hasBall || isControlled) writeText(ctx, player.name, x, y - 20, 9.5, '#ffffff');
}
function drawHud(ctx, match, view) {
  ctx.fillStyle = 'rgba(4,14,28,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 86);
  ctx.fillStyle = '#ffd75e';
  ctx.fillRect(0, 86, VIEW_W, 3);
  const home = SQUAD_BOOK[match.homeKey];
  const away = SQUAD_BOOK[match.awayKey];
  panelBox(ctx, 14, 10, 252, 64, 'rgba(16,38,66,0.95)', '#ffd75e');
  writeText(ctx, `${home.short}  ${match.score[0]} - ${match.score[1]}  ${away.short}`, 140, 32, 24, '#ffffff');
  writeText(ctx, match.stageLabel, 140, 58, 11.5, '#ffd75e');
  writeText(ctx, formatMinute(match.minute), 312, 34, 30, '#ffd75e');
  writeText(ctx, 'MATCH CLOCK', 312, 60, 9.5, '#9fc3e8');
  const weatherLabel = match.weather.phase().label;
  panelBox(ctx, 356, 12, 150, 30, 'rgba(16,38,66,0.95)', '#59c7ff');
  writeText(ctx, weatherLabel, 431, 28, 12, '#bfe9ff');
  const boost = activeBoostLabel(match, match.playerTeam);
  panelBox(ctx, 356, 48, 150, 26, boost ? 'rgba(90,64,4,0.95)' : 'rgba(16,38,66,0.7)', boost ? '#ffd75e' : '#35506e');
  writeText(ctx, boost || 'No power-up', 431, 62, 11, boost ? '#ffd75e' : '#7d9cbd');
  const poss = possessionPercent(match, match.playerTeam);
  writeText(ctx, `Poss ${poss}%  Shots ${match.stats.shots[0]}-${match.stats.shots[1]}  Saves ${match.stats.saves[0]}-${match.stats.saves[1]}`, 640, 24, 12.5, '#d9ecff');
  writeText(ctx, 'MOMENTUM', 640, 42, 9.5, '#9fc3e8');
  ctx.fillStyle = '#223c5c';
  ctx.fillRect(540, 50, 200, 10);
  const mid = 640;
  ctx.fillStyle = match.momentum >= 0 ? '#ffd75e' : '#59c7ff';
  const mw = Math.abs(match.momentum) * 98;
  ctx.fillRect(match.momentum >= 0 ? mid : mid - mw, 50, mw, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mid - 1, 48, 2, 14);
  const controlled = match.players[match.controlledId];
  writeText(ctx, 'STAMINA', 856, 22, 9.5, '#9fc3e8');
  ctx.fillStyle = '#223c5c';
  ctx.fillRect(786, 30, 140, 10);
  ctx.fillStyle = controlled.stamina > 30 ? '#7dff9a' : '#ff8a5e';
  ctx.fillRect(786, 30, (controlled.stamina / 100) * 140, 10);
  writeText(ctx, `${controlled.name} (${controlled.role})`, 856, 56, 11.5, '#ffffff');
  if (view.charge > 0) {
    ctx.fillStyle = '#223c5c';
    ctx.fillRect(786, 66, 140, 8);
    ctx.fillStyle = '#ff8a5e';
    ctx.fillRect(786, 66, view.charge * 140, 8);
  }
}
function drawWeatherFx(ctx, match, animTime) {
  const phase = match.weather.phase().key;
  if (phase === 'rain') {
    ctx.strokeStyle = 'rgba(170,215,255,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const drop of match.weather.drops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + drop.len);
    }
    ctx.stroke();
  }
  if (phase === 'wind') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    const gust = match.weather.gust;
    for (let i = 0; i < 9; i += 1) {
      const y = 120 + i * 40 + Math.sin(animTime * 2 + i) * 6;
      const x = ((animTime * (90 + gust * 2) + i * 137) % 1040) - 40;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 34 + gust, y - 3);
      ctx.stroke();
    }
    writeText(ctx, gust >= 0 ? 'Wind →' : '← Wind', 880, 104, 11, '#bfe9ff');
  }
}

function drawConfetti(ctx, match) {
  for (const piece of match.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function drawBanner(ctx, match) {
  if (match.elapsed >= match.bannerUntil || !match.bannerText) return;
  panelBox(ctx, 280, 100, 400, 34, 'rgba(5,18,36,0.9)', '#59c7ff');
  writeText(ctx, match.bannerText, 480, 118, 14.5, '#ffffff');
}

export function drawStatsPanel(ctx, match, career, x, y, w) {
  const poss = possessionPercent(match, 0);
  panelBox(ctx, x, y, w, 196, 'rgba(5,18,36,0.93)', '#ffd75e');
  writeText(ctx, 'MATCH STATS', x + w / 2, y + 22, 16, '#ffd75e');
  const rows = [
    ['Possession', `${poss}%`, `${100 - poss}%`],
    ['Shots', String(match.stats.shots[0]), String(match.stats.shots[1])],
    ['Saves', String(match.stats.saves[0]), String(match.stats.saves[1])],
    ['Passes', String(match.stats.passes[0]), String(match.stats.passes[1])],
  ];
  writeText(ctx, SQUAD_BOOK[match.homeKey].short, x + 70, y + 46, 12, '#ffd75e');
  writeText(ctx, SQUAD_BOOK[match.awayKey].short, x + w - 70, y + 46, 12, '#59c7ff');
  rows.forEach((row, i) => {
    writeText(ctx, row[1], x + 70, y + 68 + i * 20, 13, '#ffffff');
    writeText(ctx, row[0], x + w / 2, y + 68 + i * 20, 12, '#9fc3e8');
    writeText(ctx, row[2], x + w - 70, y + 68 + i * 20, 13, '#ffffff');
  });
  const scorers = match.scorers.slice(-4).map((s) => `${s.name} ${s.minute}'`).join('  ·  ') || 'No goals yet';
  writeText(ctx, `Scorers: ${scorers}`, x + w / 2, y + 158, 11.5, '#d9ecff');
  if (career) {
    const top = topScorersList(career, 3).map((t) => `${t.name} (${t.goals})`).join('  ·  ');
    writeText(ctx, `Cup top scorers: ${top || '—'}`, x + w / 2, y + 178, 11.5, '#ffd75e');
  }
}
function replayPositions(match) {
  if (match.phase !== 'replay' || match.replayData.length === 0) return null;
  const index = Math.min(match.replayData.length - 1, Math.floor(match.replayIndex));
  return match.replayData[index];
}

export function drawMatchFrame(ctx, match, view) {
  const animTime = view.animTime;
  drawPitchSurface(ctx, match, animTime);
  drawCornerFlags(ctx, match);
  for (const item of match.powerups) drawPowerupToken(ctx, item, animTime);
  const replay = replayPositions(match);
  const positions = replay ? replay.players : match.players;
  const ballPos = replay ? replay.ball : match.ball;
  if (replay) {
    ctx.strokeStyle = 'rgba(255,215,94,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const start = Math.max(0, Math.floor(match.replayIndex) - 30);
    for (let i = start; i <= Math.floor(match.replayIndex) && i < match.replayData.length; i += 1) {
      const p = match.replayData[i].ball;
      if (i === start) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  } else if (match.ball.trail.length > 2 && match.ball.shotTeam >= 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    match.ball.trail.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
  }
  match.players.forEach((player, index) => {
    drawPlayerToken(ctx, player, positions[index], player.id === match.controlledId && !replay, match.ball.owner === player.id);
  });
  drawBallAt(ctx, ballPos.x, ballPos.y, 7, animTime * 3);
  if (view.charge > 0 && match.ball.owner === match.controlledId) {
    const owner = match.players[match.controlledId];
    ctx.strokeStyle = 'rgba(255,138,94,0.9)';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(owner.x, owner.y);
    ctx.lineTo(view.aimX, clampNumber(view.aimY, pitchCenterY() - 70, pitchCenterY() + 70));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawWeatherFx(ctx, match, animTime);
  drawConfetti(ctx, match);
  drawHud(ctx, match, view);
  drawBanner(ctx, match);
  drawPhaseOverlays(ctx, match, view);
  ctx.fillStyle = 'rgba(4,14,28,0.85)';
  ctx.fillRect(0, 500, VIEW_W, 40);
  writeText(ctx, 'Move WASD · Pass J · Through K · Hold mouse to charge a shot · Sprint Shift · Switch Q · Pause P · Restart R', 480, 521, 12, '#cfe6ff');
}
function drawPhaseOverlays(ctx, match, view) {
  if (match.phase === 'goal' && match.lastGoal) {
    const teamBook = SQUAD_BOOK[match.lastGoal.team === 0 ? match.homeKey : match.awayKey];
    ctx.fillStyle = 'rgba(4,14,28,0.45)';
    ctx.fillRect(0, 190, VIEW_W, 120);
    ctx.strokeStyle = '#3a2703';
    ctx.lineWidth = 7;
    ctx.font = 'bold 58px Verdana, Geneva, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('GOAL!', 480, 232);
    ctx.fillStyle = teamBook.shirt;
    ctx.fillText('GOAL!', 480, 232);
    writeText(ctx, `${match.lastGoal.scorer} · ${match.lastGoal.minute}' · ${teamBook.name} ${match.score[0]}-${match.score[1]}`, 480, 278, 17, '#ffffff');
  }
  if (match.phase === 'replay') {
    panelBox(ctx, 22, 98, 150, 32, 'rgba(120,10,24,0.92)', '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(42, 114, 6, 0, Math.PI * 2);
    ctx.fill();
    writeText(ctx, 'REPLAY', 102, 115, 15, '#ffffff');
    writeText(ctx, 'Slow motion', 880, 114, 12, '#ffd75e');
  }
  if (view.paused) {
    ctx.fillStyle = 'rgba(4,14,28,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    writeText(ctx, 'PAUSED', 480, 240, 44, '#ffd75e');
    writeText(ctx, 'Press P to resume · R restarts the match', 480, 286, 15, '#ffffff');
  }
  if (match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(4,14,28,0.55)';
    ctx.fillRect(0, 86, VIEW_W, 414);
    const winnerBook = SQUAD_BOOK[match.winner === 0 ? match.homeKey : match.awayKey];
    writeText(ctx, 'FULL TIME', 480, 128, 34, '#ffd75e');
    writeText(ctx, `${SQUAD_BOOK[match.homeKey].name} ${match.score[0]} - ${match.score[1]} ${SQUAD_BOOK[match.awayKey].name}`, 480, 162, 18, '#ffffff');
    if (match.shootout) writeText(ctx, `Penalties ${shootoutScore(match, 0)}-${shootoutScore(match, 1)}`, 480, 186, 14, '#bfe9ff');
    writeText(ctx, `${winnerBook.name} win the ${match.stageLabel.toLowerCase()}`, 480, 208, 14, '#7dff9a');
    drawStatsPanel(ctx, match, view.career, 250, 226, 460);
    writeText(ctx, 'ENTER  Continue', 480, 452, 15, '#7dff9a');
  }
}
function kickDots(ctx, kicks, x, y) {
  for (let i = 0; i < Math.max(5, kicks.length); i += 1) {
    const kick = kicks[i];
    ctx.beginPath();
    ctx.arc(x + i * 26, y, 9, 0, Math.PI * 2);
    if (kick === 'goal') { ctx.fillStyle = '#7dff9a'; ctx.fill(); }
    else if (kick) { ctx.fillStyle = '#e63950'; ctx.fill(); }
    else { ctx.strokeStyle = '#9fc3e8'; ctx.lineWidth = 2; ctx.stroke(); }
    if (kick) writeText(ctx, kick === 'goal' ? '✓' : '✕', x + i * 26, y + 1, 11, '#10233c');
  }
}

export function drawShootoutFrame(ctx, match, view) {
  const animTime = view.animTime;
  drawPitchSurface(ctx, match, animTime);
  const so = match.shootout;
  const cy = pitchCenterY();
  ctx.fillStyle = 'rgba(4,14,28,0.35)';
  ctx.fillRect(0, 86, VIEW_W, 414);
  drawGoalFrame(ctx, PITCH.right - 6, 1);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH.right - 190, cy - 110, 190, 220);
  const shootingTeam = so.turnTeam;
  const keeperTeam = 1 - shootingTeam;
  const keeper = match.players.find((p) => p.team === keeperTeam && p.role === 'GK');
  const keeperY = so.state === 'result' && so.keeperZone >= 0 ? cy + (so.keeperZone - 1) * 34 : cy + Math.sin(animTime * 3) * 8;
  drawPlayerToken(ctx, keeper, { x: PITCH.right - 22, y: keeperY }, false, false);
  const shooterName = currentShooterName(match);
  const shooter = match.players.find((p) => p.team === shootingTeam && p.name === shooterName);
  drawPlayerToken(ctx, shooter, { x: PITCH.right - 150, y: cy + 6 }, false, false);
  if (shootingTeam === match.playerTeam) {
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(PITCH.right - 150, cy + 6, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  writeText(ctx, shooterName, PITCH.right - 150, cy - 26, 13, '#ffffff');
  const ballX = so.state === 'result' ? PITCH.right - 30 : PITCH.right - 132;
  const ballY = so.state === 'result' && so.lastZone >= 0 ? cy + (so.lastZone - 1) * 34 : cy + 6;
  drawBallAt(ctx, ballX, ballY, 8, animTime * 2);
  drawHud(ctx, match, view);
  panelBox(ctx, 230, 104, 500, 128, 'rgba(5,18,36,0.94)', '#ffd75e');
  writeText(ctx, 'PENALTY SHOOTOUT', 480, 126, 19, '#ffd75e');
  writeText(ctx, so.round > 5 ? 'Sudden death' : `Round ${Math.min(5, so.round)} of 5`, 480, 148, 12, '#9fc3e8');
  writeText(ctx, SQUAD_BOOK[match.homeKey].short, 286, 172, 13, '#ffd75e', 'left');
  kickDots(ctx, so.kicks[0], 340, 172);
  writeText(ctx, SQUAD_BOOK[match.awayKey].short, 286, 202, 13, '#59c7ff', 'left');
  kickDots(ctx, so.kicks[1], 340, 202);
  writeText(ctx, `${shootoutScore(match, 0)} - ${shootoutScore(match, 1)}`, 650, 187, 22, '#ffffff');
  writeText(ctx, so.lastText, 480, 222, 12.5, '#d9ecff');
  if (so.state === 'aim') {
    writeText(ctx, `${shooterName} to shoot — press SPACE or click to strike`, 480, 416, 14.5, '#ffffff');
    ctx.fillStyle = '#223c5c';
    ctx.fillRect(280, 432, 400, 16);
    ctx.fillStyle = '#7dff9a';
    ctx.fillRect(280 + (so.aimPos + 1) * 200 - 5, 428, 10, 24);
    writeText(ctx, 'LEFT', 310, 464, 11, '#ffffff');
    writeText(ctx, 'CENTRE', 480, 464, 11, '#ffffff');
    writeText(ctx, 'RIGHT', 650, 464, 11, '#ffffff');
  }
  if (so.state === 'dive') {
    writeText(ctx, `${shooterName} shoots — pick your dive`, 480, 416, 14.5, '#ffffff');
    writeText(ctx, 'A / ◀  Dive left      S / ▼  Stay centre      D / ▶  Dive right', 480, 446, 14, '#ffd75e');
  }
  if (so.state === 'result' && so.decided >= 0) {
    writeText(ctx, `${SQUAD_BOOK[so.decided === 0 ? match.homeKey : match.awayKey].name} win the shootout`, 480, 440, 17, '#7dff9a');
  }
  drawConfetti(ctx, match);
}
export function drawBracketScreen(ctx, career, animTime) {
  drawStadiumBackdrop(ctx, animTime, true);
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 110, VIEW_W, 430);
  writeText(ctx, 'ROAD TO THE TROPHY', 480, 152, 32, '#ffd75e');
  drawBracketPanel(ctx, career, 70, 190, 500, 150);
  panelBox(ctx, 600, 190, 290, 150, 'rgba(5,18,36,0.9)', '#59c7ff');
  writeText(ctx, 'CUP TOP SCORERS', 745, 212, 14, '#59c7ff');
  const top = topScorersList(career, 5);
  if (top.length === 0) writeText(ctx, 'No goals yet', 745, 244, 13, '#cfe6ff');
  top.forEach((row, i) => {
    writeText(ctx, `${i + 1}. ${row.name} (${SQUAD_BOOK[row.teamKey].short}) — ${row.goals}`, 745, 240 + i * 20, 13, '#ffffff');
  });
  const fixture = career.fixtures[career.stageIndex];
  if (fixture) {
    drawMascot(ctx, SQUAD_BOOK[fixture.home].species, 300, 452, 0.92, 1, SQUAD_BOOK[fixture.home].shirt);
    drawMascot(ctx, SQUAD_BOOK[fixture.away].species, 660, 452, 0.92, -1, SQUAD_BOOK[fixture.away].shirt);
    writeText(ctx, `Next: ${fixture.stage} — ${SQUAD_BOOK[fixture.home].name} vs ${SQUAD_BOOK[fixture.away].name}`, 480, 384, 16, '#ffffff');
    writeText(ctx, 'ENTER  Play the match', 480, 512, 15, '#7dff9a');
  }
  drawTrophy(ctx, 480, 452, 0.62, animTime);
}

export function drawChampionScreen(ctx, career, match, animTime) {
  drawStadiumBackdrop(ctx, animTime, false);
  ctx.fillStyle = '#0e5c33';
  ctx.fillRect(0, 400, VIEW_W, 140);
  ctx.strokeStyle = '#3a2703';
  ctx.lineWidth = 7;
  ctx.font = 'bold 54px Verdana, Geneva, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('CHAMPIONS!', 480, 168);
  ctx.fillStyle = '#ffd75e';
  ctx.fillText('CHAMPIONS!', 480, 168);
  const champ = SQUAD_BOOK[career.playerKey];
  writeText(ctx, `${champ.name} lift the Tiny Cup`, 480, 208, 19, '#ffffff');
  writeText(ctx, `Final: ${SQUAD_BOOK[match.homeKey].name} ${match.score[0]} - ${match.score[1]} ${SQUAD_BOOK[match.awayKey].name}${match.shootout ? ` · Pens ${shootoutScore(match, 0)}-${shootoutScore(match, 1)}` : ''}`, 480, 234, 14.5, '#bfe9ff');
  drawMascot(ctx, champ.species, 212, 372, 1.05, 1, champ.shirt);
  drawMascot(ctx, champ.species, 428, 372, 1.05, -1, champ.shirt);
  drawTrophy(ctx, 320, 322, 1.05, animTime);
  drawConfetti(ctx, match);
  drawStatsPanel(ctx, match, career, 512, 252, 416);
  writeText(ctx, 'ENTER  Play again', 320, 486, 15, '#7dff9a');
}

export function drawEliminatedScreen(ctx, career, match, animTime) {
  drawStadiumBackdrop(ctx, animTime, true);
  ctx.fillStyle = 'rgba(4,14,28,0.6)';
  ctx.fillRect(0, 110, VIEW_W, 430);
  writeText(ctx, 'CUP RUN OVER', 480, 176, 36, '#ff8a5e');
  const fixture = career.fixtures[career.stageIndex];
  writeText(ctx, `${fixture.stage}: ${SQUAD_BOOK[match.homeKey].name} ${match.score[0]} - ${match.score[1]} ${SQUAD_BOOK[match.awayKey].name}${match.shootout ? ` · Pens ${shootoutScore(match, 0)}-${shootoutScore(match, 1)}` : ''}`, 480, 214, 16, '#ffffff');
  writeText(ctx, 'The floodlights dim — but the next cup run starts now.', 480, 242, 13.5, '#9fc3e8');
  drawMascot(ctx, SQUAD_BOOK[career.playerKey].species, 300, 380, 1.1, 1, SQUAD_BOOK[career.playerKey].shirt);
  drawStatsPanel(ctx, match, career, 512, 252, 416);
  writeText(ctx, 'ENTER  Back to the title screen', 480, 502, 14, '#7dff9a');
}
