const GROUPS = [
  ["identity", "Identity", "Palette, material, thickness, icons and objects: the rules of docs/design.md, drawn."],
  ["pochi", "Pochi", "One layered build. Every pose is a variation of the same layers, so poses cross-fade and animate between each other."],
  ["universes", "Universes", "One world per feature family, all made from the same object kit and the same light. How each sits in the app is shown in the screens below."],
  ["setup", "Setup and accounts", "The front gate: one step to connect, one question, then Pochi reads. More accounts join from the account switcher."],
  ["overview", "Overview", "The morning post. Rethought: the one thing to do first in the masthead, a glance line, then the plan beside who is waiting and the mailbox."],
  ["needs", "Waiting on you", "A sheet from Overview: who is waiting on your reply, across accounts, oldest first."],
  ["cleanup", "Clean up", "The sorting office. One page by action: the whole mailbox in one bar, a few moves, biggest first, an act per sender."],
  ["documents", "Documents", "The archive. Kinds as tabs, issuers as rows, one mark per month, the folder you choose."],
  ["activity", "Activity", "The postmark ledger. Everything Pochi did, one row per confirmation, with Undo."],
  ["settings", "Settings", "The workbench. Accounts, folders and appearance (with Scenes)."],
  ["motion", "Motion", "Each clip loops. Reduced motion turns every move into a 200 ms cross-fade, Pochi stays still, scenes stop."],
];
const STATE_LABEL = { populated: "Populated", scanning: "Reading", empty: "Empty", error: "Error", extreme: "Extreme", done: "Done", motion: "Live", board: "Rules" };
let gen = 0;
const read = (k) => { try { return localStorage.getItem("pm-v5-" + k); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem("pm-v5-" + k, v); } catch {} };
function applyFlags() {
  const h = document.documentElement;
  h.classList.toggle("dark", UI.dark); h.classList.toggle("rm", UI.rm); h.classList.toggle("scenes-off", !UI.scenes);
  document.querySelectorAll("[data-ctl]").forEach((s) => s.querySelectorAll("button").forEach((b) => {
    const k = s.dataset.ctl; const v = k === "os" ? UI.os === b.dataset.v : UI[k] === (b.dataset.v === "1");
    b.setAttribute("aria-pressed", String(v));
  }));
  document.getElementById("hero").innerHTML = pochi(84, ["idle"]);
  initPochis(document.getElementById("hero"));
}
const winSize = (el) => { const w = el.querySelector(".win"); return w ? { w: w.offsetWidth, h: w.offsetHeight } : { w: 1440, h: 900 }; };
function fit(vp, sc, maxW, maxH) {
  const { w, h } = winSize(sc);
  const s = new URLSearchParams(location.search).has("full") ? 1 : Math.min(maxW / w, maxH ? maxH / h : maxW / 1100, 1);
  sc.style.transform = `scale(${s})`; vp.style.width = `${w * s}px`; vp.style.height = `${h * s}px`;
}
const fitAll = () => document.querySelectorAll("figure.frame:not(.isboard)").forEach((f) => fit(f.querySelector(".vp"), f.querySelector(".scaler"), f.clientWidth));
function render() {
  gen++; const my = gen; const alive = () => my === gen;
  document.getElementById("groups").innerHTML = GROUPS.map(([id, t, d]) => `<section class="group" id="${id}"><h2>${t}</h2><p>${d}</p><div class="grid ${["identity", "pochi", "universes"].includes(id) ? "boards" : ""}" data-g="${id}"></div></section>`).join("");
  SCREENS.forEach((s, i) => {
    const g = document.querySelector(`[data-g="${s.group}"]`);
    const head = `<figcaption class="fhead"><span class="st ${s.state}">${STATE_LABEL[s.state]}</span><b>${s.title}</b>${s.play ? `<button class="replay" data-replay="${i}">Replay</button>` : ""}${s.board ? "" : `<span class="zoom">Full size</span>`}</figcaption>`;
    g.insertAdjacentHTML("beforeend", s.board
      ? `<figure class="frame isboard" data-i="${i}">${head}<div class="board">${s.render()}</div>${s.note ? `<div class="note">${s.note}</div>` : ""}</figure>`
      : `<figure class="frame" data-i="${i}">${head}<div class="vp" tabindex="0" role="button" aria-label="Open ${s.title} at full size"><div class="scaler">${s.render()}</div></div>${s.note ? `<div class="note">${s.note}</div>` : ""}</figure>`);
  });
  initPochis(document.getElementById("groups"));
  fitAll();
  SCREENS.forEach((s, i) => { const r = document.querySelector(`figure[data-i="${i}"] ${s.board ? ".board" : ".scaler"}`); if (s.play) s.play(r, alive); if (s.after) s.after(r); });
  document.getElementById("toc").innerHTML = GROUPS.map(([id, t]) => `<a href="#${id}">${t.split(" ")[0]}</a>`).join("");
}
function openLb(i) {
  const s = SCREENS[i]; if (s.board) return;
  const lb = document.getElementById("lb"); const sc = document.getElementById("lbsc");
  gen++; const my = gen; const alive = () => my === gen && lb.classList.contains("open");
  sc.innerHTML = s.render(); initPochis(sc); lb.classList.add("open");
  document.getElementById("lbcap").textContent = `${STATE_LABEL[s.state]} · ${s.title} · click or Esc to close`;
  fit(document.getElementById("lbvp"), sc, innerWidth - 40, innerHeight - 60);
  if (s.play) s.play(sc, alive); if (s.after) s.after(sc);
}
function closeLb() { document.getElementById("lb").classList.remove("open"); render(); }
document.addEventListener("click", (e) => {
  const seg = e.target.closest("[data-ctl] button");
  if (seg) { const k = seg.parentElement.dataset.ctl; UI[k] = k === "os" ? seg.dataset.v : seg.dataset.v === "1"; save(k, k === "os" ? UI.os : UI[k] ? "1" : "0"); applyFlags(); render(); return; }
  const rp = e.target.closest("[data-replay]");
  if (rp) { render(); document.querySelector(`figure[data-i="${rp.dataset.replay}"]`).scrollIntoView({ block: "center" }); return; }
  if (e.target.closest("#lb")) { closeLb(); return; }
  const f = e.target.closest("figure.frame:not(.isboard)");
  if (f) openLb(+f.dataset.i);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.getElementById("lb").classList.contains("open")) closeLb();
  if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("vp")) { e.preventDefault(); openLb(+e.target.closest("figure").dataset.i); }
});
UI.dark = read("dark") ? read("dark") === "1" : matchMedia("(prefers-color-scheme: dark)").matches;
UI.rm = read("rm") ? read("rm") === "1" : matchMedia("(prefers-reduced-motion: reduce)").matches;
UI.narrow = read("narrow") === "1";
UI.os = read("os") ?? (/Win/.test(navigator.platform) ? "win" : /Linux/.test(navigator.platform) ? "linux" : "mac");
UI.scenes = read("scenes") !== "0";
const q = new URLSearchParams(location.search);
if (q.has("theme")) UI.dark = q.get("theme") === "dark";
if (q.has("rm")) UI.rm = true;
if (q.has("narrow")) UI.narrow = true;
if (q.has("os")) UI.os = q.get("os");
if (q.has("noscenes")) UI.scenes = false;
const only = q.get("only");
if (only) { const keep = only.split(","); for (let i = SCREENS.length - 1; i >= 0; i--) if (!keep.includes(SCREENS[i].group)) SCREENS.splice(i, 1); for (let i = GROUPS.length - 1; i >= 0; i--) if (!keep.includes(GROUPS[i][0])) GROUPS.splice(i, 1); }
if (q.has("full")) document.documentElement.classList.add("full");
applyFlags();
document.fonts.ready.then(render);
let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(fitAll, 80); });
