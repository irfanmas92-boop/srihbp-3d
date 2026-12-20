// Pemapar Three.js untuk model sekolah yang dibina dalam Blender (blender/bina_sekolah.py).
// Koordinat Blender (x timur, y utara, z atas) -> Three (x, z, -y).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { buatWatak, muatWatak, RUMAH, KULIT } from './watak.js?v=6';
import { pasangMisi } from './misi.js?v=7';
import { buatPaipRender, buatAwan, buatRumput, buatLadang, buatVfx, buatCincinJauh } from './grafik.js?v=11';

const B = (x, y, z = 0) => new THREE.Vector3(x, z, -y);
const MUDAH_ALIH = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const PUSAT = B(15, 0, 0);

// Nama & keterangan bangunan (nama disahkan pengguna 8 Nov 2026, kecuali Blok E & F).
const NAMA = {
  blokA: ['Bangunan Rahmah', 'Bangunan tiga tingkat sepanjang kira-kira 84 m. Koridor dan kanopi panjang di sebelah utara, serambi teal di hadapan.'],
  kantin: ['Kantin', 'Ruang makan terbuka berbumbung biru di hujung timur Bangunan Rahmah, dengan meja dan bangku biru.'],
  gelanggang: ['Gelanggang Futsal', 'Gelanggang biru berpagar di tengah kawasan sekolah.'],
  dewan: ['Dewan Terbuka', 'Dewan berbumbung tanpa dinding berhampiran laluan masuk.'],
  pentadbiran: ['Musolla', 'Bangunan dua tingkat berbumbung merah hati dengan serambi masuk di hadapan.'],
  pengawal: ['Pondok Pengawal', 'Di pintu masuk dari jalan dalam, bersebelahan wakaf teal.'],
  padang: ['Padang', 'Kawasan lapang di sebelah timur, bersempadan dengan ladang sawit.'],
  blokB: ['Bangunan Warden', 'Bangunan satu tingkat di antara gelanggang dan Musolla.'],
  blokC: ['Bangunan Ridhuan', 'Bangunan satu tingkat berbumbung merah hati di belakang Musolla.'],
  blokD: ['Bangunan Raudhatul Jannah', 'Bangunan berbumbung kelabu gelap bercorak di bahagian selatan.'],
  blokE: ['Blok E', 'Blok panjang satu tingkat di sebelah timur.'],
  blokF: ['Blok F', 'Bangunan kecil berbumbung rata berhampiran padang.'],
};
const SUSUNAN = ['blokA', 'kantin', 'gelanggang', 'pentadbiran', 'dewan', 'padang', 'pengawal', 'blokB', 'blokC', 'blokD', 'blokE', 'blokF'];

// ---------------------------------------------------------------- pemapar
const pentas = document.getElementById('pentas');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MUDAH_ALIH ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
// ACES: AgX menyahtepu warna pekat (bumbung biru kobalt jadi pastel, rumput jadi pudar); rakaman dron
// menunjukkan warna yang cukup tepu dengan dinding putih yang terbakar sedikit, sepadan dengan ACES.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
// r6: rakaman dron terang & terbakar sedikit pada putih; dedahan dinaikkan sedikit
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
pentas.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
Object.assign(labelRenderer.domElement.style, { position: 'fixed', inset: '0', pointerEvents: 'none' });
pentas.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
// jerebu tropika (rakaman dron): perspektif udara bermula dekat; ladang 400 m sudah pudar kelabu-hijau, kaki langit putih
// rakaman: ladang 300-500 m masih hijau pekat, hanya kaki langit yang putih; kabus bermula jauh
// target.png: perspektif udara kuat; ladang 300 m sudah pudar kelabu-hijau, kaki langit hampir putih
// r5: dalam target.png ladang 600-900 m sudah hampir sewarna kaki langit (putih kelabu); kabus lebih rapat supaya jalur gelap
// berbintik di hujung pandangan dron lenyap, dan bangunan 150 m hanya pudar sedikit
// r6: kabus lebih cerah & rapat; cincin jerebu kaki langit (bawah) menutup jalur gelap antara tepi satah tanah & kubah langit
scene.fog = new THREE.Fog(0xe1e6e8, 110, 1150);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.5, 20000);
const PAIP = buatPaipRender(renderer, scene, camera, { ringan: MUDAH_ALIH });
const AWAN = buatAwan(scene);
const VFX = buatVfx(scene);
let LADANG = null, RUMPUT = null, CINCIN = null;
const hasilkan = () => PAIP.render();
const arahMatahari = new THREE.Vector3(0, 1, 0);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.47;
controls.minDistance = 8;
controls.maxDistance = 750;
controls.screenSpacePanning = false;

// langit, matahari, cahaya langit
const sky = new Sky();
sky.scale.setScalar(9000);
// langit tropika berjerebu nipis (rakaman dron): biru pucat di atas, putih kebiruan di kaki langit
// dari paras tanah (target_jalan) langit masih biru dengan kumulus; jerebu tertumpu di kaki langit
// target_jalan: langit biru jelas di atas, putih hanya di kaki langit
// kompromi target.png (berjerebu, kaki langit putih) & target_jalan (biru di zenit): kekeruhan sederhana
// r5: target.png (pandangan dron) langsung tidak menunjukkan langit, jadi langit mengikut target_jalan sahaja:
// biru jelas di 30° ke atas, kumulus putih; jerebu hanya di kaki langit (diuruskan oleh kabus adegan)
sky.material.uniforms.turbidity.value = 2.6;
sky.material.uniforms.rayleigh.value = 2.4;
sky.material.uniforms.mieCoefficient.value = 0.004;
sky.material.uniforms.mieDirectionalG.value = 0.8;
scene.add(sky);

// cahaya lebih resap (langit berjerebu + awan): matahari kurang keras, hemisfera lebih kuat
const sun = new THREE.DirectionalLight(0xfff3e2, 1.8);
sun.castShadow = true;
const SZ = MUDAH_ALIH ? 2048 : 4096;
sun.shadow.mapSize.set(SZ, SZ);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 1200 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.06;
sun.target.position.copy(PUSAT);
scene.add(sun, sun.target);
// pantulan tanah neutral (asfalt/simen kelabu, bukan hijau zaitun): siling kantin & bawah bumbung putih, tidak kehijauan
// tanah lebih cerah: siling kantin/dewan (menghadap bawah) dalam target_jalan putih kelabu, bukan coklat zaitun
// r6: cahaya langit berjerebu lebih kuat (bayang dalam rakaman lembut, bukan hitam pekat)
const hemi = new THREE.HemisphereLight(0xd6dfe9, 0x918f88, 1.35);
scene.add(hemi);

