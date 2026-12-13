// Draws the SlideWorks YouTube channel art: the default theme (Cobalt, Plus Jakarta Sans and Inter) and the app store icon.
import { page } from './lib.mjs';
const C = { paper:'#f7f8fa', ink:'#111827', muted:'#5b6474', grid:'#e3e6ec', accent:'#2f5bea', dark:'#1e3a8a', light:'#e4eafd', glow:'#a5b8ff', night:'#0b1020', night2:'#cbd5e1', nm:'#8c97ad', line:'#334155', good:'#15803d', dd:'#c2410c', stamp:'#fcd34d' };
const NIGHT = `radial-gradient(62% 90% at 92% 112%,rgba(47,91,234,.5),transparent 70%),radial-gradient(50% 70% at -5% -10%,rgba(47,91,234,.16),transparent 70%),${C.night}`;
const COBALT = `linear-gradient(135deg,#3d6bf5,${C.accent} 38%,${C.dark})`;
const base = `body{font-family:Inter,sans-serif}.h{font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;letter-spacing:-.045em;line-height:1.04}.j{font-family:'Plus Jakarta Sans',sans-serif}.g{background:linear-gradient(90deg,#a5b8ff,#6f8fff);-webkit-background-clip:text;color:transparent}.ph{position:absolute;border-radius:17.5%/8.9%;box-shadow:0 0 0 3px #3b4b80,0 40px 90px rgba(3,7,24,.55)}`;
const full = (bg) => `<div class="abs" style="inset:0;background:${bg}"></div>`;
// The app store icon: a slide with a second one behind it and a live dot (store/assets/_shared/mark.js, "light").
const GLYPH = '<rect x="312" y="332" width="400" height="312" rx="44" fill="#fff" fill-opacity=".45"/><rect x="262" y="380" width="500" height="312" rx="44" fill="#fff"/><rect x="312" y="440" width="220" height="36" rx="18" fill="#2f5bea"/><rect x="312" y="512" width="380" height="22" rx="11" fill="#cbd5f5"/><rect x="312" y="560" width="300" height="22" rx="11" fill="#cbd5f5"/><circle cx="700" cy="636" r="24" fill="#fcd34d"/>';
const icon = (px, r = 0) => `<svg width="${px}" height="${px}" viewBox="0 0 1024 1024" style="display:block;flex:none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#3d6bf5"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs><rect width="1024" height="1024" rx="${r}" fill="url(#g)"/><g transform="translate(512 512) scale(1.35) translate(-512 -512)">${GLYPH}</g></svg>`;
const lock = (dark, px) => `<div class="j nw" style="display:flex;align-items:center;gap:${px * .3}px;font-weight:700;font-size:${px * .74}px;letter-spacing:-.03em;color:${dark ? '#fff' : C.ink}">${icon(px, 230)}SlideWorks</div>`;
const phone = (n, x, y, w, rot = 0) => `<img class="ph" src="../img/phone-${n}.png" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${rot}deg)">`;

// ── Banners ─────────────────────────────────────────────────────────────────────────
// A: the whole banner is a live poll slide. The long bar runs off the edge on every device.
const bannerA = () => { const bar = (y, label, n, w, win) => `<div class="abs j nw" style="left:568px;top:${y}px;height:84px;line-height:84px;font-size:50px;font-weight:700;letter-spacing:-.03em;color:${win ? '#fff' : C.night2}">${label}</div><div class="abs" style="left:1010px;top:${y}px;height:84px;width:${w}px;border-radius:16px;background:${win ? 'linear-gradient(90deg,#2f5bea,#5b7cff)' : '#3a4668'}"></div><div class="abs j nw" style="left:${win ? 1042 : 1010 + w + 28}px;top:${y}px;height:84px;line-height:84px;font-size:54px;font-weight:800;color:#fff">${n}</div>`;
  return page(2560, 1440, base, `${full(NIGHT)}<div class="abs" style="left:0;right:0;top:0;height:16px;background:${C.accent}"></div>
  <div class="abs" style="left:568px;right:568px;top:120px;display:grid;grid-template-columns:repeat(4,1fr);gap:24px">${[1,0,0,0].map((a) => `<i style="height:8px;border-radius:4px;background:${a ? C.glow : '#26314f'}"></i>`).join('')}</div>
  <div class="abs nw" style="left:568px;top:430px;font-size:34px;font-weight:700;letter-spacing:.14em;color:${C.glow}">LIVE POLL</div>
  <div class="abs h nw" style="left:562px;top:532px;font-size:130px;color:#fff">Any questions?</div>
  ${bar(708, 'Hands up', 3, 104)}${bar(806, 'On their phones', 41, 1700, true)}
  <div class="abs nw" style="left:568px;top:1010px;font-size:46px;color:${C.night2};letter-spacing:-.01em">Present from a link. Bring the whole room in.</div>
  <div class="abs" style="left:568px;bottom:110px">${lock(true, 64)}</div><div class="abs nw" style="right:568px;bottom:118px;font-size:38px;color:${C.nm}">slideworks.app</div>`); };
