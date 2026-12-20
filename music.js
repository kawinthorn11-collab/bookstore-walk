// music.js: quiet, light-hearted music-box music for the store, composed and played live with Web Audio (no audio files).
// Every piece is generated from a seed: a chord progression, a music-box arpeggio under it and a singable melody that leans on
// the chord tones (phrases A A' B A, ending home), tuned to A = 432 Hz over a soft binaural pad (left and right a few Hz apart).
// Each zone of the mall has its own playlist; walking into another zone crossfades to its music.
const MAJ = [0, 2, 4, 5, 7, 9, 11], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10], DOR = [0, 2, 3, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10];
const MODES = { MAJ, LYD, MIX, DOR, AEO };
const PROGS = [[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [0, 3, 5, 4], [0, 2, 3, 4], [3, 4, 2, 5], [1, 4, 0, 5], [0, 3, 0, 4], [0, 5, 1, 4], [3, 0, 4, 5]];
const ROOTS = [216, 228.84, 242.45, 256.87, 272.14, 288.33, 305.47, 323.63];   // A=432 tuning, A3..E4
// name, mode, progression, bpm, beats per bar (3 = waltz), binaural beat Hz
const PIECES = [
  // Kinokuniya-style halls
  ['สายลมยามบ่าย', 'MAJ', 0, 72, 4, 10], ['หน้ากระดาษสีชา', 'MAJ', 1, 66, 3, 8], ['ชั้นหนังสือเงียบๆ', 'LYD', 3, 62, 4, 6], ['แสงไฟอุ่น', 'MAJ', 4, 76, 4, 10],
  ['ฝนพรำนอกกระจก', 'DOR', 2, 60, 3, 7], ['ที่คั่นหนังสือรูปแมว', 'MAJ', 7, 84, 4, 10], ['มังงะเล่มแรก', 'MIX', 0, 88, 4, 12], ['นิทานญี่ปุ่น', 'MAJ', 8, 70, 3, 8],
  // Asia Books-style hall
  ['ใบไม้บนเพดาน', 'LYD', 0, 68, 4, 10], ['ไม้โอ๊กกับกาแฟ', 'MAJ', 1, 74, 3, 12], ['บันไดสู่ชั้นลอย', 'DOR', 6, 64, 4, 8], ['นิทานก่อนนอน', 'MAJ', 3, 58, 3, 5],
  ['เดินเล่นวันอาทิตย์', 'MIX', 5, 80, 4, 10], ['แผนที่เก่า', 'AEO', 2, 66, 4, 7], ['บันไดเลื่อนไม้', 'MAJ', 9, 78, 3, 10], ['โปสการ์ดจากทะเล', 'LYD', 4, 70, 4, 9],
  // mall corridors, one set per floor
  ['โถงห้างยามเย็น', 'MAJ', 0, 76, 4, 10], ['ลานน้ำพุ', 'LYD', 1, 72, 3, 9], ['กระจกโค้ง', 'MAJ', 5, 82, 4, 10], ['ลูกโป่งสีฟ้า', 'MIX', 7, 90, 4, 12],
  ['ชั้นสองยามสาย', 'MAJ', 3, 74, 4, 10], ['หน้าต่างร้านขนม', 'MAJ', 8, 86, 3, 11], ['ลิฟต์แก้ว', 'LYD', 9, 70, 4, 9], ['ป้ายไฟนีออนนุ่มๆ', 'DOR', 0, 78, 4, 10],
  ['ดาดฟ้ามีเมฆ', 'LYD', 4, 68, 3, 8], ['แสงจากโดมกระจก', 'MAJ', 6, 72, 4, 9], ['ระเบียงชั้นสาม', 'MAJ', 2, 80, 4, 10], ['ร่มสีเหลือง', 'MIX', 1, 88, 3, 12],
  // food court
  ['พักกินข้าว', 'MAJ', 7, 84, 4, 9], ['ชานมไข่มุก', 'MIX', 0, 92, 4, 12], ['ข้าวมันไก่ตอนเที่ยง', 'MAJ', 5, 80, 3, 10], ['ไอศกรีมสองลูก', 'LYD', 3, 88, 4, 11],
  // sports store
  ['ลูกบาสกระทบพื้น', 'MIX', 0, 96, 4, 14], ['รองเท้าคู่ใหม่', 'MAJ', 9, 92, 4, 12], ['สนามตอนเช้า', 'DOR', 1, 88, 4, 12], ['ชู้ตสามแต้ม', 'MAJ', 4, 100, 4, 14],
  // fashion
  ['ผ้าลินินสีครีม', 'LYD', 0, 74, 3, 9], ['กระจกห้องลอง', 'MAJ', 6, 80, 4, 10], ['หมวกใบโปรด', 'MIX', 3, 86, 4, 11], ['เดรสลายดอก', 'MAJ', 2, 78, 3, 10],
  // restrooms / quiet corners
  ['น้ำหยดช้าๆ', 'LYD', 3, 56, 3, 6], ['พักสายตา', 'MAJ', 1, 58, 4, 5],
];
const LISTS = { kino: [0, 1, 2, 3, 4, 5, 6, 7], asia: [8, 9, 10, 11, 12, 13, 14, 15], mall: [16, 17, 18, 19], mall2: [20, 21, 22, 23], mall3: [24, 25, 26, 27],
  food: [28, 29, 30, 31], sport: [32, 33, 34, 35], fashion: [36, 37, 38, 39], quiet: [40, 41] };
const VOL = 0.2;

function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
// a piece as a list of events [beat, scale degree (0 = tonic, 7 = octave up), velocity, length in beats]
function compose(k) {
  const [, mode, pi, , bpb] = PIECES[k], R = rng(9000 + k * 131), prog = PROGS[pi], sc = MODES[mode];
  const chordTones = c => [c, c + 2, c + 4];   // scale degrees of the triad on degree c
  const near = (from, cands) => cands.reduce((b, d) => Math.abs(d - from) < Math.abs(b - from) ? d : b);
  const RH = bpb === 3 ? [[1, 1, 1], [2, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [3]] : [[1, 1, 1, 1], [2, 1, 1], [1.5, 0.5, 2], [1, 0.5, 0.5, 2], [0.5, 0.5, 1, 2], [1, 1, 2], [4]];
  const phrase = (seedOff, cadence) => {   // 4 bars over the progression; returns melody events relative to the phrase start
    const P = rng(seedOff), ev = []; let d = 7 + chordTones(prog[0])[P() * 3 | 0] % 7, rhy = RH[P() * RH.length | 0];
    for (let bar = 0; bar < 4; bar++) {
      const ch = prog[bar], ct = [-7, 0, 7].flatMap(o => chordTones(ch).map(x => x + o + 7)).filter(x => x >= 4 && x <= 14);
      if (bar === 2 || P() < 0.3) rhy = RH[P() * RH.length | 0];
      let t = 0;
      rhy.forEach((len, i) => {
        if (bar === 3 && i === rhy.length - 1 && cadence) { d = near(d, [7, 14]); ev.push([bar * bpb + t, d, 0.9, len + 1]); t += len; return; }
        d = i === 0 ? near(d + (P() < 0.5 ? 1 : -1), ct) : Math.max(4, Math.min(14, d + (P() < 0.5 ? 1 : -1) * (P() < 0.75 ? 1 : 2)));
        ev.push([bar * bpb + t, d, i === 0 ? 0.8 : 0.6, len]); t += len;
      });
    }
    return ev;
  };
  const A = phrase(R() * 1e9 | 0, false), A2 = phrase(R() * 1e9 | 0, true), Bp = phrase(R() * 1e9 | 0, false), A3 = A2;
  const mel = [], acc = [], L = 4 * bpb;
  [A, A2, Bp, A3].forEach((ph, s) => {
    for (const [t, d, v, len] of ph) mel.push([s * L + t, s === 2 ? d + (d < 11 ? 2 : -2) : d, v, len]);   // B lifts the melody a little
    for (let bar = 0; bar < 4; bar++) {   // music-box accompaniment: broken chord in eighths, root low
      const c = prog[bar], pat = bpb === 3 ? [0, 2, 4, 7, 4, 2] : [0, 4, 7, 9, 7, 4, 2, 4];
      pat.forEach((o, j) => { if (j % 2 && R() < 0.25) return; acc.push([s * L + bar * bpb + j * 0.5, c - 7 + (o === 9 ? 9 : o), j === 0 ? 0.42 : 0.24, 1]); });
    }
  });
  const sparkle = [];   // now and then a high grace note an octave up: the "fun" in a music box
  for (const [t, d, v] of mel) if (R() < 0.08) sparkle.push([t + 0.02, d + 7, v * 0.35, 0.5]);
  return { events: [...mel, ...acc, ...sparkle].sort((a, b) => a[0] - b[0]), beats: 4 * L, sc };
}

export class Music {
  constructor() {
    this.on = localStorage.getItem('music') !== '0'; this.label = ''; this.group = null; this.ctx = null; this.cur = null; this.idx = {};
    this.tickT = 0; this.swapT = 0;
    const b = document.getElementById('tMus'); if (b) b.textContent = this.on ? '🔊' : '🔇';
  }
  start() {
    if (!this.on) return;
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    let C;
    try { C = new Audio(); } catch { return; }
    this.ctx = C;
    this.master = C.createGain(); this.master.gain.value = 0; this.master.connect(C.destination);
    // room reverb: a short decaying impulse, mixed in quietly
    const len = C.sampleRate * 2.6, ir = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.verb = C.createConvolver(); this.verb.buffer = ir; const wet = C.createGain(); wet.gain.value = 0.32; this.verb.connect(wet); wet.connect(this.master);
    this.dry = C.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.master); this.dry.connect(this.verb);
    if (this.tickT) clearInterval(this.tickT);
    this.tickT = setInterval(() => this.tick(), 100);
    if (this.group) this.play(this.next(this.group));
  }
  toggle() {
    this.on = !this.on; try { localStorage.setItem('music', this.on ? '1' : '0'); } catch {}
    if (this.on) {
      if (!this.ctx) this.start();
      else { this.ctx.resume().catch(() => {}); if (this.cur) this.fade(VOL, 0.8); }
    } else if (this.ctx) {
      this.fade(0, 0.4);
      setTimeout(() => { if (!this.on && this.ctx?.state === 'running') this.ctx.suspend().catch(() => {}); }, 450);
    }
    const b = document.getElementById('tMus'); if (b) b.textContent = this.on ? '🔊' : '🔇';
  }
  zone(g) {
    if (!LISTS[g]) g = 'mall';
    if (g === this.group) return; this.group = g;
    if (!this.ctx || !this.on) return;
    this.fade(0, 1.2); clearTimeout(this.swapT); this.swapT = setTimeout(() => { if (this.on && this.ctx) this.play(this.next(g)); }, 1300);
  }
  next(g) { const l = LISTS[g]; this.idx[g] = ((this.idx[g] ?? (Math.random() * l.length | 0) - 1) + 1) % l.length; return l[this.idx[g]]; }
  fade(v, s) {
    const t = this.ctx.currentTime, gn = this.master.gain;
    const cur = gn.value;
    if (gn.cancelAndHoldAtTime) gn.cancelAndHoldAtTime(t);
    else { gn.cancelScheduledValues(t); gn.setValueAtTime(cur, t); }
    gn.linearRampToValueAtTime(v, t + s);
  }
  play(k) {
    clearTimeout(this.swapT);
    const C = this.ctx; this.stopPad();
    const [name, , , bpm, bpb, beat] = PIECES[k], root = ROOTS[(k * 5) % ROOTS.length], song = compose(k);
    this.cur = { k, song, i: 0, t0: C.currentTime + 0.3, spb: 60 / bpm, root, loops: 0 };
    this.label = `${name} · ${bpb === 3 ? 'วอลซ์ ' : ''}${Math.round(root)} Hz · คลื่น ${beat} Hz`;
    // binaural pad: root an octave down on the left, a few Hz higher on the right
    const m = C.createChannelMerger(2), g = C.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.06, C.currentTime + 4);
    const oL = C.createOscillator(), oR = C.createOscillator(); oL.frequency.value = root / 2; oR.frequency.value = root / 2 + beat;
    oL.connect(m, 0, 0); oR.connect(m, 0, 1); m.connect(g); g.connect(this.master); oL.start(); oR.start(); this.pad = { oL, oR, g, m };
    if (this.on) this.fade(VOL, 1.5);
  }
  stopPad() {
    if (!this.pad) return;
    const { oL, oR, g, m } = this.pad, t = this.ctx.currentTime;
    try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.35); } catch {}
    if (this.ctx.state === 'running') { try { oL.stop(t + 2.2); oR.stop(t + 2.2); } catch {} }
    else { try { oL.stop(); oR.stop(); oL.disconnect(); oR.disconnect(); m?.disconnect(); g.disconnect(); } catch {} }
    this.pad = null;
  }
  tick() {   // schedule notes ~0.3 s ahead
    const c = this.cur; if (!c || !this.ctx || !this.on || this.ctx.state !== 'running') return;
    const ev = c.song.events, end = c.t0 + c.song.beats * c.spb, now = this.ctx.currentTime;
    while (true) {
      if (c.i >= ev.length) {
        if (++c.loops >= 2) {
          this.cur = null;
          clearTimeout(this.swapT);
          this.swapT = setTimeout(() => { if (this.group && this.on && this.ctx) this.play(this.next(this.group)); }, 3000);
          return;
        }
        c.i = 0; c.t0 = Math.max(end, now + 0.05);
        return;
      }
      const [b, d, v, len] = ev[c.i], t = c.t0 + b * c.spb * (1 + (Math.random() - 0.5) * 0.006);
      if (t > now + 0.3) return;
      c.i++;
      if (t < now - 0.06) continue;   // skip backlog notes after tab throttling instead of bursting simultaneously
      this.tine(this.freq(c, d), t, v * 0.6, Math.min(3, 1.4 + len * c.spb));
    }
  }
  freq(c, d) { const sc = c.song.sc, o = Math.floor(d / 7), s = ((d % 7) + 7) % 7; return c.root * Math.pow(2, o + sc[s] / 12); }
  tine(f, t, v, ring) {   // music-box tine: a few sine partials, quick strike, long ring-out (upper partials fade first)
    const C = this.ctx;
    for (const [mul, amp, dec] of [[1, 1, ring], [2, 0.16, ring * 0.4], [5.4, 0.06, 0.3]]) {
      const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * amp * 0.16, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + dec + 0.05);
    }
  }
}
export const MUSIC_LISTS = Object.keys(LISTS);
