// Sistem misi "Hari Pertama": NPC, dialog, buku tercicir, bola futsal, tiang cahaya & penunjuk arah, bunyi, simpanan.
// Semua kedudukan dalam koordinat Blender (x timur, y utara); B() menukar ke Three.
import * as THREE from 'three';
import { buatWatak, tandaMisi, RUMAH, KULIT } from './watak.js?v=8';

const SIMPAN = 'sekolah3d-misi-v1';
export function bacaSimpanan() {
  try { return JSON.parse(localStorage.getItem(SIMPAN)) ?? null; } catch { return null; }
}
function tulisSimpanan(d) { try { localStorage.setItem(SIMPAN, JSON.stringify(d)); } catch { /* storan disekat: main tanpa simpanan */ } }

export const MISI = [
  { id: 'lapor', tajuk: 'Lapor diri', arah: 'Jumpa Pak Cik Pengawal di pondok pengawal.', sasar: 'pengawal' },
  { id: 'pejabat', tajuk: 'Jumpa Cikgu Nurul', arah: 'Jumpa Cikgu Nurul di hadapan Musolla (bumbung merah).', sasar: 'cikguNurul' },
  { id: 'buku', tajuk: 'Buku tercicir', arah: 'Kutip buku perpustakaan yang tercicir di sekitar sekolah.', jumlah: 5 },
  { id: 'hantar', tajuk: 'Pulangkan buku', arah: 'Bawa buku kepada Cikgu Nurul.', sasar: 'cikguNurul' },
  { id: 'kantin', tajuk: 'Waktu rehat', arah: 'Pergi ke kantin dan jumpa Mak Cik Kantin.', sasar: 'makcik' },
  { id: 'futsal', tajuk: 'Ajakan futsal', arah: 'Jumpa Danish di gelanggang futsal.', sasar: 'danish' },
  { id: 'gol', tajuk: 'Jaringkan gol', arah: 'Jalan ke arah bola untuk menendang. Lari untuk tendangan kuat.', jumlah: 3 },
  { id: 'kelas', tajuk: 'Masuk kelas', arah: 'Loceng berbunyi! Jumpa Cikgu Hafiz di hadapan Bangunan Rahmah.', sasar: 'cikguHafiz' },
];
const IDX = Object.fromEntries(MISI.map((m, i) => [m.id, i]));

const NPC = [
  { id: 'pengawal', nama: 'Pak Cik Pengawal', x: -13.5, y: 30.1, hadap: [0, -1], rupa: { dewasa: true, baju: '#34506f', seluar: '#1e2a38', kepala: 'topi', kulit: KULIT[1] } },
  { id: 'cikguNurul', nama: 'Cikgu Nurul', x: 19, y: -35.6, hadap: [0, -1], rupa: { dewasa: true, jantina: 'P', baju: '#2f8a86', kain: '#2f8a86', tudung: '#efe7d6', lengan: 'panjang', kulit: KULIT[2] } },
  { id: 'makcik', nama: 'Mak Cik Kantin', x: 66.6, y: 52, hadap: [-1, 0], rupa: { dewasa: true, jantina: 'P', baju: '#b5484a', kain: '#5a3a3a', tudung: '#33406b', apron: '#f4f1ea', lengan: 'panjang', kulit: KULIT[3] } },
  { id: 'danish', nama: 'Danish', x: 24, y: 25, hadap: [0, -1], rupa: { baju: RUMAH.Hijau, seluar: '#1d2433', kulit: KULIT[0] } },
  { id: 'cikguHafiz', nama: 'Cikgu Hafiz', x: 12, y: 54.3, hadap: [0, -1], rupa: { dewasa: true, baju: '#dce8f2', seluar: '#262b36', kepala: 'songkok', lengan: 'panjang', kulit: KULIT[1] } },
];
// murid duduk di kantin [x, y, hadap utara?]
const DUDUK = [[53, 46.5, 1], [53.6, 47.9, -1], [61, 50.1, 1], [60.4, 51.5, -1], [57, 57.3, 1], [65, 58.7, -1], [57.5, 46.5, 1]];
// murid berjalan: laluan bergelung
const LALUAN = [
  [[-40, 44.5], [18, 44.5]],
  [[-40, 66.6], [32, 66.6]],
  [[92, 2], [122, 24], [96, 30]],
  [[-30, -2], [-12, -2], [-12, 9], [-30, 9]],
];
const BUKU = [[-30, 5], [12.5, 66.5], [100, 22], [56, -40], [-26, -20]];
const WARNA_BUKU = ['#c0392b', '#2471a3', '#239b56', '#d68910', '#7d3c98'];
const BOLA0 = [24, 20.5];

