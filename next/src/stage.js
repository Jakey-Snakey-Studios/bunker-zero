// Stages stand alone: each has its own place, light, army and mega ships. ?stage=<id> picks one; the coast is the default.
// Names here are placeholders for Jacob to approve.
const Q = new URLSearchParams(location.search);
export const STAGES = {
  coast: {
    id: 'coast', name: 'Coastline Fort', blurb: 'Machine Army At Sunset', win: 'Coast Secured', dry: false, music: 'action',
    bolt: [1, 0.08, 0.06], boltHot: [1, 0.55, 0.45], ship: [1, 0.07, 0.04], shipHot: [1, 0.3, 0.12], glow: [1, 0.25, 0.15], wet: [0.92, 0.95, 1], say: {},
  },
  ufo: {
    id: 'ufo', name: 'Desert Base', blurb: 'Flying Saucers And Greys', win: 'Skies Cleared', dry: true, music: 'battle',
    /* one colour per side: everything that hurts you is hot magenta, the saucers' own lights are green, you are cyan */
    bolt: [1, 0.05, 0.62], boltHot: [1, 0.55, 0.92], ship: [1, 0.04, 0.6], shipHot: [1, 0.25, 0.85], glow: [0.25, 1, 0.35], wet: [0.5, 0.42, 0.36],
    say: { 'Walker Surfacing': 'Something Big Is Landing', 'Walker Ashore': 'Giant Grey', 'Walker Down': 'Giant Down', 'Gunship Inbound': 'Saucer Attacking', 'Gunship Down': 'Saucer Down', 'Dropship Down': 'Carrier Down', 'Dropship Down, All Aboard': 'Carrier Down, All Aboard', 'Beach Strike Incoming': 'Orbital Strike Incoming' },
  },
};
export const STAGE = STAGES[Q.get('stage')] || STAGES.coast, DRY = STAGE.dry, UFO = STAGE.id === 'ufo';