const pmrem = new THREE.PMREMGenerator(renderer);
const skyScene = new THREE.Scene();
const skyEnv = new Sky(); skyEnv.scale.setScalar(9000); skyScene.add(skyEnv);
// Hemisfera bawah = tanah ladang. Shader Sky menghasilkan NaN di bawah kaki langit; PMREM menyebarkannya
// ke pantulan permukaan menegak (tiang, lengan baju) yang kemudian dirender hitam dan dicomot oleh bloom.
{
  const tanahEnv = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.32, 0.24), side: THREE.BackSide }));
  tanahEnv.position.y = -1; skyScene.add(tanahEnv);
}
let envRT = null, envTimer = 0;
function kemasEnv() {
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG', 'sunPosition'])
    skyEnv.material.uniforms[k].value = sky.material.uniforms[k].value.clone?.() ?? sky.material.uniforms[k].value;
  const baru = pmrem.fromScene(skyScene, 0, 1, 20000);
  scene.environment = baru.texture;
  envRT?.dispose(); envRT = baru;
}

// ---------------------------------------------------------------- waktu siang
const jam = document.getElementById('jam'), jamTeks = document.getElementById('jamTeks');
const cHangat = new THREE.Color(0xffb27a), cPutih = new THREE.Color(0xfff3e2);
const kHangat = new THREE.Color(0xd9b896), kBiasa = new THREE.Color(0xe1e6e8);
function aturWaktu(h) {
  const a = (h - 6.4) / 12.8 * Math.PI;
  const el = Math.max(0.02, Math.sin(a)) * THREE.MathUtils.degToRad(76);
  const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), 0.3 * Math.cos(el)).normalize();
  sky.material.uniforms.sunPosition.value.copy(dir);
  sun.position.copy(PUSAT).addScaledVector(dir, 500); arahMatahari.copy(dir);
  AWAN.uniforms.uCol.value.setRGB(1.25 + 0.35 * dir.y, 1.2 + 0.4 * dir.y, 1.15 + 0.5 * dir.y);
  const k = THREE.MathUtils.smoothstep(dir.y, 0.02, 0.55);
  sun.intensity = 0.5 + 1.3 * k;
  sun.color.copy(cHangat).lerp(cPutih, k);
  hemi.intensity = 0.5 + 0.85 * k;
  scene.fog.color.copy(kHangat).lerp(kBiasa, k);
  KAKI.uniforms.uWarna.value.copy(scene.fog.color);
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 5) * 5;
  jamTeks.value = `${hh + (mm === 60 ? 1 : 0)}:${String(mm % 60).padStart(2, '0')}`;
  clearTimeout(envTimer); envTimer = setTimeout(kemasEnv, 120);
}
jam.addEventListener('input', () => aturWaktu(+jam.value));

// ---------------------------------------------------------------- tanah jauh (luar model)
function teksturKanopi() {
  // corak silara sawit dilihat dari atas, untuk lantai ladang jauh di luar kawasan model
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2b3d1e'; g.fillRect(0, 0, 256, 256);
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // tompok silara rawak (bukan grid) supaya jubin tidak kelihatan dari udara
  for (let i = 0; i < 140; i++) {
    const x = r() * 256, y = r() * 256, rr = 10 + r() * 16, l = 18 + r() * 12;
    for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 1, x + dx, y + dy, rr);
      gr.addColorStop(0, `hsl(${88 + r() * 14} 36% ${l + 6}%)`); gr.addColorStop(1, 'rgba(50,72,36,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x + dx, y + dy, rr, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
{
  const t = teksturKanopi(); t.repeat.set(8000 / 90, 8000 / 90);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), m);
  p.rotation.x = -Math.PI / 2; p.position.y = -0.3; p.receiveShadow = true;
  scene.add(p);
  // bukit jauh (dalam rakaman, banjaran kelihatan di utara) — hampir sewarna jerebu, hanya siluet nipis
  const mb = new THREE.MeshBasicMaterial({ color: 0xc6cfd5, fog: false });
  const bukit = [[-1400, 3600, 900, 260], [-500, 3900, 1200, 340], [600, 3700, 800, 220], [1500, 3400, 1100, 300], [2600, 3000, 900, 240], [-2600, 3200, 1000, 230]];
  for (const [x, y, r, h] of bukit) {
    const g = new THREE.ConeGeometry(r, h, 7, 1); g.translate(0, h / 2 - 20, 0);
    const b = new THREE.Mesh(g, mb); b.position.copy(B(x, y)); b.scale.set(1, 1, .5); b.rotation.y = x * 0.001;
    scene.add(b);
  }
}
// cincin jerebu kaki langit (r6): dalam target.png kaki langit putih-kelabu rata. Kubah langit di bawah ufuk & tepi satah tanah
// jauh menghasilkan jalur gelap; silinder besar dengan kecerunan menegak (legap warna kabus di bawah -> lutsinar ~6° ke atas) menutupnya.
const KAKI = (() => {
  const g = new THREE.CylinderGeometry(5200, 5200, 1500, 64, 1, true);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { uWarna: { value: new THREE.Color(0xe1e6e8) } },
    vertexShader: 'varying float vH; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vH = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uWarna; varying float vH;
      void main(){
        float a = 1.0 - smoothstep(-60.0, 540.0, vH);
        gl_FragColor = vec4(uWarna, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const c = new THREE.Mesh(g, m); c.position.y = 250; c.renderOrder = -2; c.frustumCulled = false; scene.add(c);
  return m;
})();

// ---------------------------------------------------------------- papan tanda sekolah
function papanTanda() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#0d6681'; g.fillRect(0, 0, 1024, 384);
  g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(18, 18, 988, 348);
  g.fillStyle = '#ffffff'; g.textAlign = 'center';
  g.font = '600 52px "Plus Jakarta Sans", system-ui, sans-serif'; g.fillText('SEKOLAH RENDAH ISLAM', 512, 112);
  g.font = '700 96px "Plus Jakarta Sans", system-ui, sans-serif'; g.fillText('HIDAYAH PASIRRIS', 512, 222);
  g.font = '600 52px "Plus Jakarta Sans", system-ui, sans-serif'; g.fillText('BATU PAHAT', 512, 312);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const grp = new THREE.Group();
  const papan = new THREE.Mesh(new THREE.BoxGeometry(6, 2.25, .15), [0, 0, 0, 0, 1, 0].map(i => i ? new THREE.MeshStandardMaterial({ map: t, roughness: .6 }) : new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: .6 })));
  papan.position.y = 2.9; papan.castShadow = true;
  const tiang = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: .6 });
  for (const x of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.25, 4, .25), tiang); p.position.set(x, 2, -.05); p.castShadow = true; grp.add(p); }
  grp.add(papan);
  grp.position.copy(B(-47, -50)); grp.rotation.y = Math.atan2(-0.5, 0.85);
  scene.add(grp);
}
document.fonts?.ready.then(papanTanda) ?? papanTanda();

