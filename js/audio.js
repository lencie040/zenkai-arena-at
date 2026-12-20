// 全界アリーナAT — procedural BGM & SFX (WebAudio, no external files)
window.ZA = window.ZA || {};
(() => {
'use strict';
const A = { ctx:null, vol:{ bgm:.55, sfx:.75 }, cur:null, want:null, step:0, next:0, timer:null, last:{} };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function impulse(c, sec){ const len=c.sampleRate*sec, b=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3)}return b }
function noiseBuf(c){ const b=c.createBuffer(1,c.sampleRate,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b }

A.init = () => {
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
  try { A.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) { return; }
  const c = A.ctx;
  A.master = c.createGain();
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  A.master.connect(comp); comp.connect(c.destination);
  A.bgmBus = c.createGain(); A.sfxBus = c.createGain();
  A.bgmBus.connect(A.master); A.sfxBus.connect(A.master);
  // separate reverbs so each one sits behind its own volume control
  const ir = impulse(c, 2.2), mkVerb = bus => { const v = c.createConvolver(); v.buffer = ir; const vg = c.createGain(); vg.gain.value = .32; v.connect(vg); vg.connect(bus); return v; };
  A.verbB = mkVerb(A.bgmBus); A.verbS = mkVerb(A.sfxBus);
  A.noise = noiseBuf(c);
  A.setVol(A.vol.bgm, A.vol.sfx);
  if (A.want) { const w = A.want; A.want = null; A.bgm(w); }
};
A.setVol = (b, s) => { A.vol.bgm=b; A.vol.sfx=s; if(!A.ctx)return; A.bgmBus.gain.value=b*.55; A.sfxBus.gain.value=s; };

// ---------- voices ----------
function tone(f, t, dur, o = {}) {
  const c = A.ctx, osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
  if (o.detune) osc.detune.value = o.detune;
  const peak = o.gain ?? .2, at = o.attack ?? .005, rel = o.release ?? .08;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + at);
  g.gain.setValueAtTime(peak, t + Math.max(at, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
  let node = osc;
  if (o.lp) { const f2 = c.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=o.lp; f2.Q.value=o.q||1; osc.connect(f2); node=f2; }
  node.connect(g); g.connect(o.dest || A.sfxBus); if (o.verb) g.connect(o.dest ? A.verbB : A.verbS);
  osc.start(t); osc.stop(t + dur + rel + .05);
}
function noise(t, dur, o = {}) {
  const c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = A.noise; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 2000, t); f.Q.value = o.q || .8;
  if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
  const peak = o.gain ?? .2; g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(o.dest || A.sfxBus); if (o.verb) g.connect(o.dest ? A.verbB : A.verbS);
  s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}

// ---------- music engine v2: sectioned songs, real instruments, adaptive layers ----------
const SCL = {
  major:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10], dorian:[0,2,3,5,7,9,10], lydian:[0,2,4,6,7,9,11],
  phrygdom:[0,1,4,5,7,8,10], harm:[0,2,3,5,7,8,11], yo:[0,2,5,7,9], miyako:[0,1,5,7,8], mixo:[0,2,4,5,7,9,10],
};
function rng(seed){ let s=seed>>>0; return ()=>((s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0,(s^s>>>7)>>>0)/4294967296) }
function deg(sc, root, d, oct = 0) { const n = sc.length; const o = Math.floor(d / n); return root + sc[((d % n) + n) % n] + 12 * (o + oct); }
// drum kits: K kick, S snare, C clap, H closed hat, O open hat, T taiko/tom, R rim, P shaker
const KITS = {
  none:  {},
  soft:  { K:'x.........x.....', R:'....x.......x...', P:'x.x.x.x.x.x.x.x.' },
  pop:   { K:'x.......x.x.....', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.' },
  house: { K:'x...x...x...x...', C:'....x.......x...', H:'..x...x...x...x.', O:'..............x.' },
  dembow:{ K:'x.......x.......', S:'...x..x....x..x.', H:'x.x.x.x.x.x.x.x.', P:'.x.x.x.x.x.x.x.x' },
  drive: { K:'x.....x.x.......', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.' },
  half:  { K:'x.........x.....', S:'........x.......', H:'x..x..x.x..x..x.', T:'.............x.x' },
  chip:  { K:'x.......x.......', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.' },
  taiko: { T:'x..x..x.x..x.x..', R:'..x...x...x...x.', K:'x.......x.......' },
  dark:  { K:'x...x...x...x...', S:'....x.......x...', H:'xxxxxxxxxxxxxxxx', O:'..x...x...x...x.' },
  epic:  { K:'x..x....x..x....', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.', T:'x...............' },
};
const STY = {
  calm:     { bpm:84,  scale:'major',    root:62, kit:'soft',  bass:'hold',   pad:'soft',  arp:'piano',  lead:'piano',   rate:2, prog:{A:[0,4,5,3],B:[3,4,0,5],C:[5,3,0,4]}, rh:['x...x...x.......','x.......x...x...'], swing:0 },
  pop:      { bpm:112, scale:'major',    root:65, kit:'pop',   bass:'bounce', pad:'saw',   arp:'pluck',  lead:'bell',    rate:2, prog:{A:[0,5,3,4],B:[3,4,2,5],C:[0,4,5,3]}, rh:['x.x...x.x.x.....','x...x.x.x...x...','x.x.x...x.x.x...'], swing:.08 },
  sparkle:  { bpm:124, scale:'lydian',   root:67, kit:'house', bass:'pump',   pad:'saw',   arp:'glock',  lead:'glock',   rate:2, prog:{A:[0,1,4,0],B:[3,4,5,4],C:[0,1,5,4]}, rh:['x.x.x...x.x.....','x...x.x.x.x.x...'], swing:0 },
  tropical: { bpm:118, scale:'major',    root:62, kit:'dembow',bass:'dembow', pad:'soft',  arp:'marimba',lead:'steel',   rate:2, prog:{A:[0,5,3,4],B:[3,4,2,5],C:[0,4,5,3]}, rh:['x..x..x.x.x.x...','x.x..x..x...x.x.','x..x..x...x.x...'], swing:.12 },
  airy:     { bpm:136, scale:'lydian',   root:64, kit:'house', bass:'pump',   pad:'saw',   arp:'pluck',  lead:'flute',   rate:2, prog:{A:[0,1,3,4],B:[5,3,1,4],C:[0,1,5,4]}, rh:['x...x.x.x.......','x.x.x...x...x.x.'], swing:0 },
  exotic:   { bpm:128, scale:'phrygdom', root:57, kit:'half',  bass:'drone',  pad:'saw',   arp:'oud',    lead:'oud',     rate:2, prog:{A:[0,1,0,6],B:[5,6,0,1],C:[0,6,5,1]}, rh:['x.xx.x.x.x.xx...','x...x.xx.x.x.x..'], swing:.05 },
  folk:     { bpm:140, scale:'dorian',   root:62, kit:'pop',   bass:'walk',   pad:'soft',  arp:'pluck',  lead:'whistle', rate:2, prog:{A:[0,3,0,4],B:[2,3,4,0],C:[3,4,0,0]}, rh:['x.x.x.x.x...x...','x..x..x.x.x.x...'], swing:.16 },
  spooky:   { bpm:112, scale:'harm',     root:57, kit:'half',  bass:'walk',   pad:'saw',   arp:'bell',   lead:'celesta', rate:2, prog:{A:[0,5,3,4],B:[0,3,5,4],C:[5,4,0,4]}, rh:['x..x..x.x.......','x...x..xx...x...'], swing:.2 },
  cute:     { bpm:150, scale:'major',    root:67, kit:'chip',  bass:'bounce', pad:'none',  arp:'chip',   lead:'chip',    rate:2, prog:{A:[0,3,4,0],B:[5,3,4,4],C:[0,5,3,4]}, rh:['x.x.x.x.x...x.x.','x.xx.x.xx.x.x...'], swing:0 },
  wafu:     { bpm:145, scale:'miyako',   root:62, kit:'taiko', bass:'drone',  pad:'soft',  arp:'koto',   lead:'shaku',   rate:2, prog:{A:[0,2,3,0],B:[1,3,2,0],C:[0,3,2,1]}, rh:['x...x.x.x.......','x.x.x...x...x...'], swing:0 },
  darksynth:{ bpm:160, scale:'minor',    root:52, kit:'dark',  bass:'sixteen',pad:'saw',   arp:'saw16',  lead:'dist',    rate:1, prog:{A:[0,5,6,4],B:[3,4,5,6],C:[0,6,5,4]}, rh:['x.x.x.xxx.x.x...','x..x..x.x.xxx...'], swing:0 },
  crystal:  { bpm:132, scale:'lydian',   root:64, kit:'soft',  bass:'pump',   pad:'saw',   arp:'glock',  lead:'bell',    rate:2, prog:{A:[0,1,5,4],B:[3,1,4,5],C:[0,4,5,1]}, rh:['x.x...x.x.x.....','x...x.x.x...x.x.'], swing:0 },
  epic:     { bpm:168, scale:'harm',     root:52, kit:'epic',  bass:'pump',   pad:'choir', arp:'saw16',  lead:'brass',   rate:2, prog:{A:[0,5,3,4],B:[3,4,0,5],C:[0,5,6,4]}, rh:['x.x.x...x.x.x...','x..x..x.x...x.x.'], swing:0 },
  drive:    { bpm:154, scale:'minor',    root:57, kit:'drive', bass:'pump',   pad:'saw',   arp:'pluck',  lead:'saw',     rate:2, prog:{A:[0,5,6,4],B:[3,4,5,6],C:[0,6,5,4]}, rh:['x.x.x.x.x...x...','x..x..x.x.x.x...'], swing:0 },
};
const SONGS = {
  title:{ s:'calm', seed:11 }, home:{ s:'pop', seed:23 }, gacha:{ s:'sparkle', seed:53 },
  st0:{ s:'tropical', seed:101 }, st1:{ s:'airy', seed:102 }, st2:{ s:'exotic', seed:103 }, st3:{ s:'folk', seed:104 }, st4:{ s:'spooky', seed:105 },
  st5:{ s:'cute', seed:106 }, st6:{ s:'wafu', seed:107 }, st7:{ s:'darksynth', seed:108 }, st8:{ s:'crystal', seed:109 },
  boss:{ s:'epic', seed:41 }, endless:{ s:'darksynth', seed:61, root:50, bpm:166 }, battle:{ s:'drive', seed:37 },
};
const SEC = { I:{ bars:4, lvl:0 }, A:{ bars:8, lvl:1 }, B:{ bars:8, lvl:1.5 }, C:{ bars:8, lvl:2 }, D:{ bars:4, lvl:.5 } };
function genMelody(r, sty, prog, bars, N){
  const out = []; let prev = N, motif = null;
  const rhs = sty.rh, cad = 'x...x...x.......';
  const rA = rhs[Math.floor(r()*rhs.length)], rB = rhs[Math.floor(r()*rhs.length)];
  for (let b = 0; b < bars; b++){
    const ch = prog[b % prog.length], phraseBar = b % 4, rh = phraseBar === 3 ? cad : phraseBar % 2 ? rB : rA, notes = [];
    const onsets = [...rh].map((c, i) => c === 'x' ? i : -1).filter(i => i >= 0);
    if (b >= 4 && b < 6 && motif && motif[b - 4]){ // repeat the opening motif, shifted to the new chord
      const shift = ch - prog[(b - 4) % prog.length]; motif[b - 4].forEach(n => notes.push({ s:n.s, d:n.d + shift, len:n.len }));
      out.push(notes); prev = notes.length ? notes[notes.length - 1].d : prev; continue; }
    onsets.forEach((s, k) => {
      const len = Math.min(8, (onsets[k + 1] ?? 16) - s);
      let d;
      if (s % 4 === 0 || k === 0){ const tones = [ch, ch + 2, ch + 4, ch + N, ch + N + 2].map(t => t + N * Math.round((prev - t) / N));
        tones.sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev)); d = tones[r() < .7 ? 0 : 1]; }
      else d = prev + (r() < .5 ? 1 : -1) * (r() < .75 ? 1 : 2);
      if (phraseBar === 3 && k === onsets.length - 1) d = ch + N * Math.round((prev - ch) / N);
      d = Math.max(Math.round(N * .3), Math.min(N * 2, d)); notes.push({ s, d, len }); prev = d; });
    out.push(notes);
  }
  motif = null; return out;
}
function compose(name){
  const def = SONGS[name] || SONGS.battle, base = STY[def.s], sty = { ...base, s:def.s, root:def.root ?? base.root, bpm:def.bpm ?? base.bpm }, r = rng(def.seed);
  const sc = SCL[sty.scale], order = ['I', 'A', 'B', 'C', 'A', 'C', 'D'], mel = {}, bars = [];
  for (const k of ['A', 'B', 'C']){ const prog = sty.prog[k]; mel[k] = genMelody(r, sty, prog, SEC[k].bars, sc.length);
    // AABA-ish: second half of the section echoes the first half
    for (let b = 4; b < 6; b++) mel[k][b] = mel[k][b - 4].map(n => ({ ...n, d:n.d + prog[b % 4] - prog[(b - 4) % 4] })); }
  order.forEach((k, oi) => { const S = SEC[k], prog = k === 'I' ? [sty.prog.A[0], sty.prog.A[0], sty.prog.A[1], sty.prog.A[3]] : k === 'D' ? sty.prog.B.slice().reverse() : sty.prog[k];
    for (let b = 0; b < S.bars; b++) bars.push({ sec:k, i:b, n:S.bars, ch:prog[b % prog.length], notes:mel[k] ? mel[k][b] : null, lvl:S.lvl + (oi === 4 ? .5 : 0), crash:b === 0 && k !== 'I', fill:b === S.bars - 1 }); });
  return { name, sty, sc, bars, loopFrom:SEC.I.bars, sd:60 / sty.bpm / 4 };
}

// ---- instruments ----
function env(g, t, a, peak, d, sus, rel, end){ g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak * sus), t + a + d); g.gain.setValueAtTime(Math.max(.0002, peak * sus), Math.max(t + a + d, end)); g.gain.exponentialRampToValueAtTime(.0001, Math.max(t + a + d, end) + rel); }
function osc(type, f, t, stop, det = 0){ const o = A.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.start(t); o.stop(stop); return o; }
function lpf(f, q = .7){ const b = A.ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; return b; }
function out(node, S, o){ node.connect(o.duck ? S.duck : S.dry); if (o.verb) node.connect(S.verbSend); if (o.dly) node.connect(S.dlySend); if (o.dist) node.connect(S.dist); }
function vib(o, t, depth = 7, rate = 5.5){ const l = A.ctx.createOscillator(), g = A.ctx.createGain(); l.frequency.value = rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(depth, t + .25); l.connect(g); g.connect(o.detune); l.start(t); l.stop(t + 4); }
const INST = {
  // sustained
  pad_saw(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(1500, .5); [-14, 0, 14].forEach(d => osc('sawtooth', f, t, t + dur + .6, d).connect(fl)); fl.connect(g); env(g, t, .25, .05 * v, .3, .8, .5, t + dur); out(g, S, { duck:1, verb:1 }); },
  pad_soft(S, f, t, dur, v){ const g = A.ctx.createGain(); [0, 5].forEach(d => osc('triangle', f, t, t + dur + .8, d).connect(g)); env(g, t, .35, .07 * v, .3, .8, .7, t + dur); out(g, S, { duck:1, verb:1 }); },
  pad_choir(S, f, t, dur, v){ const g = A.ctx.createGain(); const src = A.ctx.createGain(); [-10, 0, 10].forEach(d => osc('sawtooth', f, t, t + dur + .8, d).connect(src));
    [[700, 6], [1150, 7], [2600, 8]].forEach(([ff, q]) => { const b = A.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; src.connect(b); b.connect(g); });
    env(g, t, .4, .22 * v, .4, .85, .6, t + dur); out(g, S, { duck:1, verb:1 }); },
  // bass
  bass(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(S.sty.s === 'darksynth' ? 1200 : 700, 2); osc('sawtooth', f, t, t + dur + .2).connect(fl); osc('sine', f / 2, t, t + dur + .2).connect(g); fl.connect(g);
    env(g, t, .006, .16 * v, .08, .7, .06, t + dur * .9); out(g, S, { duck:1 }); },
  // plucked / mallet
  pluck(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(3200, 2); fl.frequency.setValueAtTime(4200, t); fl.frequency.exponentialRampToValueAtTime(600, t + .25); osc('sawtooth', f, t, t + .5).connect(fl); fl.connect(g); env(g, t, .003, .07 * v, .2, .001, .05, t + .2); out(g, S, { duck:1, dly:1 }); },
  piano(S, f, t, dur, v){ const g = A.ctx.createGain(); osc('triangle', f, t, t + 1.6).connect(g); const h = A.ctx.createGain(); h.gain.value = .25; osc('sine', f * 2, t, t + 1.6).connect(h); h.connect(g); env(g, t, .004, .12 * v, 1.1, .001, .2, t + .9); out(g, S, { verb:1 }); },
  marimba(S, f, t, dur, v){ const g = A.ctx.createGain(); osc('sine', f, t, t + .5).connect(g); const h = A.ctx.createGain(); h.gain.setValueAtTime(.4, t); h.gain.exponentialRampToValueAtTime(.001, t + .08); osc('sine', f * 4, t, t + .2).connect(h); h.connect(g); env(g, t, .002, .14 * v, .3, .001, .05, t + .3); out(g, S, { duck:1, verb:1 }); },
  fm(S, f, t, dur, v, ratio, index, decay, gain, dly){ const c = osc('sine', f, t, t + decay + .1), m = osc('sine', f * ratio, t, t + decay + .1), mg = A.ctx.createGain(), g = A.ctx.createGain();
    mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + decay); m.connect(mg); mg.connect(c.frequency); c.connect(g); env(g, t, .003, gain * v, decay, .001, .05, t + decay * .8); out(g, S, { verb:1, dly }); },
  bell(S, f, t, dur, v){ INST.fm(S, f, t, dur, v, 3.5, 2.2, 1.1, .08, 1); },
  glock(S, f, t, dur, v){ INST.fm(S, f * 2, t, dur, v, 3.99, 1.2, .9, .07, 1); },
  celesta(S, f, t, dur, v){ INST.fm(S, f, t, dur, v, 2, 1.4, .8, .1, 1); },
  steel(S, f, t, dur, v){ INST.fm(S, f, t, dur, v, 1.5, 2.6, .55, .11, 1); },
  koto(S, f, t, dur, v){ const g = A.ctx.createGain(), o = osc('triangle', f, t, t + 1), o2 = osc('square', f, t, t + 1); o.detune.setValueAtTime(40, t); o.detune.exponentialRampToValueAtTime(1, t + .06);
    const f2 = lpf(2400); o2.connect(f2); const g2 = A.ctx.createGain(); g2.gain.value = .25; f2.connect(g2); g2.connect(g); o.connect(g); env(g, t, .002, .12 * v, .7, .001, .1, t + .6); out(g, S, { verb:1, dly:1 }); },
  oud(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(2200, 4); fl.frequency.setValueAtTime(2600, t); fl.frequency.exponentialRampToValueAtTime(500, t + .35); osc('sawtooth', f, t, t + .6).connect(fl); fl.connect(g); env(g, t, .003, .1 * v, .35, .001, .05, t + .3); out(g, S, { verb:1, dly:1 }); },
  chip(S, f, t, dur, v){ const g = A.ctx.createGain(); osc('square', f, t, t + dur + .05).connect(g); env(g, t, .002, .075 * v, .05, .6, .03, t + dur * .8); out(g, S, { dly:1, verb:1 }); },
  saw16(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(2600, 3); osc('sawtooth', f, t, t + .2).connect(fl); fl.connect(g); env(g, t, .002, .045 * v, .08, .001, .03, t + .06); out(g, S, { duck:1, dly:1 }); },
  // leads
  saw(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(3800, 1.5); [-7, 7].forEach(d => { const o = osc('sawtooth', f, t, t + dur + .3, d); vib(o, t); o.connect(fl); }); fl.connect(g); env(g, t, .01, .065 * v, .1, .75, .12, t + dur); out(g, S, { verb:1, dly:1 }); },
  dist(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(3000, 2); [-9, 9].forEach(d => { const o = osc('sawtooth', f, t, t + dur + .3, d); vib(o, t, 9); o.connect(fl); }); fl.connect(g); env(g, t, .008, .05 * v, .1, .8, .1, t + dur); out(g, S, { dist:1, dly:1, verb:1 }); },
  brass(S, f, t, dur, v){ const g = A.ctx.createGain(), fl = lpf(800, 1.2); fl.frequency.setValueAtTime(700, t); fl.frequency.linearRampToValueAtTime(3200, t + .12); [-6, 6].forEach(d => { const o = osc('sawtooth', f, t, t + dur + .3, d); vib(o, t, 6); o.connect(fl); }); fl.connect(g); env(g, t, .04, .07 * v, .15, .8, .15, t + dur); out(g, S, { verb:1, dly:1 }); },
  flute(S, f, t, dur, v){ const g = A.ctx.createGain(), o = osc('sine', f, t, t + dur + .3); vib(o, t, 9, 5); o.connect(g); const n = A.ctx.createBufferSource(); n.buffer = A.noise; const bp = A.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; const ng = A.ctx.createGain(); ng.gain.value = .25; n.connect(bp); bp.connect(ng); ng.connect(g); n.start(t, Math.random()); n.stop(t + dur + .3);
    env(g, t, .05, .1 * v, .1, .8, .15, t + dur); out(g, S, { verb:1, dly:1 }); },
  whistle(S, f, t, dur, v){ INST.flute(S, f * 2, t, dur, v * .8); },
  shaku(S, f, t, dur, v){ const g = A.ctx.createGain(), o = osc('sine', f, t, t + dur + .4); o.detune.setValueAtTime(-60, t); o.detune.linearRampToValueAtTime(0, t + .12); vib(o, t + .1, 14, 4.5); o.connect(g);
    const n = A.ctx.createBufferSource(); n.buffer = A.noise; const bp = A.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 1.5; bp.Q.value = 2; const ng = A.ctx.createGain(); ng.gain.value = .5; n.connect(bp); bp.connect(ng); ng.connect(g); n.start(t, Math.random()); n.stop(t + dur + .4);
    env(g, t, .08, .11 * v, .2, .7, .25, t + dur); out(g, S, { verb:1, dly:1 }); },
};
function drum(S, kind, t, v){
  const c = A.ctx;
  if (kind === 'K'){ const o = osc('sine', 150, t, t + .35), g = c.createGain(); o.frequency.exponentialRampToValueAtTime(42, t + .12); o.connect(g); env(g, t, .002, .7 * v, .25, .001, .05, t + .2); g.connect(S.dry);
    noiseHit(S, t, .02, 'highpass', 3000, .15 * v); // click
    S.duck.gain.cancelScheduledValues(t); S.duck.gain.setValueAtTime(.45, t); S.duck.gain.linearRampToValueAtTime(1, t + S.sd * 3); }
  else if (kind === 'S'){ noiseHit(S, t, .18, 'bandpass', 1900, .35 * v, 1); const o = osc('triangle', 190, t, t + .15), g = c.createGain(); o.connect(g); env(g, t, .002, .18 * v, .1, .001, .03, t + .06); g.connect(S.dry); }
  else if (kind === 'C'){ for (let i = 0; i < 3; i++) noiseHit(S, t + i * .011, .12, 'bandpass', 1300, .25 * v, i === 2); }
  else if (kind === 'H') noiseHit(S, t, .04, 'highpass', 8000, .1 * v);
  else if (kind === 'O') noiseHit(S, t, .28, 'highpass', 7000, .09 * v);
  else if (kind === 'P') noiseHit(S, t, .05, 'highpass', 6000, .05 * v);
  else if (kind === 'R'){ const o = osc('square', 1700, t, t + .05), g = c.createGain(), b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1700; o.connect(b); b.connect(g); env(g, t, .001, .08 * v, .03, .001, .02, t + .02); g.connect(S.dry); }
  else if (kind === 'T'){ const o = osc('sine', S.sty.kit === 'taiko' ? 95 : 130, t, t + .6), g = c.createGain(); o.frequency.exponentialRampToValueAtTime(S.sty.kit === 'taiko' ? 48 : 70, t + .4); o.connect(g); env(g, t, .002, .55 * v, .45, .001, .1, t + .3); g.connect(S.dry); g.connect(S.verbSend); noiseHit(S, t, .12, 'lowpass', 900, .2 * v); }
  else if (kind === 'X'){ noiseHit(S, t, 1.6, 'highpass', 4500, .16 * v, 1); }
}
function noiseHit(S, t, dur, ft, f, gain, verb){ const s = A.ctx.createBufferSource(), fl = A.ctx.createBiquadFilter(), g = A.ctx.createGain(); s.buffer = A.noise; fl.type = ft; fl.frequency.value = f;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(S.dry); if (verb) g.connect(S.verbSend); s.start(t, Math.random() * .5); s.stop(t + dur + .02); }

