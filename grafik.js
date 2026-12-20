// Sistem grafik: paip render (MSAA, bloom, gred warna), awan, rumput 3D, ladang sawit ber-LOD, VFX.
// Koordinat dunia Three. Kedudukan dalam data Blender ditukar oleh pemanggil (x, z, -y).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- paip render
const GredShader = {
  // ACES sudah menambah kontras & ketepuan; gred dikekalkan ringan supaya warna sepadan rakaman (bukan kartun)
  // rakaman dron berjerebu: ketepuan & kontras sedikit di bawah neutral, hitam diangkat sedikit (kabus), warna hampir neutral
  // rakaman sebenar: asfalt hampir hitam, silara hijau pekat; kontras & ketepuan sedikit di atas neutral, angkat hitam kecil
  // r4: rakaman dron berjerebu tengah hari: ketepuan sedikit di bawah neutral, hitam diangkat (jerebu), kontras hampir neutral
  // r5: ketepuan sedikit lagi ke bawah (sawit & rumput dalam rakaman kurang tepu daripada ACES mentah)
  uniforms: { tDiffuse: { value: null }, uVinyet: { value: 0.08 }, uKontras: { value: 1.02 }, uTepu: { value: 0.94 }, uHangat: { value: 0.0 }, uAngkat: { value: 0.012 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVinyet, uKontras, uTepu, uHangat, uAngkat; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      // linear HDR sebelum OutputPass: kontras di sekitar kelabu tengah, ketepuan, sedikit hangat pada sorotan
      vec3 x = max(c.rgb, 0.0);
      float l = dot(x, vec3(0.2126, 0.7152, 0.0722));
      // ketepuan >1 mengekstrapolasi: warna tepu (teal, kuning) boleh jadi negatif -> pow() = NaN -> hitam dicomot bloom
      x = max(mix(vec3(l), x, uTepu), 0.0);
      x = pow(x / 0.18, vec3(uKontras)) * 0.18;
      x *= vec3(1.0 + uHangat, 1.0, 1.0 - uHangat);
      x += vec3(uAngkat * 0.95, uAngkat, uAngkat * 1.02);   // angkat hitam kelabu-kebiruan (jerebu)
      float d = distance(vUv, vec2(0.5));
      x *= mix(1.0, smoothstep(0.85, 0.25, d), uVinyet);
      gl_FragColor = vec4(x, c.a);
    }`,
};

export function buatPaipRender(renderer, scene, camera, { ringan = false } = {}) {
  if (ringan) {
    return { render: () => renderer.render(scene, camera), setSize() {}, pasCount: 0 };
  }
  const w = innerWidth, h = innerHeight;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.07, 0.5, 0.95);
  composer.addPass(bloom);
  const gred = new ShaderPass(GredShader);
  composer.addPass(gred);
  composer.addPass(new OutputPass());
  return {
    render: () => composer.render(),
    setSize: (W, H) => { composer.setSize(W, H); bloom.resolution.set(W / 2, H / 2); },
    gred, bloom, pasCount: 2,
  };
}

// ---------------------------------------------------------------- awan
export function buatAwan(scene) {
  const u = {
    // r5: kumulus target_jalan bertepi lebih jelas dengan dasar kelabu lebih gelap; liputan sedikit kurang supaya langit biru nampak
    // r6: dasar awan lebih cerah (dalam rakaman dasar kumulus kelabu muda, bukan kelabu-biru gelap) supaya tiada jalur gelap di kaki langit
    uTime: { value: 0 }, uCol: { value: new THREE.Color(1.5, 1.52, 1.58) }, uShade: { value: new THREE.Color(0.72, 0.77, 0.86) },
    uLiputan: { value: 0.5 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vPos; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vPos; uniform float uTime, uLiputan; uniform vec3 uCol, uShade;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bising(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a * bising(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
      void main(){
        // kumulus tropika (target_jalan): gumpalan besar bertepi jelas, butiran kecil di tepi, dasar kelabu-biru rata
        vec2 p = vPos.xz / 1400.0 + vec2(uTime * 0.0025, uTime * 0.001);
        float n = fbm(p);
        float d = bising(p * 9.0 + uTime * 0.01) * 0.12 - 0.06;   // butiran tepi awan
        float tebal = smoothstep(uLiputan, uLiputan + 0.1, n + d);
        float dasar = smoothstep(uLiputan + 0.02, uLiputan + 0.3, fbm(p + vec2(0.03, 0.018)));
        float tepi = 1.0 - smoothstep(1500.0, 3600.0, length(vPos.xz));   // kaki langit dibiarkan kepada kubah langit + cincin jerebu (app.js)
        vec3 c = mix(uShade, uCol, dasar);
        gl_FragColor = vec4(c, tebal * tepi * 0.97);
      }`,
  });
  const awan = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000, 1, 1), m);
  awan.rotation.x = -Math.PI / 2; awan.position.y = 900; awan.renderOrder = -1; awan.frustumCulled = false;
  scene.add(awan);
  return { kemas(t) { u.uTime.value = t; }, uniforms: u, mesh: awan };
}

