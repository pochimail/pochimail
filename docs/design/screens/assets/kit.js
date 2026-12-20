const UI = { dark: false, narrow: false, rm: false, os: "mac", scenes: true };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const OS = {
  mac: { key: "⌘R", files: "Finder", label: "macOS" },
  win: { key: "Ctrl R", files: "Explorer", label: "Windows" },
  linux: { key: "Ctrl R", files: "Files", label: "Linux" },
};
const KEY_ = () => OS[UI.os].key;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let uidSeq = 0;
const uid = () => `u${++uidSeq}`;

const I = (d, s = 18, w = 1.8, facet = "") => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${facet ? `<path d="${facet}" fill="currentColor" fill-opacity=".16" stroke="none"/>` : ""}${d}</svg>`;
const ICON = {
  overview: I(`<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`, 18, 1.8, "M14 14h7v7h-7z"),
  alert: I(`<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>`, 18, 1.8, "M12 5a6 6 0 0 1 6 6v5l1.5 2H12z"),
  news: I(`<path d="M4 4h12v16H6a2 2 0 0 1-2-2z"/><path d="M16 8h4v10a2 2 0 0 1-2 2"/><path d="M8 8h4M8 12h4M8 16h4"/>`, 18, 1.8, "M16 8h4v10a2 2 0 0 1-2 2h-2z"),
  promo: I(`<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>`, 18, 1.8, "M21 14l-8 8-4-4 8-8z"),
  doc: I(`<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>`, 18, 1.8, "M14 3v4h4z"),
  clip: I(`<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>`),
  activity: I(`<circle cx="12" cy="12" r="8.5"/><path d="M7 12c1.5-2 3.5-2 5 0s3.5 2 5 0"/><path d="M7 15c1.5-2 3.5-2 5 0s3.5 2 5 0"/>`, 18, 1.8, "M12 3.5a8.5 8.5 0 0 1 0 17z"),
  settings: I(`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>`),
  refresh: I(`<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>`, 16, 2),
  play: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>`,
  pause: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`,
  chev: I(`<path d="M9 6l6 6-6 6"/>`, 16, 2),
  back: I(`<path d="M15 6l-6 6 6 6"/>`, 16, 2),
  down: I(`<path d="M6 9l6 6 6-6"/>`, 16, 2),
  folder: I(`<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`, 18, 1.8, "M3 7a2 2 0 0 1 2-2h4l2 2z"),
  person: I(`<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>`),
  people: I(`<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>`),
  clock: I(`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`),
  archive: I(`<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>`, 18, 1.8, "M3 4h18v5H3z"),
  trash: I(`<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>`, 18, 1.8, "M12 7h6l-1 13h-5z"),
  unsub: I(`<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/><path d="M3 21L21 3"/>`, 18, 1.8, "M4 7l8 6 8-6V6H4z"),
  undo: I(`<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>`),
  lock: I(`<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`, 14, 2),
  warn: I(`<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>`, 16, 2),
  check: I(`<path d="M5 12l5 5 9-10"/>`, 16, 2.2),
  search: I(`<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>`, 16, 2),
  ext: I(`<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>`, 14, 2),
  plus: I(`<path d="M12 5v14M5 12h14"/>`, 16, 2),
  x: I(`<path d="M6 6l12 12M18 6L6 18"/>`, 16, 2),
  image: I(`<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>`),
  sheet: I(`<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>`),
  zip: I(`<path d="M6 3h8l4 4v14H6z"/><path d="M10 6h2M10 9h2M10 12h2M10 15h2v3h-2z"/>`),
  cal: I(`<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>`, 18, 1.8, "M3 5h18v5H3z"),
  shield: I(`<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>`, 18, 1.8, "M12 3l8 3v6c0 5-3.5 8-8 9z"),
  device: I(`<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>`),
  key: I(`<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>`),
  sun: I(`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>`),
  wifi: I(`<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r=".8"/>`),
  rule: I(`<path d="M4 6h10M4 12h16M4 18h7"/><circle cx="17" cy="6" r="2"/><circle cx="14" cy="18" r="2"/>`),
  globe: I(`<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>`),
  stamp: I(`<path d="M5 4h14v16H5z" stroke-dasharray="2 2.2"/><path d="M8 13l3-3 2 2 3-3"/>`, 12, 2),
  download: I(`<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>`, 18, 2),
  apple: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8zM14.1 5.7c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z"/></svg>`,
  windows: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z"/></svg>`,
  linux: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c-2.5 0-3.5 2-3.5 4.5 0 2-1.5 3.5-2.5 5.5S5 18 7 19.5s3 1.5 5 1.5 3.5 0 5-1.5 1-4.5 0-6.5-2.5-3.5-2.5-5.5S14.5 3 12 3z"/><circle cx="10.5" cy="8" r=".6" fill="currentColor"/><circle cx="13.5" cy="8" r=".6" fill="currentColor"/><path d="M10.5 10.5l1.5 1 1.5-1"/></svg>`,
};
ICON.code = I(`<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>`);

