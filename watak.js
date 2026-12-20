// Watak: model berangka daripada Blender (blender/bina_watak.py) dengan klip animasi diri/jalan/lari/duduk/lambai/cakap.
// Jika GLB gagal dimuat, watak prosedur lama (buatWatakPrimitif) digunakan sebagai sandaran.
// Muka watak menghala +z. Akar kumpulan berada di aras kaki.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as klonRangka } from 'three/addons/utils/SkeletonUtils.js';

// ---------------------------------------------------------------- watak Blender
const ASET = {};
// kelajuan semula jadi klip pada timeScale 1 (m/s), dikira daripada panjang kaki & sudut langkah dalam bina_watak.py
const LAJU_KLIP = { kanak: { jalan: 1.65, lari: 3.6 }, dewasa: { jalan: 2.1, lari: 4.6 } };
const TINGGI = { kanak: 1.38, dewasa: 1.735 };

export async function muatWatak(loader) {
  const ambil = u => new Promise((ok, gagal) => loader.load(u, ok, undefined, gagal));
  try {
    const [k, d] = await Promise.all([ambil('model/watak_kanak.glb?v=3'), ambil('model/watak_dewasa.glb?v=3')]);
    ASET.kanak = k; ASET.dewasa = d;
  } catch (e) { console.warn('Watak Blender gagal dimuat, guna watak prosedur', e); }
}

export function buatWatak(o = {}) {
  const jenis = o.dewasa ? 'dewasa' : 'kanak', aset = ASET[jenis];
  if (!aset) return buatWatakPrimitif(o);
  const akar = new THREE.Group();
  const model = klonRangka(aset.scene); akar.add(model);
  const kulit = o.kulit ?? KULIT[0], baju = o.baju ?? '#2456b8';
  const warna = {
    kulit, baju, lengan: o.lengan === 'panjang' || o.jantina === 'P' ? baju : kulit, seluar: o.seluar ?? '#1f2a44', kasut: o.kasut ?? '#1c1d20',
    rambut: o.rambut ?? '#1b1512', kening: o.rambut ?? '#1b1512', tudung: o.tudung ?? '#f2f2ee', topi: o.warnaTopi ?? '#22303f',
    apron: o.apron ?? '#f4f1ea', kain: o.kain ?? (o.jantina === 'P' ? o.seluar ?? '#1f2a44' : '#2f8a86'),
  };
  const nampak = { rambut: o.jantina !== 'P', tudung: o.jantina === 'P', songkok: o.kepala === 'songkok', topi: o.kepala === 'topi', apron: !!o.apron, kain: !!o.kain && o.jantina !== 'P', jubah: o.jantina === 'P' };
  const salinan = new Map();
  model.traverse(m => {
    const nama = m.name.replace(/_\d+$/, '');
    if (nama in nampak) m.visible = nampak[nama];
    if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true; if (m.isSkinnedMesh) m.frustumCulled = false;
    const asal = m.material;
    if (!salinan.has(asal)) {
      const b = asal.clone(); const c = warna[asal.name];
      if (c) b.color.set(c);
      if (/baju|seluar|lengan|tudung|kain|apron|topi|songkok|jubah/.test(asal.name)) { b.roughness = 0.88; b.envMapIntensity = 0.5; }
      if (asal.name === 'kulit') { b.roughness = 0.55; b.envMapIntensity = 0.6; }
      if (/mata/.test(asal.name)) { b.roughness = 0.15; }
      salinan.set(asal, b);
    }
    m.material = salinan.get(asal);
  });

  // semua primitif badan berkongsi satu rangka (klon memberi setiap primitif rangka & tekstur tulang sendiri)
  let rangka = null;
  model.traverse(m => { if (m.isSkinnedMesh) { if (!rangka) rangka = m.skeleton; else m.bind(rangka, m.bindMatrix); } });
  const mixer = new THREE.AnimationMixer(model), aksi = {};
  for (const c of aset.animations) aksi[c.name] = mixer.clipAction(c);
  let semasa = 'diri';
  aksi.diri?.play(); if (aksi.diri) aksi.diri.time = Math.random() * aksi.diri.getClip().duration;
  const tukar = nama => {
    if (nama === semasa || !aksi[nama]) return;
    const baru = aksi[nama], lama = aksi[semasa];
    baru.reset(); baru.setEffectiveTimeScale(1); baru.setEffectiveWeight(1); baru.play();
    if (nama === 'jalan' || nama === 'lari') baru.time = lama?.time && (semasa === 'jalan' || semasa === 'lari') ? (lama.time / lama.getClip().duration) * baru.getClip().duration : 0;
    lama?.crossFadeTo(baru, nama === 'duduk' ? 0.5 : 0.22, false);
    semasa = nama;
  };
  const w = {
    kumpulan: akar, tinggi: TINGGI[jenis], pose: 'diri', lambai: false, cakap: false,
    kemas(dt, laju = 0) {
      let nama;
      if (w.pose === 'duduk') nama = 'duduk';
      else if (laju > 3.8) nama = 'lari';
      else if (laju > 0.25) nama = 'jalan';
      else nama = w.lambai ? 'lambai' : w.cakap ? 'cakap' : 'diri';
      tukar(nama);
      const a = aksi[semasa];
      if (a && (semasa === 'jalan' || semasa === 'lari')) a.setEffectiveTimeScale(THREE.MathUtils.clamp(laju / LAJU_KLIP[jenis][semasa], 0.45, 2.0));
      mixer.update(dt);
    },
  };
  return w;
}

