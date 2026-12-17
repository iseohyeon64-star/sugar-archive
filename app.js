{
/* ===== 조절값 ===== */
const SET = {
  alienSeconds: 3,     // 처음 칩을 꽂은 뒤 외계어가 유지되는 시간(초)
  alienSecondsSwap: 1.5, // 두 번째 칩부터 외계어가 유지되는 시간(초)
  everyChip: true,     // true: 칩을 꽂을 때마다 번역, false: 처음 한 번만
  scrambleSeconds: 1.2,// 글자가 번역되는 시간(초)
  floatHeight: 7,      // 별사탕이 떠다니는 폭(px)
  floatSeconds: 4.6,   // 한 번 떠다니는 시간(초)
  glitchEvery: [5, 9], // 치직거리는 간격(초): 이 사이에서 매번 무작위
  signalSeconds: 4.8,  // 에너지 신호의 틈이 화면을 한 번 지나가는 시간(초): 작을수록 빠르다
  glitchPower: 1,
  coverChips: false,   // true: 표지에서 칩 22개가 제목 둘레를 돈다
  coverSpin: 60,       // 표지에서 칩이 한 바퀴 도는 시간(초)
  fullscreenOnStart: false, // true: PRESS START를 누르면 전체 화면으로      // 치직 세기: 0이면 끔, 2면 두 배
};

const $ = id => document.getElementById(id);
const stage = $('stage'), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const GRADE = { S: '#7be8a0', A: '#8ab8ff', B: '#ffb679', C: '#ff8088' };
const NUDGE = {S: [0.0, 0.64], A: [0.05, 0.48], B: [0.0, 0.66], C: [0.23, 0.69]}; // 등급 글자가 원 한가운데로 보이게 하는 보정(px)
const PITCH = 124, VIEW_X = 144, N = CHIPS.length;
let scale = 1, ox = 0, oy = 0;

/* ===== 화면 크기 맞추기 ===== */
function fit() {
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  ox = (innerWidth - 1920 * scale) / 2; oy = (innerHeight - 1080 * scale) / 2;
  stage.style.transform = `translate(${ox}px,${oy}px) scale(${scale})`;
  const k = clamp(scale * (window.devicePixelRatio || 1), .6, 2);
  for (const c of [$('holo'), $('wave')]) {
    c.width = Math.round(c.offsetWidth * k); c.height = Math.round(c.offsetHeight * k); c.k = k;
  }
  buildScan(k);
}
const at = e => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });

