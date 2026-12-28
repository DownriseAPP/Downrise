// Voorbereiding op REPUP Premium. Zolang het abonnement niet bestaat (live: false) heeft iedereen alles.
// Premium raakt bewust nooit XP, ranks, leaderboards of duels: geen pay-to-win.
export const PREMIUM = { live: false };
export const FEATURES = {
  analysis: ['Uitgebreide techniekanalyse over tijd', 'Detailed technique analysis over time'],
  programs: ['Extra trainingsprogramma’s', 'Extra training programmes'],
  history: ['Statistieken ouder dan 12 maanden', 'Statistics older than 12 months'],
  themes: ['Extra profielthema’s', 'Extra profile themes'],
  badges: ['Premium-badges, zonder XP', 'Premium badges, without XP'],
};
export const isPremium = (ent, now = Date.now()) => ent?.plan === 'premium' && (!ent.valid_until || new Date(ent.valid_until).getTime() > now);
export const can = (feature, ent) => !!FEATURES[feature] && (!PREMIUM.live || isPremium(ent));