// ---- song chain & scheduler ----
A.lvl = 1;
A.setLevel = l => { A.lvl = l; };
const CACHE = {};
function makeChain(song){
  const c = A.ctx, S = { ...song, dry:c.createGain() };
  S.dry.gain.value = 0; S.dry.connect(A.bgmBus);
  S.duck = c.createGain(); S.duck.connect(S.dry);
  S.verbSend = c.createGain(); S.verbSend.gain.value = .9; S.verbSend.connect(A.verbB);
  S.dlySend = c.createGain(); S.dlySend.gain.value = .3;
  const dl = c.createDelay(1.5); dl.delayTime.value = song.sd * 3; const fb = c.createGain(); fb.gain.value = .33; const dlf = lpf(2600);
  S.dlySend.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl); dlf.connect(S.dry);
  S.dist = c.createWaveShaper(); const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++){ const x = i / 512 - 1; curve[i] = Math.tanh(x * 3.2); } S.dist.curve = curve; const dg = c.createGain(); dg.gain.value = .6; S.dist.connect(dg); dg.connect(S.dry);
  S.nodes = [S.dry, S.duck, S.verbSend, S.dlySend, dl, fb, dlf, S.dist, dg];
  return S;
}
A.bgm = name => {
  if (!A.ctx) { A.want = name; return; }
  if (A.cur && A.cur.name === name) return;
  if (A.cur){ const old = A.cur; old.dry.gain.setTargetAtTime(0, A.ctx.currentTime, .3); setTimeout(() => old.nodes.forEach(n => { try { n.disconnect(); } catch(e) {} }), 2500); }
  A.cur = null; if (!name) return;
  const song = CACHE[name] || (CACHE[name] = compose(name));
  A.cur = makeChain(song); A.cur.dry.gain.setTargetAtTime(1, A.ctx.currentTime, .35);
  A.step = 0; A.next = A.ctx.currentTime + .12;
  if (!A.timer) A.timer = setInterval(tick, 25);
};
function tick(){
  if (!A.ctx || !A.cur) return;
  const S = A.cur;
  while (A.next < A.ctx.currentTime + .18){ if (A.vol.bgm > 0) playStep(S, A.step, A.next); A.next += S.sd; A.step++; }
}
function playStep(S, step, t0){
  const sty = S.sty, bi = Math.floor(step / 16), i = step % 16, nb = S.bars.length;
  const bar = S.bars[bi < nb ? bi : S.loopFrom + (bi - S.loopFrom) % (nb - S.loopFrom)];
  const t = t0 + (i % 2 ? S.sd * (sty.swing || 0) : 0), sd = S.sd, sc = S.sc, R = sty.root;
  const L = bar.lvl + (A.lvl >= 2 ? 1 : 0) - (A.lvl <= 0 ? .75 : 0), fever = A.lvl >= 2;
  const kit = KITS[sty.kit] || {};
  // drums
  if (bar.crash && i === 0 && L >= 1) drum(S, 'X', t, .9);
  if (L >= .5 && sty.kit !== 'none'){
    const fillNow = bar.fill && i >= 12 && L >= 1 && bar.sec !== 'I';
    for (const k in kit){
      if (fillNow && (k === 'S' || k === 'T' || k === 'K')) continue;
      if (kit[k][i] !== 'x') continue;
      if ((k === 'K' || k === 'S' || k === 'C') && L < 1 && !(k === 'K' && bar.sec === 'D')) continue;
      if (k === 'O' && L < 1.5) continue;
      drum(S, k, t, k === 'H' && i % 4 !== 0 ? .7 : 1);
    }
    if (fever && i % 2 === 1 && !kit.H?.includes('xxxx')) drum(S, 'H', t, .6);
    if (fillNow) drum(S, sty.kit === 'taiko' || sty.kit === 'epic' || sty.kit === 'half' ? 'T' : 'S', t, .6 + (i - 12) * .12);
  } else if (sty.kit === 'none' && i % 4 === 0 && L >= 1.5) drum(S, 'P', t, .8);
  const ch = bar.ch;
  // pad: one chord per bar
  if (i === 0 && sty.pad !== 'none'){ const fn = INST['pad_' + sty.pad]; [0, 2, 4].forEach(k => fn(S, mtof(deg(sc, R, ch + k, 0)), t, sd * 16, 1)); }
  // bass
  if (L >= .9 || bar.sec === 'D'){
    const bf = mtof(deg(sc, R, ch, -2)), b5 = mtof(deg(sc, R, ch + 4, -2)), pat = sty.bass;
    if (pat === 'pump' && i % 2 === 0) INST.bass(S, i % 4 === 2 ? bf * 2 : bf, t, sd * 1.6, 1);
    else if (pat === 'dembow' && [0, 3, 8, 11, 14].includes(i)) INST.bass(S, i === 14 ? b5 : bf, t, sd * 2.5, 1);
    else if (pat === 'bounce' && [0, 3, 6, 8, 10, 12, 14].includes(i)) INST.bass(S, [3, 10].includes(i) ? bf * 2 : i === 14 ? b5 : bf, t, sd * 1.5, 1);
    else if (pat === 'walk' && i % 4 === 0) INST.bass(S, mtof(deg(sc, R, ch + [0, 2, 4, 5][i / 4], -2)), t, sd * 3.5, 1);
    else if (pat === 'sixteen') INST.bass(S, i % 4 === 2 ? bf * 2 : bf, t, sd * .8, .85);
    else if (pat === 'drone' && i % 8 === 0) INST.bass(S, bf, t, sd * 7.5, 1);
    else if (pat === 'hold' && i === 0) INST.bass(S, bf, t, sd * 15, .8);
  }
  // arp
  if ((L >= 1.4 || bar.sec === 'I' || bar.sec === 'D') && sty.arp){
    const fast = sty.arp === 'saw16' || fever, step2 = fast ? 1 : 2;
    if (i % step2 === 0){ const seq = [0, 2, 4, 7, 4, 2, 7, 9], k = seq[(i / step2) % seq.length]; INST[sty.arp](S, mtof(deg(sc, R, ch + k, sty.arp === 'saw16' ? 0 : 1)), t, sd * step2 * .9, bar.sec === 'I' ? .8 : 1); }
  }
  // lead
  if (bar.notes && L >= .9){
    for (const n of bar.notes) if (n.s === i){ const f = mtof(deg(sc, R, n.d, 0)), dur = n.len * sd * .95;
      INST[sty.lead](S, f, t, dur, 1); if (L >= 2.5 || (fever && bar.sec !== 'D')) INST[sty.lead](S, f * 2, t, dur, .45); }
  }
}

