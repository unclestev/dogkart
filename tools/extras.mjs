// The invented, kart-racing layer of each course. Positions are a fraction of the lap (0..1) or {trail: n},
// n samples (2 m each) into the invented jump stretch. Lateral positions are metres, + is right.
const arc = (at, lat, n = 5) => [at, lat, n];
export const EXTRAS = {
  springlake: {
    start: [44.6572, -85.5107],                   // Arbutus Lake Rd
    look: 'northwoods',
    ramps: [{ at: { trail: 6 }, len: 5, h: 2.1 }, { at: { trail: 27 }, len: 5, h: 2.4 }, { at: .74, len: 5, h: 1.8 }],
    pads: [[.085, -3], [.30, 3], [{ trail: 1 }, 0], [.52, 3.5], [.60, -3.5], [.735, 0], [.90, 3]],
    boxes: [.10, .33, .50, .68, .85],
    bones: [arc(.05, 0), arc(.16, -4), arc(.24, 4), arc({ trail: 18 }, 0, 4), arc(.46, 4), arc(.56, -4), arc(.64, 0), arc(.80, 4), arc(.94, -3)],
    marks: [
      { k: 'camp', t: 'Arbutus No. 4 Campground', ll: [44.6690, -85.5155] },
      { k: 'ramp', t: 'Spider Lake Boat Ramp', ll: [44.6703, -85.5060] },
    ],
  },
};