/* ===== 외계어와 번역 ===== */
let translated = false, scrambling = 0, everTranslated = false;
const texts = new Map(); // element -> {lines:[{f,a}]}
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const glyph = () => AZ[Math.random() * 26 | 0];
function toAlien(s) { // 한글과 숫자는 폰트에 없으므로 비슷한 폭의 알파벳으로 바꿔 보여준다
  let h = 7;
  return s.split(' ').map(w => {
    let n = 0, out = '';
    for (const c of w) { n += /[가-힣]/.test(c) ? 1.16 : /[A-Za-z0-9%]/.test(c) ? .95 : .35; h = (h * 31 + c.charCodeAt(0)) >>> 0; }
    if (/^[A-Za-z']+$/.test(w)) return w.replace(/'/g, '');
    for (let i = 0; i < Math.max(1, Math.round(n)); i++) { h = (h * 1103515245 + 12345) >>> 0; out += AZ[(h >>> 16) % 26]; }
    return out;
  }).join(' ');
}
function splitLines(el, s) {
  el.textContent = s;
  if (!s || !el.classList.contains('t')) return [s];
  const node = el.firstChild, r = document.createRange(), out = []; let start = 0, top = null;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === ' ') continue;
    r.setStart(node, i); r.setEnd(node, i + 1);
    const y = r.getBoundingClientRect().top;
    if (top !== null && y - top > 4 * scale) { out.push(s.slice(start, i).trim()); start = i; }
    if (top === null || Math.abs(y - top) > 4 * scale) top = y;
  }
  out.push(s.slice(start).trim());
  return out;
}
const span = (c, s) => { const e = document.createElement('span'); e.className = c; e.textContent = s; return e; };
function put(el, s) {
  if (!s) { texts.delete(el); el.textContent = ''; el.removeAttribute('aria-label'); return; }
  const lines = splitLines(el, s).map(f => ({ f, a: toAlien(f) }));
  texts.set(el, { lines, d: Math.random() * .45 });
  if (el.matches('h1,h2,h3,p')) el.setAttribute('aria-label', s);
  paint(el, translated ? 1 : 0);
}
function paint(el, q) {
  const t = texts.get(el); if (!t) return;
  const block = el.classList.contains('t');
  el.replaceChildren(...t.lines.map(({ f, a }) => {
    const ln = document.createElement('span'); if (block) ln.className = 'ln';
    if (q >= 1) ln.textContent = f;
    else if (q <= 0) ln.append(span('al', a));
    else {
      const n = Math.floor(f.length * q), rest = a.slice(Math.floor(a.length * q));
      ln.append(f.slice(0, n), span('al', rest.replace(/\S/g, c => Math.random() < .6 ? glyph() : c)));
    }
    return ln;
  }));
}
function toAlienAgain() { // 화면 글자를 다시 외계어로
  scrambling = 0; translated = false; for (const el of texts.keys()) paint(el, 0);
}
async function translate() {
  if (translated || scrambling) return;
  const t0 = performance.now(), me = scrambling = t0 + 1; timer = 0;
  if (!calm) {
    holo.burst(SET.scrambleSeconds * 1000, .8);
    while (scrambling === me) {
      const p = (performance.now() - t0) / (SET.scrambleSeconds * 1000); if (p >= 1) break;
      for (const [el, t] of texts) paint(el, clamp((p - t.d * .9) / .55, 0, 1));
      await wait(45);
    }
  }
  if (scrambling !== me) return; // 번역 중에 칩을 바꾸거나 뺐다
  translated = everTranslated = true; scrambling = 0;
  for (const el of texts.keys()) paint(el, 1);
}

