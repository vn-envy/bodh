import { T } from './shots.js'; import { spring, clamp } from './things.js';
const INK = '#33292f', CREAM = '#fff6e2', PINK = '#b23560', SUN = '#ffcf33', FACE = '"Baloo 2",sans-serif';
const w = (id, text, nth = 0) => T[id].words.filter((x) => x[0].toLowerCase().includes(text))[nth][1];
// *stars* mark the words that carry the colour
const LINES = [
  ['Remember this|*from school?*', -0.5, T.flip.start - 0.08, 1], ['Flip it.', T.flip.start, T.mult.start - 0.03, 1], ['Flip it. *Multiply.*', T.mult.start, T.why.start - 0.35, 1, 0],
  ['But did anyone ever|show you *why?*', T.why.start, T.fall.start - 0.32, 1],
  ['When children only|*memorise the trick,*', T.fall.start, w('fall', 'the', 1) - 0.12, 1], ['the next idea has|*nothing to stand on.*', w('fall', 'the', 1) - 0.08, T.meet.start - 0.36, 1],
  ['With Bodh, they|*build it first.*', T.meet.start, T.ask1.start - 0.32], ['How many *¼* pieces|cover 1 bar?', T.ask1.start + 0.15, T.ask3.start - 0.12], ['And all *3* bars?', T.ask3.start, T.see.start - 0.12],
  ['So *3 ÷ ¼ = 12*', T.see.start, w('see', 'no') - 0.1], ['No trick.|*They can see it.*', w('see', 'no') - 0.05, T.s1.start - 0.3],
  ['*Build* it.', T.s1.start, T.s2.start - 0.05], ['See *why* it works.', T.s2.start, T.s3.start - 0.05], ['Then *use* it.', T.s3.start, T.lassi.start - 0.28],
  ['3 litres of lassi.|*¼-litre* glasses.', T.lassi.start, w('lassi', 'how') - 0.1], ['How many can|you *fill?*', w('lassi', 'how') - 0.05, T.path.start - 0.32],
  ['*16* small ideas|for *fractions,*', T.path.start, w('path', 'each') - 0.08], ['each one built from|*the ones before.*', w('path', 'each') - 0.04, T.phone.start - 0.3],
  ['Any phone can give your|child *the answer* now.', T.phone.start, T.future.start - 0.2, 1], ['The future belongs to|children who *know why.*', T.future.start, T.lang.start - 0.34],
  ['A child who thinks|in *Hindi* or *Telugu*', T.lang.start, w('lang', 'needs') - 0.08], ['needs building blocks|in *Hindi* or *Telugu.*', w('lang', 'needs') - 0.04, T.lang2.start - 0.15],
  ['English and Hindi:|*today.*', T.lang2.start, w('lang2', 'we') - 0.08], ['Telugu and more:|*we can add them.*', w('lang2', 'we') - 0.04, T.cta1.start - 0.32],
  ['Private preview starts|*7 January*', T.cta1.start, T.cta2.start - 0.12], ['Only *100* students.', T.cta2.start, w('cta2', 'completely') - 0.03], ['Only 100 students.|*Completely free.*', w('cta2', 'completely'), T.mail.start - 0.2],
];
const Q = '¼', quarter = 0.44; // width of the stacked 1/4, in letter heights
const wide = (g, text, size) => text.split(Q).reduce((s, b, i) => s + g.measureText(b).width + (i ? quarter * size : 0), 0);
const say = (g, text, x, y, size, font) => { text.split(Q).forEach((b, i) => { if (i) { const c = x + (quarter * size) / 2; g.font = font(size * 0.6); g.textAlign = 'center'; g.fillText('1', c, y - size * 0.40); g.fillText('4', c, y + size * 0.13); g.fillRect(c - size * 0.18, y - size * 0.355, size * 0.36, size * 0.06); g.font = font(size); g.textAlign = 'left'; x += quarter * size; } g.fillText(b, x, y); x += g.measureText(b).width; }); return x; };
const fit = (g, text, size, room, weight = 800) => { do { g.font = `${weight} ${size}px ${FACE}`; size -= 1; } while (wide(g, text, size) > room); return size + 1; };
export function write(g, W, H, t) {
  const k = W / 1080; g.setTransform(k, 0, 0, k, 0, 0); g.textBaseline = 'alphabetic';
  for (const [text, from, to, dark, pop = 1] of LINES) { if (t < from - 0.04 || t > to) continue; const s = pop ? spring(t - from + 0.08, 15, 0.55) : 1, a = Math.min(clamp((t - from + 0.06) / 0.1), clamp((to - t) / 0.09)); const rows = text.split('|'), longest = Math.max(...rows.map((r) => fit(g, r.replaceAll('*', ''), 96, 940) * 1000).map((x) => -x)) / -1000; const size = longest; g.save(); g.globalAlpha = a; g.translate(540, 372); g.scale(0.85 + 0.15 * s, 0.85 + 0.15 * s); g.font = `800 ${size}px ${FACE}`; g.textAlign = 'left';
    rows.forEach((r, i) => { const y = (i - (rows.length - 1) / 2) * size * 1.08 + size * 0.33; let x = -wide(g, r.replaceAll('*', ''), size) / 2; r.split('*').forEach((bit, j) => { g.fillStyle = j % 2 ? (dark ? SUN : PINK) : dark ? CREAM : INK; if (dark) { g.shadowColor = 'rgba(10,14,34,.55)'; g.shadowBlur = 22 * k; } else { g.shadowColor = 'rgba(255,248,232,.9)'; g.shadowBlur = 18 * k; } x = say(g, bit, x, y, size, (z) => `800 ${z}px ${FACE}`); }); }); g.restore(); }
  const e = t - T.mail.start; if (e > -0.05) { const row = (at, y, draw) => { const s = spring(e - at, 12, 0.6); if (s <= 0.003) return; g.save(); g.globalAlpha = clamp((e - at) / 0.12); g.translate(540, y); g.scale(0.8 + 0.2 * s, 0.8 + 0.2 * s); g.textAlign = 'center'; draw(); g.restore(); };
    row(0, 312, () => { g.font = `800 50px ${FACE}`; const t1 = 'Bodh private preview', ww = g.measureText(t1).width + 76; g.fillStyle = PINK; g.beginPath(); g.roundRect(-ww / 2, -42, ww, 84, 42); g.fill(); g.fillStyle = CREAM; g.fillText(t1, 0, 17); });
    row(0.15, 428, () => { g.font = `800 106px ${FACE}`; g.fillStyle = INK; g.fillText('100 free places', 0, 35); });
    row(0.3, 526, () => { g.font = `700 56px ${FACE}`; g.fillStyle = INK; g.fillText('A fractions app for ages 6 to 12', 0, 18); });
    row(0.45, 600, () => { g.font = `700 56px ${FACE}`; g.fillStyle = INK; g.fillText('Starts 7 January', 0, 18); });
    row(0.8, 686, () => { g.font = `700 54px ${FACE}`; g.fillStyle = PINK; g.fillText('Want your child in? Write to us:', 0, 18); });
    row(1.2, 1764, () => { g.font = `600 34px ${FACE}`; g.fillStyle = 'rgba(51,41,47,.72)'; g.fillText('Voice made with AI', 0, 12); });
    row(T.addr.start - T.mail.start - 0.05, 800, () => { const mail = 'foundingteam@kritxlabs.com'; const z = fit(g, mail, 72, 900); g.fillStyle = 'rgba(51,41,47,.18)'; g.beginPath(); g.roundRect(-496, -54, 992, 124, 40); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-496, -62, 992, 124, 40); g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.font = `800 ${z}px ${FACE}`; g.fillStyle = INK; g.fillText(mail, 0, z * 0.33); }); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