// B: the room's word cloud around the promise.
const bannerB = () => { const W = [['curious',90,560,92,C.accent],['awake',130,700,112,C.dark],['finally',60,838,74,C.dd],['loud',330,848,60,C.good],['useful',2190,552,96,C.good],['involved',2068,690,112,C.accent],['fun',2390,836,84,C.dd],['quick',2120,842,74,C.ink],
  ['honest',560,330,110,C.ink],['surprised',1010,250,130,C.accent],['clear',1700,330,96,C.dd],['short',2060,220,84,C.muted],['nervous',150,360,86,C.muted],['again',380,180,100,C.good],['bold',1480,130,78,C.dark],['warm',800,110,72,C.dd],['busy',2300,390,74,C.dark],['calm',120,90,74,C.accent],['heard',1960,70,90,C.accent],
  ['focused',620,1010,118,C.good],['hungry',1130,1080,90,C.dd],['energy',1560,1000,124,C.dark],['bright',2080,1040,98,C.accent],['relaxed',170,1040,96,C.ink],['proud',420,1200,92,C.accent],['brave',880,1230,84,C.muted],['lively',1370,1240,96,C.good],['smart',1860,1220,90,C.dd],['seen',2270,1210,84,C.ink]];
  return page(2560, 1440, base, `${full(C.paper)}<div class="abs" style="left:0;right:0;top:0;height:16px;background:${C.accent}"></div>
  ${W.map(([t, x, y, s, c]) => `<div class="abs h nw" style="left:${x}px;top:${y}px;font-size:${s}px;color:${c}">${t}</div>`).join('')}
  <div class="abs h nw" style="left:0;right:0;top:562px;text-align:center;font-size:146px;color:${C.ink}">Present from a link.<br><span style="color:${C.accent}">Bring the room in.</span></div>`); };
// C: guests' phones on cobalt.
const bannerC = () => page(2560, 1440, base, `${full(COBALT)}
  ${phone('poll', 1340, 336, 420, -5)}${phone('qa', 1790, 318, 420, 4)}${phone('hero', 2230, 150, 420, -5)}
  <div class="abs h nw" style="left:568px;top:558px;font-size:104px;color:#fff">The room<br>answers from<br>its phones.</div>`);

// ── Thumbnails ──────────────────────────────────────────────────────────────────────
const fit = (lines, max, width) => Math.min(max, width / Math.max(...lines.map((l) => l.length * .52)));
const head = (lines, hl, dark) => lines.map((l, i) => i === hl ? `<span ${dark ? 'class="g"' : `style="color:${C.accent}"`}>${l}</span>` : l).join('<br>');
const thumbDemo = ({ lines, hl, phone: p }) => page(1280, 720, base, `${full(NIGHT)}
  <div class="abs" style="left:64px;top:54px">${lock(true, 56)}</div>
  <div class="abs h nw" style="left:58px;top:168px;font-size:${fit(lines, 140, 680)}px;color:#fff">${head(lines, hl, true)}</div>${phone(p, 806, 26, 334, 5)}`);