// ---------------------------------------------------------------- rumput 3D
function teksturHelai() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 22; i++) {
    const x = 8 + r() * 112, h = 70 + r() * 56, cond = (r() - 0.5) * 34, w = 2.5 + r() * 3;
    const gr = g.createLinearGradient(0, 128, 0, 128 - h);
    const l = 22 + r() * 14;
    gr.addColorStop(0, `hsl(${80 + r() * 18} 45% ${l - 10}%)`); gr.addColorStop(1, `hsl(${70 + r() * 25} 50% ${l + 14}%)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + cond * 0.3, 128 - h * 0.6, x + cond, 128 - h); g.quadraticCurveTo(x + cond * 0.3 + w * 0.5, 128 - h * 0.6, x + w, 128); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function buatRumput(scene, urlTopeng, { bilangan = 16000, jejari = 24, R = 340, saiz = 0.5 } = {}) {
  const img = await new Promise((ok, gagal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = gagal; i.src = urlTopeng; });
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const data = cx.getImageData(0, 0, img.width, img.height).data, N = img.width;
  const topeng = (x, y) => {   // x, y dalam koordinat Blender
    const j = Math.floor((x + R) / saiz), i = Math.floor((R - y) / saiz);
    if (i < 0 || j < 0 || i >= N || j >= N) return 120;
    return data[(i * N + j) * 4];
  };

  const satah = [];
  for (let k = 0; k < 3; k++) {
    const p = new THREE.PlaneGeometry(0.6, 0.48); p.translate(0, 0.24, 0); p.rotateY(k * Math.PI / 3); satah.push(p);
  }
  const geo = mergeGeometries(satah);
  const nrm = geo.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);   // cahaya seperti tanah
  const mat = new THREE.MeshStandardMaterial({ map: teksturHelai(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, color: 0xa8b283 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = { value: 0 }; mat.userData.shader = shader;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float fasa = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
      #else
        float fasa = 0.0;
      #endif
      float h = max(position.y, 0.0) / 0.48;
      float tiup = sin(uTime * 1.7 + fasa) * 0.6 + sin(uTime * 3.1 + fasa * 1.7) * 0.25;
      transformed.x += tiup * 0.09 * h * h;
      transformed.z += cos(uTime * 1.3 + fasa) * 0.05 * h * h;`);
  };
  mat.customProgramCacheKey = () => 'rumput-angin';
  const im = new THREE.InstancedMesh(geo, mat, bilangan);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
  scene.add(im);

  const sp = Math.sqrt(Math.PI * jejari * jejari / bilangan) * 1.05;
  const d = new THREE.Object3D(), warna = new THREE.Color();
  const hash = (a, b, k) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  let lx = 1e9, ly = 1e9;
  function kemas(bx, by, masa) {
    if (mat.userData.shader) mat.userData.shader.uniforms.uTime.value = masa;
    if (Math.hypot(bx - lx, by - ly) < 1.2) return;
    lx = bx; ly = by;
    let n = 0;
    const i0 = Math.floor((bx - jejari) / sp), i1 = Math.floor((bx + jejari) / sp);
    const j0 = Math.floor((by - jejari) / sp), j1 = Math.floor((by + jejari) / sp);
    for (let i = i0; i <= i1 && n < bilangan; i++) for (let j = j0; j <= j1 && n < bilangan; j++) {
      const x = (i + hash(i, j, 1)) * sp, y = (j + hash(i, j, 2)) * sp;
      const jarak = Math.hypot(x - bx, y - by); if (jarak > jejari) continue;
      const t = topeng(x, y); if (t < 60) continue;
      const ladang = t < 200;
      if (hash(i, j, 3) > (ladang ? 0.22 : 0.97)) continue;
      const pinggir = 1 - THREE.MathUtils.smoothstep(jarak / jejari, 0.7, 1);
      // rumput sekolah dipotong: ~15-30 cm; lantai ladang lebih liar
      const sk = (ladang ? 0.55 + hash(i, j, 4) * 0.6 : 0.38 + hash(i, j, 4) * 0.42) * (0.3 + 0.7 * pinggir);
      d.position.set(x, 0, -y); d.rotation.set(0, hash(i, j, 5) * Math.PI, 0); d.scale.set(sk, sk * (0.8 + hash(i, j, 6) * 0.6), sk);
      d.updateMatrix(); im.setMatrixAt(n, d.matrix);
      const v = hash(i, j, 7);
      if (ladang) warna.setRGB(0.72 + v * 0.18, 0.78 + v * 0.14, 0.55 + v * 0.12);
      else warna.setRGB(0.82 + v * 0.25, 0.88 + v * 0.2, 0.62 + v * 0.18 + (v > 0.85 ? 0.2 : 0));
      im.setColorAt(n, warna); n++;
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  return { kemas, mesh: im, set nampak(b) { im.visible = b; } };
}

// ---------------------------------------------------------------- ladang sawit ber-LOD
export function buatLadang(scene, sawitGltf, senarai, B, { petak = 80, jarakTinggi = 150, bayangJarak = 120, skala = 1.15 } = {}) {
  let geoHi = null, geoLo = null, mat = null;
  sawitGltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const nama = (o.name + ' ' + (o.parent?.name ?? '')).toLowerCase();
    if (nama.includes('lo')) geoLo = o.geometry; else geoHi = o.geometry;
    mat = o.material;
  });
  geoLo ??= geoHi; geoHi ??= geoLo;
  const kumpulan = new Map();
  for (const p of senarai) {
    const k = `${Math.floor(p[0] / petak)},${Math.floor(p[1] / petak)}`;
    if (!kumpulan.has(k)) kumpulan.set(k, []); kumpulan.get(k).push(p);
  }
  const d = new THREE.Object3D(), warna = new THREE.Color(), petakSemua = [];
  let rs = 5; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (const kum of kumpulan.values()) {
    const buat = geo => new THREE.InstancedMesh(geo, mat, kum.length);
    const hi = buat(geoHi), lo = buat(geoLo);
    let cx = 0, cy = 0;
    kum.forEach(([x, y, r, s], i) => {
      // silara bersentuhan (kanopi hampir tertutup dalam rakaman): skala sedikit lebih besar daripada jarak tanam
      const sk = s * skala;
      d.position.copy(B(x, y)); d.rotation.set(0, THREE.MathUtils.degToRad(r), 0); d.scale.set(sk, sk * (0.9 + ((i * 7919) % 25) / 100), sk);
      d.updateMatrix(); hi.setMatrixAt(i, d.matrix); lo.setMatrixAt(i, d.matrix);
      // silara sawit matang dari udara: hijau gelap pekat sedikit kebiruan, variasi kekuningan kecil pada pokok tua
      // r5: lebih gelap & lebih berbeza antara pokok (rakaman: silara tua gelap, pucuk muda kekuningan)
      const v = rnd(); warna.setRGB(0.36 + v * 0.24, 0.5 + v * 0.2, 0.3 + rnd() * 0.12); hi.setColorAt(i, warna); lo.setColorAt(i, warna);
      cx += x; cy += y;
    });
    for (const m of [hi, lo]) { m.computeBoundingSphere?.(); m.receiveShadow = true; scene.add(m); }
    hi.castShadow = true; lo.castShadow = false;
    petakSemua.push({ hi, lo, pusat: B(cx / kum.length, cy / kum.length) });
  }
  const v = new THREE.Vector3();
  return {
    kemas(cam) {
      for (const p of petakSemua) {
        const jarak = v.copy(p.pusat).sub(cam).length() - petak * 0.6;
        const dekat = jarak < jarakTinggi;
        p.hi.visible = dekat; p.lo.visible = !dekat;
        p.hi.castShadow = jarak < bayangJarak;
      }
    },
    bilPetak: petakSemua.length,
  };
}

