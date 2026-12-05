// music.js: quiet background music for the store, played live with Web Audio (no audio files to download).
// 12 music-box pieces tuned to A = 432 Hz, each over a soft binaural pad (left and right a few Hz apart: an alpha/theta "beat"
// you hear on headphones). 5 pieces play in the Kinokuniya-style halls, 5 in the Asia Books-style hall, 2 in the mall,
// food court and restrooms; each zone loops its own playlist and the music crossfades when you walk into another zone.
const PENT = [0, 2, 4, 7, 9], MPENT = [0, 3, 5, 7, 10], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10], DOR = [0, 2, 3, 5, 7, 9];
const PIECES = [   // name, root Hz (A=432 tuning), scale, tempo, binaural beat Hz
  ['สายลมยามบ่าย', 256.87, PENT, 66, 10], ['หน้ากระดาษสีชา', 288.33, PENT, 60, 8], ['ชั้นหนังสือเงียบๆ', 216, MPENT, 56, 6],
  ['แสงไฟอุ่น', 323.63, PENT, 72, 10], ['ฝนพรำนอกกระจก', 242.45, MPENT, 58, 7],
  ['ใบไม้บนเพดาน', 272.14, LYD, 64, 10], ['ไม้โอ๊กกับกาแฟ', 305.47, PENT, 70, 12], ['บันไดสู่ชั้นลอย', 228.84, DOR, 60, 8],
  ['นิทานก่อนนอน', 342.88, PENT, 54, 5], ['เดินเล่นวันอาทิตย์', 256.87, MIX, 76, 10],
  ['โถงห้างยามเย็น', 216, PENT, 68, 10], ['พักกินข้าว', 288.33, PENT, 74, 9],
];
const LISTS = { kino: [0, 1, 2, 3, 4], asia: [5, 6, 7, 8, 9], mall: [10, 11] };
const VOL = 0.2;

function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
function compose(k) {   // A A B A melody, 8 eighth-notes per bar, 4 bars a section; values are scale steps or null (rest)
  const R = rng(1000 + k * 77), [, , sc] = PIECES[k], n = sc.length;
  const phrase = (start) => { let d = start; const out = [];
    for (let i = 0; i < 32; i++) {
      if (i % 8 === 7 || (i % 2 && R() < 0.45)) { out.push(null); continue; }
      d += Math.round((R() - 0.5) * 3.2); d = Math.max(0, Math.min(2 * n, d)); out.push(d);
    }
    out[31] = null; out[30] = 0; return out; };
  const A = phrase(n), B = phrase(n + 2);
  return [...A, ...A, ...B, ...A];
}

export class Music {
  constructor() { this.on = localStorage.getItem('music') !== '0'; this.label = ''; this.group = null; this.ctx = null; this.cur = null; this.idx = {}; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = C.createGain(); this.master.gain.value = 0; this.master.connect(C.destination);
    // room reverb: a short decaying impulse, mixed in quietly
    const len = C.sampleRate * 2.6, ir = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.verb = C.createConvolver(); this.verb.buffer = ir; const wet = C.createGain(); wet.gain.value = 0.32; this.verb.connect(wet); wet.connect(this.master);
    this.dry = C.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.master); this.dry.connect(this.verb);
    setInterval(() => this.tick(), 100);
    if (this.group) this.play(this.next(this.group));
  }
  toggle() {
    this.on = !this.on; localStorage.setItem('music', this.on ? '1' : '0');
    if (this.ctx) { this.ctx.resume(); this.fade(this.on && this.cur ? VOL : 0, 0.8); }
    const b = document.getElementById('tMus'); if (b) b.textContent = this.on ? '🔊' : '🔇';
  }
  zone(g) {
    if (g === this.group) return; this.group = g;
    if (!this.ctx) return;
    this.fade(0, 1.2); clearTimeout(this.swapT); this.swapT = setTimeout(() => this.play(this.next(g)), 1300);
  }
  next(g) { const l = LISTS[g]; this.idx[g] = ((this.idx[g] ?? -1) + 1) % l.length; return l[this.idx[g]]; }
  fade(v, s) { const t = this.ctx.currentTime, gn = this.master.gain; gn.cancelScheduledValues(t); gn.setValueAtTime(gn.value, t); gn.linearRampToValueAtTime(v, t + s); }
  play(k) {
    const C = this.ctx; this.stopPad();
    const [name, root, sc, bpm, beat] = PIECES[k];
    this.cur = { k, notes: compose(k), step: 0, t: C.currentTime + 0.2, dt: 30 / bpm, sc, root, loops: 0 };
    this.label = `${name} · ${Math.round(root)} Hz · คลื่น ${beat} Hz`;
    // binaural pad: root an octave down on the left, a few Hz higher on the right
    const m = C.createChannelMerger(2), g = C.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.07, C.currentTime + 4);
    const oL = C.createOscillator(), oR = C.createOscillator(); oL.frequency.value = root / 2; oR.frequency.value = root / 2 + beat;
    oL.connect(m, 0, 0); oR.connect(m, 0, 1); m.connect(g); g.connect(this.master); oL.start(); oR.start(); this.pad = { oL, oR, g };
    if (this.on) this.fade(VOL, 1.5);
  }
  stopPad() { if (!this.pad) return; const { oL, oR, g } = this.pad, t = this.ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.4); oL.stop(t + 2); oR.stop(t + 2); this.pad = null; }
  tick() {   // schedule notes ~0.3 s ahead
    const c = this.cur; if (!c || !this.ctx) return;
    while (c.t < this.ctx.currentTime + 0.3) {
      const i = c.step % c.notes.length, d = c.notes[i];
      if (d != null) this.tine(this.freq(c, d), c.t, 0.55);
      if (i % 8 === 0) { this.tine(this.freq(c, -c.sc.length), c.t, 0.32); this.tine(this.freq(c, -c.sc.length + Math.min(3, c.sc.length - 1)), c.t + c.dt * 2, 0.22); }   // soft low root and fifth-ish
      c.t += c.dt * (1 + (Math.random() - 0.5) * 0.04); c.step++;   // a little human rubato
      if (c.step % c.notes.length === 0 && ++c.loops >= 3) { this.cur = null; setTimeout(() => { if (this.group) this.play(this.next(this.group)); }, 2500); return; }
    }
  }
  freq(c, d) { const n = c.sc.length, o = Math.floor(d / n), s = ((d % n) + n) % n; return c.root * Math.pow(2, o + c.sc[s] / 12); }
  tine(f, t, v) {   // music-box tine: a few sine partials, quick strike, long ring-out (upper partials fade first)
    const C = this.ctx;
    for (const [mul, amp, dec] of [[1, 1, 2.2], [2, 0.16, 0.9], [5.4, 0.06, 0.35]]) {
      const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * amp * 0.16, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + dec + 0.05);
    }
  }
}
