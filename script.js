// Lempar Dua Dadu — dadu merah dan kuning dengan kubus 3D CSS.

// Posisi titik (pip) pada grid 3x3, indeks 1..9 dari kiri atas.
const PIPS = {
  1: [5],
  2: [3, 7],
  3: [3, 5, 7],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

// Sisi mana yang menampilkan angka berapa (sisi berlawanan berjumlah 7).
const FACES = { front: 1, back: 6, right: 3, left: 4, top: 2, bottom: 5 };

// Rotasi (rotateX, rotateZ) yang membawa sisi tertentu ke atas.
const TO_TOP = {
  front: [90, 0],
  back: [-90, 0],
  top: [0, 0],
  bottom: [180, 0],
  right: [0, -90],
  left: [0, 90],
};

const VIEW_TILT = -28; // kemiringan kamera agar sisi atas terlihat
const VIEW_TURN = 40;  // putaran dasar agar dua sisi samping terlihat
const ROLL_MS = 1100;

function buildDie(el) {
  for (const [face, value] of Object.entries(FACES)) {
    const f = document.createElement("div");
    f.className = `face f-${face}`;
    for (let cell = 1; cell <= 9; cell++) {
      const slot = document.createElement("span");
      if (PIPS[value].includes(cell)) slot.className = "pip";
      slot.style.gridArea = `${Math.ceil(cell / 3)} / ${((cell - 1) % 3) + 1}`;
      f.appendChild(slot);
    }
    el.appendChild(f);
  }
}

function faceOf(value) {
  return Object.keys(FACES).find((k) => FACES[k] === value);
}

class Die {
  constructor(el, initial, turn) {
    this.el = el;
    this.spins = { x: 0, y: 0, z: 0 };
    this.turn = turn;
    buildDie(el);
    this.show(initial, false);
  }

  show(value, animate = true) {
    if (animate) {
      // Tambah putaran penuh agar terlihat berguling; hasil akhirnya tetap sama.
      this.spins.x += 360 * (2 + Math.floor(Math.random() * 2));
      this.spins.y += 360 * (1 + Math.floor(Math.random() * 2));
      this.spins.z += 360 * (Math.random() < 0.5 ? 1 : 2);
    }
    const [rx, rz] = TO_TOP[faceOf(value)];
    const jitter = animate ? Math.round(Math.random() * 30 - 15) : 0;
    this.el.style.transform =
      `rotateX(${VIEW_TILT}deg) rotateY(${VIEW_TURN + this.turn + jitter + this.spins.y}deg) ` +
      `rotateX(${rx + this.spins.x}deg) rotateZ(${rz + this.spins.z}deg)`;
  }
}

// ---------- Pengacak yang adil ----------
// Bilangan acak kriptografis (lebih baik dari Math.random), tanpa bias modulo.
function randInt(n) {
  const max = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= max);
  return x % n;
}

// "Kantong" berisi ke-36 titik sampel (merah, kuning), diacak (Fisher–Yates).
// Setiap 36 lemparan, setiap pasangan muncul tepat sekali, sehingga frekuensi
// selisih selalu sesuai tabel peluang: 0→6, 1→10, 2→8, 3→6, 4→4, 5→2 (dari 36),
// dan dadu merah lebih besar sama seringnya dengan dadu kuning lebih besar.
let bag = [];
function refillBag() {
  bag = [];
  for (let r = 1; r <= 6; r++) for (let y = 1; y <= 6; y++) bag.push([r, y]);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
}
function nextPair() {
  if (bag.length === 0) refillBag();
  return bag.pop();
}

const red = new Die(document.getElementById("redDie"), 1, 0);
const yellow = new Die(document.getElementById("yellowDie"), 1, 0);

const els = {
  count: document.getElementById("rollCount"),
  status: document.getElementById("status"),
  red: document.getElementById("redValue"),
  yellow: document.getElementById("yellowValue"),
  diff: document.getElementById("diffValue"),
  rollBtn: document.getElementById("rollBtn"),
  resetBtn: document.getElementById("resetBtn"),
  dieBtns: document.querySelectorAll(".die-btn"),
};

let count = 0;
let busy = false;

// ---------- Statistik selisih ----------
const SAMPLE = [6, 10, 8, 6, 4, 2]; // banyak titik sampel untuk selisih 0..5
let freq = [0, 0, 0, 0, 0, 0];

function renderStats() {
  const row = document.getElementById("freqRow");
  const rel = document.getElementById("relRow");
  row.innerHTML = "<th>Frekuensi muncul</th>";
  rel.innerHTML = "<th>Frekuensi relatif</th>";
  freq.forEach((f) => {
    row.insertAdjacentHTML("beforeend", `<td>${f}</td>`);
    rel.insertAdjacentHTML("beforeend", `<td>${count ? `${f}/${count}` : "–"}</td>`);
  });
}

function setValue(el, text) {
  el.textContent = text;
  el.classList.remove("pop");
  void el.offsetWidth; // ulang animasi
  el.classList.add("pop");
}

function rollBoth() {
  if (busy) return;
  busy = true;
  els.rollBtn.disabled = true;
  els.status.textContent = "Dadu sedang bergulir…";

  const [r, y] = nextPair();

  els.dieBtns.forEach((b) => {
    b.classList.remove("rolling");
    void b.offsetWidth;
    b.classList.add("rolling");
  });
  red.show(r);
  yellow.show(y);

  setTimeout(() => {
    count += 1;
    els.count.textContent = count;
    setValue(els.red, r);
    setValue(els.yellow, y);
    setValue(els.diff, Math.abs(r - y));
    freq[Math.abs(r - y)] += 1;
    renderStats();
    els.status.textContent = r === y ? "Kembar! Kedua dadu sama." : "Lihat angka di sisi atas kedua dadu!";
    els.dieBtns.forEach((b) => b.classList.remove("rolling"));
    els.rollBtn.disabled = false;
    busy = false;
  }, ROLL_MS);
}

function reset() {
  if (busy) return;
  count = 0;
  freq = [0, 0, 0, 0, 0, 0];
  bag = [];
  renderStats();
  els.count.textContent = "0";
  els.red.textContent = "—";
  els.yellow.textContent = "—";
  els.diff.textContent = "—";
  els.status.textContent = "Siap? Klik dadu untuk memulai.";
  red.show(1, false);
  yellow.show(1, false);
}

renderStats();
els.rollBtn.addEventListener("click", rollBoth);
els.resetBtn.addEventListener("click", reset);
els.dieBtns.forEach((b) => b.addEventListener("click", rollBoth));
document.addEventListener("keydown", (e) => {
  if (e.key === " " && e.target === document.body) {
    e.preventDefault();
    rollBoth();
  }
});
