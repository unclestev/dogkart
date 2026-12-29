// Surface detail for the scenery: small pictures made in code and used by the shaders, so grass, leaves, walls, roofs and glass are never flat colour.
import * as THREE from '../vendor/three/three.module.min.js';
/** What a shape in a Builder is made of (its `mt`). Anything left out is plain. */
export const MT = { plain: 0, brick: 1, siding: 2, roof: 3, metal: 4, glass: 5 };
export const FONT = '"Overpass", "Highway Gothic", "Segoe UI", Arial, sans-serif';
const EVEN = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : -\s*1\.0/, '1.0');     // thin leaves and blades: both faces are lit alike
const maker = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let noise = null, walls = null, leaf = null;
const tile = (d, n, o = {}) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
function noiseTex() { // tiles; r = fine grain, g = blades/leaf clumps, b = broad patches
  if (noise) return noise; const n = 256, d = new Uint8Array(n * n * 4), rnd = maker(7), grid = k => { const g = Array.from({ length: k * k }, rnd); return (x, y) => { x = x / n * k; y = y / n * k; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[((b % k + k) % k) * k + (a % k + k) % k]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const a = grid(128), b = grid(64), c = grid(28), e = grid(12), f = grid(5); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 255 * (a(x, y) * .6 + rnd() * .4); d[i + 1] = 255 * Math.min(1, Math.max(0, (b(x, y) * .5 + c(x, y) * .5 - .5) * 1.9 + .5)); d[i + 2] = 255 * Math.min(1, Math.max(0, (e(x, y) * .6 + f(x, y) * .4 - .5) * 1.7 + .5)); d[i + 3] = 255; }
  return noise = tile(d, n);
}
function wallTex() { // tiles every 2.56 m, 1 cm a dot; one pattern per channel, 128 = leave the colour alone: brick, lap siding, shingles, ribbed metal
  if (walls) return walls; const n = 256, d = new Uint8Array(n * n * 4), rnd = maker(11), grain = Array.from({ length: n * n }, rnd), tone = (k, m) => Array.from({ length: k * m }, rnd), b = tone(8, 16), s = tone(8, 12);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, g = (grain[y * n + x] - .5) * 16;
    { const r = y >> 4, X = (x + (r & 1) * 16) % n, u = X % 32, v = y % 16, mortar = u < 2 || v < 2; d[i] = mortar ? 168 + g : 104 + b[(r % 16) * 8 + (X >> 5)] * 44 + g + (v < 4 ? -14 : v > 13 ? 12 : 0); }
    { const v = y % 20.48; d[i + 1] = (v > 18.6 ? 78 : v > 17.4 ? 104 : 122 + v * .75) + g * .35; }
    { const r = Math.floor(y / 21.34), X = (x + (r % 2) * 16) % n, v = y % 21.34, u = X % 32; d[i + 2] = v < 3 ? 66 : 100 + s[(r % 12) * 8 + (X >> 5)] * 40 + g * 1.4 - (u < 2 ? 30 : 0); }
    { const u = x % 21.34 / 21.34; d[i + 3] = 118 + Math.sin(u * 6.283) * 30 + (u > .9 ? -34 : 0) + g * .3; } }
  return walls = tile(d, n);
}
/** Leaves for the outside of a tree: the lower left quarter is solid (trunks and the inside of the crown use it), the rest holds sprays of leaves. */
function leafTex() {
  if (leaf) return leaf; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }), rnd = maker(23);
  for (const [ox, oy] of [[128, 0], [128, 128], [0, 0]]) for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 47, l = 150 + Math.floor(rnd() * 105); x.save(); x.translate(ox + 64 + Math.cos(a) * r, oy + 64 + Math.sin(a) * r); x.rotate(a + (rnd() - .5) * 1.8); x.fillStyle = `rgb(${l},${l},${l})`; x.beginPath(); x.ellipse(0, 0, 13, 7, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(70,80,60,.35)'; x.fillRect(-10, -.7, 20, 1.4); x.restore(); }
  const p = x.getImageData(0, 0, n, n).data, d = new Uint8Array(n * n * 4); for (let Y = 0; Y < n; Y++) for (let X = 0; X < n; X++) { const i = (Y * n + X) * 4, j = ((n - 1 - Y) * n + X) * 4, solid = X < 128 && Y < 128, a = p[j + 3]; for (let k = 0; k < 3; k++) d[i + k] = solid ? 214 : a > 20 ? p[j + k] : 200; d[i + 3] = solid ? 255 : a; }
  return leaf = tile(d, n, { clamp: 1 });
}
// ---- what each surface does to its colour. vW = place in the world, vN = which way it faces ----
const SKY = 'vec3 skyAt(vec3 r){vec3 c=mix(vec3(.72,.88,.97),vec3(.10,.36,.80),smoothstep(0.,.75,r.y));float q=texture2D(detail,r.xz/(abs(r.y)+.35)*.055).b;c=mix(c,vec3(1.),smoothstep(.52,.8,q)*.75*smoothstep(.02,.2,r.y));return mix(vec3(.17,.30,.16),c,smoothstep(-.02,.09,r.y));}';
const HOW = {
  // ground that runs on under clear water: moving light on the sand, and blue-green with depth
  bed: 'vec3 n1=texture2D(detail,vW.xz*.31).rgb,n2=texture2D(detail,vW.xz*.021).rgb;diffuseColor.rgb*=1.+(n1.g-.5)*.4+(n1.r-.5)*.22+(n2.b-.5)*.3;float dp=lvl-vW.y;if(dp>0.){vec2 p=vW.xz*.13;float a=texture2D(detail,p+clock*vec2(.011,.008)).b,b=texture2D(detail,p*1.27-clock*vec2(.009,.012)).b,k=max(0.,1.-abs(a-b)*6.);diffuseColor.rgb*=1.+.6*k*k*exp(-dp*.4)*smoothstep(0.,.3,dp);diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.62,.95,.93),min(1.,dp*.6)),vec3(.012,.13,.2),1.-exp(-dp*.27));}else diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,.22,-dp));',
  clear: '',
  grass: 'vec3 n1=texture2D(detail,vW.xz*.31).rgb,n2=texture2D(detail,vW.xz*.021).rgb;float k=(n1.g-.5)*.46+(n1.r-.5)*.24;diffuseColor.rgb*=1.+k+(n2.b-.5)*.36;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.24,1.12,.6),smoothstep(.55,.9,n2.g)*.4);',
  leaf: 'vec2 lu=vW.xz*.33+vW.y*vec2(.29,.37);vec3 n1=texture2D(detail,lu).rgb;float k=n1.g*.75+n1.r*.25;diffuseColor.rgb*=.66+k*.74;diffuseColor.rgb+=vec3(.05,.07,0.)*smoothstep(.6,.9,k);',
  wall: `vec3 N=normalize(vN);if(vMt<.5||vMt>5.5){vec2 lu=vW.xz*.4+vW.y*vec2(.05,.55);diffuseColor.rgb*=.93+texture2D(detail,lu).r*.14;}else if(vMt<4.5){vec2 h=normalize(vec2(N.z,-N.x)+1e-5);vec2 wu=vec2(dot(vW.xz,h),vW.y/max(.3,sqrt(1.-N.y*N.y)));if(abs(N.y)>.96)wu=vW.xz;vec4 w=texture2D(walls,wu/2.56);float a=vMt<1.5?w.r:vMt<2.5?w.g:vMt<3.5?w.b:w.a;a*=1.9922;vec3 t=vec3(a);if(vMt<1.5)t=mix(vec3(a*.98,a*.95,a*.93),vec3(a)*vec3(1.05,1.04,1.02),smoothstep(1.2,1.32,a));diffuseColor.rgb*=t;diffuseColor.rgb*=.86+texture2D(detail,vec2(wu.x*.05,vW.y*.035)).b*.28;}else{vec3 E=normalize(vW-cameraPosition),R=reflect(E,N);float f=pow(1.-clamp(-dot(E,N),0.,1.),2.4);glassGlow=skyAt(R)*(.30+.62*f);diffuseColor.rgb*=.38;}`,
  road: 'vec3 n1=texture2D(detail,vW.xz*.47).rgb,n2=texture2D(detail,vW.xz*.027).rgb;diffuseColor.rgb*=.88+n1.r*.24+(n2.b-.5)*.24;',
  water: '',
  get canopy() { return this.leaf + 'diffuseColor.rgb*=.68;'; },      // trees further off: solid crowns, much quicker to draw
};
const COMMON = 'varying vec3 vW;uniform sampler2D detail;', PUT = 'vec4 dW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ndW=instanceMatrix*dW;\n#endif\nvW=(modelMatrix*dW).xyz;';
export function detail(m, how, lvl = 0) {
  const wall = how === 'wall', clear = how === 'clear', bed = how === 'bed', wet = how === 'water' || clear, green = how === 'leaf'; if (green) { m.map = leafTex(); m.alphaTest = .42; m.side = THREE.DoubleSide; }
  m.onBeforeCompile = s => { s.uniforms.detail = { value: noiseTex() }; if (bed) { s.uniforms.clock = clock; s.uniforms.lvl = { value: lvl }; } if (wall) s.uniforms.walls = { value: wallTex() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + (wall ? 'attribute float mt;varying float vMt;varying vec3 vN;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + PUT + (wall ? 'vMt=mt;vec3 dN=normal;\n#ifdef USE_INSTANCING\ndN=mat3(instanceMatrix)*dN;\n#endif\nvN=mat3(modelMatrix)*dN;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + (bed ? 'uniform float clock,lvl;' : '') + (wall || wet ? SKY : '') + (wall ? 'uniform sampler2D walls;varying float vMt;varying vec3 vN;' : '')).replace('#include <color_fragment>', '#include <color_fragment>\n' + (wall ? 'vec3 glassGlow=vec3(0.);' : '') + '{' + HOW[how] + '}');
    if (green) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', EVEN);
    if (wall) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=glassGlow;\n#include <opaque_fragment>');
    // sunlight glowing through the leaves when you look towards the sun
    if (green) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{vec3 E=normalize(vW-cameraPosition);float b=pow(max(0.,dot(E,normalize(vec3(.55,.55,.35)))),3.);outgoingLight+=diffuseColor.rgb*vec3(1.0,1.05,.35)*b*.55;}\n#include <opaque_fragment>');
    if (wet) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{vec3 E=normalize(vW-cameraPosition),n=normalize(vec3(texture2D(normalMap,vNormalMapUv).x-.5,3.2,texture2D(normalMap,vNormalMapUv).y-.5));float f=' + (clear ? '.05+.62*pow(1.-clamp(-dot(E,n),0.,1.),4.5)' : '.12+.88*pow(1.-clamp(-dot(E,n),0.,1.),3.)') + ';outgoingLight=mix(outgoingLight,skyAt(reflect(E,n)),f*.85);' + (clear ? 'diffuseColor.a=.1+.9*min(1.,f*1.1);' : '') + '}\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'detail' + how; return m;
}
/** For signs: the writing reads the right way round from behind too. */
export function bothSides(m) { m.side = THREE.DoubleSide; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec2 sUv=gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y);vec4 sCol=texture2D(map,sUv);diffuseColor*=sCol;'); }; m.customProgramCacheKey = () => 'bothSides'; return m; }
/** Things that move by themselves: 'sway' = grass in the wind, 'cheer' = a crowd bouncing (each at its own moment). Share one clock. */
const s0 = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', EVEN); }; };
export const clock = { value: 0 };
export function moving(m, how) { m.onBeforeCompile = s => { s.uniforms.clock = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float clock;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (how === 'sway' ? 'float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;transformed.xz+=vec2(sin(clock*1.9+ph),cos(clock*1.5+ph))*.1*position.y;' : 'float ph=instanceMatrix[3].x*3.7+instanceMatrix[3].z*2.3;transformed.y+=abs(sin(clock*(5.+fract(ph)*2.)+ph))*.22;')); }; if (how === 'sway') s0(m); m.customProgramCacheKey = () => 'moving' + how; return m; }
/** Film look: a touch more colour and contrast than the plain picture. Set once, before anything is drawn. */
export function grade(R) { THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{\s*return color;\s*\}/, 'vec3 CustomToneMapping(vec3 color){color=NeutralToneMapping(color);float l=dot(color,vec3(.2126,.7152,.0722));color=max(vec3(0.),mix(vec3(l),color,1.08));vec3 s=color*color*(3.-2.*color);return mix(color,s,.16);}'); R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 1.05; }