const POSES = {
  idle:      { eyes: [0, 0] },
  reading:   { eyes: [0, 4], show: ["glasses"], loop: "sway" },
  happy:     { eyes: [0, 0], face: "happy", flap: 0.82, hands: ["translate(-6px,-40px) rotate(-30deg)", "translate(6px,-40px) rotate(30deg)"] },
  sleepy:    { eyes: [0, 1], lid: 0.62, tilt: "rotate(-4deg) translateY(2px)", flap: 1.05, loop: "slow" },
  lean:      { eyes: [7, 2], tilt: "rotate(8deg)", hands: ["", "translate(14px,-12px) rotate(-24deg)"] },
  signedout: { eyes: [6, 4], show: ["nostamp", "key"], hide: ["stamp"], hands: ["", "translate(-4px,4px)"] },
  offline:   { eyes: [5, -5], lid: 0.3, show: ["cloud"] },
  docs:      { eyes: [-2, -5], flap: 0, open: 1, letter: 0, hands: ["translate(6px,-30px) rotate(-20deg)", "translate(-6px,-30px) rotate(20deg)"] },
};
const POSE_ALIAS = { default: "idle", saving: "docs", night: "idle", thinking: "reading" };
const FELT_HEX = {
  light: { lit: "#FAF5EC", base: "#EFE7DA", shade: "#D8CCB9", seam: "#B9A88F", eye: "#1E2023", rim: "#B9A88F", ink: "#2A2C30", stamp: "#5A817B", stampPaper: "#FBFAF6", paper: "#F6F3EC", paperShade: "#DCD6CA", metal: "#9EA3A9", shadow: "rgba(40,34,24,.18)" },
  dark: { lit: "#44474D", base: "#34363B", shade: "#25272B", seam: "#17181A", eye: "#F1EDE6", rim: "#6A7078", ink: "#E4E0D8", stamp: "#8DBDB6", stampPaper: "#E9E4DA", paper: "#3A3C40", paperShade: "#2A2C2F", metal: "#5E636A", shadow: "rgba(0,0,0,.45)" },
};
const FELT_VAR = { lit: "var(--felt-lit)", base: "var(--felt)", shade: "var(--felt-shade)", seam: "var(--felt-seam)", eye: "var(--felt-eye)", rim: "var(--felt-rim)", ink: "var(--obj-ink)", stamp: "var(--stamp)", stampPaper: "var(--stamp-paper)", paper: "var(--paper)", paperShade: "var(--paper-shade)", metal: "var(--metal)", shadow: "var(--shadow-ink)" };
const BODY = "M74,60 H166 C196,60 212,74 212,104 C215,120 215,136 212,152 C212,182 196,196 166,196 H74 C44,196 28,182 28,152 C25,136 25,120 28,104 C28,74 44,60 74,60 Z";
const STITCH = "M78,72 H162 C186,72 200,84 200,106 V150 C200,172 186,184 162,184 H78 C54,184 40,172 40,150 V106 C40,84 54,72 78,72 Z";
const FLAP = "M36,70 C36,64 42,61 50,61 H190 C198,61 204,64 204,70 C190,98 152,124 120,126 C88,124 50,98 36,70 Z";
const FLAP_V = "M38,72 C52,99 89,124 120,126 C151,124 188,99 202,72";
const EYES = [[94, 144], [146, 144]];
function perforation(id, w, h, r = 2.2, step = 6) {
  let c = "";
  for (let x = -w / 2 + step / 2; x < w / 2; x += step) c += `<circle cx="${x.toFixed(1)}" cy="${-h / 2}" r="${r}"/><circle cx="${x.toFixed(1)}" cy="${h / 2}" r="${r}"/>`;
  for (let y = -h / 2 + step / 2; y < h / 2; y += step) c += `<circle cx="${-w / 2}" cy="${y.toFixed(1)}" r="${r}"/><circle cx="${w / 2}" cy="${y.toFixed(1)}" r="${r}"/>`;
  return `<mask id="${id}"><rect x="${-w / 2 - 4}" y="${-h / 2 - 4}" width="${w + 8}" height="${h + 8}" fill="#fff"/><g fill="#000">${c}</g></mask>`;
}
function pochiSVG(o = {}) {
  const id = uid();
  const pose = POSES[POSE_ALIAS[o.pose] ?? o.pose] ?? POSES.idle;
  const still = !!o.still;
  const c = still ? FELT_HEX[o.dark ? "dark" : "light"] : FELT_VAR;
  const lod = o.lod ?? "std";
  const on = (layer) => !still || (pose.show ?? []).includes(layer);
  const off = (layer) => still && (pose.hide ?? []).includes(layer);
  const st = (prop) => (still && prop ? ` style="transform:${prop};transform-box:view-box"` : "");
  const flapC = still ? (pose.flap ?? 1) : 1;
  const hands = pose.hands ?? ["", ""];
  const hand = (side, cx) => `<g class="p-hand ${side}"${st(still ? hands[side === "l" ? 0 : 1] : "")}><ellipse cx="${cx}" cy="166" rx="14" ry="11" fill="${c.base}"/><path d="M${cx - 13},168 a14 11 0 0 0 26 0 a14 8 0 0 1 -26 0z" fill="${c.shade}"/><ellipse cx="${cx}" cy="166" rx="14" ry="11" fill="none" stroke="${c.rim}" stroke-width="2"/></g>`;
  const eye = ([x, y], i) => `<g><ellipse cx="${x}" cy="${y}" rx="8.5" ry="12" fill="${c.eye}"/><circle cx="${x - 2.6}" cy="${y - 5}" r="3" fill="#fff" opacity=".92"/><circle cx="${x + 2.6}" cy="${y + 5.2}" r="1.4" fill="#fff" opacity=".5"/>
    <g clip-path="url(#e${i}${id})"><rect class="p-lid" x="${x - 12}" y="${y - 14}" width="24" height="28" fill="${c.base}"${still && pose.lid ? ` transform="translate(0 ${(y - 14) * (1 - pose.lid)}) scale(1 ${pose.lid})"` : still ? ` transform="scale(1 0)"` : ""}/></g></g>`;
  const happy = ([x, y]) => `<path d="M${x - 9},${y + 3} Q${x},${y - 10} ${x + 9},${y + 3}" fill="none" stroke="${c.eye}" stroke-width="5" stroke-linecap="round"/>`;
  const showHappy = still ? pose.face === "happy" : true;
  const showOpen = still ? pose.face !== "happy" : true;
  const [ex, ey] = still ? pose.eyes : [0, 0];
  const mini = lod === "mini";
  const rimW = mini && still && !o.dark ? 5 : 2.5;
  return `<svg viewBox="-14 -40 268 256" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
    <clipPath id="b${id}"><path d="${BODY}"/></clipPath>
    ${EYES.map(([x, y], i) => `<clipPath id="e${i}${id}"><ellipse cx="${x}" cy="${y}" rx="10" ry="13.5"/></clipPath>`).join("")}
    <filter id="f${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="s${id}" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="3.5"/></filter>
    ${perforation(`m${id}`, 30, 36)}
  </defs>
  <ellipse class="p-shadow" cx="120" cy="204" rx="80" ry="7" fill="${c.shadow}" filter="url(#s${id})"/>
  <g class="p-all"${st(still ? pose.tilt : "")} style="transform-origin:120px 204px"><g class="p-breath">
    ${mini ? "" : hand("l", 36) + hand("r", 204)}
    ${!still || pose.open ? `<g class="p-flap-o"><path d="M38,66 C58,36 98,16 120,14 C142,16 182,36 202,66 Z" fill="${c.shade}"/><path d="M54,64 C72,42 102,28 120,27 C138,28 168,42 186,64" fill="none" stroke="${c.seam}" stroke-width="2" opacity=".4"/></g>` : ""}
    ${!still || pose.letter === 0 ? `<g class="p-letter"><rect x="70" y="18" width="100" height="84" rx="4" fill="${c.paper}" stroke="${c.paperShade}" stroke-width="1.5"/><path d="M84,36 H150 M84,48 H156 M84,60 H138" stroke="${c.paperShade}" stroke-width="4" stroke-linecap="round"/><path d="M146,8 v22 a6 6 0 0 0 12 0 v-18 a3.5 3.5 0 0 0 -7 0 v16" fill="none" stroke="${c.metal}" stroke-width="3" stroke-linecap="round"/></g>` : ""}
    <path d="${BODY}" fill="${c.shade}"/>
    <g clip-path="url(#b${id})"><path d="${BODY}" fill="${c.base}" transform="translate(-7 -9)"/>${mini ? "" : `<ellipse cx="88" cy="98" rx="58" ry="30" fill="${c.lit}" opacity=".85" filter="url(#f${id})"/>`}</g>
    <path d="${BODY}" fill="none" stroke="${c.rim}" stroke-width="${rimW}"/>
    ${lod === "mini" ? "" : `<path d="${STITCH}" fill="none" stroke="${c.seam}" stroke-width="1.6" stroke-dasharray="5 6" stroke-linecap="round" opacity=".45"/>`}
    ${flapC ? `<g class="p-flap-c" style="transform-origin:120px 63px${still && flapC !== 1 ? `;transform:scaleY(${flapC})` : ""}"><path d="${FLAP}" fill="${c.shade}" opacity=".55" transform="translate(0 5)"/><path d="${FLAP}" fill="${c.base}"/><path d="M44,64 H196" stroke="${c.lit}" stroke-width="3" stroke-linecap="round" opacity=".9"/><path d="${FLAP_V}" fill="none" stroke="${c.seam}" stroke-width="2.6" stroke-linecap="round" opacity=".55"/></g>` : ""}
    ${off("stamp") ? "" : `<g class="p-stamp" transform="translate(174 84) rotate(8)"><rect x="-15" y="-18" width="30" height="36" fill="${c.stampPaper}" mask="url(#m${id})"/><rect x="-10.5" y="-13.5" width="21" height="27" rx="1.5" fill="${c.stamp}"/>${mini ? "" : `<path d="M-6,-6 L0,-1 L6,-6 M-6,-6 H6 V6 H-6 Z" fill="none" stroke="${c.stampPaper}" stroke-width="1.6" stroke-linejoin="round" opacity=".9"/>`}</g>`}
    ${on("nostamp") ? `<g class="p-nostamp" transform="translate(174 84) rotate(8)"><rect x="-14" y="-17" width="28" height="34" rx="2" fill="none" stroke="${c.seam}" stroke-width="2" stroke-dasharray="4 3.5"/></g>` : ""}
    <g class="p-eyes"${still ? ` transform="translate(${ex} ${ey})"` : ""}>
      ${showOpen ? `<g class="p-open">${EYES.map(eye).join("")}</g>` : ""}
      ${showHappy ? `<g class="p-happy">${EYES.map(happy).join("")}</g>` : ""}
    </g>
    ${on("glasses") ? `<g class="p-glasses"${still ? ` transform="translate(${ex} ${ey})"` : ""}><circle cx="94" cy="144" r="19" fill="${c.lit}" fill-opacity=".18" stroke="${c.ink}" stroke-width="4.5"/><circle cx="146" cy="144" r="19" fill="${c.lit}" fill-opacity=".18" stroke="${c.ink}" stroke-width="4.5"/><path d="M113,141 Q120,135 127,141 M75,140 L46,132 M165,140 L194,132" fill="none" stroke="${c.ink}" stroke-width="4.5" stroke-linecap="round"/><path d="M84,133 a12 12 0 0 1 9 -4 M136,133 a12 12 0 0 1 9 -4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/></g>` : ""}
    ${on("key") ? `<g class="p-key" transform="translate(206 160) rotate(-28)"><circle cx="0" cy="0" r="9" fill="none" stroke="${c.metal}" stroke-width="5"/><path d="M9,0 H36 M28,0 v8 M34,0 v6" stroke="${c.metal}" stroke-width="5" stroke-linecap="round"/><ellipse cx="2" cy="10" rx="13" ry="10" fill="${c.base}" stroke="${c.rim}" stroke-width="2"/></g>` : ""}
    ${on("cloud") ? `<g class="p-cloud"><path d="M182,-6 a14 14 0 0 1 26 -6 a12 12 0 0 1 20 10 a10 10 0 0 1 -2 20 h-42 a12 12 0 0 1 -2 -24z" fill="${c.paper}" stroke="${c.paperShade}" stroke-width="2"/><path d="M186,18 h40" stroke="${c.paperShade}" stroke-width="3" stroke-linecap="round"/><path d="M196,26 L186,40 M182,46 L172,58" stroke="${c.seam}" stroke-width="2.5" stroke-dasharray="4 5" stroke-linecap="round"/></g>` : ""}
  </g></g></svg>`;
}
const P = (pose = "idle", lod = "mini") => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pochiSVG({ pose, still: true, dark: UI.dark, lod }))}`;
function pochi(size, poses = ["idle"], state = "", id = "") {
  let first = POSE_ALIAS[poses[0]] ?? poses[0];
  if (state === "sleepy") first = "sleepy";
  if (state === "thinking" && first === "idle") first = "reading";
  const lod = size < 40 ? "mini" : size > 120 ? "hero" : "std";
  return `<span class="pochi ${state === "celebrate" ? "hop" : ""}" data-pochi="${id || uid()}" data-init="${first}" style="width:${size}px">${pochiSVG({ lod })}</span>`;
}
const pochiApi = (el) => ({
  pose(name) {
    const p = POSES[POSE_ALIAS[name] ?? name] ?? POSES.idle;
    el.dataset.pose = POSE_ALIAS[name] ?? name;
    const q = (s) => el.querySelectorAll(s);
    const show = (cls, v) => q(cls).forEach((n) => (n.style.opacity = v ? 1 : 0));
    ["glasses", "key", "cloud", "nostamp"].forEach((l) => show(`.p-${l}`, (p.show ?? []).includes(l)));
    show(".p-stamp", !(p.hide ?? []).includes("stamp"));
    show(".p-open", p.face !== "happy");
    show(".p-happy", p.face === "happy");
    q(".p-eyes").forEach((n) => (n.style.transform = `translate(${p.eyes[0]}px,${p.eyes[1]}px)`));
    q(".p-glasses").forEach((n) => (n.style.transform = `translate(${p.eyes[0]}px,${p.eyes[1]}px)`));
    q(".p-all").forEach((n) => (n.style.transform = p.tilt ?? ""));
    q(".p-flap-c").forEach((n) => (n.style.transform = `scaleY(${p.flap ?? 1})`));
    q(".p-flap-o").forEach((n) => (n.style.transform = `scaleY(${p.open ?? 0})`));
    q(".p-letter").forEach((n) => (n.style.transform = `translateY(${p.letter ?? 62}px)`));
    const h = p.hands ?? ["", ""];
    q(".p-hand.l").forEach((n) => (n.style.transform = h[0])); q(".p-hand.r").forEach((n) => (n.style.transform = h[1]));
    q(".p-lid").forEach((n) => { n.style.animation = p.lid ? "none" : ""; n.style.transform = p.lid ? `scaleY(${p.lid})` : ""; });
    el.dataset.loop = p.loop ?? "";
  },
  look(deg) { el.querySelector(".p-all").style.transform = `rotate(${deg}deg)`; },
  rest() { el.querySelector(".p-all").style.transform = ""; },
  state(s) { el.classList.remove("hop", "found"); if (s === "celebrate" || s === "found") { void el.offsetWidth; el.classList.add(s === "found" ? "found" : "hop"); } },
});
const initPochis = (root = document) => root.querySelectorAll(".pochi[data-init]").forEach((el) => { pochiApi(el).pose(el.dataset.init); el.removeAttribute("data-init"); });

const lit = (b) => `color-mix(in oklab, ${b} 76%, var(--paper-lit))`;
const shd = (b) => `color-mix(in oklab, ${b} 80%, #000)`;
const shadow = (x, y, w, h = 7) => `<ellipse class="o-shadow" cx="${x}" cy="${y}" rx="${w}" ry="${h}" filter="url(#sh)"/>`;
const box = (x, y, w, h, d, base) => `<path d="M${x},${y} l${d * 0.7},${-d * 0.5} h${w} l${-d * 0.7},${d * 0.5}z" fill="${lit(base)}"/><path d="M${x + w},${y} l${d * 0.7},${-d * 0.5} v${h} l${-d * 0.7},${d * 0.5}z" fill="${shd(base)}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${base}"/>`;
const OBJ = {
  envelope: (x, y, w = 60, h = 40, o = {}) => `<g transform="translate(${x} ${y}) rotate(${o.r ?? 0})">${box(0, 0, w, h, 3, "var(--paper)")}<path d="M1,1 L${w / 2},${h * 0.58} L${w - 1},1" fill="none" stroke="var(--paper-shade)" stroke-width="1.6"/>${o.stamp === false ? "" : `<rect x="${w - 13}" y="5" width="8" height="10" rx="1" fill="var(--stamp)"/>`}</g>`,
  letter: (x, y, w = 44, h = 56, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})">${box(0, 0, w, h, 2, "var(--paper)")}<path d="M7,12 h${w - 16} M7,20 h${w - 12} M7,28 h${w - 20}" stroke="var(--paper-shade)" stroke-width="2.5" stroke-linecap="round"/></g>`,
  bundle: (x, y, n = 4, w = 64) => `<g>${shadow(x + w / 2 + 4, y + 2, w / 2 + 8)}${[...Array(n)].map((_, i) => `<g transform="translate(${x + (i % 2 ? 3 : 0)} ${y - 9 - i * 9})">${box(0, 0, w, 8, 6, i % 3 === 1 ? "var(--kraft)" : "var(--paper)")}</g>`).join("")}<path d="M${x + w * 0.42},${y - 1} v${-n * 9 - 3} l4.2,-3 M${x},${y - n * 4.5} h${w}" stroke="var(--string)" stroke-width="2" fill="none"/></g>`,
  pigeonholes: (x, y, cols = 4, rows = 3, cell = 30) => {
    const w = cols * cell, h = rows * cell;
    let cells = "";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = x + 4 + c * cell, cy = y - h + 4 + r * cell, k = (r * 7 + c * 3) % 5;
      cells += `<rect x="${cx}" y="${cy}" width="${cell - 6}" height="${cell - 6}" fill="${shd("var(--kraft)")}"/><rect x="${cx}" y="${cy}" width="${cell - 6}" height="4" fill="${shd(shd("var(--kraft)"))}" opacity=".6"/>`;
      if (k < 3) cells += `<rect x="${cx + 3}" y="${cy + 8 - k * 2}" width="${cell - 12}" height="${cell - 12 + k * 2}" fill="${k === 1 ? "var(--kraft)" : "var(--paper)"}"/>${k === 0 ? `<rect x="${cx + cell - 15}" y="${cy + 9}" width="4" height="5" fill="var(--stamp)"/>` : ""}`;
    }
    return `<g>${shadow(x + w / 2 + 8, y + 2, w / 2 + 14)}${box(x, y - h, w, h, 12, "var(--kraft)")}${cells}</g>`;
  },
  sack: (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${shadow(30, 0, 40)}<path d="M2,0 C-6,-30 6,-58 22,-66 L38,-66 C54,-58 66,-30 58,0 Z" fill="var(--kraft)"/><path d="M40,-66 C54,-58 66,-30 58,0 L44,0 C52,-26 48,-52 36,-64Z" fill="var(--kraft-shade)"/><path d="M10,-40 C14,-52 18,-58 24,-62" stroke="${lit("var(--kraft)")}" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M20,-66 l-6,-14 l12,6 l4,-10 l4,10 l12,-6 l-6,14z" fill="var(--kraft)"/><path d="M18,-66 h24" stroke="var(--string)" stroke-width="3.5" stroke-linecap="round"/><g transform="translate(16 -26) rotate(-8)"><rect width="22" height="14" rx="1" fill="var(--paper)"/><rect x="15" y="2" width="5" height="6" fill="var(--stamp)"/></g></g>`,
  mailbox: (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${shadow(30, 0, 34)}<rect x="24" y="-70" width="12" height="70" fill="var(--metal)"/><rect x="31" y="-70" width="5" height="70" fill="var(--metal-shade)"/><path d="M0,-70 v-34 a28 26 0 0 1 56 0 v34z" fill="var(--u-accent)"/><path d="M56,-104 a28 26 0 0 0 -8 -18 l10 -6 a28 26 0 0 1 8 18 v40 l-10 0z" fill="${shd("var(--u-accent)")}"/><path d="M8,-108 a20 18 0 0 1 22 -16" stroke="${lit("var(--u-accent)")}" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="12" y="-94" width="32" height="5" rx="2.5" fill="${shd(shd("var(--u-accent)"))}"/><path d="M58,-96 v-30 h16 v10 h-12" fill="var(--paper)" stroke="var(--paper-shade)" stroke-width="1.5"/></g>`,
  folder: (x, y, w = 70, h = 52, base = "var(--kraft)") => `<g>${shadow(x + w / 2 + 4, y + 1, w / 2 + 6)}<path d="M${x},${y - h} h${w * 0.36} l6,-8 h${w * 0.3} l6,8 h${w * 0.34 - 12} v${h} h${-w}z" fill="${shd(base)}"/><rect x="${x + 6}" y="${y - h - 6}" width="${w - 14}" height="${h}" fill="var(--paper)"/><path d="M${x + 14},${y - h + 6} h${w - 34} M${x + 14},${y - h + 14} h${w - 40}" stroke="var(--paper-shade)" stroke-width="2.5" stroke-linecap="round"/>${box(x, y - h * 0.72, w, h * 0.72, 4, base)}</g>`,
  cabinet: (x, y, w = 70, h = 120) => { let d = ""; for (let i = 0; i < 3; i++) { const dy = y - h + 8 + i * (h / 3); d += `<rect x="${x + 7}" y="${dy}" width="${w - 14}" height="${h / 3 - 12}" rx="2" fill="${lit("var(--u-accent)")}" opacity=".55"/><rect x="${x + w / 2 - 10}" y="${dy + 10}" width="20" height="5" rx="2.5" fill="var(--metal-shade)"/><rect x="${x + w / 2 - 8}" y="${dy + 20}" width="16" height="9" fill="var(--paper)"/>`; } return `<g>${shadow(x + w / 2 + 8, y + 2, w / 2 + 12)}${box(x, y - h, w, h, 14, "var(--u-accent)")}${d}</g>`; },
  stampTool: (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${shadow(24, 0, 30)}<ellipse cx="24" cy="-56" rx="13" ry="10" fill="var(--u-accent)"/><path d="M24,-66 a13 10 0 0 1 13 10 a13 10 0 0 1 -6 8z" fill="${shd("var(--u-accent)")}"/><ellipse cx="19" cy="-60" rx="5" ry="3" fill="${lit("var(--u-accent)")}"/><rect x="19" y="-48" width="10" height="24" fill="var(--kraft)"/><rect x="25" y="-48" width="4" height="24" fill="var(--kraft-shade)"/>${box(0, -24, 44, 16, 8, "var(--kraft)")}<rect x="0" y="-8" width="44" height="6" fill="var(--obj-ink)" opacity=".75"/></g>`,
  inkpad: (x, y) => `<g>${shadow(x + 34, y + 1, 38, 5)}${box(x, y - 12, 64, 12, 22, "var(--metal)")}<path d="M${x + 4},${y - 13} l${12},-9 h52 l-12,9z" fill="var(--obj-ink)" opacity=".7"/></g>`,
  ledger: (x, y, w = 120) => `<g>${shadow(x + w / 2, y + 2, w / 2 + 6, 6)}<path d="M${x - 4},${y} L${x + 8},${y - 26} H${x + w / 2} V${y}z" fill="var(--u-accent)"/><path d="M${x},${y - 3} L${x + 12},${y - 30} H${x + w / 2} L${x + w / 2},${y - 3}z" fill="var(--paper-lit)"/><path d="M${x + w / 2},${y - 3} V${y - 30} H${x + w - 12} L${x + w},${y - 3}z" fill="var(--paper)"/><path d="M${x + w / 2},${y} V${y - 3} M${x + w + 4},${y} L${x + w - 8},${y - 26}" stroke="${shd("var(--u-accent)")}" stroke-width="3"/>${[0, 1, 2, 3].map((i) => `<path d="M${x + 16 + i * 2},${y - 24 + i * 6} h${w / 2 - 26} M${x + w / 2 + 6},${y - 24 + i * 6} h${w / 2 - 22 - i * 2}" stroke="var(--paper-shade)" stroke-width="2"/>`).join("")}</g>`,
  postmark: (x, y, r = 22) => `<g transform="translate(${x} ${y})" opacity=".55" fill="none" stroke="var(--obj-ink)" stroke-width="2"><circle r="${r}"/><circle r="${r - 5}" stroke-dasharray="3 3"/><path d="M${r + 4},-6 c8,-5 14,5 22,0 s14,5 22,0 M${r + 4},2 c8,-5 14,5 22,0 s14,5 22,0 M${r + 4},10 c8,-5 14,5 22,0 s14,5 22,0"/></g>`,
  scale: (x, y) => `<g>${shadow(x + 36, y + 1, 40, 6)}${box(x, y - 16, 64, 16, 14, "var(--metal)")}<rect x="${x + 28}" y="${y - 44}" width="8" height="28" fill="var(--metal-shade)"/>${box(x + 4, y - 52, 56, 6, 12, "var(--metal-lit)")}<circle cx="${x + 32}" cy="${y - 8}" r="5" fill="var(--paper)"/>${OBJ.envelope(x + 10, y - 82, 46, 30, { r: -4 })}</g>`,
  lamp: (x, y, s = 1, glow = true) => `<g transform="translate(${x} ${y}) scale(${s})">${glow ? `<path d="M52,-120 L118,0 H-6 Z" fill="var(--u-light)" opacity=".55"/>` : ""}${shadow(10, 0, 22, 5)}<ellipse cx="10" cy="-4" rx="20" ry="6" fill="var(--metal-shade)"/><path d="M10,-6 L36,-74 L58,-112" stroke="var(--metal)" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M38,-128 L76,-98 L64,-86 L32,-112z" fill="var(--u-accent)"/><path d="M64,-86 L76,-98 L80,-94 L68,-82z" fill="${shd("var(--u-accent)")}"/><circle cx="36" cy="-74" r="4" fill="var(--metal-shade)"/></g>`,
  plane: (x, y, s = 1, r = -12) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0,0 L44,-14 L14,6z" fill="var(--paper-lit)"/><path d="M14,6 L44,-14 L20,14z" fill="var(--paper-shade)"/><path d="M14,6 L20,14 L17,7z" fill="${shd("var(--paper)")}"/></g>`,
  door: (x, y, w = 110, h = 170) => `<g><rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="var(--u-far)"/><rect x="${x + 12}" y="${y - h + 14}" width="${w - 24}" height="${h * 0.38}" rx="2" fill="none" stroke="${shd("var(--u-far)")}" stroke-width="2"/><rect x="${x + 12}" y="${y - h * 0.48}" width="${w - 24}" height="${h * 0.4}" rx="2" fill="none" stroke="${shd("var(--u-far)")}" stroke-width="2"/>${box(x + w / 2 - 26, y - h * 0.54, 52, 9, 4, "var(--metal)")}<rect x="${x + w / 2 - 22}" y="${y - h * 0.535}" width="44" height="3" fill="var(--metal-shade)"/><circle cx="${x + w - 16}" cy="${y - h * 0.55}" r="4" fill="var(--metal)"/></g>`,
  mat: (x, y, w = 120) => `<path d="M${x},${y} L${x + 14},${y - 12} H${x + w + 14} L${x + w},${y}z" fill="var(--u-accent)" opacity=".75"/><path d="M${x + 8},${y - 3} L${x + 18},${y - 10} H${x + w + 8} L${x + w - 2},${y - 3}z" fill="none" stroke="${shd("var(--u-accent)")}" stroke-width="1.5" stroke-dasharray="3 3"/>`,
  windowLight: (x, y, w, h, skew = 60) => `<path d="M${x},${y} h${w} l${skew},${h} h${-w}z" fill="var(--u-light)"/><path d="M${x + w / 2},${y} l${skew},${h}" stroke="var(--u-wall)" stroke-width="5"/><path d="M${x + skew / 2},${y + h / 2} h${w}" stroke="var(--u-wall)" stroke-width="5"/>`,
  key: (x, y, s = 1, r = -20) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><circle r="10" fill="none" stroke="var(--metal)" stroke-width="6"/><path d="M10,0 H44 M34,0 v9 M42,0 v7" stroke="var(--metal)" stroke-width="6" stroke-linecap="round"/><circle cx="-3" cy="-3" r="3" fill="var(--metal-lit)"/></g>`,
  tray: (x, y, w = 80, letters = 0) => `<g>${shadow(x + w / 2 + 4, y + 1, w / 2 + 6, 5)}${[...Array(letters)].map((_, i) => OBJ.envelope(x + 8 + i * 2, y - 22 - i * 5, w - 22, 22, { r: i % 2 ? -3 : 2, stamp: i === letters - 1 })).join("")}<path d="M${x},${y - 18} h${w} l-4,18 h${-w + 8}z" fill="var(--u-accent)"/><path d="M${x},${y - 18} l${8},-6 h${w} l-8,6z" fill="${lit("var(--u-accent)")}" opacity=".6"/><path d="M${x + w},${y - 18} l8,-6 l-4,18 l-8,6z" fill="${shd("var(--u-accent)")}"/></g>`,
  plant: (x, y) => `<g>${shadow(x + 14, y + 1, 18, 4)}<path d="M${x + 14},${y - 22} C${x + 2},${y - 40} ${x - 6},${y - 52} ${x + 2},${y - 62} C${x + 12},${y - 52} ${x + 16},${y - 40} ${x + 14},${y - 22}z" fill="var(--u-accent)"/><path d="M${x + 16},${y - 24} C${x + 24},${y - 44} ${x + 36},${y - 50} ${x + 40},${y - 56} C${x + 40},${y - 40} ${x + 30},${y - 30} ${x + 16},${y - 24}z" fill="${shd("var(--u-accent)")}"/>${box(x, y - 22, 28, 22, 6, "var(--kraft)")}</g>`,
  star: (x, y, r = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--u-accent)"/>`,
};
const DEFS = `<defs><filter id="sh" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="3"/></filter></defs>`;

const FLOOR = `<rect x="0" y="176" width="540" height="40" fill="var(--u-far)"/><rect x="0" y="176" width="540" height="2" fill="${lit("var(--u-far)")}"/>`;
const scene = (inner, light = "") => `<svg viewBox="0 0 540 196" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="scene-anim">${DEFS}${light}${FLOOR}${inner}</svg>`;
const SCENE = {
  overview: () => scene(`${OBJ.door(380, 182, 116, 176)}${OBJ.mat(330, 190, 150)}
    <g class="mail-drop">${OBJ.envelope(420, 152, 50, 32, { r: 14 })}</g>${OBJ.envelope(356, 176, 54, 34, { r: -8 })}${OBJ.envelope(388, 184, 50, 32, { r: 6, stamp: false })}
    <g class="far-prop">${OBJ.plant(240, 182)}${OBJ.tray(140, 182, 76, 2)}</g>`, OBJ.windowLight(150, 0, 120, 176, 80)),
  cleanup: () => scene(`${OBJ.pigeonholes(330, 182, 5, 4, 32)}<g class="far-prop">${OBJ.sack(240, 186, 0.9)}${OBJ.bundle(140, 184, 4, 62)}</g>${OBJ.bundle(290, 186, 3, 52)}`, OBJ.windowLight(100, 0, 110, 176, 70)),
  documents: () => scene(`${OBJ.cabinet(420, 184, 76, 140)}${OBJ.folder(330, 186, 74, 54)}<g class="far-prop">${OBJ.folder(250, 186, 66, 46, "var(--u-accent)")}${OBJ.letter(190, 132, 40, 50, -6)}${OBJ.tray(120, 184, 70, 3)}</g>`, OBJ.windowLight(130, 0, 110, 176, 70)),
  activity: () => scene(`${OBJ.ledger(330, 184, 150)}${OBJ.stampTool(440, 132, 0.95)}<g class="far-prop">${OBJ.inkpad(250, 186)}${OBJ.postmark(200, 70, 22)}${OBJ.envelope(140, 150, 58, 36, { r: -6 })}</g>`, OBJ.windowLight(120, 0, 110, 176, 70)),
  setup: () => scene(`${OBJ.mailbox(410, 186, 1.05)}<path d="M300,196 C330,182 380,180 420,184" stroke="${lit("var(--u-ground)")}" stroke-width="16" fill="none"/><g class="far-prop">${OBJ.plant(330, 184)}${OBJ.key(250, 166, 0.9)}${OBJ.plane(150, 60, 1.2, -16)}</g>`, OBJ.windowLight(130, 0, 120, 176, 70)),
  settings: () => scene(`${OBJ.lamp(420, 186, 1.1)}${OBJ.scale(330, 186)}<g class="far-prop">${OBJ.bundle(240, 186, 2, 54)}${OBJ.tray(140, 186, 72, 1)}</g>`, OBJ.windowLight(120, 0, 100, 176, 70)),
  night: () => scene(`${[...Array(26)].map((_, i) => OBJ.star(13 + ((i * 97) % 520), 12 + ((i * 53) % 120), i % 4 ? 1.2 : 2)).join("")}${OBJ.plane(120, 70, 1.1, -14)}${OBJ.plane(300, 40, 0.8, -8)}${OBJ.lamp(420, 186, 1.1)}${OBJ.mailbox(330, 186, 0.9)}`, ""),
};
const OBJICON = {
  tray: () => [`${OBJ.tray(10, 70, 80, 0)}`, "0 0 110 84"],
  trayFull: () => [`${OBJ.tray(10, 70, 80, 3)}`, "0 0 110 84"],
  pigeonholes: () => [`${OBJ.pigeonholes(14, 80, 3, 2, 26)}`, "0 0 110 90"],
  folder: () => [`${OBJ.folder(18, 78, 70, 50)}`, "0 0 110 90"],
  ledger: () => [`${OBJ.ledger(12, 72, 86)}`, "0 0 110 84"],
  stamp: () => [`${OBJ.stampTool(30, 76, 1)}`, "0 0 110 84"],
  mailbox: () => [`${OBJ.mailbox(28, 84, 0.62)}`, "0 0 110 90"],
  scale: () => [`${OBJ.scale(20, 84)}`, "0 0 110 90"],
  envelope: () => [`${shadow(52, 64, 34, 5)}${OBJ.envelope(20, 30, 66, 42)}`, "0 0 110 84"],
  door: () => [`${OBJ.door(30, 84, 52, 80)}${OBJ.envelope(46, 76, 30, 18, { r: -6 })}`, "0 0 110 90"],
  sack: () => [`${OBJ.sack(26, 80, 0.85)}`, "0 0 110 90"],
  cabinet: () => [`${OBJ.cabinet(30, 84, 48, 76)}`, "0 0 110 90"],
  plane: () => [`${OBJ.plane(26, 48, 1.4, -14)}`, "0 0 110 84"],
};
const objIcon = (name, u, cls = "obj") => { const [g, vb] = OBJICON[name](); return `<svg class="${cls}" viewBox="${vb}" ${u ? `data-u="${u}"` : ""} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${DEFS}${g}</svg>`; };

const DECKLE = (() => { let d = "M0,14 L0,7"; for (let x = 0, i = 0; x <= 1200; x += 14, i++) d += ` L${x},${(5 + ((i * 37) % 7) * 0.8).toFixed(1)}`; return `<svg viewBox="0 0 1200 14" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L1200,14 Z" fill="currentColor"/></svg>`; })();

function mast(o) {
  const narrow = o.narrow ?? UI.narrow;
  const sayRow = o.say ? `<div class="say-row">${pochi(o.size ?? (narrow ? 60 : 76), [o.pose ?? "idle"], o.state ?? "")}<div class="grow" style="padding-bottom:4px"><p class="${o.sayCls ?? "say"}">${o.say}</p>${o.lead ? `<p class="muted" style="margin:6px 0 0">${o.lead}</p>` : ""}</div></div>` : "";
  return `<header class="mast ${o.say ? "" : "compact"}" data-u="${o.u}">
    <div class="mast-scene">${SCENE[o.u]()}</div>
    <div class="mast-body"><div class="page-head" style="justify-content:space-between"><div class="page-head"><h1>${o.title}</h1>${o.sub ? `<span class="sub">${o.sub}</span>` : ""}</div>${o.right ?? ""}</div>
      ${sayRow}${o.acts ? `<div class="acts" ${o.say ? `style="padding-left:${(o.size ?? (narrow ? 60 : 76)) + 18}px"` : ""}>${o.acts}</div>` : ""}${o.extra ?? ""}</div>
    <div class="mast-edge">${DECKLE}</div></header>`;
}
const emptyP = (o) => `<div class="empty ${o.page ? "lg" : ""}" ${o.u ? `data-u="${o.u}"` : ""}>${objIcon(o.obj, o.u)}<div><h3>${o.title}</h3><p>${o.body}</p>${o.act ? `<span class="act-link">${o.act}</span>` : ""}</div></div>`;

const nextUp = (title, steps) => `<section class="next"><div class="over">${title}</div><ol>${steps.map((x) => `<li class="${x.state ?? ""}" ${x.u ? `data-u="${x.u}"` : ""}>${objIcon(x.obj, x.u)}<div><b>${x.state === "done" ? `${ICON.check} ` : ""}${x.t}</b><span>${x.d}</span></div></li>`).join("")}</ol></section>`;

const DEFAULT_COUNTS = { cleanup: "60,040", documents: 2400 };
const STATUS = {
  idle: () => `<div class="l"><img src="${P()}" alt=""><span class="muted grow ell">Checked 4 min ago</span></div><span class="btn sm full">${ICON.refresh}Check now <kbd>${KEY_()}</kbd></span>`,
  never: () => `<div class="l"><img src="${P()}" alt=""><span class="muted grow">Not checked yet</span></div><span class="btn sm primary full">${ICON.refresh}Check now <kbd>${KEY_()}</kbd></span>`,
  done: (o) => `<div class="l"><img src="${P("happy")}" alt=""><span class="grow ell">Checked just now · ${o.newTotal ?? 38} new</span></div><span class="btn sm full">${ICON.refresh}Check again <kbd>${KEY_()}</kbd></span>`,
  scanning: (o) => `<div class="l"><img src="${P("reading")}" alt=""><span class="grow ell">${o.verb ?? "Reading"} <span class="num muted">${o.read ?? "2,016 of 4,800"}</span></span><span class="btn sm ghost icon sact" title="Pause">${ICON.pause}</span></div><div class="bar"><i style="width:${o.percent ?? 42}%"></i></div><span class="cap">${o.left ?? "About 3 min left"}</span>`,
  unknown: (o) => `<div class="l"><img src="${P("reading")}" alt=""><span class="grow ell">Reading <span class="num muted">${o.read}</span></span><span class="btn sm ghost icon sact" title="Pause">${ICON.pause}</span></div><div class="bar unknown"><i></i></div><span class="cap">${o.left}</span>`,
  paused: (o) => `<div class="l"><img src="${P("sleepy")}" alt=""><span class="grow ell muted">Paused at <span class="num">${o.read ?? "2,016 of 4,800"}</span></span></div><div class="bar"><i style="width:${o.percent ?? 42}%;background:var(--ink-3)"></i></div><span class="btn sm full">${ICON.play}Go on</span>`,
  error: (o) => `<div class="l"><img src="${P("signedout")}" alt=""><span class="grow ell">${o.err ?? "Work account signed out"}</span></div><span class="btn sm primary full">${o.errAct ?? "Sign in again"}</span>`,
  offline: () => `<div class="l"><img src="${P("offline")}" alt=""><span class="grow ell">Offline · checked 2 h ago</span></div><span class="btn sm full">${ICON.refresh}Try now <kbd>${KEY_()}</kbd></span>`,
};
const titlebar = () => UI.os === "mac" ? `<div class="titlebar"><span class="lights"><i></i><i></i><i></i></span></div>`
  : `<div class="titlebar"><span class="wctl ${UI.os === "linux" ? "linux" : ""}"><i>${I(`<path d="M6 12h12"/>`, 14)}</i><i>${I(`<rect x="6" y="6" width="12" height="12" rx="1"/>`, 13)}</i><i>${I(`<path d="M6 6l12 12M18 6L6 18"/>`, 14)}</i></span></div>`;
const U_OF = { overview: "overview", cleanup: "cleanup", documents: "documents", activity: "activity", settings: "settings" };
function shell(active, content, o = {}) {
  const narrow = o.narrow ?? UI.narrow;
  const status = o.status ?? "idle";
  const counts = { ...DEFAULT_COUNTS, ...(o.counts ?? {}) };
  const nc = o.newCounts ?? {};
  const nav = (id, label, icon, c, badge) => `<div class="nav ${active === id ? "on" : ""}" title="${label}">${ICON[icon]}${narrow ? (badge ? `<span class="new">+${badge}</span>` : "") : `<span>${label}</span>${badge ? `<span class="new">+${badge}</span>` : ""}${c === undefined || c === null ? "" : `<span class="c">${typeof c === "number" ? fmt(c) : c}</span>`}`}</div>`;
  const busy = ["scanning", "unknown"].includes(status);
  const foot = narrow
    ? `<div class="status"><span class="btn icon ghost" title="${busy ? "Pause" : "Check now"}">${busy ? ICON.pause : status === "error" || status === "offline" ? ICON.warn : ICON.refresh}</span>${busy ? `<div class="bar ${status === "unknown" ? "unknown" : ""}"><i style="width:${o.percent ?? 42}%"></i></div>` : ""}</div>`
    : `<div class="status">${STATUS[status](o)}</div>`;
  return `<div class="win ${narrow ? "narrow" : ""} ${o.tall ? "tall" : ""}">${titlebar()}
    <div class="body">
      <aside class="side">
        <div class="brand"><img src="${P("idle", "std")}" alt="">${narrow ? "" : "Pochimail"}</div>
        ${narrow ? "" : `<div class="acct click"><span class="ell">${o.accounts ?? "All accounts · 2"}</span><span class="muted" style="display:flex">${ICON.down}</span></div>`}
        ${nav("overview", "Overview", "overview")}
        ${nav("cleanup", "Clean up", "archive", counts.cleanup, nc.cleanup)}
        ${nav("documents", "Documents", "clip", counts.documents, nc.documents)}
        ${nav("activity", "Activity", "activity")}
        ${nav("settings", "Settings", "settings")}
        ${foot}
      </aside>
      <main class="main" data-u="${U_OF[active] ?? "overview"}">${content}</main>
    </div>
  </div>`;
}
const bare = (inner, o = {}) => `<div class="win ${o.narrow ?? UI.narrow ? "narrow" : ""}">${titlebar()}<div class="onb" data-u="setup" style="margin:0 8px 8px;border-radius:16px">${inner}</div></div>`;
function countUp(el, from, to, ms = 600) {
  if (UI.rm) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / ms); const e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function impact({ title, segs, foot = [], act, actCls = "primary", float = false, cancel = true }) {
  const total = segs.reduce((s, x) => s + x[1], 0);
  return `<div class="impact ${float ? "float" : ""}">
    ${title ? `<div class="row" style="justify-content:space-between"><h2 class="ell">${title}</h2></div>` : ""}
    <div class="ibar" role="img" aria-label="${segs.map((s) => `${fmt(s[1])} ${s[2]}`).join(", ")}">${segs.map(([c, n]) => `<i class="${c}" style="flex:${Math.max(n / total, 0.006)}"></i>`).join("")}</div>
    <div class="ikeys">${segs.map(([c, n, l, d]) => `<span><i class="sw ${c}"></i><b class="num">${fmt(n)}</b> ${l}${d ? ` <span class="cap">${d}</span>` : ""}</span>`).join("")}</div>
    <div class="ifoot">${foot.map(([ic, h]) => `<span class="f">${ICON[ic]}<span>${h}</span></span>`).join("")}<span class="grow"></span>${cancel ? `<span class="btn ghost">Cancel</span>` : ""}<span class="btn ${actCls}">${act}</span></div></div>`;
}
const SCREENS = [];
const screen = (group, title, state, render, extra = {}) => SCREENS.push({ group, title, state, render, ...extra });