const thumbHow = ({ lines, bars }) => page(1280, 720, base, `${full(COBALT)}
  <div class="abs j nw" style="left:64px;top:54px;display:flex;align-items:center;gap:18px;color:#fff;font-size:40px;font-weight:700;letter-spacing:-.03em"><svg width="74" height="54" viewBox="256 326 512 372">${GLYPH}</svg>How-to</div>
  <div class="abs h nw" style="left:58px;top:138px;font-size:${fit(lines, 150, 1150)}px;color:#fff">${lines.join('<br>')}</div>
  <div class="abs" style="left:64px;top:500px;width:960px;height:300px;border-radius:26px;background:#fff;padding:34px 40px;display:grid;gap:20px;align-content:start">${bars.map(([l, n], i) => `<div style="display:grid;grid-template-columns:210px 1fr;align-items:center;height:72px"><b class="j nw" style="font-size:42px;letter-spacing:-.03em;color:${C.ink}">${l}</b><i style="display:block;height:72px;border-radius:12px;background:${C.light};overflow:hidden"><u style="display:block;height:100%;width:${n}%;border-radius:12px;background:${i ? '#8fa8f7' : C.accent}"></u></i></div>`).join('')}</div>`);
const thumbNew = ({ title, month, items }) => page(1280, 720, base, `${full(C.paper)}<div class="abs" style="left:0;right:0;top:0;height:12px;background:${C.accent}"></div>
  <div class="abs" style="left:64px;top:58px">${lock(false, 56)}</div>
  <div class="abs h nw" style="left:58px;top:180px;font-size:146px;color:${C.ink}">${title.join('<br>')}</div>
  <div class="abs j nw" style="left:66px;top:512px;font-size:48px;font-weight:700;color:${C.accent};letter-spacing:-.03em">${month}</div>
  ${items.map((t, i) => `<div class="abs j" style="left:${690 + i * 22}px;top:${112 + i * 158}px;width:640px;height:136px;border-radius:20px;background:${i ? '#fff' : C.accent};border:2px solid ${i ? C.grid : C.accent};box-shadow:0 14px 34px rgba(17,24,39,.1);display:flex;align-items:center;padding:0 38px;font-size:45px;font-weight:700;letter-spacing:-.035em;color:${i ? C.ink : '#fff'}">${t}</div>`).join('')}`);
const short = ({ lines, hl, phone: p }) => page(1080, 1920, base, `${full(NIGHT)}
  <div class="abs" style="left:72px;top:150px">${lock(true, 74)}</div>
  <div class="abs h nw" style="left:66px;top:300px;font-size:${fit(lines, 170, 930)}px;color:#fff">${head(lines, hl, true)}</div>${phone(p, 210, 930, 660, -4)}`);
const end = () => page(1920, 1080, base, `${full(NIGHT)}<div class="abs" style="left:0;right:0;top:0;height:12px;background:${C.accent}"></div>
  <div class="abs" style="left:120px;top:100px">${lock(true, 70)}</div>
  <div class="abs h nw" style="left:112px;top:250px;font-size:138px;color:#fff">Watch next</div>
  <div class="abs" style="left:120px;top:490px;width:290px;height:290px;border-radius:50%;background:rgba(165,184,255,.12);border:4px solid #3d4c7d"></div>
  <div class="abs j" style="left:456px;top:570px;font-size:46px;line-height:1.35;color:${C.night2};font-weight:600;letter-spacing:-.02em">Subscribe<br><b style="color:#fff">slideworks.app</b></div>
  ${[96, 558].map((y) => `<div class="abs" style="left:1060px;top:${y}px;width:752px;height:423px;border-radius:20px;background:rgba(165,184,255,.1);border:4px solid #3d4c7d"></div>`).join('')}`);

export default (t) => [
  { name: 'profile', w: 800, h: 800, html: page(800, 800, '', icon(800)) },
  { name: 'watermark', w: 300, h: 300, clear: true, html: page(300, 300, '', icon(300, 230), true) },
  { alt: true, name: 'banner-a-poll', w: 2560, h: 1440, html: bannerA() }, { alt: true, name: 'banner-b-word-cloud', w: 2560, h: 1440, html: bannerB() }, { name: 'banner', w: 2560, h: 1440, html: bannerC() },
  ...t.map((x) => ({ name: x.file, w: x.type === 'short' ? 1080 : 1280, h: x.type === 'short' ? 1920 : 720, scale: x.type === 'short' ? 2 : 3, html: { demo: thumbDemo, howto: thumbHow, new: thumbNew, short }[x.type](x) })),
  { name: 'end-screen', w: 1920, h: 1080, html: end() },
];
