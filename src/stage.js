// Stages stand alone: each has its own place, light, army and mega ships. ?stage=<id> picks one; the coast is the default.
// Names here are placeholders for Jacob to approve.
const Q = new URLSearchParams(location.search);
export const STAGES = {
  coast: {
    /* files: how many files and sounds this stage loads, counted by tools/qa/loadbar.mjs, so the loading bar is true. Recount after adding assets */
    id: 'coast', files: 278, hard: 2, name: 'Coastline Fort', blurb: 'Machine Army At Sunset', win: 'Coast Secured', dry: false, music: 'action',
    bolt: [1, 0.08, 0.06], boltHot: [1, 0.55, 0.45], ship: [1, 0.07, 0.04], shipHot: [1, 0.3, 0.12], glow: [1, 0.25, 0.15], wet: [0.92, 0.95, 1], say: {},
    side: { up: 'Shore Gun Under Attack', saved: 'Shore Gun Saved', lost: 'Shore Gun Lost', stat: n => n + ' Of 12 Shore Guns Standing' },
  },
  ufo: {
    id: 'ufo', files: 277, hard: 2.2, name: 'Desert Base', blurb: 'Flying Saucers And Greys', win: 'Skies Cleared', dry: true, music: 'battle',
    /* one colour per side: everything that hurts you is hot magenta, the saucers' own lights are green, you are cyan */
    bolt: [1, 0.05, 0.62], boltHot: [1, 0.55, 0.92], ship: [1, 0.04, 0.6], shipHot: [1, 0.25, 0.85], glow: [0.25, 1, 0.35], wet: [0.5, 0.42, 0.36],
    side: { up: 'Cow Going Up', saved: 'Cow Saved', lost: 'They Took A Cow', stat: n => n + ' Of 18 Cows Safe' },
    say: { 'Walker Surfacing': 'Something Big Is Landing', 'Walker Ashore': 'Giant Grey', 'Walker Down': 'Giant Down', 'Gunship Inbound': 'Saucer Attacking', 'Gunship Down': 'Saucer Down', 'Dropship Down': 'Carrier Down', 'Dropship Down, No Survivors': 'Carrier Down, No Survivors' },
  },
  arctic: {
    id: 'arctic', files: 248, hard: 3.2, name: 'Arctic Radar Station', blurb: 'Mechs Under The Aurora', win: 'Station Secured', dry: true, music: 'fight',
    bolt: [1, 0.1, 0.04], boltHot: [1, 0.6, 0.4], ship: [1, 0.09, 0.03], shipHot: [1, 0.35, 0.12], glow: [1, 0.2, 0.08], wet: [0.86, 0.93, 1.05], dust: [0.84, 0.91, 1.02],
    side: { up: 'Radar Under Attack', saved: 'Radar Saved', lost: 'Radar Lost', stat: n => n + ' Of 12 Radars Standing' },
    say: { 'Walker Surfacing': 'Something Under The Snow', 'Walker Ashore': 'War Mech', 'Walker Down': 'War Mech Down', 'Dropship Down': 'Lander Down', 'Dropship Down, No Survivors': 'Lander Down, No Survivors' },
  },
  city: {
    id: 'city', files: 284, hard: 2.3, name: 'City Under Siege', blurb: 'Robot Army Downtown', win: 'City Saved', dry: true, music: 'burning',
    bolt: [1, 0.08, 0.05], boltHot: [1, 0.55, 0.4], ship: [1, 0.07, 0.04], shipHot: [1, 0.3, 0.12], glow: [1, 0.36, 0.1], wet: [0.6, 0.64, 0.7], dust: [0.42, 0.4, 0.41],
    side: { up: 'Tower Under Attack', saved: 'Tower Saved', lost: 'Tower Coming Down', stat: n => n + ' Of 12 Towers Standing' },
    say: { 'Walker Surfacing': 'Heavy Armor Inbound', 'Walker Ashore': 'War Robot', 'Walker Down': 'War Robot Down', 'Gunship Down': 'Stealth Gunship Down', 'Dropship Down': 'Lander Down', 'Dropship Down, No Survivors': 'Lander Down, No Survivors' },
  },
  grave: {
    id: 'grave', files: 336, hard: 1.2, name: 'Graveyard Hill', blurb: 'The Dead At Moonrise', win: 'The Hill Is Lit', dry: true, music: 'burning',
    bolt: [1, 0.08, 0.05], boltHot: [1, 0.55, 0.4], ship: [1, 0.07, 0.04], shipHot: [1, 0.3, 0.12], glow: [1, 0.3, 0.12], wet: [0.34, 0.33, 0.32], dust: [0.36, 0.33, 0.3], say: {},
    side: { up: 'They Are At A Lantern', saved: 'Lantern Lit', lost: 'Lantern Out: Shoot It', stat: n => n + ' Of 27 Lanterns Lit' },
  },
};
export const STAGE = STAGES[Q.get('stage')] || STAGES.coast, DRY = STAGE.dry, UFO = STAGE.id === 'ufo', ICE = STAGE.id === 'arctic', CITY = STAGE.id === 'city', GRAVE = STAGE.id === 'grave', NIGHT = UFO || ICE || CITY || GRAVE;