// ---------------------------------------------------------------- muat model
const muat = document.getElementById('muat'), muatIsi = document.getElementById('muatIsi'), muatTeks = document.getElementById('muatTeks');
const pengurus = new THREE.LoadingManager();
pengurus.onProgress = (_u, n, jumlah) => { muatIsi.style.width = `${Math.round(n / jumlah * 100)}%`; };
const draco = new DRACOLoader(pengurus).setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
const gltf = new GLTFLoader(pengurus).setDRACOLoader(draco);
const bar = (u, nama) => new Promise((ok, gagal) => gltf.load(u, ok, e => {
  if (e.total) { muatTeks.textContent = `Memuatkan ${nama}… ${Math.min(100, Math.round(e.loaded / e.total * 100))}%`; }
}, gagal));

// Peranan bahan: dedaun beralfa, kaca, logam bumbung, cat kereta berlapis jernih.
const catKereta = new Map();
function baikiBahan(m) {
  if (/pelepah|daun|renek|jaring/.test(m.name)) {
    m.transparent = false; m.alphaTest = 0.45; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.depthWrite = true;
    m.envMapIntensity = 0.3;
  }
  if (/jaring/.test(m.name)) { m.metalness = 0.4; m.roughness = 0.5; m.envMapIntensity = 0.8; }
  // silara pokok teduhan dalam rakaman: hijau gelap pekat; kad daun dua sisi menerima cahaya dari atas & bawah, jadi diredupkan
  if (/^daun|renek/.test(m.name)) { m.color.setRGB(0.6, 0.67, 0.56); m.roughness = 0.92; }
  if (/^kaca$/.test(m.name)) { m.roughness = 0.1; m.metalness = 0.55; m.envMapIntensity = 1.5; }
  // kaca kereta dalam rakaman: gelap berwarna (tinted), pantulan langit lembut — bukan putih kelabu
  if (/kaca_kereta/.test(m.name)) { m.color.setRGB(0.02, 0.025, 0.03); m.roughness = 0.08; m.metalness = 0.5; m.envMapIntensity = 0.9; }
  if (/bumbung|zink/.test(m.name)) { m.envMapIntensity = 0.55; }
  if (/^T_(rumput|padang_semak|tanah_ladang|pasir|tanah_merah|jejak)/.test(m.name)) { m.roughness = 1; m.envMapIntensity = 0.3; }
  if (/dinding|konkrit|siling/.test(m.name)) { m.envMapIntensity = 0.6; }
  if (/^T_/.test(m.name)) { m.envMapIntensity = 0.45; }
  if (/jubin/.test(m.name)) { m.roughness = 0.35; m.envMapIntensity = 0.9; }
  if (/pagar|gol/.test(m.name)) { m.metalness = 0.15; m.roughness = 0.6; }  if (/tayar/.test(m.name)) { m.roughness = 0.92; m.envMapIntensity = 0.3; }
  if (/lampu$/.test(m.name)) { m.emissive?.set(0x555550); }
  if (/gelanggang$/.test(m.name)) m.color.multiplyScalar(0.8);
  if (m.map) m.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (m.aoMap) m.aoMapIntensity = 1.0;
}
function catBerkilat(m) {
  // cat kereta: dielektrik dengan lapisan jernih (MeshPhysical), kongsi satu bahan bagi setiap warna
  if (!catKereta.has(m.name)) {
    catKereta.set(m.name, new THREE.MeshPhysicalMaterial({ name: m.name, color: m.color, roughness: 0.38, metalness: 0.25,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.2, aoMap: m.aoMap, aoMapIntensity: 1.0 }));
  }
  return catKereta.get(m.name);
}

async function mula() {
  const [sekolah, sawit, , lokasi] = await Promise.all([
    bar('model/sekolah.glb?v=9', 'model sekolah'),
    bar('model/sawit.glb?v=6', 'pokok sawit'),
    muatWatak(gltf),
    fetch('model/lokasi.json?v=9').then(r => r.json()),
  ]);

  sekolah.scene.traverse(o => {
    if (!o.isMesh) return;
    const tanah = o.name.startsWith('tanah') || o.parent?.name === 'tanah';
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(baikiBahan);
    // jaring pagar: satah beralfa nipis; bayangnya berbintik dan tidak kelihatan dalam rakaman, jadi tidak melempar bayang
    o.castShadow = !tanah && !/jaring/.test(o.material.name); o.receiveShadow = true;
    if (/^kereta_/.test(o.material.name)) o.material = catBerkilat(o.material);
  });
  scene.add(sekolah.scene);

  // ladang sawit: petak InstancedMesh dengan LOD jarak (satu bahan atlas, satu panggilan lukis setiap petak)
  let senarai = lokasi.sawit;
  if (MUDAH_ALIH) senarai = senarai.filter(([x, y]) => Math.hypot(x - 20, y) < 240);
  sawit.scene.traverse(o => { if (o.isMesh) baikiBahan(o.material); });
  LADANG = buatLadang(scene, sawit, senarai, B, { jarakTinggi: MUDAH_ALIH ? 80 : 190, bayangJarak: MUDAH_ALIH ? 50 : 110, skala: 1.22 });
  CINCIN = buatCincinJauh(renderer, scene, sawit, B, { dari: MUDAH_ALIH ? 236 : 336, hingga: MUDAH_ALIH ? 600 : 900 });
  RUMPUT = await buatRumput(scene, 'model/rumput.png?v=6', { bilangan: MUDAH_ALIH ? 7000 : 18000, jejari: MUDAH_ALIH ? 16 : 24 }).catch(e => { console.warn('rumput', e); return null; });
  if (RUMPUT) RUMPUT.nampak = false;

  // label bangunan
  const ul = document.getElementById('senarai');
  const label = Object.fromEntries(lokasi.label.map(l => [l.id, l]));
  for (const id of SUSUNAN) {
    const l = label[id]; if (!l) continue;
    const [nama] = NAMA[id] ?? [id];
    const el = document.createElement('button'); el.className = 'label3d'; el.type = 'button'; el.textContent = nama;
    el.addEventListener('click', e => { e.stopPropagation(); pilih(id); });
    const o = new CSS2DObject(el); o.position.copy(B(l.x, l.y, l.z)); scene.add(o);
    l.el = el;
    const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.textContent = nama;
    b.addEventListener('click', () => pilih(id)); li.appendChild(b); ul.appendChild(li); l.btn = b;
  }
  LABEL = label;

  // mod jalan kaki: grid perlanggaran (bangunan, pagar, kereta, pokok) + lantai untuk sinar ke bawah
  for (const k of lokasi.pepejal ?? []) daftarKotak(k);
  for (const [x, y] of lokasi.sawit) daftarKotak([x - .45, y - .45, x + .45, y + .45]);
  for (const s of [-2.6, 2.6]) { const x = -47 + s * Math.cos(Math.atan2(-0.5, 0.85)), y = -50 + s * Math.sin(Math.atan2(-0.5, 0.85)); daftarKotak([x - .2, y - .2, x + .2, y + .2]); }
  sekolah.scene.traverse(o => {
    if (o.isMesh && !/daun|renek|pelepah|meja|kereta|tayar|gol|pagar|jaring|siling|umbut|pangkal|kipas|paip|rim|lampu|_p_|kaca|bingkai/.test(o.material.name)) LANTAI.push(o);
  });
  // dalaman (bahan I_*) tiada AO bake: redupkan pantulan persekitaran supaya bilik tidak pucat keputihan
  const siapI = new Set();
  sekolah.scene.traverse(o => {
    if (!o.isMesh || !o.material.name.startsWith('I_') || siapI.has(o.material)) return;
    siapI.add(o.material); o.material.envMapIntensity = 0.45; o.material.color.multiplyScalar(/dinding|siling/.test(o.material.name) ? 0.8 : 0.88);
  });
  BILIK = lokasi.bilik ?? [];
  for (const p of lokasi.papan ?? []) scene.add(buatPapan(p));
  sekolah.scene.traverse(o => {
    if (o.isMesh && !/daun|renek|pelepah|umbut|^T_|gol|pagar|jaring/.test(o.material.name)) HALANG.push(o);
  });
  MISI = pasangMisi({ scene, camera, B, PEMAIN, daftarKotak, tolakBulat, aras, sentuh: MUDAH_ALIH, mulaSemula, vfx: VFX });
  window.MISI = MISI;
  if (MISI.S.pos) { Object.assign(PEMAIN, MISI.S.pos); PEMAIN.h = arasLantai(); }
  if (MISI.S.pilihan) binaAvatar(MISI.S.pilihan);
  bJalan.disabled = false;

  aturWaktu(+jam.value);
  kemasEnv();
  muatTeks.textContent = 'Siap';
  muat.classList.add('siap');
  setTimeout(() => muat.remove(), 700);
}
let LABEL = {}, BILIK = [];

