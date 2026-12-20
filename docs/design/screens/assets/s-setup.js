{
  const steps = (n) => `<span class="steps" style="margin:0">${[1, 2].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}<span style="margin-left:6px">Step ${n} of 2</span></span>`;
  const G = `<span class="logo" style="background:var(--provider-google-blue)">G</span>`;
  const promises = `<div style="margin-top:22px;width:100%">
    <div class="prom">${ICON.device}<span><b>Your email stays on this computer.</b> No Pochimail server, no cloud AI.</span></div>
    <div class="prom">${ICON.shield}<span><b>I start read-only.</b> I ask before my first change, and you can undo it.</span></div>
    <div class="prom">${ICON.key}<span><b>I never see your password.</b> You sign in with Google.</span></div></div>`;
  const PHASES = (step, now) => [
    { obj: "mailbox", u: "setup", t: "Connect an account", d: "On Google’s own page", state: step > 1 ? "done" : now ? "now" : "" },
    { obj: "envelope", u: "overview", t: "One question", d: "What should I help with? Change it any time", state: step > 2 ? "done" : step === 2 ? "now" : "" },
    { obj: "pigeonholes", u: "cleanup", t: "I read your mailbox", d: "Your plan appears on Overview", state: "" },
  ];
  const gate = (m, stage) => bare(`${mast({ u: "setup", sub: steps(m.step), sayCls: "say-sm", size: m.size ?? (m.narrow ?? UI.narrow ? 84 : 128), ...m })}<div class="stagewrap"><div class="col" style="width:min(860px,100%);align-items:center"><div class="stage">${stage}</div><div style="width:100%">${nextUp("What comes next", PHASES(m.step, true))}</div></div></div>`, { narrow: m.narrow });
  const connect = (o = {}) => gate({ narrow: o.narrow, step: 1, title: o.h ?? "Hi, I’m Pochi.", pose: o.pose ?? "idle", state: o.state, say: o.lead ?? "I tidy the email accounts you already have, right here on this computer. Connect one to start; add more any time." },
    `${o.err ? `<div class="notice" style="width:100%;text-align:left;margin-bottom:6px"><span class="glyph warn">${ICON.warn}</span><span class="grow">${o.err}</span></div>` : ""}
     <div class="prov ${o.waiting ? "focus" : ""}">${G}<span class="ell">${o.waiting ? "Finish signing in in your browser…" : o.err ? "Try Gmail again" : "Continue with Gmail"}</span><span class="grow"></span>${o.waiting ? `<span class="cap">Cancel</span>` : ICON.chev}</div>
     ${o.waiting ? `<p class="cap" style="margin-top:16px">Your browser shows Google’s own page. When you approve, it comes back here by itself.</p>` : promises}`);
  const help = (ic, t, d, on) => `<div class="help ${on ? "on" : ""}"><span class="glyph ${on ? "pick" : ""}">${ICON[ic]}</span><div><b>${t}</b><div class="cap">${d}</div></div><span class="check ${on ? "on" : ""}"></span></div>`;
  const choose = () => gate({ step: 2, title: "Connected.", pose: "happy", state: "celebrate", say: `<span class="ell" style="display:block">me@example.com is ready. What should I help with?</span>` },
    `<div style="width:100%">${help("people", "Catch what matters", "People waiting on you, deadlines", true)}${help("archive", "Declutter", "Alerts, newsletters, promotions you never open", true)}${help("folder", "Organize", "Put email into clear types and topics, as labels", true)}${help("clip", "Save documents", "Invoices, payslips and IDs, to your folders", true)}</div>
     <p class="cap" style="margin:14px 0 18px;text-align:left;width:100%">Pick any; change it later in Settings. No autopilot to choose now: when I see a pattern twice, I suggest a rule.</p>
     <span class="btn primary lg" style="width:100%">Read my mailbox</span><p class="cap" style="margin-top:10px">You can use the app while I read.</p>`);
  const bg = () => OV_PAGE.normal();
  const accts = (list) => list.map((a) => `<div class="mi"><span class="dot" style="background:var(--provider-google-blue)"></span><span class="grow ell">${a}</span></div>`).join("");
  const menu = (list) => `<div class="menu" style="top:132px;left:12px;width:320px"><div class="mi" style="background:var(--muted)"><span class="dot"></span><b class="grow">All accounts</b>${ICON.check}</div>${accts(list)}<div class="rule" style="margin:6px 0"></div><div class="mi">${ICON.plus}<span>Add another account</span></div></div>`;
  const two = ["me@example.com", "me@work.example"];
  const six = ["me@example.com", "me@work.example", "family.receipts.and.subscriptions@example.com", "accounts-payable-department@long-company-name.example", "old-address-from-school@example.net", "shop@example.org"];
  screen("setup", "Connect: one step, three promises", "populated", () => connect(), { note: "The front gate: Pochi by the mailbox. Welcome and connect are one step. Providers are whole pressable rows with thickness." });
  screen("setup", "Waiting for the sign-in in the browser", "scanning", () => connect({ waiting: true, pose: "reading", h: "Over to your browser.", lead: "I opened Google’s sign-in page. Approve there and come back; I’ll wait." }), { note: "Pochi reads (glasses, slow sway) while the browser does the work." });
  screen("setup", "Sign-in did not finish", "error", () => connect({ pose: "signedout", h: "That didn’t go through.", lead: "Nothing was saved, and I have no access to anything.", err: "Google said the sign-in was cancelled. Try again, or use another account." }), { note: "No stamp, the key in hand: the same signed-out Pochi as everywhere." });
  screen("setup", "One question, then read", "populated", () => choose(), { note: "One question (ADR 0021). Pochi hops once on arrival." });
  screen("setup", "Account switcher", "populated", () => shell("overview", bg() + menu(two)), { note: "Accounts live in the switcher; Add another account sits at its foot." });
  screen("setup", "Six accounts, long addresses", "extreme", () => shell("overview", bg() + menu(six), { accounts: "All accounts · 6" }), { note: "Long addresses cut with an ellipsis." });
  screen("setup", "Narrow", "populated", () => connect({ narrow: true }), { note: "At 720 the scene is a strip above the greeting." });
}