/* ===== 홀로그램 ===== */
const imgs = {};
function load(src) { return imgs[src] ||= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
const pack = c => Promise.all([load(`assets/candy/${c.id}.webp`), META[c.id].bits.length ? load(`assets/candy/${c.id}-bits.webp`) : null, load(`assets/raw/${c.id}.webp`), load(`assets/chips/${c.id}.webp`)]);
let scan = null;
function buildScan(k) {
  scan = document.createElement('canvas'); const p = Math.max(2, Math.round(3 * k)); scan.width = 4; scan.height = p;
  const g = scan.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.44)'; g.fillRect(0, 0, 4, Math.max(1, Math.round(p / 3)));
}
const holo = {
  cur: null, born: 0, dying: 0, next: 0, gl: null, power: 0, dust: [],
  show(c, body, bits) { this.cur = { c, body, bits, box: META[c.id].bits, color: META[c.id].color }; this.born = performance.now(); this.dying = 0; this.burst(750, 1); },
  hide(ms) { if (this.cur) { this.dying = performance.now(); this.dms = ms; this.burst(ms, 1.5); } return wait(ms); },
  burst(ms, f) { this.gl = { end: performance.now() + ms, f, at: 0, s: [] }; },
  draw(now) {
    const cv = $('holo'), g = cv.getContext('2d'), k = cv.k, W = 600, H = 590;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    this.power = lerp(this.power, stage.classList.contains('off') ? 0 : 1, .06);
    if (this.power < .01 && !this.cur) return;
    const t = now / 1000, cx = 300, cy = 282, o = this.cur;
    const ring = (y, rx, ry, front, w, a) => { g.globalAlpha = a * this.power; g.strokeStyle = front ? '#d9fbff' : '#8fe9ff'; g.lineWidth = w; g.beginPath(); g.ellipse(cx, y, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); g.stroke(); };
    const sy = 350 + (calm ? 16 : Math.sin(t * .75) * 62), rx = 228 - Math.max(0, sy - 366) * .35;
    ring(460, 176, 17, 0, 1.4, .55); ring(505, 118, 12, 0, 1.4, .55); ring(sy, rx, 23, 0, 2, .7);
    if (o?.body) {
      const off = this.off ||= document.createElement('canvas'); if (off.width !== cv.width || off.height !== cv.height) { off.width = cv.width; off.height = cv.height; }
      const q = off.getContext('2d'); q.setTransform(k, 0, 0, k, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, W, H);
      const [zs, zx, zy] = META[o.c.id].candy; // 눈에 같은 크기, 같은 중심으로 보이게
      q.translate(cx + zx * 460, cy + zy * 460); q.scale(zs, zs); q.translate(-cx, -cy);
      const w = Math.PI * 2 / SET.floatSeconds, fh = calm ? 0 : SET.floatHeight;
      q.save(); q.translate(cx, cy + Math.sin(t * w) * fh); q.rotate(Math.sin(t * w * .6) * (calm ? 0 : .014)); q.drawImage(o.body, -230, -230, 460, 460); q.restore();
      if (o.bits) o.box.forEach(([a, b, c, d], i) => {
        const mx = (a + c) / 4 - 230, my = (b + d) / 4 - 230, l = Math.hypot(mx, my) || 1, ph = i * 1.7, r = calm ? 0 : Math.sin(t * w * .8 + ph) * 4;
        q.save(); q.translate(cx + mx + mx / l * r, cy + my + my / l * r + (calm ? 0 : Math.sin(t * w + ph + .9) * fh * 1.25)); q.rotate(calm ? 0 : Math.sin(t * w * .7 + ph) * .07);
        q.drawImage(o.bits, a, b, c - a, d - b, (a - c) / 4, (b - d) / 4, (c - a) / 2, (d - b) / 2); q.restore();
      });
      // 아래쪽은 빛 속으로 흐려지고, 주사선이 천천히 흐른다
      q.setTransform(k, 0, 0, k, 0, 0); q.globalCompositeOperation = 'destination-out';
      let f = q.createLinearGradient(0, 300, 0, 520); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.72)'); q.fillStyle = f; q.fillRect(0, 0, W, H);
      q.setTransform(1, 0, 0, 1, 0, 0); const pt = q.createPattern(scan, 'repeat'); pt.setTransform(new DOMMatrix([1, 0, 0, 1, 0, calm ? 0 : (t * 9 * k) % scan.height])); q.fillStyle = pt; q.fillRect(0, 0, off.width, off.height);
      q.setTransform(k, 0, 0, k, 0, 0);
      // 켜질 때는 아래에서 위로, 꺼질 때는 위에서 아래로
      let vis = calm ? 1 : clamp((now - this.born - 120) / 800, 0, 1), sq = 1, alpha = .9;
      if (this.dying) { const d = clamp((now - this.dying) / this.dms, 0, 1); sq = 1 - d * d * .92; alpha *= 1 - d * d; if (d >= 1) { this.cur = null; this.dying = 0; } }
      const edge = lerp(530, 40, vis);
      if (vis < 1) { for (let y = 0; y < edge; y += 4) { q.globalAlpha = y > edge - 46 && Math.random() < (y - edge + 46) / 60 ? 0 : 1; q.fillStyle = '#000'; q.fillRect(0, y, W, 4); } q.globalAlpha = 1; }
      // 치직
      if (!calm && SET.glitchPower && !this.gl && now > this.next) { if (this.next) this.burst(200, .75); this.next = now + lerp(...SET.glitchEvery, Math.random()) * 1000; }
      if (this.gl && now > this.gl.end) this.gl = null;
      const G = !calm && SET.glitchPower ? this.gl : null;
      if (G && now > G.at) { G.at = now + 55; G.dx = (Math.random() - .5) * 14 * G.f; G.s = Array.from({ length: 2 + Math.random() * 4 | 0 }, () => [60 + Math.random() * 420, 5 + Math.random() * 24, (Math.random() - .5) * 52 * G.f * SET.glitchPower]); }
      const base = 552, blit = (dx, a, y = 0, h = H) => { g.globalAlpha = a; g.drawImage(off, 0, y * k, off.width, h * k, dx, base - (base - y) * sq, W, h * sq); };
      alpha *= calm ? 1 : .965 + Math.sin(t * 31) * .012 + Math.sin(t * 7.3) * .018;
      if (G) { g.globalCompositeOperation = 'lighter'; blit(G.dx, alpha * .28); blit(-G.dx, alpha * .28); g.globalCompositeOperation = 'source-over'; }
      if (G?.s.length) {
        let y = 0; for (const [a, h, dx] of [...G.s].sort((m, n) => m[0] - n[0])) { if (a < y) continue; blit(0, alpha, y, a - y); blit(dx, alpha, a, h); y = a + h; } blit(0, alpha, y, H - y);
      } else blit(0, alpha);
      if (vis < 1) { g.globalAlpha = .8 * (1 - vis); g.fillStyle = '#d9fbff'; g.fillRect(cx - 170, edge - 1, 340, 2); }
    }
    ring(sy, rx, 23, 1, 2, .95); ring(460, 176, 17, 1, 1.4, .7); ring(505, 118, 12, 1, 1.4, .7);
    // 떠오르는 빛 입자
    const D = this.dust; while (D.length < 46) D.push({ p: Math.random(), u: Math.random() * 2 - 1, v: .1 + Math.random() * .22, s: 1.2 + Math.random() * 2.4, c: Math.random() < .45 });
    for (const d of D) {
      if (!calm) d.p += d.v / 60; if (d.p > 1) { d.p = 0; d.u = Math.random() * 2 - 1; }
      const y = 548 - d.p * 170, hw = 56 + d.p * 86; g.globalAlpha = Math.sin(d.p * Math.PI) * .8 * this.power; g.fillStyle = d.c && o ? o.color : '#bdf3ff'; g.fillRect(cx + d.u * hw, y, d.s, d.s * 1.6);
    }
    g.globalAlpha = 1;
    if (!calm) stage.style.setProperty('--fl', (this.gl ? .72 + Math.random() * .28 : .95 + Math.sin(t * 23) * .03).toFixed(3));
  },
};

