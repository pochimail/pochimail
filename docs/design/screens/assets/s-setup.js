{
  const steps = (n) => `<span class="steps" style="margin:0">${[1, 2].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}<span style="margin-left:6px">Step ${n} of 2</span></span>`;
  const G = `<span class="logo" style="background:var(--provider-google-blue)">G</span>`;
  const PHASES = (step, now) => [
    { obj: "mailbox", u: "setup", t: "Connect an account", state: step > 1 ? "done" : now ? "now" : "" },
    { obj: "pigeonholes", u: "cleanup", t: "I read your mailbox", state: step === 2 ? "now" : "" },
  ];
  const gate = (m, stage) => bare(`${mast({ u: "setup", sub: steps(m.step), sayCls: "say-sm", size: m.size ?? (m.narrow ?? UI.narrow ? 84 : 128), ...m })}<div class="stagewrap"><div class="col" style="width:min(860px,100%);align-items:center"><div class="stage">${stage}</div><div style="width:100%">${nextUp("What comes next", PHASES(m.step, true))}</div></div></div>`, { narrow: m.narrow });
  const split = `<span class="row" style="gap:1px"><span class="btn primary lg">${G}Connect Gmail</span><span class="btn primary lg">${ICON.down}</span></span>`;
  const connect = (o = {}) => bare(`${mast({ u: "setup", sub: steps(1), title: o.h ?? "Connect your email", pose: o.pose ?? "idle", state: o.state, say: o.say ?? "Your email stays on this computer. I change nothing until you say yes.", sayCls: "say-sm", size: o.narrow ?? UI.narrow ? 84 : 128, acts: o.acts ?? `<span class="col" style="gap:4px;align-items:center">${split}</span>`, narrow: o.narrow })}<div class="stagewrap"><div class="col" style="width:min(860px,100%)">${preview()}</div></div>`, { narrow: o.narrow });
  const mark = (logo = "") => `<span style="display:grid;place-items:center;width:24px;height:24px">${logo}</span>`;
  const appMark = (file) => `<img src="../../../packages/ui/src/assets/providers/${file}" alt="" width="20" height="20">`;
  const envelope = mark(I(`<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>`));
  const row = (m, label, extra = "", style = "") => `<div class="mi" style="${style}">${m}<span class="grow">${label}</span>${extra}</div>`;
  const providers = () => `<div class="menu" style="top:322px;left:178px;width:248px">${row(mark(G), "Gmail", "", "background:var(--muted)")}${row(mark('<img src="../../../apps/desktop/src/renderer/src/lib/outlook.svg" alt="" width="20" height="20">'), "Outlook")}${row(mark(appMark("yahoo-mail.png")), "Yahoo")}${row(envelope, "iCloud")}${row(envelope, "IMAP")}</div>`;
  const art = (inner) => `<svg viewBox="0 0 200 196" preserveAspectRatio="xMidYMax meet" style="position:absolute;inset:0;width:100%;height:100%;overflow:hidden" aria-hidden="true">${DEFS}<rect x="-600" y="176" width="1400" height="40" fill="var(--u-far)"/>${inner}</svg>`;
  const tile = (u, title, inner) => `<div data-u="${u}" style="display:flex;flex-direction:column;min-height:208px;overflow:hidden;border-radius:16px;background:var(--u-wall);text-align:left"><b style="padding:14px 16px 0">${title}</b><div style="position:relative;flex:1">${art(inner)}</div></div>`;
  const preview = () => `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;width:100%;margin-top:20px">
    ${tile("cleanup", "Clean up", OBJ.pigeonholes(70, 182, 4, 4, 28) + OBJ.sack(14, 186, 0.85) + OBJ.bundle(52, 188, 3, 44))}
    ${tile("overview", "Waiting on you", OBJ.door(52, 182, 96, 150) + OBJ.mat(24, 192, 140) + OBJ.envelope(104, 150, 52, 32, { r: 12 }) + OBJ.envelope(38, 158, 54, 34, { r: -8 }) + OBJ.envelope(78, 162, 50, 30, { r: 5, stamp: false }))}
    ${tile("documents", "Documents", OBJ.cabinet(112, 184, 66, 138) + OBJ.folder(22, 186, 72, 54) + OBJ.folder(64, 192, 52, 36, "var(--u-accent)"))}
    ${tile("linked", "Connections", box(34, 60, 132, 14, 8, "var(--kraft)") + `<path d="M64,74 v18 M136,74 v26" fill="none" stroke="var(--string)" stroke-width="2.5"/>` + OBJ.key(64, 92, 1.15, 90) + OBJ.tag(125, 110, 6) + OBJ.parcel(58, 188, 66))}</div>`;
  const ready = () => gate({ step: 2, title: "Connected.", pose: "happy", state: "celebrate", say: "You can use the app while I read." },
    `<span class="btn primary lg" style="width:100%">Read my mailbox</span>${preview()}`);
  const bg = () => OV_PAGE.normal();
  const accts = (list) => list.map((a) => `<div class="mi"><span class="dot" style="background:var(--provider-google-blue)"></span><span class="grow ell">${a}</span></div>`).join("");
  const menu = (list) => `<div class="menu" style="top:132px;left:12px;width:320px"><div class="mi" style="background:var(--muted)"><span class="dot"></span><b class="grow">All accounts</b>${ICON.check}</div>${accts(list)}<div class="rule" style="margin:6px 0"></div><div class="mi">${ICON.plus}<span>Add another account</span></div></div>`;
  const two = ["me@example.com", "me@work.example"];
  const six = ["me@example.com", "me@work.example", "family.receipts.and.subscriptions@example.com", "accounts-payable-department@long-company-name.example", "old-address-from-school@example.net", "shop@example.org"];
  const field = (label, value, hint, width = "100%") => `<span class="col" style="gap:8px;width:${width};text-align:left"><span class="cap">${label}</span><span style="height:44px;line-height:42px;padding:0 14px;border:1px solid var(--input);border-radius:10px;background:var(--card);overflow:hidden">${value}</span>${hint ? `<span class="cap">${hint}</span>` : ""}</span>`;
  const signIn = (o) => `${connect({ narrow: o.narrow })}<div class="scrim"></div><div class="dlg" style="top:${o.other ? 24 : 72}px;width:520px">
    <div class="row" style="gap:14px"><h3 class="grow" style="margin:0;font:450 24px/1.2 var(--font-display)">${o.other ? "Connect another provider" : "Connect iCloud Mail"}</h3><span class="btn sm icon ghost">${ICON.x}</span></div>
    ${o.other ? "" : `<ol class="ui" style="margin:0;padding:12px 16px 12px 36px;background:var(--muted);border-radius:12px"><li>On account.apple.com, open Sign-In and Security, then App-Specific Passwords. Two-factor authentication must be on.</li><li>Create one and paste it below.</li></ol>`}
    ${field("Email address", "me@example.com")}${field(o.other ? "Password" : "App-specific password", o.error ? "" : "••••••••••••", o.other ? "Use an app password if your provider offers one." : "")}${o.error ? `<span class="cap" style="margin-top:-8px">${o.error}</span>` : ""}${o.other ? `<span class="row" style="gap:12px;align-items:flex-start">${field("IMAP server", "imap.example.com")}${field("Port", "993", "", "96px")}</span>` : ""}
    <span class="row" style="justify-content:flex-end;gap:8px"><span class="btn ghost">Back</span><span class="btn primary">Connect</span></span></div>`;
  screen("setup", "Connect: the provider list", "populated", () => connect() + providers(), { note: "The arrow lists every supported provider; Gmail comes first. Outlook shows only where it is set up. iCloud and IMAP have the envelope." });
  screen("setup", "Connect a named provider", "populated", () => signIn({}), { note: "A dialog, the same from Connect and Add account. The server is preset; two steps say where the password is." });
  screen("setup", "Connect another provider", "populated", () => signIn({ other: true }), { note: "Only here are the server and port asked; the connection is always encrypted." });
  screen("setup", "Connect another provider: refused", "error", () => signIn({ other: true, error: "The server didn’t accept this address and password." }), { note: "The form stays filled; only the password is emptied." });
  screen("setup", "Connect: one split button", "populated", () => connect(), { note: "The front gate." });
  screen("setup", "Waiting for the sign-in in the browser", "scanning", () => connect({ pose: "reading", h: "Continue in your browser", say: "Sign in on Google’s page.", acts: `<span class="btn lg">Cancel</span>` }), { note: "Pochi reads (glasses, slow sway) while the browser does the work." });
  screen("setup", "Sign-in did not finish", "error", () => connect({ pose: "signedout", h: "Sign-in was cancelled", say: "Nothing was connected.", acts: split.replace("Connect Gmail", "Try again") }), { note: "A failure reads the same way, under Couldn’t connect." });
  screen("setup", "Connected, then read", "populated", () => ready(), { note: "Nothing to choose. Pochi hops once on arrival." });
  screen("setup", "Account switcher", "populated", () => shell("overview", bg() + menu(two)), { note: "Accounts live in the switcher; Add another account sits at its foot." });
  screen("setup", "Six accounts, long addresses", "extreme", () => shell("overview", bg() + menu(six), { accounts: "All accounts · 6" }), { note: "Long addresses cut with an ellipsis." });
  screen("setup", "Narrow", "populated", () => connect({ narrow: true }), { note: "At 720 the scene is a strip above the greeting." });
}
