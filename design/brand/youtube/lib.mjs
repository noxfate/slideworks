// Page shell and fonts (the SPA's own @fontsource files). Pages are drawn in .out/, so paths are relative to that folder.
const files = '../../../../src/SlideWorks.Client/node_modules/@fontsource';
const face = (family, pkg, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url('${files}/${pkg}/files/${pkg}-latin-${weight}-normal.woff2')}`;
const FONTS = [...[400, 500, 600, 700].map((w) => face('Inter', 'inter', w)), ...[600, 700, 800].map((w) => face('Plus Jakarta Sans', 'plus-jakarta-sans', w))].join('');
export const page = (w, h, css, body, clear) => `<!doctype html><meta charset="utf-8"><style>${FONTS}*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${w}px;height:${h}px;overflow:hidden;background:${clear ? 'transparent' : '#000'}}body{position:relative;-webkit-font-smoothing:antialiased}
.abs{position:absolute}.nw{white-space:nowrap}${css}</style>${body}`;
