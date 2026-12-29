// The garage. Karts only change the looks: speed and handling come from the dog, so every kart is fair in races and on the leaderboards.
// seat: where the dog's hips go [up, forward]; pipes: where boost flames come out [sideways, up, back]; hold: how far up/forward the paws reach for this kart's wheel
export const KARTS = [
  { id: 'classic', name: 'Classic', note: 'Built for the pack', seat: [.36, -.2], pipes: [.21, .6, -1.24] },
  { id: 'chariot', name: 'Chariot', note: 'By David Jávorcsík', seat: [.47, -.28], pipes: [.3, .55, -1.1] },
  { id: 'bubble', name: 'Bubble', note: 'By Kenney', seat: [.42, -.2], pipes: [.32, .75, -.95] },
  { id: 'racer', name: 'Racer', note: 'By Keith at Fertile Soil', seat: [.38, -.24], pipes: [.3, .45, -1.05] },
  { id: 'tub', name: 'Bathtub', note: 'Somebody rolled in mud', seat: [.42, -.2], pipes: [.2, .48, -1.2] },
  { id: 'hotdog', name: 'Hot Dog', note: 'Do not eat the kart', seat: [.42, -.2], pipes: [.42, .48, -1.28] },
  // earned with medals (js/progress.js). file: the model it borrows; metal: its own finish, which paint does not change
  { id: 'rowboat', name: 'Rowboat', note: 'Straight from the lake', seat: [.42, -.24], pipes: [.14, .5, -1.42], earned: 1 },
  { id: 'gold', name: 'Gold Kart', note: 'Every medal there is', seat: [.36, -.2], pipes: [.21, .6, -1.24], earned: 1, file: 'classic', metal: ['#f2b632', '#fff0c2'] },
];
/** The karts computer dogs drive: only the ones everybody has. */
export const COMMON = KARTS.filter(k => !k.earned).length;
export const kartIndex = id => Math.max(0, KARTS.findIndex(k => k.id === id));