// Satu bahan fabrik/kulit berwarna verteks untuk semua watak: setiap sendi menjadi satu mesh (≈11 panggilan lukis setiap watak).
const BAHAN_SATU = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.78, sheen: 0.45, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.85, 0.8, 0.75), envMapIntensity: 0.55, side: THREE.DoubleSide });
function satukan(akar) {
  const kumpulan = []; akar.traverse(o => { if (o.isGroup || o === akar) kumpulan.push(o); });
  for (const g of kumpulan) {
    const anak = g.children.filter(c => c.isMesh);
    if (!anak.length) continue;
    const geos = anak.map(m => {
      m.updateMatrix();
      let gg = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      gg.applyMatrix4(m.matrix);
      for (const k of Object.keys(gg.attributes)) if (!['position', 'normal'].includes(k)) gg.deleteAttribute(k);
      const c = m.material.color ?? new THREE.Color(1, 1, 1), n = gg.attributes.position.count, w = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { w[i * 3] = c.r; w[i * 3 + 1] = c.g; w[i * 3 + 2] = c.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(w, 3));
      g.remove(m); return gg;
    });
    const satu = new THREE.Mesh(mergeGeometries(geos), BAHAN_SATU);
    satu.castShadow = satu.receiveShadow = true; g.add(satu);
  }
}

const cache = new Map();
function M(warna, kasar = 0.75) {
  const k = warna + kasar;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: warna, roughness: kasar }));
  return cache.get(k);
}
// fabrik: roughness tinggi + sheen untuk kilauan tepi kain (resipi "Cloth / fabric")
function K(warna) {
  const k = 'kain' + warna;
  if (!cache.has(k)) {
    const c = new THREE.Color(warna);
    cache.set(k, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.88, sheen: 0.7, sheenRoughness: 0.5, sheenColor: c.clone().lerp(new THREE.Color(1, 1, 1), 0.45), envMapIntensity: 0.5 }));
  }
  return cache.get(k);
}
function kulitM(warna) {
  const k = 'kulit' + warna;
  if (!cache.has(k)) cache.set(k, new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.55, sheen: 0.35, sheenColor: new THREE.Color(0.9, 0.55, 0.45), envMapIntensity: 0.6 }));
  return cache.get(k);
}
function kapsul(r, panjang, bahan) {
  // kapsul tergantung dari sendi (bahagian atas di y = 0)
  const g = new THREE.CapsuleGeometry(r, panjang, 4, 12); g.translate(0, -(panjang / 2 + r * 0.6), 0);
  return new THREE.Mesh(g, bahan);
}

export const KULIT = ['#c98b62', '#b67852', '#dba57f', '#a96d49'];
export const RUMAH = { Merah: '#c8343a', Biru: '#2456b8', Hijau: '#2c8a45', Kuning: '#e2b52a' };