// ---------------------------------------------------------------- cincin ladang jauh (impostor)
// Model sawit sebenar dirender sekali ke tekstur (sisi | atas), kemudian dipasang sebagai 3 kad bersilang setiap pokok.
export function buatCincinJauh(renderer, scene, sawitGltf, B, { dari = 336, hingga = 900, pusat = [20, 0], jarakX = 9, jarakY = 7.8 } = {}) {
  let geo = null, mat = null;
  sawitGltf.scene.traverse(o => { if (o.isMesh && !geo && !/lo/i.test(o.name + (o.parent?.name ?? ''))) { geo = o.geometry; mat = o.material; } });
  if (!geo) sawitGltf.scene.traverse(o => { if (o.isMesh && !geo) { geo = o.geometry; mat = o.material; } });
  geo.computeBoundingBox(); const bb = geo.boundingBox, lebar = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.02, tinggi = bb.max.y * 1.02;
  // mipmap + anisotropi: tanpa ini kad impostor jauh berkelip/berbintik putih dari udara
  const rt = new THREE.WebGLRenderTarget(1024, 512, { samples: renderer.capabilities.isWebGL2 ? 4 : 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: renderer.capabilities.getMaxAnisotropy() });
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xdfeaf5, 0x46552c, 1.0));
  const dl = new THREE.DirectionalLight(0xfff2de, 2.2); dl.position.set(3, 8, 4); sc.add(dl);
  const m = new THREE.Mesh(geo, mat); sc.add(m);
  const kam = new THREE.OrthographicCamera(-lebar / 2, lebar / 2, tinggi, 0, -100, 100);
  const asalWarna = new THREE.Color(); renderer.getClearColor(asalWarna); const asalAlfa = renderer.getClearAlpha();
  const asalTone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x3c5228, 0); renderer.clear();
  // sisi (separuh kiri)
  renderer.setViewport(0, 0, 512, 512); renderer.setScissor(0, 0, 512, 512); renderer.setScissorTest(true);
  kam.position.set(0, 0, 10); kam.lookAt(0, 0, 0); kam.top = tinggi; kam.bottom = 0; kam.updateProjectionMatrix(); renderer.render(sc, kam);
  // atas (separuh kanan)
  renderer.setViewport(512, 0, 512, 512); renderer.setScissor(512, 0, 512, 512);
  const kamA = new THREE.OrthographicCamera(-lebar / 2, lebar / 2, lebar / 2, -lebar / 2, -100, 100);
  kamA.position.set(0, 50, 0); kamA.up.set(0, 0, -1); kamA.lookAt(0, 0, 0); renderer.render(sc, kamA);
  renderer.setScissorTest(false); renderer.setRenderTarget(null); renderer.setClearColor(asalWarna, asalAlfa); renderer.toneMapping = asalTone;
  renderer.setViewport(0, 0, renderer.domElement.width / renderer.getPixelRatio(), renderer.domElement.height / renderer.getPixelRatio());
  const tex = rt.texture;

  // 2 kad menegak bersilang (UV kiri) + 1 kad mendatar di aras silara (UV kanan)
  const kad = [];
  for (const r of [0, Math.PI / 2]) {
    const p = new THREE.PlaneGeometry(lebar, tinggi); p.translate(0, tinggi / 2, 0); p.rotateY(r);
    const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5); kad.push(p);
  }
  const atas = new THREE.PlaneGeometry(lebar, lebar); atas.rotateX(-Math.PI / 2); atas.translate(0, tinggi * 0.72, 0);
  const uva = atas.attributes.uv; for (let i = 0; i < uva.count; i++) uva.setX(i, 0.5 + uva.getX(i) * 0.5); kad.push(atas);
  const g = mergeGeometries(kad);
  const mi = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }); mi.color.setRGB(0.52, 0.64, 0.53);
  const pos = [];
  let row = 0; for (let y = -hingga; y < hingga; y += jarakY, row++) {
    for (let x = -hingga + (row % 2 ? jarakX / 2 : 0); x < hingga; x += jarakX) {
      const d = Math.hypot(x - pusat[0], y - pusat[1]); if (d < dari || d > hingga) continue;
      const h = Math.sin(x * 12.99 + y * 78.23) * 43758.55; if (h - Math.floor(h) < 0.03) continue;
      pos.push([x, y]);
    }
  }
  // dibahagi kepada 8 sektor supaya pemotongan frustum membuang yang di belakang kamera
  const sektor = Array.from({ length: 8 }, () => []);
  for (const p of pos) sektor[Math.floor(((Math.atan2(p[1] - pusat[1], p[0] - pusat[0]) + Math.PI) / (Math.PI * 2)) * 8) % 8].push(p);
  const d = new THREE.Object3D(), warna = new THREE.Color();
  for (const s of sektor) {
    const im = new THREE.InstancedMesh(g, mi, s.length);
    s.forEach(([x, y], i) => {
      const h = Math.sin(x * 3.1 + y * 7.7) * 9341.3, v = h - Math.floor(h);
      d.position.copy(B(x + (v - 0.5) * 0.8, y + (v - 0.5) * 0.8)); d.rotation.set(0, v * Math.PI * 2, 0);
      const sk = 0.98 + v * 0.34; d.scale.set(sk, sk * (0.9 + v * 0.2), sk); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      warna.setRGB(0.52 + v * 0.2, 0.66 + v * 0.18, 0.48 + v * 0.14); im.setColorAt(i, warna);
    });
    im.computeBoundingSphere?.(); scene.add(im);
  }
  return { bilangan: pos.length, tekstur: tex };
}

