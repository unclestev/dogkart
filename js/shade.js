// Surface detail for the scenery: one small noise picture, used by the shaders so grass, leaves and walls are never flat colour.
import * as THREE from '../vendor/three/three.module.min.js';
let noise = null;
function noiseTex() { // tiles; r = fine grain, g = blades/leaf clumps, b = broad patches
  if (noise) return noise; const n = 256, d = new Uint8Array(n * n * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, grid = k => { const g = Array.from({ length: k * k }, rnd); return (x, y) => { x = x / n * k; y = y / n * k; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[((b % k + k) % k) * k + (a % k + k) % k]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const a = grid(128), b = grid(64), c = grid(28), e = grid(12), f = grid(5); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 255 * (a(x, y) * .6 + rnd() * .4); d[i + 1] = 255 * Math.min(1, Math.max(0, (b(x, y) * .5 + c(x, y) * .5 - .5) * 1.9 + .5)); d[i + 2] = 255 * Math.min(1, Math.max(0, (e(x, y) * .6 + f(x, y) * .4 - .5) * 1.7 + .5)); d[i + 3] = 255; }
  noise = new THREE.DataTexture(d, n, n); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.anisotropy = 8; noise.needsUpdate = true; return noise;
}
const HOW = {
  grass: 'vec3 n1=texture2D(detail,vW.xz*.31).rgb,n2=texture2D(detail,vW.xz*.021).rgb;float k=(n1.g-.5)*.42+(n1.r-.5)*.2;diffuseColor.rgb*=1.+k+(n2.b-.5)*.34;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.12,.62),smoothstep(.55,.9,n2.g)*.35);',
  leaf: 'vec2 lu=vW.xz*.33+vW.y*vec2(.29,.37);vec3 n1=texture2D(detail,lu).rgb;float k=n1.g*.75+n1.r*.25;diffuseColor.rgb*=.62+k*.8;diffuseColor.rgb+=vec3(.05,.07,0.)*smoothstep(.6,.9,k);',
  wall: 'vec2 lu=vW.xz*.4+vW.y*vec2(.05,.55);vec3 n1=texture2D(detail,lu).rgb;diffuseColor.rgb*=.93+n1.r*.14;',
  road: 'vec3 n1=texture2D(detail,vW.xz*.47).rgb,n2=texture2D(detail,vW.xz*.027).rgb;diffuseColor.rgb*=.9+n1.r*.2+(n2.b-.5)*.2;',
};
export function detail(m, how) {
  m.onBeforeCompile = s => { s.uniforms.detail = { value: noiseTex() }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 dW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ndW=instanceMatrix*dW;\n#endif\nvW=(modelMatrix*dW).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D detail;').replace('#include <color_fragment>', '#include <color_fragment>\n{' + HOW[how] + '}'); };
  m.customProgramCacheKey = () => 'detail' + how; return m;
}
/** For signs: the writing reads the right way round from behind too. */
export function bothSides(m) { m.side = THREE.DoubleSide; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec2 sUv=gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y);vec4 sCol=texture2D(map,sUv);diffuseColor*=sCol;'); }; m.customProgramCacheKey = () => 'bothSides'; return m; }
