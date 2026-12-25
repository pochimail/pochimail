{
  const steps = (n) => `<span class="steps" style="margin:0">${[1, 2].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}<span style="margin-left:6px">Step ${n} of 2</span></span>`;
  const G = `<span class="logo" style="background:var(--provider-google-blue)">G</span>`;
  const promises = `<div style="margin-top:22px;width:100%">
    <div class="prom">${ICON.device}<span><b>Your email stays on this computer.</b> No Pochimail server, no cloud AI.</span></div>
    <div class="prom">${ICON.shield}<span><b>I start read-only.</b> I ask before my first change, and you can undo it.</span></div>
    <div class="prom">${ICON.key}<span><b>I never see your password.</b> You sign in with Google.</span></div></div>`;
  const PHASES = (step, now) => [
    { obj: "mailbox", u: "setup", t: "Connect an account", state: step > 1 ? "done" : now ? "now" : "" },
    { obj: "pigeonholes", u: "cleanup", t: "I read your mailbox", state: step === 2 ? "now" : "" },
  ];
  const gate = (m, stage) => bare(`${mast({ u: "setup", sub: steps(m.step), sayCls: "say-sm", size: m.size ?? (m.narrow ?? UI.narrow ? 84 : 128), ...m })}<div class="stagewrap"><div class="col" style="width:min(860px,100%);align-items:center"><div class="stage">${stage}</div><div style="width:100%">${nextUp("What comes next", PHASES(m.step, true))}</div></div></div>`, { narrow: m.narrow });
  const connect = (o = {}) => gate({ narrow: o.narrow, step: 1, title: o.h ?? "Hi, I’m Pochi.", pose: o.pose ?? "idle", state: o.state, say: o.lead ?? "I tidy the email accounts you already have, right here on this computer. Connect one to start; add more any time." },
    `${o.err ? `<div class="notice" style="width:100%;text-align:left;margin-bottom:6px"><span class="glyph warn">${ICON.warn}</span><span class="grow">${o.err}</span></div>` : ""}
     <div class="prov ${o.waiting ? "focus" : ""}">${G}<span class="ell">${o.waiting ? "Finish signing in in your browser…" : o.err ? "Try again" : "Continue with Gmail"}</span><span class="grow"></span>${o.waiting ? `<span class="cap">Cancel</span>` : ICON.chev}</div>
     ${o.waiting ? "" : promises}`);
  const art = (inner) => `<svg viewBox="0 0 200 196" preserveAspectRatio="xMidYMax meet" style="position:absolute;inset:0;width:100%;height:100%;overflow:hidden" aria-hidden="true">${DEFS}<rect x="-600" y="176" width="1400" height="40" fill="var(--u-far)"/>${inner}</svg>`;
  const tile = (u, title, inner) => `<div data-u="${u}" style="display:flex;flex-direction:column;min-height:208px;overflow:hidden;border-radius:16px;background:var(--u-wall);text-align:left"><b style="padding:14px 16px 0">${title}</b><div style="position:relative;flex:1">${art(inner)}</div></div>`;
  const preview = () => `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;width:100%;margin-top:20px">
    ${tile("cleanup", "Clean up", OBJ.pigeonholes(70, 182, 4, 4, 28) + OBJ.sack(14, 186, 0.85) + OBJ.bundle(52, 188, 3, 44))}
    ${tile("overview", "Waiting on you", OBJ.door(52, 182, 96, 150) + OBJ.mat(24, 192, 140) + OBJ.envelope(104, 150, 52, 32, { r: 12 }) + OBJ.envelope(38, 158, 54, 34, { r: -8 }) + OBJ.envelope(78, 162, 50, 30, { r: 5, stamp: false }))}
    ${tile("documents", "Documents", OBJ.cabinet(112, 184, 66, 138) + OBJ.folder(22, 186, 72, 54) + OBJ.folder(64, 192, 52, 36, "var(--u-accent)"))}</div>`;
  const ready = () => gate({ step: 2, title: "Connected.", pose: "happy", state: "celebrate", say: "You can use the app while I read." },
    `<span class="btn primary lg" style="width:100%">Read my mailbox</span>${preview()}`);
  const bg = () => OV_PAGE.normal();
  const accts = (list) => list.map((a) => `<div class="mi"><span class="dot" style="background:var(--provider-google-blue)"></span><span class="grow ell">${a}</span></div>`).join("");
  const menu = (list) => `<div class="menu" style="top:132px;left:12px;width:320px"><div class="mi" style="background:var(--muted)"><span class="dot"></span><b class="grow">All accounts</b>${ICON.check}</div>${accts(list)}<div class="rule" style="margin:6px 0"></div><div class="mi">${ICON.plus}<span>Add another account</span></div></div>`;
  const two = ["me@example.com", "me@work.example"];
  const six = ["me@example.com", "me@work.example", "family.receipts.and.subscriptions@example.com", "accounts-payable-department@long-company-name.example", "old-address-from-school@example.net", "shop@example.org"];
  screen("setup", "Connect: one step, three promises", "populated", () => connect(), { note: "The front gate: Pochi by the mailbox. Welcome and connect are one step. Providers are whole pressable rows with thickness." });
  screen("setup", "Waiting for the sign-in in the browser", "scanning", () => connect({ waiting: true, pose: "reading", h: "Over to your browser.", lead: "I opened Google’s sign-in page. Approve there and come back; I’ll wait." }), { note: "Pochi reads (glasses, slow sway) while the browser does the work." });
  screen("setup", "Sign-in did not finish", "error", () => connect({ pose: "signedout", h: "That didn’t go through.", lead: "Nothing was saved, and I have no access to anything.", err: "Google said the sign-in was cancelled. Try again, or use another account." }), { note: "No stamp, the key in hand: the same signed-out Pochi as everywhere." });
  screen("setup", "Connected, then read", "populated", () => ready(), { note: "Nothing to choose. Pochi hops once on arrival." });
  screen("setup", "Account switcher", "populated", () => shell("overview", bg() + menu(two)), { note: "Accounts live in the switcher; Add another account sits at its foot." });
  screen("setup", "Six accounts, long addresses", "extreme", () => shell("overview", bg() + menu(six), { accounts: "All accounts · 6" }), { note: "Long addresses cut with an ellipsis." });
  screen("setup", "Narrow", "populated", () => connect({ narrow: true }), { note: "At 720 the scene is a strip above the greeting." });
}