/* ===== 에너지 신호: 틈 왼쪽은 새 선, 오른쪽은 지난 선. 새 파형이 지난 파형과 어긋난 자리에 그려져 틈에서 높이 차이가 난다 ===== */
const wave = {
  W: 424, H: 118, N: 824, src: null, curve: null, color: '#4c8fa5', buf: null, total: 0, last: 0, beat: -1, amp: 1,
  set(type) { this.src = type || null; this.color = type?.color || '#4c8fa5'; this.curve = type ? this.smooth(type.wave) : null; this.buf = null; this.total = 0; this.beat = -1; this.amp = 1; },
  smooth(p) { // 꺾인 점들을 매끄러운 곡선으로 잇는다
    const n = p.length, d = [], m = [], M = this.N + 1, out = new Float32Array(M);
    for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
    for (let i = 0; i < n; i++) m[i] = i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    for (let k = 0, i = 0; k < M; k++) {
      const x = k / (M - 1) * 100; while (i < n - 2 && p[i + 1][0] < x) i++;
      const h = p[i + 1][0] - p[i][0], t = clamp((x - p[i][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      out[k] = (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
    }
    const R = 9; return out.map((_, k) => { let v = 0, w = 0; for (let j = -R; j <= R; j++) { const q = Math.exp(-(j * j) / 32); v += out[clamp(k + j, 0, M - 1)] * q; w += q; } return v / w; });
  },
  sample(d) { // d: 지금까지 지나간 화면 수
    if (!this.curve) return 4;
    const n0 = this.src.beats || 1, c = d * n0, n = Math.floor(c + 1e-9), u = clamp(c - n, 0, 1), base = this.curve[0], end = this.curve[this.N];
    if (n !== this.beat) { this.beat = n; if (n) this.amp = .84 + Math.random() * .17; } // 파형마다 높이가 조금씩 다르다
    let v = this.curve[Math.round((n0 > 1 ? Math.min(1, u / .86) : u) * this.N)];
    if (n0 > 1 && u > .86) v = lerp(end, base, (1 - Math.cos((u - .86) / .14 * Math.PI)) / 2);
    return base + (v - base) * this.amp + 1.5 + Math.sin(d * 2.3 - 1.57) * 1.5; // 바닥선도 아주 천천히 오르내린다
  },
  draw(now) {
    const c = $('wave'), g = c.getContext('2d'), { W, H, N } = this; g.setTransform(c.k, 0, 0, c.k, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(3,16,29,.5)'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(127,224,238,.12)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 6; i++) { g.moveTo(0, 4.5 + i * 22); g.lineTo(W, 4.5 + i * 22); } for (let i = 0; i < 14; i++) { g.moveTo(i * 32.6 + .5, 0); g.lineTo(i * 32.6 + .5, H); } g.stroke();
    const dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
    const buf = this.buf ||= new Float32Array(N).fill(NaN);
    if (calm) { if (isNaN(buf[0])) for (let i = 0; i < N; i++) buf[i] = this.sample(i / N); }
    else { const to = this.total + dt / SET.signalSeconds * N; for (let i = Math.ceil(this.total); i < to; i++) buf[i % N] = this.sample(i / N); this.total = to; }
    const h = calm ? N : Math.max(0, Math.ceil(this.total) - 1) % N, gap = 19;
    g.beginPath(); let pen = false;
    for (let i = 0; i < N; i++) { const v = buf[i]; if (isNaN(v) || (i > h && i <= h + gap)) { pen = false; continue; } const x = 6 + i / N * 412, y = 110 - v; pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; }
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = this.color; g.lineWidth = 2.4; g.shadowColor = this.color; g.shadowBlur = 5 * c.k; g.stroke(); g.shadowBlur = 0;
  },
};

/* ===== 표본 내용 채우기 ===== */
const FIELDS = ['title', 'name', 'desc', 'look', 'taste', 'found', 'memo', 'sig', 'kind', 'v0', 'v1', 'v2', 'grade', 'raw'];
FIELDS.forEach(i => $(i).classList.add('fx', 'hide'));
const LABELS = [...document.querySelectorAll('.pn [data-label], .stat i')]; // 패널 안의 고정 제목과 막대 틀
LABELS.forEach(e => e.classList.add('fx', 'hide'));
function fill(c) {
  const T = TYPES[c.type];
  $('title').classList.toggle('long', c.en.length > 13);
  put($('title'), c.en); put($('name'), `${c.en} / ${c.ko}`); put($('desc'), c.desc); put($('memo'), c.memo);
  // 글이 길면 창 안에 들어갈 때까지 글자 크기를 조금씩 줄인다
  const p1 = $('p1'); let fs = 14, gap = 10.5;
  for (;;) {
    p1.style.setProperty('--fs', fs + 'px'); p1.style.setProperty('--gap', gap + 'px');
    for (const k of ['look', 'taste', 'found']) put($(k), c[k]);
    const last = $('found'); if (last.offsetTop + last.offsetHeight <= 181 || fs <= 12) break; fs -= .25; gap = Math.max(5, gap - 1);
  }
  put($('sig'), 'SIGNAL DETECTED'); put($('kind'), T.en);
  root.style.setProperty('--type', T.color); wave.set(T);
  [c.density, c.stability, c.rawness].forEach((v, i) => { put($('v' + i), i === 2 && v === 100 ? '100% / RAW' : v + '%'); $('b' + i).style.width = v + '%'; });
  put($('grade'), c.rating); $('grade').style.color = GRADE[c.rating];
  $('grade').style.setProperty('--gx', NUDGE[c.rating][0] + 'px'); $('grade').style.setProperty('--gy', NUDGE[c.rating][1] + 'px');
  $('raw').src = `assets/raw/${c.id}.webp`; $('raw').alt = c.ko;
  const [rs, rx, ry] = META[c.id].raw; $('raw').style.translate = `${rx * 106}px ${ry * 106}px`; $('raw').style.scale = rs;
  put($('status'), `CHIP ${c.id} / ACTIVE`);
  FIELDS.forEach((f, i) => { $(f).style.transitionDelay = calm ? '' : i * 35 + 'ms'; $(f).classList.remove('hide'); });
  LABELS.forEach((e, i) => { e.style.transitionDelay = calm ? '' : i * 30 + 'ms'; e.classList.remove('hide'); });
}
function blank() {
  FIELDS.forEach(f => { $(f).style.transitionDelay = ''; $(f).classList.add('hide'); });
  LABELS.forEach(e => { e.style.transitionDelay = ''; e.classList.add('hide'); });
  for (let i = 0; i < 3; i++) $('b' + i).style.width = 0;
}

/* ===== 하단 랙 ===== */
const MIN = -(N * PITCH - 1588), MAX = 44; let pos = MAX, goal = MAX;
const chips = CHIPS.map((c, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.style.left = i * PITCH + 10 + 'px';
  b.setAttribute('aria-label', `칩 ${c.id} ${c.ko} 꽂기`); b.innerHTML = `<img src="assets/chips/${c.id}.webp" alt="" draggable="false">`;
  b.addEventListener('click', e => { if (e.detail === 0) insert(i); }); // 키보드
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) reveal(i); });
  b.addEventListener('pointerenter', () => pack(c));
  const num = document.createElement('span'); num.className = 'num'; num.textContent = c.id; num.style.left = b.style.left; num.setAttribute('aria-hidden', 'true');
  $('strip').append(b, num);
  const k = document.createElement('i'); k.style.left = i * 48 + 'px'; $('index').append(k);
  return b;
});
const slide = v => { goal = clamp(v, MIN, MAX); };
const slotX = i => VIEW_X + i * PITCH + 10 + goal;
function reveal(i) { const x = i * PITCH + 10 + goal; if (x < 44) slide(goal + 44 - x + PITCH); else if (x > 1490) slide(goal - (x - 1490) - PITCH); }
function moveRail() {
  pos = calm || Math.abs(goal - pos) < .3 ? goal : lerp(pos, goal, .16);
  $('strip').style.transform = `translateX(${pos}px)`; $('plates').style.transform = `translateX(${pos + VIEW_X - 168}px)`;
  [...$('index').children].forEach((k, i) => { const x = i * PITCH + 62 + pos; k.className = i === active ? 'on' : x > 30 && x < 1600 ? 'in' : ''; });
  $('prev').disabled = goal >= MAX; $('next').disabled = goal <= MIN;
}
$('prev').onclick = () => slide(goal + PITCH * 4); $('next').onclick = () => slide(goal - PITCH * 4);
$('index').onpointerdown = e => { const i = clamp(Math.floor((at(e).x - 436) / 48), 0, N - 1); slide(816 - 62 - i * PITCH); };
stage.addEventListener('wheel', e => { if (at(e).y > 880) { e.preventDefault(); slide(goal - (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / scale); } }, { passive: false });
addEventListener('keydown', e => { if (covered) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const d = e.key === 'ArrowRight' ? 1 : -1, i = chips.indexOf(document.activeElement); if (i < 0) return slide(goal - d * PITCH); let j = i + d; if (j === active) j += d; chips[j]?.focus(); } if (e.key === 'Escape' && active >= 0) eject(); });

/* ===== 끌어다 놓기와 클릭 ===== */
let active = -1, busy = false, drag = null;
const DOCK = { x: 192, y: 672 }; // 장치에 꽂힌 칩 이미지의 왼쪽 위
const ghostAt = (i, x, y) => { const g = new Image(); g.src = `assets/chips/${CHIPS[i].id}.webp`; g.alt = ''; g.style.transform = `translate(${x}px,${y}px)`; $('air').append(g); return g; };
function fly(i, a, b, ms) { // 칩이 a에서 b로 날아간다
  const g = ghostAt(i, a.x, a.y), mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 40 };
  return g.animate([{ transform: `translate(${a.x}px,${a.y}px)` }, { transform: `translate(${mid.x}px,${mid.y}px) scale(1.08)`, easing: 'ease-in' }, { transform: `translate(${b.x}px,${b.y}px)` }], { duration: calm ? 1 : ms, easing: 'ease-out' }).finished.then(() => g.remove());
}
const inDock = p => p.x > 30 && p.x < 500 && p.y > 620 && p.y < 895;
function overDock(v) { stage.classList.toggle('over', v); }
$('view').addEventListener('pointerdown', e => {
  if (e.button) return; const p = at(e), b = e.target.closest('.chip');
  drag = { id: e.pointerId, i: b ? chips.indexOf(b) : -1, p0: p, goal0: goal, mode: '', from: 'rail' }; $('view').setPointerCapture(e.pointerId);
});
$('slot').addEventListener('pointerdown', e => { if (e.button || active < 0 || busy) return; drag = { id: e.pointerId, i: active, p0: at(e), mode: '', from: 'dock' }; $('slot').setPointerCapture(e.pointerId); });
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const p = at(e), dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
  if (!drag.mode && Math.hypot(dx, dy) > 7) drag.mode = drag.from === 'dock' || (drag.i >= 0 && -dy > Math.abs(dx) * .6) ? 'lift' : 'scroll';
  if (drag.mode === 'scroll') { $('view').classList.add('grab'); slide(drag.goal0 + dx); pos = goal; if (p.y < 892 && drag.i >= 0) { drag.mode = 'lift'; $('view').classList.remove('grab'); } }
  if (drag.mode === 'lift') {
    if (busy) return;
    if (!drag.g) { drag.g = ghostAt(drag.i, 0, 0); stage.classList.add('lift'); if (drag.from === 'dock') $('docked').style.visibility = 'hidden'; else chips[drag.i].classList.add('out'); pack(CHIPS[drag.i]); }
    drag.at = { x: p.x - 60, y: p.y - 70 }; drag.g.style.transform = `translate(${drag.at.x}px,${drag.at.y}px) scale(1.12) rotate(${clamp((p.x - (drag.lx ?? p.x)) * .7, -9, 9)}deg)`; drag.lx = p.x;
    overDock(inDock(p));
  }
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag, p = at(e); drag = null;
  $('view').classList.remove('grab'); stage.classList.remove('lift'); overDock(false);
  if (d.g) {
    d.g.remove();
    if (d.from === 'dock') { if (inDock(p) || e.type === 'pointercancel') $('docked').style.visibility = 'visible'; else eject(d.at); }
    else if (inDock(p) && e.type !== 'pointercancel') insert(d.i, d.at); else home(d.i, d.at);
  } else if (!d.mode && e.type !== 'pointercancel') { if (d.from === 'dock') eject(); else if (d.i >= 0) insert(d.i); }
}
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

