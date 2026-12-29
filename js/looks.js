// How each dog looks: coat colours and fur. Kept apart from dogs.js, which holds the race stats and is copied to the arcade's referee; nothing here touches a race.
// skin: the coat's picture, model: the shape (none: the Labrador itself), name: shown instead of the one in dogs.js; bump: the picture for fine surface detail (null: none).
// coat: base, under (chest/belly), pattern, extra colour. fur: longest hairs. dens: hairs per unit. comb: how flat the hair lies.
const LOOK = {
  golden: { skin: 'golden', model: 'golden-real', bump: 'golden-normal', coat: ['#c17f36', '#e3b673', 'solid'], earC: '#a5662a', fur: .05, dens: 62, comb: 1.7 },
  shepherd: { skin: 'shepherd', model: 'shepherd-lab', coat: ['#a8713a', '#c99a60', 'saddle', '#15110f'], earC: '#2c211a', fur: .036, dens: 66, comb: 1.6 },
  frenchie: { skin: 'frenchie', model: 'frenchie-lab', coat: ['#8b8580', '#cfc8bd', 'patch', '#e9e4da'], earC: '#7b7570', fur: .009, dens: 95, comb: 1.6 },
  dachshund: { skin: 'dachshund', model: 'dachshund-lab', coat: ['#6f2f14', '#96502a', 'solid'], earC: '#54220e', fur: .009, dens: 95, comb: 1.6 },
  husky: { skin: 'husky', model: 'husky-real', bump: null, coat: ['#444c55', '#f0f0ec', 'husky'], earC: '#353c44', fur: .044, dens: 64, comb: 1.3 },
  corgi: { skin: 'corgi', model: 'corgi-real', bump: null, coat: ['#b96f2c', '#f7f0e2', 'corgi'], earC: '#a86224', fur: .03, dens: 68, comb: 1.5 },
  poodle: { skin: 'poodle', model: 'poodle-lab', coat: ['#eadfce', '#f4ecdf', 'solid'], earC: '#dccdb8', fur: .034, dens: 34, comb: 0 },
  pitbull: { skin: 'pitbull', model: 'pitbull-real', bump: 'pitbull-normal', coat: ['#5d6a78', '#e2e4e6', 'patch', '#ebedee'], earC: '#4f5b67', fur: .008, dens: 95, comb: 1.6 },
  yellowlab: { skin: 'yellow', coat: ['#dcbb7c', '#efdcb2', 'solid'], earC: '#c59f5c', fur: .015, dens: 84, comb: 1.8 },
  blacklab: { skin: 'black', coat: ['#19191b', '#202023', 'solid'], earC: '#0e0e10', fur: .015, dens: 84, comb: 1.8 },
  smokelab: { skin: 'smoke', coat: ['#4f5257', '#63676d', 'solid'], earC: '#3f4247', fur: .015, dens: 84, comb: 1.8 },
  // the owner's own dog: mostly black, copper brindling, left front leg white half way up
  mutt: { skin: 'mutt', model: 'mutt-lab', coat: ['#1a1614', '#1f1916', 'brindle', '#8f4a20'], earC: '#110e0d', fur: .014, dens: 84, comb: 1.8 },
  bulldog: { skin: 'bulldog', model: 'bulldog-lab', coat: ['#eeeae2', '#f6f2ea', 'patch', '#8a5a36'], earC: '#8a5a36', fur: .008, dens: 95, comb: 1.6 },
  boxer: { skin: 'boxer', model: 'boxer-real', bump: 'boxer-normal', coat: ['#6d3c20', '#f0ebe0', 'mask', '#1d1614'], earC: '#5c3119', fur: .008, dens: 95, comb: 1.6 },
  mastiff: { name: 'Spanish Mastiff', skin: 'spanish', model: 'spanish-real', bump: null, coat: ['#bd9155', '#cfa76d', 'mask', '#1d1715'], earC: '#1d1715', fur: .01, dens: 90, comb: 1.6 },
};
export const look = D => ({ ...D, ...LOOK[D.id] });
