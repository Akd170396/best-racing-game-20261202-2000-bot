// Nusantara Rush — configuration: world size, race rules, track control points
// and the four-car starting grid. All numbers are tuned for a 1280x720 canvas.

export const WORLD = { width: 1920, height: 1080 };

export const RACE = {
  laps: 3,
  trackHalfWidth: 62, // half the asphalt width, in world units
  kerbWidth: 12,
  maxSpeed: 620, // world units per second at full throttle on asphalt
  offTrackSpeed: 300, // speed cap while on grass or sand
  accel: 520,
  brake: 900,
  reverseSpeed: 180,
  steerRate: 2.9, // radians per second at full lock, scaled by speed
  grip: 6.5, // how fast velocity aligns with heading
  driftGrip: 2.6, // grip while handbraking (Space)
  boostSpeed: 860,
  boostPadLength: 90,
  countdownSeconds: 3,
};

// Control points of the "Kepulauan" circuit: a coastal loop with a long beach
// straight, a tight harbour hairpin, S-curves through the palm grove and a
// sweeping final bend back onto the start/finish straight. The loop is closed
// (last point connects back to the first) and smoothed with Catmull-Rom.
export const TRACK_POINTS = [
  [360, 830], [700, 900], [1080, 880], [1420, 830], [1640, 700],
  [1700, 470], [1560, 300], [1290, 260], [1150, 380], [1010, 300],
  [760, 210], [480, 260], [300, 420], [260, 620],
];

// Two boost pads, placed on the long straights so a good line pays off.
export const BOOST_PADS = [
  { at: 0.16, width: 1.0 }, // beach straight
  { at: 0.62, width: 1.0 }, // palm-grove straight
];

// The four cars: the player (Komodo merah) and three rivals, each with its
// own silhouette colour, top speed and cornering nerve.
export const CARS = [
  { id: 'player', name: 'KOMODO', color: '#e33e2b', dark: '#8f1d12', top: 1.0, nerve: 1.0, offset: 0 },
  { id: 'rival-1', name: 'GARUDA', color: '#f2a007', dark: '#8a5c00', top: 0.985, nerve: 0.96, offset: -26 },
  { id: 'rival-2', name: 'CENDRAWASIH', color: '#2b7de3', dark: '#144a8f', top: 0.97, nerve: 0.99, offset: 26 },
  { id: 'rival-3', name: 'ORCA', color: '#22b573', dark: '#0d5c36', top: 0.955, nerve: 0.93, offset: -52 },
];

// Scenery seeded once so the palm grove, beach huts and buoys never move.
export const SCENERY_SEED = 20261202;
