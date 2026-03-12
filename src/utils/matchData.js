export const aiDefaults = {
  enabled: true,
  systemPrompt:
    'You are a friendly match recap assistant with a casual fan tone. Keep it short and energetic.',
  model: 'gpt-4o-mini',
};

export const initialMatches = [
  {
    id: 1,
    home: 'USA',
    away: 'Mexico',
    homeScore: 1,
    awayScore: 0,
    minute: 54,
    live: true,
    possessionHome: 56,
    possessionAway: 44,
    shotsHome: 9,
    shotsAway: 7,
    foulsHome: 8,
    foulsAway: 10,
    cardsHome: 0,
    cardsAway: 1,
  },
  {
    id: 2,
    home: 'Brazil',
    away: 'Spain',
    homeScore: 2,
    awayScore: 2,
    minute: 78,
    live: true,
    possessionHome: 48,
    possessionAway: 52,
    shotsHome: 14,
    shotsAway: 12,
    foulsHome: 5,
    foulsAway: 8,
    cardsHome: 1,
    cardsAway: 2,
  },
  {
    id: 3,
    home: 'Argentina',
    away: 'Germany',
    homeScore: 0,
    awayScore: 3,
    minute: 90,
    live: false,
    possessionHome: 51,
    possessionAway: 49,
    shotsHome: 11,
    shotsAway: 16,
    foulsHome: 12,
    foulsAway: 6,
    cardsHome: 2,
    cardsAway: 1,
  },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function simulateLiveUpdate(match) {
  const minuteGain = Math.random() < 0.7 ? 1 : 0;
  const scoreChange = Math.random();
  if (match.minute >= 90) {
    return {
      ...match,
      live: false,
      minute: 90,
    };
  }

  const next = {
    ...match,
    minute: Math.min(90, match.minute + minuteGain),
    possessionHome: clamp(match.possessionHome + Math.floor(Math.random() * 7 - 3), 35, 65),
  };
  next.possessionAway = 100 - next.possessionHome;

  if (scoreChange < 0.12) {
    if (Math.random() < 0.55) next.homeScore += 1;
    else next.awayScore += 1;
  }
  if (scoreChange < 0.2) next.shotsHome += Math.floor(Math.random() * 3);
  if (scoreChange > 0.8) next.shotsAway += Math.floor(Math.random() * 2);
  next.foulsHome += Math.random() < 0.25 ? 1 : 0;
  next.foulsAway += Math.random() < 0.2 ? 1 : 0;
  next.cardsHome += Math.random() < 0.06 ? 1 : 0;
  next.cardsAway += Math.random() < 0.08 ? 1 : 0;
  next.live = next.minute < 90 && Math.random() > 0.005;
  return next;
}

export function buildProbabilities(match) {
  const goalBias = (match.homeScore - match.awayScore) * 10;
  const possessionBias = (match.possessionHome - match.possessionAway) * 0.3;
  const shotBias = (match.shotsHome - match.shotsAway) * 0.35;
  const homeChance = clamp(45 + goalBias + possessionBias + shotBias, 5, 92);
  const awayChance = clamp(100 - homeChance - 4, 2, 90);
  const drawChance = clamp(100 - homeChance - awayChance, 4, 15);
  return { home: Math.round(homeChance), away: Math.round(awayChance), draw: Math.round(drawChance) };
}
