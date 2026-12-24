// The real roads each course follows. `via` points are [lat, lon] and snap to the nearest real road node;
// the tool then follows real roads between them. `jump: true` marks a stretch that is NOT a real road
// (from the point before it to that point): it is invented for the game.
export const ROUTES = {
  springlake: {
    name: 'Spring Lake', place: 'Traverse City, Michigan', lap: 1750,
    via: [
      { p: [44.65999, -85.51090] },                 // Arbutus Lake Rd, west of Spring Lake
      { p: [44.66900, -85.50772] },                 // Weber Rd
      { p: [44.66661, -85.50104] },                 // end of Weber Rd
      { p: [44.66947, -85.50040], jump: true },     // dirt trail (invented) to Harolds Rd
      { p: [44.66509, -85.49241] },                 // Hobbs Hwy
      { p: [44.65299, -85.50864] },                 // back to Arbutus Lake Rd
    ],
  },
  addison: {
    name: 'Addison', place: 'Addison, Illinois', lap: 2050,
    via: [
      { p: [41.93845, -88.00337] },                 // Lake St at Mill Rd
      { p: [41.93191, -87.98868] },                 // Addison Rd
      { p: [41.91994, -87.98872] },                 // Fullerton Ave
      { p: [41.91984, -87.99415] },                 // Hale St, then Dale Dr and Lincoln Ave
      { p: [41.92688, -87.99573] },                 // Diversey Ave
      { p: [41.92657, -88.00341] },                 // Mill Rd
    ],
  },
  bensenville: {
    name: 'Bensenville', place: 'Bensenville, Illinois', lap: 2000,
    via: [
      { p: [41.94594, -87.93961] },                 // York Rd at Jefferson St
      { p: [41.95690, -87.93962] },                 // Main St, beside the railroad
      { p: [41.95734, -87.94258] },                 // Addison St
      { p: [41.95587, -87.94255] },                 // Green St
      { p: [41.95759, -87.94927] },                 // Church Rd
      { p: [41.94564, -87.95298] },                 // Jefferson St
    ],
  },
  oswego: { // owner asked for downtown and Oswego High School (2026-12-24)
    name: 'Oswego', place: 'Oswego, Illinois', lap: 2050,
    via: [
      { p: [41.683481, -88.352693] },               // Washington St at Main St, downtown
      { p: [41.685103, -88.351266] },               // Main St to Jefferson St
      { p: [41.684601, -88.350158] },               // Chicago Rd
      { p: [41.687088, -88.339528] },               // Route 71, past Oswego High School
      { p: [41.677466, -88.348169] },               // Washington St back into downtown
    ],
  },
  yorkville: {
    name: 'Yorkville', place: 'Yorkville, Illinois', lap: 2000,
    via: [
      { p: [41.64136, -88.44694] },                 // Bridge St, about to cross the Fox River
      { p: [41.64897, -88.44576] },                 // Somonauk St
      { p: [41.64887, -88.44034] },                 // Freemont St
      { p: [41.64780, -88.44043] },                 // Spring St
      { p: [41.64765, -88.43737] },                 // McHugh Rd
      { p: [41.64542, -88.43789] },                 // Main St
      { p: [41.64082, -88.43826], jump: true },     // river jump (invented) to Van Emmon St
    ],
  },
};
