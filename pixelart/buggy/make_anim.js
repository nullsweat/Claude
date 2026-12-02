const P = require("/home/user/Claude/.claude/skills/codixel/core/pixel.js");
const dir = "/home/user/Claude/pixelart/buggy/";
const ref = P.load(dir + "ref.png");
const W = ref.w, H = ref.h, N = 12;
const NOSE = [279, 262], NR = 44;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ch = (c, k) => (c >>> (8 * k)) & 255;
function sample(x, y) {
  x = Math.min(W - 1.001, Math.max(0, x)); y = Math.min(H - 1.001, Math.max(0, y));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, p = ref.px;
  const a = p[y0 * W + x0], b = p[y0 * W + x0 + 1], c = p[(y0 + 1) * W + x0], d = p[(y0 + 1) * W + x0 + 1];
  const o = [0, 1, 2].map(k => Math.round((ch(a,k)*(1-fx)+ch(b,k)*fx)*(1-fy)+(ch(c,k)*(1-fx)+ch(d,k)*fx)*fy));
  return P.rgb(o[0], o[1], o[2]);
}
// motion per frame: 3 cackles over 12 frames (4 frames each)
function motion(f) {
  const ph = (f % 4) / 4;                       // 0..1 within one "ha"
  const up = Math.sin(Math.PI * ph);            // rises then falls, smooth
  const head = -10 * up;                         // head lifts up to 10px (2.5px at 128)
  const jaw = 12 * up;                           // jaw drops while head lifts -> mouth opens
  const shakeX = 4 * Math.sin(2 * Math.PI * (f % 4) / 4);  // 1px side to side at 128
  const pulse = 0.06 * Math.max(0, Math.sin(2 * Math.PI * f / N * 1.5)); // nose swells a little
  return { head, jaw, shakeX, pulse };
}
function warp(m) {
  const out = new P.Buf(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // head weight: face + hat, falling off toward shoulders and side edges
    const ex = (x - 256) / 250, ey = (y - 230) / 290;
    const wh = 1 - ss(0.75, 1.15, Math.hypot(ex, ey));
    // jaw weight: below the nose, inside the mouth/chin columns, gone below the chin
    const wj = ss(285, 380, y) * (1 - ss(480, 512, y)) * (1 - ss(120, 175, Math.abs(x - 266)));
    let dx = m.shakeX * wh, dy = m.head * wh + m.jaw * wj;
    // nose pulse: radial bulge
    const nx = x - NOSE[0], ny = y - NOSE[1], r = Math.hypot(nx, ny) / NR;
    const wn = 1 - ss(0.7, 1.6, r);
    dx += nx * m.pulse * wn; dy += ny * m.pulse * wn;
    out.px[y * W + x] = sample(x - dx, y - dy);
  }
  return out;
}
const big = [], small = [];
let pal;
for (let f = 0; f < N; f++) {
  const m = motion(f), b = warp(m);
  big.push(b);
  const avg = P.resize(b, 128, 128);
  const q = pal ? P.quantize(avg, 16, { palette: pal, dither: true }) : P.quantize(avg, 16, { dither: true });
  pal = pal || q.palette;
  small.push(P.cleanup(q.buf, { tol: 20 }));
}
// nose glint: a light diagonal streak sweeps across the red nose in frames 5..9
const red = c => { const [r, g, b] = P.unpack(c); return r > 150 && g < 110 && b < 110; };
const lightest = pal.map(P.col).filter(red).sort((a, b) => P.unpack(b)[1] - P.unpack(a)[1]);
const shine = P.rgb(255, 200, 190), shine2 = P.rgb(255, 245, 240);
const glintFrames = { 5: -3, 6: 0, 7: 3, 8: 6 };
for (const [f, pos] of Object.entries(glintFrames)) {
  const s = small[f], cx = NOSE[0] / 4, cy = NOSE[1] / 4;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = y * 128 + x; if (!red(s.px[i])) continue;
    const r = Math.hypot(x - cx, y - cy); if (r > 8.5) continue;   // stay inside the rim
    const d = (x - cx) + (y - cy) - pos;
    const along = Math.abs((x - cx) - (y - cy));
    if (Math.abs(d) < 0.75 && along < 4) s.px[i] = along < 2 ? shine2 : shine;
    else if (Math.abs(d) < 1.6 && along < 3) s.px[i] = shine;    // 1px band, brightest near center
  }
}
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.px.length; i++) if (a.px[i] !== b.px[i]) n++; return (n / a.px.length * 100).toFixed(1) + "%"; };
console.log("frame-to-frame change:", small.map((s, i) => changed(s, small[(i + 1) % N])).join(" "));
module.exports = { small, big, ref, N };
if (require.main === module) {
  const items = small.map((b, i) => ({ buf: b, label: String(i + 1), scale: 2 }));
  P.save(P.sheet([{ buf: P.resize(ref, 256, 256), label: "REF" }, ...items, { buf: small[0], label: "1X", scale: 1 }], { cols: 7 }), dir + "frames.png");
  require("fs").writeFileSync(dir + "buggy_laugh.gif", P.gif(small, { delay: 90, scale: 3 }));
  P.save(small[0], dir + "buggy_128.png");
}

if (require.main === module) {
  const crop = b => P.crop(b, 40, 40, 60, 80);
  P.save(P.sheet(small.slice(0, 8).map((b, i) => ({ buf: crop(b), label: String(i + 1), scale: 4 })), { cols: 8 }), "/tmp/claude-0/-home-user-Claude/d767f5b6-2e89-58a2-8839-5bd61f33e57a/scratchpad/zoom.png");
}
