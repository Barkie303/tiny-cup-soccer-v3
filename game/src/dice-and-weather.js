// Seeded randomness plus the night-sky weather deck for Tiny Cup.
// Every random choice in the game flows through one of these helpers so
// screenshot scenes stay deterministic for a given seed value.

export function mulberryLane(seedValue) {
  let lane = (seedValue >>> 0) || 246813579;
  return function nextLaneValue() {
    lane = (lane + 0x6d2b79f5) >>> 0;
    let mixed = lane;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededFromQuery() {
  const query = new URLSearchParams(window.location.search);
  const raw = Number.parseInt(query.get('seed') || '7', 10);
  return Number.isFinite(raw) ? raw : 7;
}

export function shotNameFromQuery() {
  const query = new URLSearchParams(window.location.search);
  return query.get('shot') || '';
}

export function clampNumber(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerpNumber(from, to, amount) {
  return from + (to - from) * amount;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
// Weather phases keyed to the match minute: clear floodlights first,
// then a rain band, then gusty wind for the closing stretch.
export const WEATHER_PHASES = [
  { key: 'clear', label: 'Clear under lights', fromMinute: 0, banner: 'Kickoff under the floodlights' },
  { key: 'rain', label: 'Rain shower', fromMinute: 30, banner: 'Rain arrives — the ball will skid' },
  { key: 'wind', label: 'Gusty wind', fromMinute: 62, banner: 'Wind picks up — watch the drift' },
];

export class WeatherDeck {
  constructor(rng) {
    this.rng = rng;
    this.phaseIndex = 0;
    this.bannerText = '';
    this.bannerUntil = 0;
    this.gust = 0;
    this.drops = [];
    for (let i = 0; i < 90; i += 1) {
      this.drops.push({ x: rng() * 960, y: rng() * 540, speed: 260 + rng() * 220, len: 7 + rng() * 9 });
    }
    this.puddles = [];
    for (let i = 0; i < 14; i += 1) {
      this.puddles.push({ x: 90 + rng() * 780, y: 110 + rng() * 350, rx: 14 + rng() * 26, ry: 4 + rng() * 6 });
    }
  }

  phase() {
    return WEATHER_PHASES[this.phaseIndex];
  }

  updateForMinute(minute, nowSeconds) {
    let wanted = 0;
    for (let i = 0; i < WEATHER_PHASES.length; i += 1) {
      if (minute >= WEATHER_PHASES[i].fromMinute) wanted = i;
    }
    if (wanted !== this.phaseIndex) {
      this.phaseIndex = wanted;
      this.bannerText = WEATHER_PHASES[wanted].banner;
      this.bannerUntil = nowSeconds + 3.2;
      return true;
    }
    return false;
  }
  ballFriction() {
    if (this.phase().key === 'rain') return 0.995;
    if (this.phase().key === 'wind') return 0.988;
    return 0.984;
  }

  windPush(nowSeconds) {
    if (this.phase().key !== 'wind') return 0;
    const wave = Math.sin(nowSeconds * 0.9) + Math.sin(nowSeconds * 2.3) * 0.5;
    this.gust = wave * 26;
    return this.gust;
  }

  stepDrops(dt, pitch) {
    if (this.phase().key !== 'rain') return;
    for (const drop of this.drops) {
      drop.y += drop.speed * dt;
      drop.x -= 60 * dt;
      if (drop.y > pitch.bottom + 6) {
        drop.y = pitch.top - 8;
        drop.x = pitch.left + this.rng() * (pitch.right - pitch.left);
      }
      if (drop.x < pitch.left - 10) drop.x = pitch.right + 6;
    }
  }
}

export function formatMinute(minuteFloat) {
  const whole = Math.min(90, Math.max(0, Math.floor(minuteFloat)));
  return `${whole}'`;
}
