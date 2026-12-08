// The four animal sides of the Tiny Cup and the career ladder that
// strings quarterfinal, semifinal and final into one cup run.

export const SQUAD_BOOK = {
  marmot: {
    key: 'marmot', name: 'Marmots', short: 'MAR', species: 'marmot',
    shirt: '#ffb43a', trim: '#7a4a12', skin: '#b07a3f',
    players: ['Pippa', 'Bruno', 'Wicket', 'Sable', 'Moss'],
  },
  penguin: {
    key: 'penguin', name: 'Penguins', short: 'PEN', species: 'penguin',
    shirt: '#59c7ff', trim: '#123a5c', skin: '#eaf6ff',
    players: ['Nixie', 'Frost', 'Bibo', 'Sleet', 'Pebble'],
  },
  fox: {
    key: 'fox', name: 'Foxes', short: 'FOX', species: 'fox',
    shirt: '#ff7a4d', trim: '#6e2410', skin: '#f2c49b',
    players: ['Ember', 'Russet', 'Vixen', 'Copper', 'Juniper'],
  },
  owl: {
    key: 'owl', name: 'Owls', short: 'OWL', species: 'owl',
    shirt: '#b79bff', trim: '#3c2a6e', skin: '#e6d7b8',
    players: ['Hoot', 'Noctis', 'Bramble', 'Talus', 'Wren'],
  },
};

export const DIFFICULTY_TIERS = [
  { key: 'amateur', label: 'Amateur', aiSpeed: 0.86, keeperReact: 0.72, press: 0.7 },
  { key: 'pro', label: 'Pro', aiSpeed: 1.0, keeperReact: 0.92, press: 0.95 },
  { key: 'legend', label: 'Legend', aiSpeed: 1.14, keeperReact: 1.12, press: 1.2 },
];

export const ROLE_SLOTS = [
  { role: 'GK', homeX: 0.05, homeY: 0.5 },
  { role: 'DF', homeX: 0.24, homeY: 0.3 },
  { role: 'DF', homeX: 0.24, homeY: 0.7 },
  { role: 'MF', homeX: 0.44, homeY: 0.5 },
  { role: 'FW', homeX: 0.64, homeY: 0.5 },
];
export function rivalKeyFor(playerKey) {
  return playerKey === 'marmot' ? 'penguin' : 'marmot';
}

export function makeCareer(playerKey, tierIndex, rng) {
  const rival = rivalKeyFor(playerKey);
  const otherSemiWinner = rng() < 0.5 ? 'fox' : 'owl';
  return {
    playerKey,
    tierIndex,
    stageIndex: 0,
    finished: false,
    champion: false,
    fixtures: [
      { stage: 'Quarterfinal', home: playerKey, away: 'fox', homeGoals: null, awayGoals: null, pens: '' },
      { stage: 'Semifinal', home: playerKey, away: 'owl', homeGoals: null, awayGoals: null, pens: '' },
      { stage: 'Final', home: playerKey, away: rival, homeGoals: null, awayGoals: null, pens: '' },
    ],
    otherSemi: { home: 'fox', away: 'owl', winner: otherSemiWinner, homeGoals: 2, awayGoals: 1 },
    scorerLedger: [],
  };
}

export function currentFixture(career) {
  return career.fixtures[Math.min(career.stageIndex, career.fixtures.length - 1)];
}

export function recordFixtureResult(career, homeGoals, awayGoals, pensText, scorerRows, winnerTeam) {
  const fixture = currentFixture(career);
  fixture.homeGoals = homeGoals;
  fixture.awayGoals = awayGoals;
  fixture.pens = pensText || '';
  for (const row of scorerRows) career.scorerLedger.push(row);
  const playerWon = winnerTeam === 0 || winnerTeam === 1 ? winnerTeam === 0 : homeGoals > awayGoals;
  if (!playerWon) {
    career.finished = true;
    career.champion = false;
    return 'eliminated';
  }
  if (career.stageIndex >= career.fixtures.length - 1) {
    career.finished = true;
    career.champion = true;
    return 'champion';
  }
  career.stageIndex += 1;
  return 'advance';
}
export function topScorersList(career, limit) {
  const tally = new Map();
  for (const row of career.scorerLedger) {
    const id = `${row.teamKey}:${row.name}`;
    if (!tally.has(id)) tally.set(id, { name: row.name, teamKey: row.teamKey, goals: 0 });
    tally.get(id).goals += 1;
  }
  return [...tally.values()]
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name))
    .slice(0, limit || 5);
}

export function quickFinalCareer(playerKey, tierIndex, rng) {
  const career = makeCareer(playerKey, tierIndex, rng);
  career.fixtures[0].homeGoals = 2;
  career.fixtures[0].awayGoals = 0;
  career.fixtures[1].homeGoals = 1;
  career.fixtures[1].awayGoals = 0;
  career.stageIndex = 2;
  career.scorerLedger.push(
    { name: SQUAD_BOOK[playerKey].players[4], teamKey: playerKey, minute: 22 },
    { name: SQUAD_BOOK[playerKey].players[4], teamKey: playerKey, minute: 57 },
    { name: SQUAD_BOOK[playerKey].players[3], teamKey: playerKey, minute: 81 },
  );
  return career;
}