async function home(i, from) { // 칩이 원래 자리로 돌아간다
  const b = chips[i]; b.classList.add('out'); reveal(i);
  await fly(i, from, { x: slotX(i) - 8, y: 836 }, 480); b.classList.remove('out');
  b.firstChild.animate([{ transform: 'translateY(-74px)' }, { transform: 'none' }], { duration: calm ? 1 : 220, easing: 'cubic-bezier(.5,0,.8,.6)' });
}
let timer = 0;
async function insert(i, from) {
  if (busy || i === active) { if (from) home(i, from); return; }
  busy = true; const c = CHIPS[i], ready = pack(c), swap = active;
  clearTimeout(timer); timer = 0;
  const start = from || { x: slotX(i) - 8, y: 890 }; chips[i].classList.add('out');
  const old = swap >= 0 ? (pull(swap), holo.hide(calm ? 1 : 320)) : null; if (swap >= 0) { blank(); wave.set(null); }
  await Promise.all([fly(i, start, { x: DOCK.x, y: DOCK.y - 56 }, from ? 200 : 520), old]);
  active = i; const d = $('docked'); d.src = `assets/chips/${c.id}.webp`; d.alt = `꽂힌 칩 ${c.id} ${c.ko}`; d.style.visibility = 'visible';
  await d.animate([{ transform: 'translateY(-56px)' }, { transform: 'translateY(3px)', offset: .8 }, { transform: 'none' }], { duration: calm ? 1 : 260, easing: 'ease-in' }).finished;
  root.style.setProperty('--c', META[c.id].color); $('mark').style.left = i * PITCH + 28 + 'px';
  stage.classList.add('has'); $('eject').disabled = false;
  const [body, bits] = await ready; if (!calm) await wait(swap >= 0 ? 120 : 420);
  stage.classList.remove('off'); if (!calm) await wait(swap >= 0 ? 60 : 380);
  holo.show(c, body, bits); if (!calm) await wait(260);
  if (SET.everyChip) toAlienAgain();
  fill(c); busy = false;
  if (!translated) { clearTimeout(timer); timer = setTimeout(translate, (everTranslated ? SET.alienSecondsSwap : SET.alienSeconds) * 1000); }
}
function pull(i, from) { // 장치에서 칩을 뽑는다
  const d = $('docked'); d.style.visibility = 'hidden'; stage.classList.remove('has'); $('eject').disabled = true; active = -1;
  return home(i, from || { x: DOCK.x, y: DOCK.y - 40 });
}
async function eject(from) {
  if (busy || active < 0) return; busy = true;
  clearTimeout(timer); timer = 0;
  if (scrambling || (everTranslated && !translated)) { scrambling = 0; translated = everTranslated = true; for (const el of texts.keys()) paint(el, 1); }
  pull(active, from); blank(); wave.set(null); put($('status'), 'CHIP 000 / STANDBY');
  await holo.hide(calm ? 1 : 420); stage.classList.add('off'); busy = false;
}
$('eject').onclick = () => eject();

