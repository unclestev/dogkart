// How each dog looks: coat colours and fur. Kept apart from dogs.js, which holds the race stats and is copied to the arcade's referee; nothing here touches a race.
// coat: base, under (chest/belly), pattern, extra colour. fur: longest hairs. dens: hairs per unit. comb: how flat the hair lies.
const LOOK = {
  golden: { coat: ['#c17f36', '#e3b673', 'solid'], earC: '#a5662a', fur: .05, dens: 62, comb: 1.7 },
  shepherd: { coat: ['#a8713a', '#c99a60', 'saddle', '#15110f'], earC: '#2c211a', fur: .036, dens: 66, comb: 1.6 },
  frenchie: { coat: ['#8b8580', '#cfc8bd', 'patch', '#e9e4da'], earC: '#7b7570', fur: .009, dens: 95, comb: 1.6 },
  dachshund: { coat: ['#6f2f14', '#96502a', 'solid'], earC: '#54220e', fur: .009, dens: 95, comb: 1.6 },
  husky: { coat: ['#444c55', '#f0f0ec', 'husky'], earC: '#353c44', fur: .044, dens: 64, comb: 1.3 },
  corgi: { coat: ['#b96f2c', '#f7f0e2', 'corgi'], earC: '#a86224', fur: .03, dens: 68, comb: 1.5 },
  poodle: { coat: ['#eadfce', '#f4ecdf', 'solid'], earC: '#dccdb8', fur: .034, dens: 34, comb: 0 },
  pitbull: { coat: ['#5d6a78', '#e2e4e6', 'patch', '#ebedee'], earC: '#4f5b67', fur: .008, dens: 95, comb: 1.6 },
  yellowlab: { coat: ['#dcbb7c', '#efdcb2', 'solid'], earC: '#c59f5c', fur: .015, dens: 84, comb: 1.8 },
  blacklab: { coat: ['#19191b', '#202023', 'solid'], earC: '#0e0e10', fur: .015, dens: 84, comb: 1.8 },
  smokelab: { coat: ['#4f5257', '#63676d', 'solid'], earC: '#3f4247', fur: .015, dens: 84, comb: 1.8 },
  // the owner's own dog: mostly black, copper brindling, left front leg white half way up
  mutt: { coat: ['#1a1614', '#1f1916', 'brindle', '#8f4a20'], earC: '#110e0d', fur: .014, dens: 84, comb: 1.8 },
  mastiff: { coat: ['#bd9155', '#cfa76d', 'mask', '#1d1715'], earC: '#1d1715', fur: .01, dens: 90, comb: 1.6 },
};
export const look = D => ({ ...D, ...LOOK[D.id] });