const DIALOG = {
  pengawal: s => s === 'lapor' ? [
    'Assalamualaikum! Selamat datang ke Sekolah Rendah Islam Hidayah Pasirris.',
    'Kamu murid baharu ya? Pergi lapor diri kepada Cikgu Nurul.',
    'Cikgu Nurul sedang tunggu di hadapan Musolla, bangunan berbumbung merah tu. Ikut tiang cahaya kuning, nanti sampailah.',
  ] : ['Hati-hati bila lalu di kawasan letak kereta ya.'],
  cikguNurul: s => s === 'pejabat' ? [
    'Waalaikumussalam. Selamat datang! Cikgu dah terima nama kamu.',
    'Boleh tolong Cikgu dulu? Ada 5 buku perpustakaan tercicir di sekitar sekolah.',
    'Cari dan kutip semuanya. Tiang cahaya akan tunjuk buku yang paling dekat.',
  ] : s === 'buku' ? ['Masih ada buku belum dijumpai. Cuba cari di dewan, koridor, padang dan kawasan letak kereta.']
    : s === 'hantar' ? [
      'MasyaAllah, cukup 5 buku! Terima kasih, kamu memang amanah.',
      'Sekarang waktu rehat. Pergilah ke kantin, isi perut dulu.',
    ] : ['Belajar rajin-rajin ya.'],
  makcik: s => s === 'kantin' ? [
    'Assalamualaikum, nak! Hari ni ada nasi lemak dengan air sirap.',
    'Nah, makan elok-elok. Jangan lupa baca doa makan.',
    'Tadi Danish cari kamu. Dia ajak main futsal di gelanggang.',
  ] : ['Kantin buka sampai habis waktu rehat.'],
  danish: s => s === 'futsal' ? [
    'Hai! Kamu murid baharu kan? Jom main futsal!',
    'Cuba jaringkan 3 gol. Jalan ke arah bola untuk menendangnya, lari untuk tendangan yang lebih kuat.',
  ] : s === 'gol' ? ['Lagi sikit! Jaringkan 3 gol.'] : IDX[s] > IDX.gol ? ['Mantap tendangan kamu! Esok kita main lagi.'] : ['Nanti waktu rehat kita main futsal.'],
  cikguHafiz: s => s === 'kelas' ? [
    'Waalaikumussalam. Kamu dah sampai, bagus.',
    'Hari pertama ini kamu tolong Cikgu Nurul, makan di kantin dan main futsal. Syabas!',
    'Jom masuk kelas. Esok kita teruskan.',
  ] : ['Kelas bermula selepas waktu rehat.'],
};

// ---------------------------------------------------------------- bunyi (WebAudio, tiada fail)
let actx = null;
function audio() { try { actx ??= new AudioContext(); if (actx.state === 'suspended') actx.resume(); } catch { actx = null; } return actx; }
function nada(f, mula, dur, jenis = 'sine', vol = 0.18) {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = jenis; o.frequency.value = f;
  const t = a.currentTime + mula; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
function desir(mula, dur, vol = 0.2, f = 900) {
  const a = audio(); if (!a) return;
  const n = a.sampleRate * dur, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), lp = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = f; g.gain.value = vol;
  s.connect(lp).connect(g).connect(a.destination); s.start(a.currentTime + mula);
}
export function bunyi(j) {
  if (j === 'kutip') { nada(988, 0, .12); nada(1480, .08, .2); }
  else if (j === 'misi') { [523, 659, 784, 1046].forEach((f, i) => nada(f, i * .09, .3, 'triangle', .14)); }
  else if (j === 'tendang') { nada(110, 0, .12, 'sine', .3); desir(0, .08, .25, 600); }
  else if (j === 'gol') { [659, 784, 988, 1319].forEach((f, i) => nada(f, i * .07, .35, 'triangle', .16)); desir(.05, 1.2, .12, 2400); }
  else if (j === 'loceng') { for (let i = 0; i < 8; i++) { nada(1180, i * .16, .15, 'square', .05); nada(1770, i * .16, .12, 'sine', .05); } }
  else if (j === 'cakap') { nada(660, 0, .06, 'sine', .08); }
}