// ---------- SFX ----------
function ok(name, gap = .03) { if (!A.ctx) return false; const now = A.ctx.currentTime; if (A.last[name] && now - A.last[name] < gap) return false; A.last[name] = now; return true; }
const T = () => A.ctx.currentTime;
const S = {
  click(){ if(!ok('click'))return; tone(880,T(),.05,{type:'triangle',gain:.12,slide:1320}) },
  back(){ if(!ok('click'))return; tone(660,T(),.06,{type:'triangle',gain:.1,slide:440}) },
  slash(){ if(!ok('slash',.05))return; noise(T(),.12,{f:3000,fTo:800,q:2,gain:.22}) },
  shoot(){ if(!ok('shoot',.05))return; tone(900,T(),.08,{type:'square',gain:.06,slide:400,lp:3000}) },
  hit(n){ if(!ok('hit',.04))return; const t=T(), up=Math.min(12,(n||0)/6); noise(t,.07,{f:1200*Math.pow(2,up/12),q:1,gain:.25}); tone(220*Math.pow(2,up/12),t,.06,{type:'square',gain:.08,slide:90,lp:1500}) },
  crit(){ if(!ok('crit',.06))return; const t=T(); noise(t,.12,{f:4000,q:1.5,gain:.3}); tone(1400,t,.12,{type:'triangle',gain:.12,slide:600,verb:true}) },
  hurt(){ if(!ok('hurt',.12))return; const t=T(); tone(160,t,.18,{type:'sawtooth',gain:.14,slide:60,lp:700}); noise(t,.1,{f:500,gain:.2}) },
  boom(){ if(!ok('boom',.08))return; const t=T(); noise(t,.5,{ft:'lowpass',f:1200,fTo:120,gain:.5,verb:true}); tone(90,t,.35,{slide:35,gain:.4}) },
  skill(){ if(!ok('skill',.1))return; const t=T(); [0,4,7,12].forEach((k,i)=>tone(mtof(72+k),t+i*.035,.12,{type:'triangle',gain:.1,verb:true})); noise(t,.25,{f:2500,fTo:6000,gain:.08}) },
  charge(){ const t=T(); tone(200,t,.6,{type:'sawtooth',gain:.08,slide:1200,lp:2500}); noise(t,.6,{f:500,fTo:6000,gain:.12}) },
  ult(){ const t=T(); [0,7,12,16,19,24].forEach((k,i)=>tone(mtof(60+k),t+i*.04,.9,{type:'sawtooth',gain:.06,lp:3000,verb:true})); noise(t,1,{ft:'lowpass',f:3000,fTo:200,gain:.4,verb:true}); tone(70,t,.6,{slide:30,gain:.45}) },
  pickup(){ const t=T(); tone(988,t,.06,{type:'square',gain:.07}); tone(1319,t+.06,.1,{type:'square',gain:.07}) },
  heal(){ const t=T(); [0,4,7,11].forEach((k,i)=>tone(mtof(76+k),t+i*.05,.2,{gain:.07,verb:true})) },
  spawn(){ if(!ok('spawn',.15))return; noise(T(),.35,{f:400,fTo:3000,gain:.08,verb:true}) },
  warn(){ const t=T(); for(let i=0;i<3;i++){tone(440,t+i*.3,.15,{type:'square',gain:.08,lp:2000});tone(415,t+i*.3+.15,.12,{type:'square',gain:.08,lp:2000})} },
  levelup(){ const t=T(); [0,4,7,12,16].forEach((k,i)=>tone(mtof(72+k),t+i*.07,.25,{type:'triangle',gain:.12,verb:true})) },
  win(){ const t=T(); [[0,.0],[4,.12],[7,.24],[12,.36],[7,.6],[12,.72]].forEach(([k,d])=>tone(mtof(67+k),t+d,d>.5?.6:.14,{type:'square',gain:.08,lp:3500,verb:true})); [0,4,7].forEach(k=>tone(mtof(55+k),t+.6,.9,{type:'sawtooth',gain:.05,lp:1500,verb:true})) },
  lose(){ const t=T(); [7,5,3,0].forEach((k,i)=>tone(mtof(60+k),t+i*.22,.3,{type:'triangle',gain:.1,verb:true})) },
  orb(r){ const t=T(); const base=r>=5?84:r>=4?79:74; for(let i=0;i<6;i++)tone(mtof(base+[0,4,7,12,16,19][i]),t+i*.05,.3,{gain:.06,verb:true}) },
  reveal(r){ const t=T(); if(r>=5){S.ult();[0,4,7,11,14].forEach((k,i)=>tone(mtof(72+k),t+.25+i*.08,1.2,{type:'triangle',gain:.09,verb:true}))} else if(r>=4){[0,4,7,12].forEach((k,i)=>tone(mtof(72+k),t+i*.06,.4,{type:'triangle',gain:.09,verb:true}))} else tone(mtof(76),t,.15,{type:'triangle',gain:.08}) },
  dodge(){ if(!ok('dodge',.08))return; const t=T(); noise(t,.18,{ft:'bandpass',f:900,fTo:3500,q:1.2,gain:.22}); },
  just(){ const t=T(); [0,7,12,19].forEach((k,i)=>tone(mtof(84+k),t+i*.03,.5,{type:'sine',gain:.09,verb:true})); noise(t,.3,{ft:'highpass',f:5000,gain:.08}); },
  heavy(){ if(!ok('heavy',.08))return; const t=T(); tone(110,t,.16,{type:'sine',gain:.45,slide:45}); noise(t,.14,{f:1600,fTo:500,q:1,gain:.3}); },
  orb2(){ if(!ok('orb2',.05))return; tone(1760+Math.random()*400,T(),.06,{type:'sine',gain:.035}); },
  multi(n){ const t=T(); [0,4,7,12].slice(0,Math.min(4,n)).forEach((k,i)=>tone(mtof(72+k+(n>4?5:0)),t+i*.05,.25,{type:'square',gain:.07,lp:4000,verb:true})); noise(t,.4,{ft:'highpass',f:3000,fTo:9000,gain:.1}); },
  milestone(n){ const t=T(), b=60+Math.min(12,n*3); [0,4,7,12,16].forEach((k,i)=>tone(mtof(b+k),t+i*.06,.4,{type:'sawtooth',gain:.06,lp:3500,verb:true})); },
  fever(){ const t=T(); for(let i=0;i<10;i++)tone(mtof(60+i*2),t+i*.04,.2,{type:'square',gain:.06,lp:4000}); [0,4,7,12].forEach(k=>tone(mtof(72+k),t+.42,1.2,{type:'sawtooth',gain:.07,lp:3000,verb:true})); noise(t,1,{ft:'highpass',f:2000,fTo:9000,gain:.15,verb:true}); },
  coin(){ const t=T(); tone(1568,t,.05,{type:'square',gain:.05}); tone(2093,t+.05,.12,{type:'square',gain:.05}) },
};
A.sfx = (name, arg) => { if (!A.ctx || A.vol.sfx <= 0) return; try { S[name] && S[name](arg); } catch(e) {} };
ZA.audio = A;
})();