// ---------------------------------------------------------------- VFX (kolam zarah, satu panggilan lukis)
export function buatVfx(scene, maks = 400) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const pos = new Float32Array(maks * 3), col = new Float32Array(maks * 3), saiz = new Float32Array(maks), alfa = new Float32Array(maks);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('saiz', new THREE.BufferAttribute(saiz, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('alfa', new THREE.BufferAttribute(alfa, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex }, uSkala: { value: innerHeight / 2 } }, transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: `attribute float saiz; attribute float alfa; varying vec3 vCol; varying float vA; uniform float uSkala;
      void main(){ vCol = color; vA = alfa; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = saiz * uSkala / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uTex; varying vec3 vCol; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); if (t.a * vA < 0.02) discard; gl_FragColor = vec4(vCol, t.a * vA); }`,
  });
  const titik = new THREE.Points(geo, mat); titik.frustumCulled = false; scene.add(titik);
  const z = Array.from({ length: maks }, () => ({ hidup: 0, umur: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), s: 0.1, grav: 0, seret: 0 }));
  let k = 0;
  function pancar(p, v, c, s, umur, grav = 0, seret = 0) {
    const o = z[k]; k = (k + 1) % maks;
    o.p.copy(p); o.v.copy(v); o.c.copy(c); o.s = s; o.umur = umur; o.hidup = umur; o.grav = grav; o.seret = seret;
  }
  const PAL_GOL = [0xffc928, 0xe23b3b, 0x2f7de1, 0x2fbf5a, 0xffffff].map(h => new THREE.Color(h));
  const emas = new THREE.Color(1.6, 1.25, 0.45), debu = new THREE.Color(0.62, 0.56, 0.46), tv = new THREE.Vector3();
  return {
    letup(jenis, p) {
      if (jenis === 'kutip') {
        for (let i = 0; i < 36; i++) {
          const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 2.2;
          pancar(p, tv.set(Math.cos(a) * s, 1.5 + Math.random() * 3, Math.sin(a) * s), emas, 0.16 + Math.random() * 0.12, 0.9 + Math.random() * 0.5, -4, 1.5);
        }
      } else if (jenis === 'gol') {
        for (let i = 0; i < 140; i++) {
          const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 4;
          pancar(p, tv.set(Math.cos(a) * s, 5 + Math.random() * 6, Math.sin(a) * s), PAL_GOL[i % PAL_GOL.length], 0.12 + Math.random() * 0.1, 2.2 + Math.random(), -6, 1.2);
        }
      } else if (jenis === 'debu') {
        pancar(tv.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.05, (Math.random() - 0.5) * 0.3)),
          new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.4), debu, 0.35 + Math.random() * 0.2, 0.7, 0, 2.5);
      }
    },
    kemas(dt) {
      for (let i = 0; i < maks; i++) {
        const o = z[i];
        if (o.hidup > 0) {
          o.hidup -= dt; o.v.y += o.grav * dt; o.v.multiplyScalar(Math.exp(-o.seret * dt)); o.p.addScaledVector(o.v, dt);
          const t = Math.max(0, o.hidup / o.umur);
          pos[i * 3] = o.p.x; pos[i * 3 + 1] = o.p.y; pos[i * 3 + 2] = o.p.z;
          col[i * 3] = o.c.r; col[i * 3 + 1] = o.c.g; col[i * 3 + 2] = o.c.b; alfa[i] = Math.min(1, t * 1.6); saiz[i] = o.s * (0.6 + 0.4 * t);
        } else saiz[i] = 0;
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.saiz.needsUpdate = geo.attributes.alfa.needsUpdate = true;
    },
    setSkala(h) { mat.uniforms.uSkala.value = h / 2; },
  };
}