/** papan tanda bertulis dalam Bangunan Rahmah (nama bilik, latar pentas, papan doa): satah + CanvasTexture */
function buatPapan(p) {
  const W = 512, H = Math.max(64, Math.round(512 * p.h / p.w)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  const muat = (teks, saiz, y, warna, berat = 700) => {
    g.font = `${berat} ${saiz}px "Segoe UI", Arial, sans-serif`;
    const l = g.measureText(teks).width; if (l > W * 0.92) g.font = `${berat} ${Math.floor(saiz * W * 0.92 / l)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = warna; g.fillText(teks, W / 2, y);
  };
  if (p.g === 'latar') {   // latar pentas: corak geometri Islam ringkas + nama sekolah
    g.fillStyle = '#1d4f9c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2;
    for (let y = 0; y <= H; y += 48) for (let x = 0; x <= W; x += 48) {
      g.strokeRect(x - 15, y - 15, 30, 30);
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.strokeRect(-15, -15, 30, 30); g.restore();
    }
    g.fillStyle = 'rgba(13,40,90,.72)'; g.fillRect(0, H * 0.28, W, H * 0.44);
    muat(p.t, H * 0.3, H * 0.47, '#ffffff', 800);
    muat('Sekolah Rendah Islam Hidayah Pasirris', H * 0.075, H * 0.64, '#ffe9a8', 600);
  } else if (p.g === 'doa') {
    g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f7a4d'; g.fillRect(0, 0, W, H * 0.26);
    muat(p.t, H * 0.13, H * 0.13, '#ffffff');
    g.fillStyle = '#9aa39d'; for (let i = 0; i < 4; i++) g.fillRect(W * 0.14, H * (0.4 + i * 0.13), W * (i === 3 ? 0.45 : 0.72), H * 0.035);
    g.strokeStyle = '#1f7a4d'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
  } else {
    g.fillStyle = '#17689c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(6, 6, W - 12, H - 12);
    muat(p.t, H * 0.52, H * 0.53, '#ffffff');
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }));
  m.position.copy(B(p.x, p.y, p.z)); m.rotation.y = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 }[p.a] ?? 0;
  m.material.name = 'papan_tanda';
  return m;
}

// ---------------------------------------------------------------- mod jalan kaki (orang pertama)
// Kedudukan pemain disimpan dalam koordinat Blender (x timur, y utara); h = aras kaki (Three y).
const SEL = 8, GRID = new Map(), LANTAI = [];
function daftarKotak(k) {
  for (let i = Math.floor(k[0] / SEL); i <= Math.floor(k[2] / SEL); i++)
    for (let j = Math.floor(k[1] / SEL); j <= Math.floor(k[3] / SEL); j++) {
      const kunci = i * 4096 + j; if (!GRID.has(kunci)) GRID.set(kunci, []); GRID.get(kunci).push(k);
    }
}
const PEMAIN = { x: -6, y: 28, h: 0, yaw: -Math.PI / 2, pitch: -0.05, langkah: 0 };
window.PEMAIN = PEMAIN;   // untuk nyahpepijat & sambungan game kelak
window.ujiLangkah = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) kemasJalan(dt); };   // majukan permainan tanpa paparan (ujian)
// Diagnostik pemapar + metrik piksel (setara pemeriksa kanvas skill): entropi warna, ketumpatan tepi, kontras.
window.diagnostik = () => {
  LADANG?.kemas(camera.position);   // LOD ikut kamera semasa (gelung rAF mungkin dijeda ketika ujian)
  renderer.info.autoReset = false; renderer.info.reset();
  if (typeof hasilkan === 'function') hasilkan(); else renderer.render(scene, camera);
  const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const sw = 192, sh = Math.round(192 * H / W), L = new Float32Array(sw * sh), hist = new Map();
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = ((Math.floor(y * H / sh)) * W + Math.floor(x * W / sw)) * 4, r = px[i], g = px[i + 1], b = px[i + 2];
    L[y * sw + x] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4); hist.set(k, (hist.get(k) ?? 0) + 1);
  }
  let ent = 0, maks = 0; const N = sw * sh;
  for (const c of hist.values()) { const p = c / N; ent -= p * Math.log2(p); maks = Math.max(maks, p); }
  let tepi = 0;
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
    const gx = L[y * sw + x + 1] - L[y * sw + x - 1], gy = L[(y + 1) * sw + x] - L[(y - 1) * sw + x];
    if (Math.hypot(gx, gy) > 40) tepi++;
  }
  const s = [...L].sort((a, b) => a - b);
  const info = renderer.info; renderer.info.autoReset = true;
  return { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures,
    colorEntropyBits: +ent.toFixed(2), dominantColorShare: +maks.toFixed(3), edgeDensity: +(tepi / N).toFixed(3),
    luminanceContrast: Math.round(s[Math.floor(N * 0.95)] - s[Math.floor(N * 0.05)]), dpr: renderer.getPixelRatio(), size: [W, H] };
};
window.renderer = renderer; window.PAIP = PAIP;
window.tangkap = async nama => {   // pembangunan: simpan bingkai penuh ke tangkapan/<nama>.jpg melalui serve.js
  hasilkan(); labelRenderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.9);
  return (await fetch('/tangkap?nama=' + encodeURIComponent(nama), { method: 'POST', body: url })).text();
};
// pembangunan: letak kamera dron pada pose tetap (koordinat Blender) untuk perbandingan dengan sasaran dream-loop
window.aturKamera = (px, py, pz, tx, ty, tz, fov = 45) => {
  hentiTour(); anim = null;
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.copy(B(px, py, pz)); controls.target.copy(B(tx, ty, tz)); controls.update();
  LADANG?.kemas(camera.position);
};
const LAJU = { jalan: 4, lari: 8, undur: 2.6 };   // m/s; 'jalan' > 3.8 memakai klip joging dalam watak.js
const JEJARI = 0.4, MATA = 1.6, HAD = 330;
const kekunci = new Set(), joy = { x: 0, y: 0, id: null };
const sinar = new THREE.Raycaster(); sinar.far = 3;
const bawah = new THREE.Vector3(0, -1, 0), asal = new THREE.Vector3();
let jalan = false;

/** tolak objek bulat {x, y} keluar daripada semua kotak; pulangkan normal purata jika berlanggar */
function tolakBulat(o, r) {
  const x0 = o.x, y0 = o.y, oh = o.h ?? 0; let kena = false;
  for (let ulang = 0; ulang < 3; ulang++) {
    const i0 = Math.floor((o.x - r - 1) / SEL), i1 = Math.floor((o.x + r + 1) / SEL);
    const j0 = Math.floor((o.y - r - 1) / SEL), j1 = Math.floor((o.y + r + 1) / SEL);
    let gerak = false;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      for (const k of GRID.get(i * 4096 + j) ?? []) {
        // kotak berjulat ketinggian [.., z0, z1] hanya menghalang pada aras itu; kotak lama (2D) hanya di aras tanah
        if (k.length > 4 ? (oh + 1.7 < k[4] || oh + 0.35 > k[5]) : oh > 3) continue;
        const cx = Math.max(k[0], Math.min(o.x, k[2])), cy = Math.max(k[1], Math.min(o.y, k[3]));
        const dx = o.x - cx, dy = o.y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), t = (r - d) / d; o.x += dx * t; o.y += dy * t; }
        else {   // di dalam kotak: tolak ke tepi terdekat
          const tepi = [[o.x - k[0], -1, 0], [k[2] - o.x, 1, 0], [o.y - k[1], 0, -1], [k[3] - o.y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          o.x += tepi[1] * (tepi[0] + r); o.y += tepi[2] * (tepi[0] + r);
        }
        gerak = kena = true;
      }
    }
    if (!gerak) break;
  }
  o.x = THREE.MathUtils.clamp(o.x, -HAD, HAD); o.y = THREE.MathUtils.clamp(o.y, -HAD, HAD);
  const nx = o.x - x0, ny = o.y - y0, n = Math.hypot(nx, ny) || 1;
  return { kena, nx: nx / n, ny: ny / n };
}
function langgar() { tolakBulat(PEMAIN, JEJARI); }

/** aras lantai di (x, y): sinar ke bawah bermula pada ketinggian `dari` */
function aras(x, y, dari = 1.2) {
  asal.set(x, dari, -y); sinar.set(asal, bawah);
  const kena = sinar.intersectObjects(LANTAI, false)[0];
  return kena ? kena.point.y : 0;
}
function arasLantai() { return aras(PEMAIN.x, PEMAIN.y, PEMAIN.h + 0.55); }

// ---- watak pemain & kamera orang ketiga
const HALANG = [];
let MISI = null, avatar = null, POV = 'ketiga', jarakK = 4.2, arahBadan = 0;
// ujian: PEMAIN.arah = arah badan watak (radian Three). Kawalan orang ketiga bergerak mengikut arah ini.
Object.defineProperty(PEMAIN, 'arah', { get: () => arahBadan, set: v => { arahBadan = v; }, enumerable: false });
const pivot = new THREE.Vector3(), depan = new THREE.Vector3(), sinarK = new THREE.Raycaster(), lihat = new THREE.Vector3();
function binaAvatar(p) {
  if (avatar) scene.remove(avatar.kumpulan);
  avatar = buatWatak({ jantina: p.jantina, baju: RUMAH[p.rumah] ?? RUMAH.Biru, seluar: '#1d2433', tudung: '#f3f3ef', kulit: KULIT[p.kulit ?? 0] });
  avatar.kumpulan.position.set(PEMAIN.x, PEMAIN.h, -PEMAIN.y);
  scene.add(avatar.kumpulan);
}
function kemasKamera(dt, bob) {
  if (POV === 'pertama' || !avatar) {
    if (avatar) avatar.kumpulan.visible = false;
    camera.position.set(PEMAIN.x, PEMAIN.h + (avatar ? avatar.tinggi * 0.92 : MATA) + bob, -PEMAIN.y);
    camera.rotation.set(PEMAIN.pitch, PEMAIN.yaw, 0, 'YXZ');
    return;
  }
  avatar.kumpulan.visible = true;
  pivot.set(PEMAIN.x, PEMAIN.h + 1.3, -PEMAIN.y);
  const cp = Math.cos(PEMAIN.pitch);
  depan.set(-Math.sin(PEMAIN.yaw) * cp, Math.sin(PEMAIN.pitch), -Math.cos(PEMAIN.yaw) * cp);
  let d = 4.2;
  sinarK.set(pivot, depan.clone().negate()); sinarK.far = d;
  const kena = sinarK.intersectObjects(HALANG, false)[0];
  if (kena) d = Math.max(0.5, kena.distance - 0.3);
  jarakK += (d - jarakK) * Math.min(1, dt * (d < jarakK ? 25 : 3));
  camera.position.copy(pivot).addScaledVector(depan, -jarakK);
  if (camera.position.y < PEMAIN.h + 0.3) camera.position.y = PEMAIN.h + 0.3;
  camera.lookAt(lihat.copy(pivot).addScaledVector(depan, 2));
}
function spawnPintuMasuk() {
  Object.assign(PEMAIN, { x: -46, y: -46, yaw: Math.atan2(-32, 76), pitch: -0.18 });
  PEMAIN.h = arasLantai();
}
function mulaSemula() {
  MISI.mulakanSemula(); spawnPintuMasuk();
}

const dekatEl = document.getElementById('dekat');
let dekatLama = '';
function kemasJalan(dt) {
  let maju = 0, sisi = 0;
  if (kekunci.has('KeyW') || kekunci.has('ArrowUp')) maju += 1;
  if (kekunci.has('KeyS') || kekunci.has('ArrowDown')) maju -= 1;
  if (kekunci.has('KeyD') || kekunci.has('ArrowRight')) sisi += 1;
  if (kekunci.has('KeyA') || kekunci.has('ArrowLeft')) sisi -= 1;
  maju += -joy.y; sisi += joy.x;
  if (MISI?.berhenti) maju = sisi = 0;
  const ketiga = POV === 'ketiga' && avatar;
  const baruPandang = performance.now() - masaPandang < 900;
  const x0 = PEMAIN.x, y0 = PEMAIN.y;
  let n, lari;
  if (ketiga) {
    // Orang ketiga: W/S maju-undur mengikut arah watak, A/D membelok watak; kamera ikut di belakang.
    maju = THREE.MathUtils.clamp(maju, -1, 1); sisi = THREE.MathUtils.clamp(sisi, -1, 1);
    n = Math.abs(maju);
    lari = maju > 0.05 && (kekunci.has('ShiftLeft') || kekunci.has('ShiftRight') || -joy.y > 0.92);
    arahBadan -= sisi * (lari ? 1.8 : 2.3) * dt;
    // jika pemain sedang memusing kamera dengan tetikus/seret, watak dipandu ke arah kamera
    if (baruPandang && maju > 0.05) arahBadan = sudutLembut(arahBadan, PEMAIN.yaw + Math.PI, dt * 8);
    const laju = (lari ? LAJU.lari : maju < 0 ? LAJU.undur : LAJU.jalan) * dt * maju;
    PEMAIN.x += Math.sin(arahBadan) * laju; PEMAIN.y += -Math.cos(arahBadan) * laju;
  } else {
    n = Math.hypot(maju, sisi);
    if (n > 1) { maju /= n; sisi /= n; }
    lari = n > 0.05 && (kekunci.has('ShiftLeft') || kekunci.has('ShiftRight') || Math.hypot(joy.x, joy.y) > 0.92);
    const laju = (lari ? LAJU.lari : LAJU.jalan) * dt;
    // hadapan dalam Three = (-sin yaw, -cos yaw) pada (x, z); dalam Blender y = -z
    const fx = -Math.sin(PEMAIN.yaw), fy = Math.cos(PEMAIN.yaw), rx = Math.cos(PEMAIN.yaw), ry = Math.sin(PEMAIN.yaw);
    PEMAIN.x += (fx * maju + rx * sisi) * laju; PEMAIN.y += (fy * maju + ry * sisi) * laju;
    arahBadan = PEMAIN.yaw + Math.PI;
  }
  const laju = (lari ? LAJU.lari : LAJU.jalan) * dt;
  MISI?.tolakPemain();
  langgar();
  const sasar = arasLantai();
  PEMAIN.h += (sasar - PEMAIN.h) * Math.min(1, dt * (sasar < PEMAIN.h ? 8 : 14));
  const gx = PEMAIN.x - x0, gy = PEMAIN.y - y0, lajuSebenar = Math.hypot(gx, gy) / Math.max(dt, 1e-4);
  if (n > 0.05) PEMAIN.langkah += laju * 2.2;
  const bob = POV === 'pertama' ? Math.sin(PEMAIN.langkah) * 0.035 * Math.min(1, n) : 0;
  if (avatar) {
    avatar.kumpulan.position.set(PEMAIN.x, PEMAIN.h, -PEMAIN.y); avatar.kumpulan.rotation.y = arahBadan;
    avatar.kemas(dt, Math.max(lajuSebenar, Math.abs(sisi) * (maju ? 0 : 1.2)));
    // kamera kembali ke belakang watak selepas pemain berhenti memusingnya
    if (ketiga && !baruPandang) {
      const k = Math.min(1, dt * 5);
      PEMAIN.yaw = sudutLembut(PEMAIN.yaw, arahBadan + Math.PI, k);
      if (n > 0.05) PEMAIN.pitch += (-0.24 - PEMAIN.pitch) * k * 0.4;
    }
  }
  kemasKamera(dt, bob);
  MISI?.kemas(dt, { laju: lajuSebenar, lari });
  RUMPUT?.kemas(PEMAIN.x, PEMAIN.y, performance.now() / 1000);
  // debu kaki semasa berlari di atas tanah/rumput
  if (lari && lajuSebenar > 4 && (PEMAIN.langkahDebu = (PEMAIN.langkahDebu ?? 0) - dt) < 0) { PEMAIN.langkahDebu = 0.12; VFX.letup('debu', new THREE.Vector3(PEMAIN.x, PEMAIN.h, -PEMAIN.y)); }
  ikutBayang(PEMAIN.x, -PEMAIN.y);
  // nama bangunan terdekat
  let terbaik = 'Kawasan sekolah', jarak = 1e9;
  for (const id in LABEL) {
    const l = LABEL[id], d = Math.hypot(l.x - PEMAIN.x, l.y - PEMAIN.y);
    if (d < jarak) { jarak = d; terbaik = (NAMA[id] ?? [id])[0]; }
  }
  if (jarak > 45) terbaik = Math.abs(PEMAIN.x - 10) > 90 || Math.abs(PEMAIN.y) > 85 ? 'Ladang sawit' : 'Kawasan sekolah';
  // dalam Bangunan Rahmah: tingkat + nama bilik
  if (PEMAIN.x > -46 && PEMAIN.x < 38 && PEMAIN.y > 56 && PEMAIN.y < 68 && PEMAIN.h > 0.3) {
    const tk = Math.max(0, Math.min(2, Math.round((PEMAIN.h - 0.45) / 3.6)));
    let bilik = PEMAIN.y > 65 ? 'Koridor' : '';
    if (!bilik) for (const b of BILIK) {
      if (PEMAIN.x < b.r[0] || PEMAIN.x > b.r[2] || PEMAIN.y < b.r[1] || PEMAIN.y > b.r[3]) continue;
      if (b.z == null || Math.abs(PEMAIN.h - b.z) < 1.2) { bilik = b.n; break; }
    }
    terbaik = `Bangunan Rahmah · ${['Tingkat 1', 'Tingkat 2', 'Tingkat 3'][tk]}${bilik ? ' · ' + bilik : ''}`;
  }
  if (terbaik !== dekatLama) { dekatEl.textContent = terbaik; dekatLama = terbaik; }
}

const bJalan = document.getElementById('bJalan'), hud = document.getElementById('hud');
bJalan.disabled = true;
if (MUDAH_ALIH) { document.body.classList.add('sentuh'); document.getElementById('hudPetunjuk').textContent = 'Bulatan kiri: tolak ke atas untuk maju (hingga hujung untuk berlari), ke kiri/kanan untuk belok · Seret skrin untuk lihat sekeliling'; }
function sudutLembut(a, b, k) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * Math.min(1, k);
}
// pilih watak (kali pertama)
const pilihEl = document.getElementById('pilihWatak');
document.getElementById('bMulaMain').addEventListener('click', () => {
  const jantina = pilihEl.querySelector('input[name="jantina"]:checked')?.value ?? 'L';
  const rumah = pilihEl.querySelector('input[name="rumah"]:checked')?.value ?? 'Biru';
  MISI.S.pilihan = { jantina, rumah, kulit: 0 }; MISI.S.mula = Date.now();
  binaAvatar(MISI.S.pilihan); spawnPintuMasuk(); arahBadan = PEMAIN.yaw + Math.PI;
  pilihEl.hidden = true; MISI.simpan(); masukJalan();
  MISI.toast('Misi baharu: Lapor diri');
});
document.getElementById('bBatalPilih').addEventListener('click', () => { pilihEl.hidden = true; });
const bPov = document.getElementById('bPov');
function tukarPov() {
  POV = POV === 'ketiga' ? 'pertama' : 'ketiga';
  bPov.textContent = POV === 'ketiga' ? 'Orang pertama' : 'Orang ketiga';
  PEMAIN.pitch = THREE.MathUtils.clamp(PEMAIN.pitch, ...(POV === 'ketiga' ? [-1.0, 0.45] : [-1.35, 1.35]));
}
bPov.addEventListener('click', tukarPov);
addEventListener('keydown', e => { if (jalan && e.code === 'KeyV' && !e.repeat) tukarPov(); });

function masukJalan() {
  if (!MISI.S.pilihan) { pilihEl.hidden = false; return; }
  if (!MISI.S.pos && !jalanPernah) spawnPintuMasuk();
  else if (MISI.S.pos && !jalanPernah) Object.assign(PEMAIN, MISI.S.pos);
  jalanPernah = true;
  MISI.aktif = true;
  hentiTour(); anim = null; jalan = true; controls.enabled = false;
  camera.fov = 70; camera.near = 0.12; camera.updateProjectionMatrix();
  document.body.classList.add('mod-jalan'); hud.hidden = false;
  bJalan.textContent = 'Pandangan dron'; bJalan.setAttribute('aria-pressed', 'true');
  labelRenderer.domElement.classList.add('label-tersembunyi');
  PEMAIN.h = arasLantai(); dekatLama = '';
  aturBayang(55); if (RUMPUT) RUMPUT.nampak = true;
}
let jalanPernah = false;
function keluarJalan() {
  jalan = false; document.exitPointerLock?.(); MISI.aktif = false; MISI.simpan();
  if (avatar) avatar.kumpulan.visible = true;
  aturBayang(150); sun.target.position.copy(PUSAT); sun.position.copy(PUSAT).addScaledVector(arahMatahari, 500);
  if (RUMPUT) RUMPUT.nampak = false;
  camera.fov = 45; camera.near = 0.5; camera.updateProjectionMatrix();
  document.body.classList.remove('mod-jalan'); hud.hidden = true;
  bJalan.textContent = 'Jalan kaki'; bJalan.setAttribute('aria-pressed', 'false');
  labelRenderer.domElement.classList.toggle('label-tersembunyi', bLabel.getAttribute('aria-pressed') !== 'true');
  // kamera dron muncul di belakang & atas pemain
  const t = new THREE.Vector3(PEMAIN.x, PEMAIN.h, -PEMAIN.y);
  const p = t.clone().add(new THREE.Vector3(Math.sin(PEMAIN.yaw) * 45, 35, Math.cos(PEMAIN.yaw) * 45));
  camera.position.copy(p); controls.target.copy(t); controls.enabled = true; controls.update();
}
bJalan.addEventListener('click', () => jalan ? keluarJalan() : masukJalan());

addEventListener('keydown', e => {
  if (!jalan) return;
  kekunci.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => kekunci.delete(e.code));
addEventListener('blur', () => kekunci.clear());
document.addEventListener('pointerlockchange', () => document.body.classList.toggle('terkunci', document.pointerLockElement === renderer.domElement));
const PEKA = 0.0022;
let masaPandang = 0;
function pusing(dx, dy, k = PEKA) {
  if (Math.abs(dx) + Math.abs(dy) > 1) masaPandang = performance.now();
  PEMAIN.yaw -= dx * k;
  PEMAIN.pitch = POV === 'ketiga' ? THREE.MathUtils.clamp(PEMAIN.pitch - dy * k, -1.0, 0.45) : THREE.MathUtils.clamp(PEMAIN.pitch - dy * k, -1.35, 1.35);
}
addEventListener('mousemove', e => { if (jalan && document.pointerLockElement === renderer.domElement) pusing(e.movementX, e.movementY); });
// seret untuk memandang (sentuh, atau tetikus tanpa kunci penuding)
let seret = null;
renderer.domElement.addEventListener('pointerdown', e => {
  if (!jalan) return;
  if (e.pointerType === 'mouse' && !MUDAH_ALIH && !kunciGagal) {
    try { const p = renderer.domElement.requestPointerLock?.(); p?.catch?.(() => { kunciGagal = true; tandaSeret(); }); } catch { kunciGagal = true; tandaSeret(); }
  }
  seret = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
let kunciGagal = false;
function tandaSeret() { document.getElementById('hudPetunjuk').textContent = 'W/S maju-undur · A/D belok · Shift lari · Seret tetikus untuk lihat sekeliling · E bercakap · V tukar pandangan'; }
addEventListener('pointermove', e => {
  if (!jalan || !seret || e.pointerId !== seret.id || document.pointerLockElement) return;
  pusing(e.clientX - seret.x, e.clientY - seret.y, 0.005); seret.x = e.clientX; seret.y = e.clientY;
});
addEventListener('pointerup', e => { if (seret && e.pointerId === seret.id) seret = null; });
// joystik sentuh
const joyEl = document.getElementById('joy'), knob = joyEl.querySelector('.knob');
function joyGerak(e) {
  const r = joyEl.getBoundingClientRect(), R = r.width / 2;
  let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  joy.x = dx / R; joy.y = dy / R; knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
joyEl.addEventListener('pointerdown', e => { e.stopPropagation(); joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyGerak(e); });
joyEl.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyGerak(e); });
const joyLepas = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyLepas); joyEl.addEventListener('pointercancel', joyLepas);

// ---------------------------------------------------------------- kamera: terbang, lawatan dron
const ASAL = { p: B(-48, -150, 92), t: B(12, 14, 0) };
camera.position.copy(ASAL.p); controls.target.copy(ASAL.t); controls.update();

let anim = null, tour = null;
const lembut = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
function terbang(p, t, dur = 1700) {
  hentiTour();
  anim = { p0: camera.position.clone(), t0: controls.target.clone(), p1: p, t1: t, mula: performance.now(), dur };
}
function pilih(id) {
  const l = LABEL[id]; if (!l) return;
  for (const k in LABEL) { LABEL[k].el?.classList.toggle('aktif', k === id); LABEL[k].btn?.setAttribute('aria-current', k === id ? 'true' : 'false'); }
  const [nama, desk] = NAMA[id] ?? [id, ''];
  document.getElementById('infoNama').textContent = nama;
  document.getElementById('infoDesk').textContent = desk;
  document.getElementById('info').hidden = false;
  const t = B(l.x, l.y, Math.min(l.z * 0.35, 5));
  const jarak = id === 'padang' ? 110 : id === 'blokA' ? 95 : Math.max(38, l.z * 4.2);
  const arah = camera.position.clone().sub(controls.target).setY(0).normalize();
  if (arah.lengthSq() < .1) arah.set(0, 0, 1);
  const p = t.clone().addScaledVector(arah, jarak * 0.82).add(new THREE.Vector3(0, jarak * 0.55, 0));
  terbang(p, t);
}
document.querySelector('.info .tutup').addEventListener('click', () => {
  document.getElementById('info').hidden = true;
  for (const k in LABEL) { LABEL[k].el?.classList.remove('aktif'); LABEL[k].btn?.setAttribute('aria-current', 'false'); }
});

// laluan lawatan dron (koordinat Blender): [kedudukan kamera, sasaran]
const TOUR = [
  [[-48, -150, 92], [12, 14, 0]],
  [[60, -150, 80], [20, 10, 0]],
  [[150, -40, 60], [40, 20, 0]],
  [[120, 60, 26], [62, 50, 3]],
  [[80, 28, 11], [62, 52, 2]],
  [[30, 30, 13], [-6, 60, 6]],
  [[-30, 36, 16], [-20, 62, 7]],
  [[-80, 42, 24], [-10, 50, 6]],
  [[-60, -40, 34], [18, -20, 5]],
  [[18, -62, 20], [19, -22, 7]],
  [[60, -80, 70], [20, -10, 0]],
  [[40, -20, 230], [18, 4, 0]],
  [[-48, -150, 92], [12, 14, 0]],
];
const cP = new THREE.CatmullRomCurve3(TOUR.map(k => B(...k[0])), false, 'centripetal');
const cT = new THREE.CatmullRomCurve3(TOUR.map(k => B(...k[1])), false, 'centripetal');
const bTour = document.getElementById('bTour');
function mulaTour() { anim = null; tour = { mula: performance.now(), dur: 75000 }; controls.enabled = false; bTour.textContent = 'Henti lawatan'; bTour.setAttribute('aria-pressed', 'true'); }
function hentiTour() { if (!tour) return; tour = null; controls.enabled = true; bTour.textContent = 'Lawatan dron'; bTour.setAttribute('aria-pressed', 'false'); }
bTour.addEventListener('click', () => tour ? hentiTour() : mulaTour());
renderer.domElement.addEventListener('pointerdown', () => { hentiTour(); anim = null; });
renderer.domElement.addEventListener('wheel', () => { hentiTour(); anim = null; }, { passive: true });
document.getElementById('bAtas').addEventListener('click', () => terbang(B(18, -2, 300), B(18, 0, 0)));
document.getElementById('bAsal').addEventListener('click', () => terbang(ASAL.p.clone(), ASAL.t.clone()));
const bLabel = document.getElementById('bLabel');
bLabel.addEventListener('click', () => {
  const on = bLabel.getAttribute('aria-pressed') !== 'true';
  bLabel.setAttribute('aria-pressed', String(on));
  labelRenderer.domElement.classList.toggle('label-tersembunyi', !on);
});

// ---------------------------------------------------------------- gelung
const kompas = document.querySelector('.kompas svg');
let lalu = performance.now();
// Bayang matahari: dalam mod jalan, frustum kecil (±55 m) mengikut pemain dan dipadankan ke grid texel supaya tidak berkelip.
const sc = sun.shadow.camera, tv = new THREE.Vector3(), mInv = new THREE.Matrix4();
function aturBayang(separuh) {
  if (sc.right === separuh) return;
  Object.assign(sc, { left: -separuh, right: separuh, top: separuh, bottom: -separuh }); sc.updateProjectionMatrix();
}
function ikutBayang(x, z) {
  const texel = (sc.right - sc.left) / sun.shadow.mapSize.x;
  tv.set(x, 0, z);
  // padan ke grid texel dalam ruang cahaya
  sun.target.position.set(0, 0, 0); sun.position.copy(arahMatahari).multiplyScalar(400);
  sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sc.updateMatrixWorld();
  mInv.copy(sc.matrixWorldInverse); tv.applyMatrix4(mInv);
  tv.x = Math.round(tv.x / texel) * texel; tv.y = Math.round(tv.y / texel) * texel;
  tv.applyMatrix4(sc.matrixWorld);
  sun.target.position.copy(tv); sun.position.copy(tv).addScaledVector(arahMatahari, 400);
}
function gelung(now) {
  const dt = Math.min(0.05, (now - lalu) / 1000); lalu = now;
  const t = now / 1000;
  AWAN.kemas(t); VFX.kemas(dt);
  if (LADANG) LADANG.kemas(camera.position);
  if (jalan) {
    kemasJalan(dt);
    kompas.style.transform = `rotate(${PEMAIN.yaw}rad)`;
    hasilkan(); labelRenderer.render(scene, camera);
    requestAnimationFrame(gelung); return;
  }
  if (tour) {
    const u = Math.min(1, (now - tour.mula) / tour.dur);
    const s = 0.5 - 0.5 * Math.cos(u * Math.PI);
    const tt = cP.getUtoTmapping(s);
    camera.position.copy(cP.getPoint(tt)); controls.target.copy(cT.getPoint(tt)); camera.lookAt(controls.target);
    if (u >= 1) hentiTour();
  } else if (anim) {
    const u = Math.min(1, (now - anim.mula) / anim.dur), e = lembut(u);
    camera.position.lerpVectors(anim.p0, anim.p1, e); controls.target.lerpVectors(anim.t0, anim.t1, e);
    if (u >= 1) anim = null;
    controls.update();
  } else controls.update();
  // kekal di atas tanah & dalam kawasan
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -330, 330);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -330, 330);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 30);
  if (camera.position.y < 1.6) camera.position.y = 1.6;
  kompas.style.transform = `rotate(${controls.getAzimuthalAngle()}rad)`;
  hasilkan();
  labelRenderer.render(scene, camera);
  requestAnimationFrame(gelung);
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
  PAIP.setSize(innerWidth, innerHeight); VFX.setSkala(innerHeight);
});

aturWaktu(+jam.value);
requestAnimationFrame(gelung);
mula().catch(e => {
  console.error(e);
  muatTeks.textContent = 'Model gagal dimuatkan. Semak sambungan internet dan muat semula halaman.';
  muatTeks.classList.add('ralat');
});
