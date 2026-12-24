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
    homes: { lake: 'Spring Lake', max: 3 },       // owner knows the place: a couple of cottages at the lake's west end, woods everywhere else (aerial photos agree)
    // hills raised for the game beside the road. at = where along the course, lat = metres right of its middle, r = foot radius, h = height, flat = level top
    hills: [{ k: 'dozer', at: .620, lat: 32, r: 17, h: 6.5, flat: 5 }, { k: 'berry', at: .866, lat: 43, r: 27, h: 9, flat: 3 }],
    marks: [
      { k: 'camp', t: 'Arbutus No. 4 Campground', ll: [44.6690, -85.5155] },
      { k: 'ramp', t: 'Spider Lake Boat Ramp', ll: [44.6703, -85.5060] },
    ],
  },
  // Towns. marks: scenery from js/landmarks.js. `ll` = the real spot (moved back from the road only as far as the fence
  // needs); `at`/`lat` = placed for the game, not a claim about where the real thing stands. turn = extra rotation.
  addison: {
    start: [41.9352, -87.9960], look: 'town', theme: { c1: '#1f6b45', c2: '#f0b429' },
    ramps: [{ at: .262, len: 5, h: 2.1 }, { at: .775, len: 5, h: 2.3 }],
    pads: [[.035, 3], [.245, 0], [.385, -3], [.455, 3], [.60, -3], [.758, 0], [.925, 3]],
    boxes: [.075, .195, .425, .63, .85],
    bones: [arc(.055, -4), arc(.145, 4), arc(.295, 0), arc(.395, 4), arc(.50, 0), arc(.565, -3), arc(.70, 4), arc(.805, 0), arc(.95, -4)],
    marks: [
      { k: 'townhall', t: 'ADDISON VILLAGE HALL', ll: [41.93307, -87.99206] }, { k: 'library', t: 'ADDISON PUBLIC LIBRARY', ll: [41.93400, -87.99440] },
      { k: 'firehouse', t: 'ADDISON FIRE STATION 1', ll: [41.92706, -87.98979] }, { k: 'church', t: 'SAINT PAUL', ll: [41.93168, -87.99045] },
      { k: 'school', t: 'INDIAN TRAIL JR HIGH', ll: [41.93450, -87.99750], c1: '#2f6f9f', c2: '#23313f' }, { k: 'gazebo', ll: [41.92837, -88.00547] }, { k: 'playground', ll: [41.92705, -87.99422] },
      { k: 'museum', t: 'HISTORICAL MUSEUM', ll: [41.93260, -87.99120] }, { k: 'church', t: 'BIBLE CHURCH', ll: [41.92080, -87.98844] }, { k: 'church', t: 'PRESBYTERIAN CHURCH', ll: [41.93281, -88.00312] },
      { k: 'gasstation', t: 'GAS', ll: [41.93241, -87.98930], c1: '#1f6b45', c2: '#f0b429' }, { k: 'hotdogs', t: 'RED HOTS', ll: [41.93367, -87.99150] }, { k: 'diner', t: 'DOG DISH DINER', ll: [41.93700, -88.00084] },
      { k: 'watertower', t: 'ADDISON', at: .335, lat: 34 }, { k: 'fountain', ll: [41.93212, -87.99016] }, { k: 'theater', t: 'NOW SHOWING: FETCH', at: .665, lat: -28 },
    ],
  },
  bensenville: {
    start: [41.9500, -87.9396], look: 'town', theme: { c1: '#24507a', c2: '#d8432f', planes: 1, train: 1 }, downtown: [[.13, .162, -1], [.18, .225, 1], [.24, .345, -1]], // the railroad runs between Main St and Green St: that side stays open
   
    ramps: [{ at: .515, len: 5, h: 2.3 }, { at: .80, len: 5, h: 2.1 }],
    pads: [[.04, -3], [.19, 3], [.275, -3], [.40, 3], [.498, 0], [.70, 3], [.783, 0], [.94, -3]],
    boxes: [.09, .30, .45, .63, .85],
    bones: [arc(.06, 3), arc(.12, -4), arc(.32, 4), arc(.42, -4), arc(.55, 0), arc(.60, 4), arc(.72, -4), arc(.83, 0), arc(.96, 4)],
    marks: [
      { k: 'depot', t: 'BENSENVILLE', ll: [41.95690, -87.94186] }, { k: 'townhall', t: 'BENSENVILLE VILLAGE HALL', ll: [41.95620, -87.94124] }, { k: 'theater', t: 'BENSENVILLE THEATRE', at: .148, lat: -26 },
      { k: 'library', t: 'BENSENVILLE LIBRARY', ll: [41.95217, -87.95281] }, { k: 'school', t: 'BLACKHAWK MIDDLE SCHOOL', ll: [41.95060, -87.95395], c1: '#8a1f2b', c2: '#23272e' }, { k: 'school', t: 'TIOGA SCHOOL', ll: [41.94859, -87.94391], c1: '#24507a', c2: '#24507a' },
      { k: 'church', t: 'BIBLE CHURCH', ll: [41.95043, -87.94007] }, { k: 'church', t: 'PEACE CHURCH', ll: [41.95364, -87.94146] }, { k: 'firehouse', t: 'FIRE STATION 1', ll: [41.94575, -87.94027] },
      { k: 'gasstation', t: 'GAS', ll: [41.95471, -87.93937], c1: '#24507a', c2: '#d8432f' }, { k: 'gazebo', ll: [41.95843, -87.94908] }, { k: 'playground', ll: [41.95408, -87.94813] }, { k: 'fountain', ll: [41.94958, -87.95227] },
      { k: 'watertower', t: 'BENSENVILLE', at: .345, lat: 36 }, { k: 'diner', t: 'RUNWAY DINER', at: .86, lat: 24 }, { k: 'icecream', t: 'ICE CREAM', at: .735, lat: 22 },
    ],
  },
  oswego: { // school colours: orange and navy (owner)
    start: [41.6842, -88.3521], look: 'town', theme: { c1: '#e8731f', c2: '#1d2f63' }, downtown: [[.93, .11]],
    ramps: [{ at: .20, len: 5, h: 2.0 }, { at: .565, len: 5, h: 2.6 }, { at: .84, len: 5, h: 1.9 }],
    pads: [[.10, 3], [.183, 0], [.29, -3], [.40, 3], [.47, -3], [.547, 0], [.66, 3], [.78, -3], [.945, 0]],
    boxes: [.13, .30, .435, .69, .87],
    bones: [arc(.015, 0), arc(.115, -4), arc(.235, 0), arc(.33, 4), arc(.42, -4), arc(.50, 4), arc(.605, 0), arc(.73, -4), arc(.80, 4), arc(.93, -3)],
    marks: [
      { k: 'school', t: 'OSWEGO HIGH SCHOOL', at: .515, lat: -30, c1: '#e8731f', c2: '#1d2f63' }, { k: 'stadium', t: 'KEN PICKERILL STADIUM', at: .425, lat: -32, c1: '#e8731f', c2: '#1d2f63' },
      { k: 'library', t: 'OSWEGO PUBLIC LIBRARY', ll: [41.68505, -88.35083] }, { k: 'schoolold', t: 'LITTLE WHITE SCHOOL', ll: [41.68261, -88.34884] }, { k: 'church', t: 'GOOD SHEPHERD', ll: [41.68284, -88.35196] },
      { k: 'icecream', t: 'ICE CREAM', ll: [41.68300, -88.35300] }, { k: 'gazebo', ll: [41.68399, -88.35056] }, { k: 'school', t: 'EAST VIEW ACADEMY', ll: [41.68240, -88.34360], c1: '#3b6a8a', c2: '#3a3f45' },
      { k: 'gasstation', t: 'GAS', at: .305, lat: -26, c1: '#1d2f63', c2: '#e8731f' }, { k: 'gasstation', t: 'GAS', ll: [41.67790, -88.34818], c1: '#b3263a', c2: '#ffffff' }, { k: 'fountain', at: .955, lat: 20 },
      { k: 'watertower', t: 'OSWEGO', at: .64, lat: -36 }, { k: 'diner', t: 'DOG DISH DINER', at: .775, lat: -24 }, { k: 'playground', at: .60, lat: 26 }, { k: 'hotdogs', t: 'RED HOTS', at: .46, lat: 22 },
    ],
  },
  yorkville: {
    start: [41.6460, -88.4462], look: 'town', theme: { c1: '#b3263a', c2: '#24507a' }, downtown: [[.765, .872], [.955, .03]],
    ramps: [{ at: { trail: 5 }, len: 5, h: 1.9 }, { glide: true, len: 7, h: 2.6 }, { at: .70, len: 5, h: 2.1 }],
    pads: [[.03, 3], [.135, -3], [.31, 3], [.385, -3], [{ trail: 28 }, 0], [.625, -3], [.683, 0], [.86, 3], [.965, -3]],
    boxes: [.07, .19, .40, .64, .80, .955],
    bones: [arc(.045, -4), arc(.16, 4), arc(.215, -4), arc(.32, -4), arc(.42, 4), arc(.572, 0, 4), arc(.735, 0), arc(.775, 4), arc(.90, 0, 8)],
    marks: [
      { k: 'courthouse', t: 'KENDALL COUNTY COURTHOUSE', ll: [41.64041, -88.44810] }, { k: 'theater', t: "FOX RIVER'S EDGE", ll: [41.64164, -88.44725] }, { k: 'gazebo', ll: [41.64620, -88.44632] },
      { k: 'whitewater', ll: [41.64284, -88.44340], wet: 1, free: 1 }, { k: 'whitewater', at: .915, lat: 38, wet: 1 }, { k: 'school', t: 'PARKVIEW ACADEMY', ll: [41.64871, -88.44855], c1: '#24507a', c2: '#7a2f2f' },
      { k: 'icecream', t: 'ICE CREAM', ll: [41.64234, -88.44508] }, { k: 'hotdogs', t: 'HOT DOGS & LEMONADE', ll: [41.64262, -88.44694] }, { k: 'playground', at: .66, lat: 22 },
      { k: 'church', t: 'NEW HOPE', at: .805, lat: 26 }, { k: 'townhall', t: 'VAN EMMON CENTER', ll: [41.64100, -88.44600] }, { k: 'watertower', t: 'YORKVILLE', at: .335, lat: -34 },
      { k: 'fountain', at: .055, lat: 20 }, { k: 'gasstation', t: 'GAS', at: .75, lat: 26, c1: '#b3263a', c2: '#24507a' }, { k: 'library', t: 'LIBRARY', at: .40, lat: 28 }, { k: 'firehouse', t: 'FIRE DEPT', at: .20, lat: -26 },
    ],
  },
};