/* ===== 시작 ===== */
let nudge = 0;
setInterval(() => { // 대기 중에는 칩이 하나씩 들썩여서 집어 보라고 알려준다
  if (covered || active >= 0 || busy || drag || calm || document.hidden) return;
  const vis = chips.filter((b, i) => { const x = i * PITCH + 62 + goal; return x > 90 && x < 1500; }), b = vis[(nudge += 2) % vis.length];
  b?.classList.add('nudge'); setTimeout(() => b?.classList.remove('nudge'), 420);
}, 1900);
/* ===== 표지 ===== */
let covered = true;
for (let i = 0; i < 26; i++) { const m = document.createElement('i'), u = Math.random() * 2 - 1; m.style.left = 960 + u * 90 + 'px'; m.style.setProperty('--dx', u * 300 + 'px'); m.style.animationDelay = -Math.random() * 4 + 's'; m.style.animationDuration = 3 + Math.random() * 2.5 + 's'; $('motes').append(m); } // 장치에서 떠오르는 빛 입자
const orbit = !SET.coverChips ? [] : CHIPS.map(c => { const i = new Image(); i.src = `assets/chips/${c.id}.webp`; i.alt = ''; i.draggable = false; $('orbit').append(i); return i; });
function drawCover(now) { // 칩 22개가 제목 둘레를 천천히 돈다
  const t = calm ? 0 : now / 1000 / SET.coverSpin * Math.PI * 2;
  orbit.forEach((im, i) => {
    const a = t + i / N * Math.PI * 2, z = (Math.sin(a) + 1) / 2, s = .5 + z * .55;
    const x = 960 + Math.cos(a) * 760 - 48, y = 520 + Math.sin(a) * 170 - 69 - z * 6;
    im.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
    im.style.opacity = (.16 + z * .7).toFixed(2); im.style.zIndex = z > .55 ? 2 : 0; im.style.filter = z < .4 ? 'blur(2px)' : '';
  });
}
let pressT = 0;
function pressText() { // PRESS START가 외계어와 영어로 번갈아 바뀐다
  const p = $('press'), al = !p.classList.contains('al'); p.classList.toggle('al', al);
}
async function begin() {
  if (!covered || $('cover').classList.contains('go')) return;
  if (SET.fullscreenOnStart) document.documentElement.requestFullscreen?.().catch(() => {});
  clearInterval(pressT); $('cover').classList.add('go');
  const L = ['SUGAR ARCHIVE SYSTEM', 'LOADING SPECIMENS <b>22 / 22</b>', 'CALIBRATING HOLOGRAM', 'LINK ESTABLISHED'];
  for (const l of L) { const li = document.createElement('li'); li.innerHTML = l; $('boot').append(li); if (!calm) await wait(280); }
  if (!calm) await wait(700);
  $('cover').classList.add('gone'); covered = false; if (!calm) await wait(500); $('cover').remove();
}
$('start').onclick = begin;
addEventListener('keydown', e => { if (covered && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); begin(); } });

function tick(now) { if (covered) drawCover(now); moveRail(); holo.draw(now); wave.draw(now); requestAnimationFrame(tick); }
addEventListener('resize', fit);
(async () => {
  fit(); await Promise.all([document.fonts.load('500 20px Pretendard', '가A'), document.fonts.load('20px "Alien Script"', 'A')]).catch(() => {});
  document.querySelectorAll('[data-label]').forEach(e => put(e, e.dataset.label)); put($('status'), 'CHIP 000 / STANDBY');
  stage.classList.add('ready'); requestAnimationFrame(tick);
  if (!calm) pressT = setInterval(pressText, 1600);
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r));
  for (const c of CHIPS) await pack(c); // 나머지 이미지를 미리 받아 둔다
})();
}