/**
 * o: { dewasa, jantina:'L'|'P', baju, seluar, lengan:'pendek'|'panjang', kain (warna kain labuh), tudung (warna),
 *      kepala:'songkok'|'topi'|null, apron, kulit, rambut }
 */
function buatWatakPrimitif(o = {}) {
  // Kadar sebenar: kanak-kanak ~1.38 m (kepala ~1/6.5), dewasa ~1.74 m (kepala ~1/7.5)
  const dewasa = !!o.dewasa, k = dewasa ? 1 : 0.8;
  const kulit = o.kulit ?? KULIT[0], baju = o.baju ?? '#2456b8', seluar = o.seluar ?? '#1f2a44';
  const L = dewasa ? 0.86 : 0.66, T = dewasa ? 0.58 : 0.45, lebar = dewasa ? 0.4 : 0.31, hr = dewasa ? 0.108 : 0.1;
  const mBaju = K(baju), mSeluar = K(seluar), mKulit = kulitM(kulit), mGelap = M('#16181b', 0.4);
  const gelapkan = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString();

  const akar = new THREE.Group();
  const badan = new THREE.Group(); akar.add(badan);

  // kaki
  const kaki = [];
  for (const sx of [-1, 1]) {
    const pinggul = new THREE.Group(); pinggul.position.set(sx * 0.09 * k, L, 0); badan.add(pinggul);
    pinggul.add(kapsul(0.08 * k, L * 0.33, mSeluar));
    const lutut = new THREE.Group(); lutut.position.y = -L * 0.5; pinggul.add(lutut);
    lutut.add(kapsul(0.062 * k, L * 0.33, mSeluar));
    const kasut = new THREE.Mesh(new RoundedBoxGeometry(0.1 * k, 0.075, 0.24 * k, 2, 0.03), M(o.kasut ?? '#1c1d20', 0.45));
    kasut.position.set(0, -L * 0.5 + 0.037, 0.05 * k); lutut.add(kasut);
    const tapak = new THREE.Mesh(new THREE.BoxGeometry(0.102 * k, 0.018, 0.242 * k), M('#e8e6e0', 0.7));
    tapak.position.set(0, -L * 0.5 + 0.009, 0.05 * k); lutut.add(tapak);
    kaki.push({ pinggul, lutut });
  }
  // badan: dada lebih lebar daripada pinggang
  const torso = new THREE.Group(); torso.position.y = L; badan.add(torso);
  const dada = new THREE.Mesh(new RoundedBoxGeometry(lebar, T * 0.6, 0.2 * k, 3, 0.07 * k), mBaju); dada.position.y = T * 0.68; torso.add(dada);
  const pinggang = new THREE.Mesh(new RoundedBoxGeometry(lebar * 0.86, T * 0.44, 0.18 * k, 3, 0.06 * k), dewasa && !o.kain ? mSeluar : mBaju);
  pinggang.position.y = T * 0.2; torso.add(pinggang);
  if (dewasa && !o.kain) {   // baju dimasukkan + tali pinggang
    const atasPinggang = new THREE.Mesh(new RoundedBoxGeometry(lebar * 0.88, T * 0.2, 0.185 * k, 2, 0.05), mBaju); atasPinggang.position.y = T * 0.36; torso.add(atasPinggang);
    const tali = new THREE.Mesh(new THREE.BoxGeometry(lebar * 0.88, 0.04, 0.19 * k), M('#2a1f17', 0.4)); tali.position.y = T * 0.25; torso.add(tali);
  }
  const kolar = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.55, hr * 0.75, 0.05, 14, 1, true), K(gelapkan(baju, 0.8)));
  kolar.material.side = THREE.DoubleSide; kolar.position.y = T + 0.0; torso.add(kolar);
  if (o.apron) {
    const ap = new THREE.Mesh(new THREE.BoxGeometry(lebar * 0.78, T * 1.1, 0.015), K(o.apron)); ap.position.set(0, T * 0.4, 0.105 * k); torso.add(ap);
  }
  if (o.kain) {   // kain labuh / baju kurung
    const kn = new THREE.Mesh(new THREE.CylinderGeometry(lebar * 0.5, lebar * 0.78, L * 0.98, 18, 1, true), K(o.kain));
    kn.position.y = L * 0.51; kn.material.side = THREE.DoubleSide; badan.add(kn);
  }
  // kepala
  const leher = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * k, 0.048 * k, 0.09, 10), mKulit);
  leher.position.y = L + T + 0.02; badan.add(leher);
  const kepala = new THREE.Group(); kepala.position.y = L + T + 0.045; badan.add(kepala);
  const muka = new THREE.Mesh(new THREE.SphereGeometry(hr, 24, 18), mKulit); muka.position.y = hr * 1.05; muka.scale.set(0.9, 1.12, 0.98); kepala.add(muka);
  for (const sx of [-1, 1]) {
    const putih = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.13, 10, 8), M('#f2efe8', 0.3));
    putih.position.set(sx * hr * 0.32, hr * 1.13, hr * 0.8); putih.scale.set(1, 0.8, 0.55); kepala.add(putih);
    const anak = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.075, 10, 8), M('#2a1a12', 0.15));
    anak.position.set(sx * hr * 0.32, hr * 1.12, hr * 0.86); kepala.add(anak);
    const kening = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.3, hr * 0.045, hr * 0.06), mGelap);
    kening.position.set(sx * hr * 0.32, hr * 1.33, hr * 0.84); kening.rotation.z = -sx * 0.12; kepala.add(kening);
    if (o.jantina !== 'P') {
      const telinga = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 10, 8), mKulit);
      telinga.position.set(sx * hr * 0.9, hr * 1.05, -hr * 0.02); telinga.scale.set(0.4, 1, 0.65); kepala.add(telinga);
    }
  }
  const hidung = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.1, hr * 0.24, 8), mKulit);
  hidung.position.set(0, hr * 0.98, hr * 0.98); hidung.rotation.x = Math.PI / 2.4; kepala.add(hidung);
  const mulut = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.15, hr * 0.03, 4, 10, Math.PI), M('#7a3b2e', 0.6));
  mulut.position.set(0, hr * 0.72, hr * 0.9); mulut.rotation.z = Math.PI; kepala.add(mulut);
  if (o.jantina === 'P') {
    const t = o.tudung ?? '#f2f2ee', buka = Math.PI * 0.46, mt = K(t);
    const tud = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.16, 24, 16, Math.PI / 2 + buka / 2, Math.PI * 2 - buka, 0, Math.PI * 0.84), mt);
    tud.material.side = THREE.DoubleSide; tud.position.y = hr * 1.05; tud.scale.set(0.95, 1.14, 1.02); kepala.add(tud);
    const atas = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.17, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.34), mt);
    atas.position.y = hr * 1.07; atas.scale.set(0.95, 1.14, 1.02); kepala.add(atas);
    const labuh = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.95, lebar * 0.74, T * 0.42, 20, 1, true), mt);
    labuh.position.y = L + T - T * 0.12; badan.add(labuh);
  } else {
    const mr = M(o.rambut ?? '#1b1512', 0.85);
    const rambut = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.06, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), mr);
    rambut.position.set(0, hr * 1.12, -hr * 0.03); rambut.scale.set(0.95, 1.1, 1.04); kepala.add(rambut);
    const belakang = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.04, 18, 10, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * 0.42), mr);
    belakang.position.set(0, hr * 1.06, -hr * 0.02); belakang.scale.set(0.95, 1.1, 1.02); kepala.add(belakang);
  }
  if (o.kepala === 'songkok') {
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.94, hr * 0.98, hr * 0.72, 22), M('#121214', 0.6));
    sk.position.y = hr * 2.02; kepala.add(sk);
  } else if (o.kepala === 'topi') {
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.98, hr * 1.02, hr * 0.55, 22), K(o.warnaTopi ?? '#22303f'));
    tp.position.y = hr * 1.98; kepala.add(tp);
    const muncung = new THREE.Mesh(new THREE.BoxGeometry(hr * 1.5, 0.018, hr * 0.85), K(o.warnaTopi ?? '#22303f'));
    muncung.position.set(0, hr * 1.74, hr * 0.98); kepala.add(muncung);
  }
  // tangan: lengan pendek (baju + kulit) atau panjang
  const tangan = [];
  for (const sx of [-1, 1]) {
    const bahu = new THREE.Group(); bahu.position.set(sx * (lebar / 2 + 0.035 * k), L + T - 0.065 * k, 0); badan.add(bahu);
    bahu.add(kapsul(0.052 * k, 0.2 * k, o.lengan === 'panjang' ? mBaju : mKulit));
    const lengan = new THREE.Mesh(new THREE.CylinderGeometry(0.058 * k, 0.056 * k, 0.12 * k, 12), mBaju); lengan.position.y = -0.07 * k; bahu.add(lengan);
    const siku = new THREE.Group(); siku.position.y = -0.27 * k; bahu.add(siku);
    siku.add(kapsul(0.044 * k, 0.19 * k, o.lengan === 'panjang' ? mBaju : mKulit));
    const tgn = new THREE.Mesh(new RoundedBoxGeometry(0.055 * k, 0.09 * k, 0.03 * k, 2, 0.012), mKulit); tgn.position.y = -0.3 * k; siku.add(tgn);
    bahu.rotation.z = sx * 0.07;
    tangan.push({ bahu, siku, sx });
  }
  satukan(akar);

  let fasa = Math.random() * 6, masa = Math.random() * 10;
  const w = {
    kumpulan: akar, tinggi: L + T + hr * 2.2, pose: 'diri', lambai: false, cakap: false,
    kemas(dt, laju = 0) {
      masa += dt;
      if (w.pose === 'duduk') {
        badan.position.y = 0.47 - L;
        for (const k of kaki) { k.pinggul.rotation.x = -1.5; k.lutut.rotation.x = 1.5; }
        for (const t of tangan) { t.bahu.rotation.x = -0.5; t.siku.rotation.x = -0.6; }
        kepala.rotation.y = Math.sin(masa * 0.6) * 0.3;
        torso.scale.y = 1 + Math.sin(masa * 2) * 0.012;
        return;
      }
      const amp = Math.min(1, laju / 3.2) * (laju > 4.5 ? 0.85 : 0.6);
      fasa += dt * (2.4 + laju * 1.9);
      const sn = Math.sin(fasa);
      kaki[0].pinggul.rotation.x = sn * amp; kaki[1].pinggul.rotation.x = -sn * amp;
      kaki[0].lutut.rotation.x = Math.max(0, -Math.cos(fasa)) * amp * 1.3; kaki[1].lutut.rotation.x = Math.max(0, Math.cos(fasa)) * amp * 1.3;
      tangan[0].bahu.rotation.x = -sn * amp * 0.9; tangan[1].bahu.rotation.x = sn * amp * 0.9;
      tangan[0].siku.rotation.x = tangan[1].siku.rotation.x = -0.25 - amp * 0.4;
      badan.position.y = Math.abs(Math.cos(fasa)) * 0.035 * amp;
      badan.rotation.x = amp * 0.12;
      torso.scale.y = 1 + Math.sin(masa * 2) * 0.012 * (1 - amp);
      if (w.lambai && laju < 0.2) {
        const t = tangan[1]; t.bahu.rotation.x = -0.2; t.bahu.rotation.z = 2.5 + Math.sin(masa * 9) * 0.35; t.siku.rotation.x = -0.3;
      } else tangan[1].bahu.rotation.z = 0.08;
      kepala.rotation.x = w.cakap ? Math.sin(masa * 7) * 0.06 : 0;
      kepala.rotation.y = laju < 0.2 && !w.cakap ? Math.sin(masa * 0.5) * 0.25 : 0;
    },
  };
  return w;
}

/** papan tanda "!" atau "?" terapung di atas kepala */
export function tandaMisi(simbol = '!') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffc928'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#ffffff'; g.stroke();
  g.fillStyle = '#3b2a00'; g.font = '700 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(simbol, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false }));
  sp.scale.set(0.55, 0.55, 1); sp.renderOrder = 10;
  return sp;
}