// ---------------------------------------------------------------- pemasang
export function pasangMisi(ctx) {
  const { scene, camera, B, PEMAIN, daftarKotak, tolakBulat, aras } = ctx;
  const el = id => document.getElementById(id);
  const ui = {
    panel: el('misiPanel'), nombor: el('misiNombor'), nama: el('misiNama'), arah: el('misiArah'), bar: el('misiBar'), jarak: el('misiJarak'),
    dialog: el('dialog'), dNama: el('dialogNama'), dTeks: el('dialogTeks'), dLagi: el('dialogLagi'),
    cakap: el('bCakap'), penunjuk: el('penunjuk'), toast: el('toast'), tamat: el('tamat'), tamatMasa: el('tamatMasa'),
  };

  const asal = bacaSimpanan() ?? {};
  const S = { i: asal.i ?? 0, buku: asal.buku ?? BUKU.map(() => false), gol: asal.gol ?? 0, mula: asal.mula ?? Date.now(), selesai: !!asal.selesai, pilihan: asal.pilihan ?? null, pos: asal.pos ?? null };
  const simpan = () => tulisSimpanan({ ...S, pos: { x: +PEMAIN.x.toFixed(2), y: +PEMAIN.y.toFixed(2), yaw: +PEMAIN.yaw.toFixed(3) } });
  setInterval(() => { if (aktif) simpan(); }, 4000);

  // ---- NPC
  const npc = {};
  for (const n of NPC) {
    const w = buatWatak(n.rupa); const h = aras(n.x, n.y);
    w.kumpulan.position.copy(B(n.x, n.y, h)); w.kumpulan.rotation.y = Math.atan2(n.hadap[0], -n.hadap[1]);
    const tanda = tandaMisi('!'); tanda.position.y = w.tinggi + 0.45; tanda.visible = false; w.kumpulan.add(tanda);
    scene.add(w.kumpulan); daftarKotak([n.x - .3, n.y - .3, n.x + .3, n.y + .3]);
    npc[n.id] = { ...n, w, tanda, arahAsal: w.kumpulan.rotation.y };
  }
  let rs = 17; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const rawak = () => {
    const P = rnd() < 0.5, rumah = Object.values(RUMAH)[Math.floor(rnd() * 4)];
    return { jantina: P ? 'P' : 'L', baju: rumah, seluar: '#1d2433', tudung: rnd() < 0.6 ? '#f3f3ef' : '#1f3c7a', kulit: KULIT[Math.floor(rnd() * 4)] };
  };
  const latar = [];
  for (const [x, y, u] of DUDUK) {
    const w = buatWatak(rawak()); w.pose = 'duduk';
    w.kumpulan.position.copy(B(x, y, 0)); w.kumpulan.rotation.y = u > 0 ? Math.PI : 0;
    scene.add(w.kumpulan); daftarKotak([x - .3, y - .3, x + .3, y + .3]); latar.push({ w });
  }
  for (const lal of LALUAN) {
    const w = buatWatak(rawak()); const [x, y] = lal[0];
    const o = { w, lal, k: 1, x, y, rehat: rnd() * 3 };
    w.kumpulan.position.copy(B(x, y, aras(x, y))); scene.add(w.kumpulan); latar.push(o);
  }

  // ---- buku
  const buku = BUKU.map(([x, y], i) => {
    const g = new THREE.Group();
    const kulit = new THREE.Mesh(new THREE.BoxGeometry(.34, .07, .25), new THREE.MeshStandardMaterial({ color: WARNA_BUKU[i], roughness: .5, emissive: WARNA_BUKU[i], emissiveIntensity: .35 }));
    const isi = new THREE.Mesh(new THREE.BoxGeometry(.3, .055, .235), new THREE.MeshStandardMaterial({ color: '#f6f1e3', roughness: .9 })); isi.position.x = .015;
    const satu = new THREE.Group(); satu.add(kulit, isi); satu.rotation.x = 0.5; g.add(satu);
    const gelang = new THREE.Mesh(new THREE.RingGeometry(.45, .6, 32), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide }));
    gelang.rotation.x = -Math.PI / 2; gelang.position.y = -0.88; g.add(gelang);
    const h = aras(x, y); g.position.copy(B(x, y, h + 0.95)); scene.add(g);
    satu.traverse(m => { m.castShadow = true; });
    return { x, y, g, satu };
  });

  // ---- bola
  const bolaTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1b1b1b';
    for (let i = 0; i < 12; i++) { const x = (i % 6) * 44 + (i > 5 ? 22 : 0) + 10, y = i > 5 ? 90 : 36; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); } g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const bolaM = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshStandardMaterial({ map: bolaTex, roughness: .5 }));
  bolaM.castShadow = true; scene.add(bolaM);
  const bola = { x: BOLA0[0], y: BOLA0[1], vx: 0, vy: 0, h: aras(...BOLA0), tunggu: 0 };
  const paksi = new THREE.Vector3(), q = new THREE.Quaternion();

  // ---- tiang cahaya objektif
  const suar = new THREE.Group();
  const tiang = new THREE.Mesh(new THREE.CylinderGeometry(.45, .7, 46, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
  tiang.position.y = 23; suar.add(tiang);
  const cincin = new THREE.Mesh(new THREE.RingGeometry(.8, 1.05, 40), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
  cincin.rotation.x = -Math.PI / 2; cincin.position.y = .08; suar.add(cincin);
  suar.visible = false; scene.add(suar);

  // ---- UI
  let aktif = false, dialogBaris = null, dialogNpc = null, dekatNpc = null, toastT = 0, masa = 0;
  function toast(t) { ui.toast.textContent = t; ui.toast.classList.add('nampak'); clearTimeout(toastT); toastT = setTimeout(() => ui.toast.classList.remove('nampak'), 2600); }
  const semasa = () => MISI[Math.min(S.i, MISI.length - 1)];
  function kemasPanel() {
    const m = semasa();
    ui.nombor.textContent = S.selesai ? 'Semua misi selesai' : `Misi ${S.i + 1} daripada ${MISI.length}`;
    ui.nama.textContent = S.selesai ? 'Hari pertama selesai' : m.tajuk;
    let arah = S.selesai ? 'Teruskan meneroka kawasan sekolah.' : m.arah;
    let kemajuan = S.i / MISI.length;
    if (!S.selesai && m.id === 'buku') { const n = S.buku.filter(Boolean).length; arah += ` (${n}/5)`; kemajuan += n / 5 / MISI.length; }
    if (!S.selesai && m.id === 'gol') { arah = `Gol: ${S.gol}/3. ` + arah; kemajuan += S.gol / 3 / MISI.length; }
    ui.arah.textContent = arah; ui.bar.style.width = `${(S.selesai ? 1 : kemajuan) * 100}%`;
    for (const k in npc) npc[k].tanda.visible = !S.selesai && semasa().sasar === k;
    buku.forEach((b, i) => { b.g.visible = !S.selesai && semasa().id === 'buku' && !S.buku[i]; });
  }
  function maju() {
    S.i++; bunyi('misi');
    if (S.i >= MISI.length) { S.i = MISI.length - 1; S.selesai = true; kemasPanel(); simpan(); tunjukTamat(); return; }
    toast(`Misi baharu: ${semasa().tajuk}`);
    if (semasa().id === 'kelas') setTimeout(() => bunyi('loceng'), 600);
    kemasPanel(); simpan();
  }
  function tunjukTamat() {
    const min = Math.max(1, Math.round((Date.now() - S.mula) / 60000));
    ui.tamatMasa.textContent = `Kamu menamatkan hari pertama dalam ${min} minit dan mengutip 5 buku serta menjaringkan ${Math.max(3, S.gol)} gol.`;
    ui.tamat.hidden = false; document.exitPointerLock?.();
  }
  el('bMainSemula').addEventListener('click', () => { ctx.mulaSemula?.(); });
  el('bTeruskan').addEventListener('click', () => { ui.tamat.hidden = true; });

  function bukaDialog(id) {
    const n = npc[id]; dialogNpc = n; dialogBaris = [...DIALOG[id](semasa().id)];
    n.w.cakap = true; ui.dialog.hidden = false; ui.cakap.hidden = true; seterusnya(true);
  }
  function seterusnya(pertama = false) {
    if (!dialogBaris) return;
    if (!pertama) dialogBaris.shift();
    if (!dialogBaris.length) { tutupDialog(); return; }
    bunyi('cakap');
    ui.dNama.textContent = dialogNpc.nama; ui.dTeks.textContent = dialogBaris[0];
    ui.dLagi.textContent = dialogBaris.length > 1 ? 'Seterusnya' : 'Tutup';
  }
  function tutupDialog() {
    const id = dialogNpc.id; dialogNpc.w.cakap = false;
    ui.dialog.hidden = true; dialogBaris = null; dialogNpc = null;
    if (!S.selesai && semasa().sasar === id) maju();
  }
  ui.dLagi.addEventListener('click', e => { e.stopPropagation(); seterusnya(); });
  ui.dialog.addEventListener('click', () => seterusnya());
  ui.cakap.addEventListener('click', () => { if (dekatNpc) bukaDialog(dekatNpc.id); });
  addEventListener('keydown', e => {
    if (!aktif || e.repeat) return;
    if (dialogBaris && ['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); seterusnya(); }
    else if (!dialogBaris && e.code === 'KeyE' && dekatNpc) bukaDialog(dekatNpc.id);
  });
  addEventListener('mousedown', () => { if (aktif && dialogBaris && document.pointerLockElement) seterusnya(); });

  // ---- objektif & penunjuk tepi skrin
  const v = new THREE.Vector3();
  function sasaran() {
    if (S.selesai) return null;
    const m = semasa();
    if (m.sasar) { const n = npc[m.sasar]; return [n.x, n.y]; }
    if (m.id === 'buku') {
      let best = null, d = 1e9;
      buku.forEach((b, i) => { if (S.buku[i]) return; const dd = Math.hypot(b.x - PEMAIN.x, b.y - PEMAIN.y); if (dd < d) { d = dd; best = [b.x, b.y]; } });
      return best;
    }
    if (m.id === 'gol') return [bola.x, bola.y];
    return null;
  }
  function kemasPenunjuk(t) {
    if (!t) { ui.penunjuk.hidden = true; ui.jarak.textContent = ''; return; }
    const d = Math.hypot(t[0] - PEMAIN.x, t[1] - PEMAIN.y);
    ui.jarak.textContent = d > 3 ? `${Math.round(d)} m lagi` : 'Sudah sampai';
    v.copy(B(t[0], t[1], aras(t[0], t[1]) + 1.2)).project(camera);
    const belakang = v.z > 1, W = innerWidth, H = innerHeight;
    if (!belakang && Math.abs(v.x) < 0.88 && Math.abs(v.y) < 0.85) { ui.penunjuk.hidden = true; return; }
    let x = v.x, y = v.y; if (belakang) { x = -x; y = -y; }
    const a = Math.atan2(-y, x), m = 46;
    const k = Math.min((W / 2 - m) / Math.abs(Math.cos(a) * W / 2 || 1e-6), (H / 2 - m) / Math.abs(Math.sin(a) * H / 2 || 1e-6));
    const px = W / 2 + Math.cos(a) * W / 2 * Math.min(k, 1), py = H / 2 + Math.sin(a) * H / 2 * Math.min(k, 1);
    ui.penunjuk.hidden = false;
    ui.penunjuk.style.transform = `translate(${px - 22}px, ${py - 22}px) rotate(${a}rad)`;
  }

  // ---- kemas setiap bingkai
  function kemas(dt, info) {
    masa += dt;
    // NPC
    for (const k in npc) {
      const n = npc[k];
      if (n.w.cakap || Math.hypot(n.x - PEMAIN.x, n.y - PEMAIN.y) < 4) {
        const sasar = Math.atan2(PEMAIN.x - n.x, -(PEMAIN.y - n.y));
        n.w.kumpulan.rotation.y = sudut(n.w.kumpulan.rotation.y, sasar, dt * 6);
      } else n.w.kumpulan.rotation.y = sudut(n.w.kumpulan.rotation.y, n.arahAsal, dt * 2);
      n.w.lambai = n.tanda.visible && Math.hypot(n.x - PEMAIN.x, n.y - PEMAIN.y) < 18;
      // watak jauh disembunyikan (penanda misi kekal kelihatan melalui tiang cahaya)
      n.w.kumpulan.visible = Math.hypot(n.x - PEMAIN.x, n.y - PEMAIN.y) < 75;
      if (n.w.kumpulan.visible) n.w.kemas(dt, 0);
      n.tanda.position.y = n.w.tinggi + 0.45 + Math.sin(masa * 3) * 0.08;
    }
    for (const o of latar) {
      const p = o.w.kumpulan.position; o.w.kumpulan.visible = Math.hypot(p.x - PEMAIN.x, -p.z - PEMAIN.y) < 70;
      if (!o.lal) { if (o.w.kumpulan.visible) o.w.kemas(dt); continue; }
      let laju = 0;
      if (o.rehat > 0) o.rehat -= dt;
      else {
        const [tx, ty] = o.lal[o.k], dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
        if (d < 0.3) { o.k = (o.k + 1) % o.lal.length; o.rehat = 1 + rnd() * 3; }
        else {
          // berhenti jika pemain menghalang
          const halang = Math.hypot(PEMAIN.x - (o.x + dx / d), PEMAIN.y - (o.y + dy / d)) < 0.9;
          if (!halang) { laju = 1.3; o.x += dx / d * laju * dt; o.y += dy / d * laju * dt; }
          o.w.kumpulan.rotation.y = sudut(o.w.kumpulan.rotation.y, Math.atan2(dx, -dy), dt * 6);
        }
      }
      o.w.kumpulan.position.copy(B(o.x, o.y, aras(o.x, o.y)));
      o.w.kemas(dt, laju);
    }
    // buku
    if (!S.selesai && semasa().id === 'buku') {
      buku.forEach((b, i) => {
        if (S.buku[i]) return;
        b.satu.rotation.y += dt * 1.6; b.satu.position.y = Math.sin(masa * 2 + i) * 0.1;
        if (Math.hypot(b.x - PEMAIN.x, b.y - PEMAIN.y) < 1.3) {
          S.buku[i] = true; b.g.visible = false; bunyi('kutip'); ctx.vfx?.letup('kutip', b.g.position);
          const n = S.buku.filter(Boolean).length; toast(`Buku dijumpai: ${n}/5`);
          if (n === 5) maju(); else { kemasPanel(); simpan(); }
        }
      });
    }
    // bola
    kemasBola(dt, info);
    // NPC berdekatan untuk bercakap
    dekatNpc = null; let dmin = 3.4;
    for (const k in npc) { const d = Math.hypot(npc[k].x - PEMAIN.x, npc[k].y - PEMAIN.y); if (d < dmin) { dmin = d; dekatNpc = npc[k]; } }
    if (!dialogBaris && dekatNpc) { ui.cakap.hidden = false; ui.cakap.textContent = `Cakap dengan ${dekatNpc.nama}${ctx.sentuh ? '' : ' (E)'}`; }
    else ui.cakap.hidden = true;
    // suar
    const t = sasaran();
    suar.visible = !!t;
    if (t) {
      suar.position.copy(B(t[0], t[1], aras(t[0], t[1])));
      const jauh = Math.hypot(t[0] - PEMAIN.x, t[1] - PEMAIN.y);
      tiang.material.opacity = (0.16 + Math.sin(masa * 3) * 0.06) * THREE.MathUtils.smoothstep(jauh, 6, 18);
      tiang.visible = jauh > 6;
      const sk = 1 + (masa * 0.8 % 1) * 0.6; cincin.scale.set(sk, sk, 1); cincin.material.opacity = 0.8 * (1 - (masa * 0.8 % 1));
    }
    kemasPenunjuk(t);
  }

  function kemasBola(dt, info) {
    if (bola.tunggu > 0) {
      bola.tunggu -= dt;
      if (bola.tunggu <= 0) { bola.x = BOLA0[0]; bola.y = BOLA0[1]; bola.vx = bola.vy = 0; }
    }
    const dx = bola.x - PEMAIN.x, dy = bola.y - PEMAIN.y, d = Math.hypot(dx, dy), R = 0.4 + 0.2;
    if (d < R && d > 1e-4) {
      const nx = dx / d, ny = dy / d, kuat = info.lari ? 12.5 : info.laju > 0.5 ? 7.5 : 2.5;
      bola.x = PEMAIN.x + nx * R; bola.y = PEMAIN.y + ny * R;
      const dot = bola.vx * nx + bola.vy * ny;
      if (dot < kuat) { bola.vx += nx * (kuat - dot); bola.vy += ny * (kuat - dot); if (kuat > 3) bunyi('tendang'); }
    }
    const lajuB = Math.hypot(bola.vx, bola.vy);
    if (lajuB > 0.01) {
      const langkah = Math.ceil(lajuB * dt / 0.15);
      for (let s = 0; s < langkah; s++) {
        bola.x += bola.vx * dt / langkah; bola.y += bola.vy * dt / langkah;
        const k = tolakBulat(bola, 0.2);
        if (k.kena) { const dt2 = bola.vx * k.nx + bola.vy * k.ny; if (dt2 < 0) { bola.vx -= 1.7 * dt2 * k.nx; bola.vy -= 1.7 * dt2 * k.ny; } }
      }
      const g = Math.exp(-0.6 * dt); bola.vx *= g; bola.vy *= g;
      paksi.set(-bola.vy, 0, -bola.vx).normalize();
      q.setFromAxisAngle(paksi, Math.hypot(bola.vx, bola.vy) * dt / 0.2); bolaM.quaternion.premultiply(q);
    }
    // gol: garisan x=5 (barat) & x=43 (timur), mulut gol y 19..22
    if (bola.tunggu <= 0 && bola.y > 19.1 && bola.y < 21.9 && (bola.x < 4.85 || bola.x > 43.15) && bola.x > 3.5 && bola.x < 44.5) {
      bola.tunggu = 1.6; bunyi('gol'); toast('GOL!'); ctx.vfx?.letup('gol', bolaM.position);
      if (!S.selesai && semasa().id === 'gol') { S.gol++; if (S.gol >= 3) maju(); else { kemasPanel(); simpan(); } }
    }
    if (Math.hypot(bola.x - 24, bola.y - 20.5) > 70) { bola.x = BOLA0[0]; bola.y = BOLA0[1]; bola.vx = bola.vy = 0; }
    bola.h += (aras(bola.x, bola.y) - bola.h) * Math.min(1, dt * 10);
    bolaM.position.copy(B(bola.x, bola.y, bola.h + 0.2));
  }

  // tolak pemain daripada murid yang berjalan
  function tolakPemain() {
    for (const o of latar) {
      if (!o.lal) continue;
      const dx = PEMAIN.x - o.x, dy = PEMAIN.y - o.y, d = Math.hypot(dx, dy);
      if (d < 0.7 && d > 1e-4) { PEMAIN.x = o.x + dx / d * 0.7; PEMAIN.y = o.y + dy / d * 0.7; }
    }
  }

  kemasPanel();
  return {
    S, simpan, kemas, tolakPemain, bola,
    get berhenti() { return !!dialogBaris || !ui.tamat.hidden; },
    set aktif(b) {
      aktif = b; ui.panel.hidden = !b;
      if (!b) { ui.cakap.hidden = true; ui.penunjuk.hidden = true; ui.dialog.hidden = true; if (dialogNpc) { dialogNpc.w.cakap = false; } dialogBaris = null; dialogNpc = null; }
      suar.visible = b && suar.visible;
    },
    get aktif() { return aktif; },
    mulakanSemula() {
      S.i = 0; S.buku = BUKU.map(() => false); S.gol = 0; S.mula = Date.now(); S.selesai = false;
      ui.tamat.hidden = true; kemasPanel(); simpan(); toast(`Misi baharu: ${semasa().tajuk}`);
    },
    toast,
  };
}

function sudut(a, b, k) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * Math.min(1, k);
}
