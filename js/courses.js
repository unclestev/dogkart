// Course list. `ready: false` would show a course as chosen but not built.
export const COURSES = [
  { id: 'springlake', name: 'Spring Lake', place: 'Traverse City, MI', roads: 'Arbutus Lake, Weber, Harolds, Hobbs', ready: true },
  { id: 'addison', name: 'Addison', place: 'Illinois', roads: 'Lake, Addison, Lincoln, Diversey, Mill', ready: true },
  { id: 'bensenville', name: 'Bensenville', place: 'Illinois', roads: 'York, Main, Green, Church, Jefferson', ready: true },
  { id: 'oswego', name: 'Oswego', place: 'Illinois', roads: 'Main, Jefferson, Chicago, Route 71, Washington', ready: true },
  { id: 'yorkville', name: 'Yorkville', place: 'Illinois', roads: 'Bridge, Somonauk, Spring, McHugh, Van Emmon', ready: true },
  // won, not given: first place on `after` opens it. Its path is invented; the lake around it is real.
  { id: 'lakeshore', name: 'Spring Lake Shore', place: 'Off road, Traverse City, MI', roads: 'A path around the lake', ready: true, after: 'springlake' },
];
