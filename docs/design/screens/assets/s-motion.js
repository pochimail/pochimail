{
  const M = { press: 150, panel: 220, screen: 220, sheet: 250, progress: 600, count: 600, fold: 260, toast: 220, undo: 5000, hop: 1200, look: 700, back: 900, pose: 240 };
  const pa = (root) => pochiApi(root.querySelector(".pochi[data-pochi='m']"));
  const setText = async (el, html) => { el.style.opacity = 0; await wait(UI.rm ? 200 : 200); el.innerHTML = html; el.style.opacity = 1; };

  const check = () => shell("overview", `${mast({ u: "overview", title: "Overview", say: `<span data-say>Two people are waiting on you.</span>`, lead: `<span data-lead>The oldest wrote 2 days ago.</span>` }).replace(/data-pochi="[^"]+"/, 'data-pochi="m"')}
    <div class="pad" style="padding-top:18px"><div class="glance">${[["38", "new since your last check"], ["2", "waiting on you"], ["1.4 GB", "can go"], ["40", "documents only in Gmail"]].map(([f, c], i) => `<a><div class="fig num" data-g="${i}">${f}</div><div class="cap">${c}</div></a>`).join("")}</div>
    <div class="ov"><div><div class="sec-h"><h2>New since your last check</h2></div><div data-finds style="min-height:200px"></div>
      ${nextUp("When the check ends", [{ obj: "tray", u: "overview", t: "Who is waiting, refreshed", d: "Oldest first, across accounts" }, { obj: "pigeonholes", u: "cleanup", t: "The plan updates", d: "New mail joins the moves" }, { obj: "envelope", u: "overview", t: "+n badges", d: "On each place until you open it" }])}</div>
      <div class="rail col" style="gap:22px"><section><div class="sec-h"><h2>Waiting on you</h2></div>${["cedar-works.example", "example.com"].map((d, i) => `<div class="wr"><span class="mono">${d.slice(0, 2).toUpperCase()}</span><div class="ell"><b>${d}</b> <span class="cap">· Gmail</span></div><span class="age">${i ? "1 day" : "2 days"}</span><span class="btn sm icon">${ICON.ext}</span></div>`).join("")}</section>
      ${emptyP({ obj: "door", u: "overview", title: "New mail lands on the mat", body: "Each check sorts what came in since the last one; nothing changes until you confirm." })}</div></div></div>`, { status: "idle" });
  async function checkPlay(root, alive) {
    while (alive()) {
      const p = pa(root); const st = root.querySelector(".status"); const say = root.querySelector("[data-say]"); const lead = root.querySelector("[data-lead]"); const finds = root.querySelector("[data-finds]");
      p.pose("idle"); finds.innerHTML = ""; say.classList.add("xf"); lead.classList.add("xf");
      await wait(1200); if (!alive()) return;
      st.innerHTML = STATUS.scanning({ read: "0 of 412", percent: 0, left: "About 20 s" }); p.pose("reading");
      await setText(say, "Checking for new mail…"); await setText(lead, "Reading what came in since this morning.");
      const bar = st.querySelector(".bar i"); const num = st.querySelector(".num");
      const rows = [["alert", "Alert emails", 12], ["news", "Newsletters", 14], ["promo", "Promotions", 7], ["person", "Personal", 3], ["doc", "Transactional", 2]];
      for (let k = 0; k < rows.length; k++) {
        await wait(UI.rm ? 500 : 700); if (!alive()) return;
        bar.style.width = `${(k + 1) * 20}%`; num.textContent = `${(k + 1) * 82} of 412`;
        finds.insertAdjacentHTML("beforeend", `<div class="ledger find">${ICON[rows[k][0]]}<span class="lbl">${rows[k][1]}</span><span class="dots"></span><span class="num plus">+${rows[k][2]}</span></div>`);
        const f = finds.lastElementChild; void f.offsetWidth; f.classList.add("in");
      }
      await wait(600); if (!alive()) return;
      st.innerHTML = STATUS.done({ newTotal: 38 }); p.pose("happy"); p.state("celebrate");
      await setText(say, "Done. 38 came in since your last check."); await setText(lead, "Two people are waiting on you; the oldest wrote 2 days ago.");
      countUp(root.querySelector('[data-g="0"]'), 0, 38, M.count);
      await wait(3600); if (!alive()) return;
      p.state(""); st.innerHTML = STATUS.idle();
    }
  }

  const moveRow = (i, t, why, n, act, pick) => `<div class="move" data-m="${i}"><i class="edge ${pick ? "sw-trash" : "sw-leave"}"></i><span class="glyph">${ICON[pick ? "trash" : "archive"]}</span><div style="min-width:0"><div class="row" style="gap:8px"><span class="ui ell" style="font-size:15px">${t}</span>${pick ? `<span class="stamp-tag">${ICON.stamp}Pochi’s pick</span>` : ""}</div><div class="cap ell">${why}</div></div><div class="figcol" style="text-align:right"><div class="fig">${n}</div><div class="cap">emails</div></div><span class="btn sm ${pick ? "pick" : ""}" data-b="${i}">${act}</span></div>`;
  const fold = () => shell("cleanup", `${mast({ u: "cleanup", title: "Clean up", sub: "48,210 emails · 2 accounts", say: "<span data-say>Three moves clear 6,965 emails.</span>", sayCls: "say-sm", size: 64 }).replace(/data-pochi="[^"]+"/, 'data-pochi="m"')}
    <div class="pad" style="padding-top:14px" data-list>${moveRow(0, "Move 1,960 old promotions to the Trash", "120 senders · frees 0.6 GB", "1,960", "Review 120 senders", true)}${moveRow(1, "Archive 2,830 alert emails", "84 senders · older than 3 months", "2,830", "Review 84 senders")}${moveRow(2, "Archive 2,175 newsletter emails", "12 senders · never opened", "2,175", "Review 12 senders")}
    ${nextUp("After a move", [{ obj: "ledger", u: "activity", t: "A line in Activity", d: "What changed, with Undo for 30 days" }, { obj: "tray", u: "overview", t: "A lighter inbox", d: "Archived mail stays searchable" }, { obj: "pigeonholes", u: "cleanup", t: "The next move", d: "Biggest first, when you are ready" }])}</div>`, { counts: { cleanup: "6,965" } });
  async function foldPlay(root, alive) {
    const list = root.querySelector("[data-list]"); const html = list.innerHTML; const main = root.querySelector(".main");
    while (alive()) {
      list.innerHTML = html; const p = pa(root); p.pose("idle"); main.querySelectorAll(".impact,.toast").forEach((n) => n.remove());
      await wait(1400); if (!alive()) return;
      const b = list.querySelector('[data-b="0"]'); b.classList.add("press"); await wait(M.press); b.classList.remove("press");
      main.insertAdjacentHTML("beforeend", impact({ float: true, title: "Move 1,960 promotions to the Trash", segs: [["sw-trash", 1960, "to the Trash", "120 senders · after you approve"], ["sw-keep", 118, "stay", "2 senders you chose Keep"]], foot: [["undo", "Undo <b>30 days</b>, in Activity"]], act: "Move 1,960 to the Trash" }));
      const imp = main.querySelector(".impact"); imp.classList.add("fade-in"); p.pose("lean");
      await wait(2200); if (!alive()) return;
      const a = imp.querySelector(".btn.primary"); a.classList.add("press"); await wait(M.press); a.classList.remove("press");
      imp.style.transition = "opacity 200ms"; imp.style.opacity = 0; await wait(200); imp.remove(); p.pose("idle");
      const row = list.querySelector('[data-m="0"]'); const h = row.offsetHeight; row.style.height = `${h}px`; row.style.transition = UI.rm ? "opacity 200ms linear" : `height ${M.fold}ms var(--ease-out), opacity 200ms, margin ${M.fold}ms var(--ease-out), padding ${M.fold}ms var(--ease-out)`; void row.offsetWidth;
      row.style.opacity = 0; if (!UI.rm) { row.style.height = "0px"; row.style.marginTop = "0px"; row.style.paddingTop = "0px"; row.style.paddingBottom = "0px"; row.style.borderWidth = "0px"; }
      await wait(M.fold); if (UI.rm) row.remove();
      main.insertAdjacentHTML("beforeend", `<div class="toast fade-in"><img src="${P("happy")}" width="24" alt=""><span>Moved 1,960 promotions to the Trash.</span><span class="btn sm">Undo</span></div>`);
      p.pose("happy"); p.state("celebrate");
      await wait(3600); if (!alive()) return;
      p.state("");
    }
  }

  const STATES = [["idle", "Idle", "breathes, 5.2 s; blinks"], ["reading", "Reading", "glasses on, sways ±2°"], ["docs", "Working on documents", "flap opens, a letter rises"], ["happy", "Done", "hops once, 1.2 s"], ["lean", "Leaning toward a confirm", "700 ms spring, back in 900 ms"], ["signedout", "Signed out", "stamp gone, key in hand"], ["offline", "Offline", "looks at the cut line"], ["sleepy", "Sleepy", "slower breath, 7.5 s"]];
  const states = () => `<div class="win" style="height:520px">${titlebar()}<div class="main" data-u="overview" style="margin:0 8px 8px">${mast({ u: "overview", title: "Pochi", sub: "one build, eight poses", say: `<span data-name>Idle</span>`, lead: `<span data-what>breathes, 5.2 s; blinks</span>`, size: 150 }).replace(/data-pochi="[^"]+"/, 'data-pochi="m"')}
    <div class="pad"><div class="row wrap" style="gap:8px">${STATES.map(([k, l], i) => `<span class="chip" data-s="${i}">${l}</span>`).join("")}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:0 32px;margin-top:16px">${[["Idle", "Overview on a normal day, Setup"], ["Reading", "a first read, every check"], ["Working on documents", "saving to your folders"], ["Done", "after a check or an act"], ["Leaning toward a confirm", "when an impact card opens"], ["Signed out", "an account needs you"], ["Offline", "no connection"], ["Sleepy", "a quiet day, paused"]].map(([a, b]) => `<div class="kv"><span>${a}</span><span class="dots"></span><span class="cap">${b}</span></div>`).join("")}</div></div></div></div>`;
  async function statesPlay(root, alive) {
    let i = 0;
    while (alive()) {
      const [k, l, w] = STATES[i % STATES.length]; const p = pa(root);
      root.querySelectorAll("[data-s]").forEach((c) => c.classList.toggle("on", +c.dataset.s === i % STATES.length));
      p.pose(k); if (k === "happy") p.state("celebrate"); else p.state("");
      root.querySelector("[data-name]").textContent = l; root.querySelector("[data-what]").textContent = w;
      await wait(2600); i++;
    }
  }

  const nav2 = () => shell("overview", `<div data-screen>${OV_PAGE.normal()}</div>`, { status: "done" });
  async function nav2Play(root, alive) {
    const main = root.querySelector(".main");
    while (alive()) {
      main.querySelectorAll(".scrim,.sheet").forEach((n) => n.remove());
      await wait(1500); if (!alive()) return;
      main.insertAdjacentHTML("beforeend", `<div class="scrim" style="opacity:0;transition:opacity ${M.sheet}ms"></div><div class="sheet" style="transform:translateX(${UI.rm ? 0 : 40}px);opacity:0;transition:transform ${M.sheet}ms var(--ease-out), opacity ${M.sheet}ms"><div class="row" style="justify-content:space-between"><h2 style="font:450 24px/1.2 var(--font-display)">Waiting on you</h2><span class="btn sm icon ghost">${ICON.x}</span></div><p class="cap" style="margin-top:12px">Oldest first. Each opens a search for exactly these emails.</p><div style="margin-top:14px">${["cedar-works.example", "example.com"].map((d) => `<div class="wr"><span class="mono">${d.slice(0, 2).toUpperCase()}</span><b class="ell">${d}</b><span class="age">2 days</span><span class="btn sm icon">${ICON.ext}</span></div>`).join("")}</div></div>`);
      const s = main.querySelector(".sheet"); const sc = main.querySelector(".scrim"); void s.offsetWidth; s.style.transform = "none"; s.style.opacity = 1; sc.style.opacity = 1;
      await wait(3000); if (!alive()) return;
      s.style.opacity = 0; sc.style.opacity = 0; await wait(M.sheet);
    }
  }

  const setup = () => bare(`${mast({ u: "setup", title: "<span data-h>Hi, I’m Pochi.</span>", say: "<span data-l>Connect an account to start.</span>", sayCls: "say-sm", size: 120 }).replace(/data-pochi="[^"]+"/, 'data-pochi="m"')}<div class="stagewrap"><div class="col" style="width:min(860px,100%);align-items:center"><div class="stage" data-stage style="transition:opacity 240ms, transform 240ms var(--ease-out)">${prov("Continue with Gmail")}</div><div style="width:100%" data-next>${SETUP_STEPS(1)}</div></div></div>`);
  const SETUP_STEPS = (n) => nextUp("What comes next", [
    { obj: "mailbox", u: "setup", t: "Connect an account", d: "On Google’s own page", state: n > 1 ? "done" : "now" },
    { obj: "envelope", u: "overview", t: "One question", d: "What should I help with?", state: n > 2 ? "done" : n === 2 ? "now" : "" },
    { obj: "pigeonholes", u: "cleanup", t: "I read your mailbox", d: "Your plan appears on Overview", state: n === 3 ? "now" : "" }]);
  const PROMISES = `<div style="margin-top:18px;width:100%"><div class="prom">${ICON.device}<span><b>Your email stays on this computer.</b> No server, no cloud AI.</span></div><div class="prom">${ICON.shield}<span><b>I start read-only.</b> I ask before my first change.</span></div><div class="prom">${ICON.key}<span><b>I never see your password.</b></span></div></div>`;
  const prov = (t, f, o) => `${provRow(t, f)}${f ? `<p class="cap" style="margin-top:14px">Your browser shows Google’s own page. When you approve, it comes back here by itself.</p>` : PROMISES}`;
  const provRow = (t, f) => `<div class="prov ${f ? "focus" : ""}"><span class="logo" style="background:var(--provider-google-blue)">G</span><span class="ell">${t}</span><span class="grow"></span>${ICON.chev}</div>`;
  async function setupPlay(root, alive) {
    while (alive()) {
      const p = pa(root); const st = root.querySelector("[data-stage]"); const h = root.querySelector("[data-h]"); const l = root.querySelector("[data-l]");
      const nx = root.querySelector("[data-next]");
      h.textContent = "Hi, I’m Pochi."; l.textContent = "Connect an account to start."; p.pose("idle"); st.innerHTML = prov("Continue with Gmail"); nx.innerHTML = SETUP_STEPS(1);
      await wait(1600); if (!alive()) return;
      st.innerHTML = prov("Finish signing in in your browser…", true); p.pose("reading"); h.textContent = "Over to your browser."; l.textContent = "Approve there; I’ll wait.";
      await wait(2400); if (!alive()) return;
      p.pose("happy"); p.state("celebrate"); h.textContent = "Connected."; l.textContent = "me@example.com is ready. What should I help with?"; nx.innerHTML = SETUP_STEPS(2);
      st.style.opacity = 0; st.style.transform = UI.rm ? "none" : "translateX(-16px)"; await wait(240);
      st.innerHTML = `${[["people", "Catch what matters", "People waiting on you, deadlines"], ["archive", "Declutter", "Alerts, newsletters, promotions you never open"], ["folder", "Organize", "Put email into clear types and topics, as labels"], ["clip", "Save documents", "Invoices, payslips and IDs, to your folders"]].map(([ic, t, d]) => `<div class="help on"><span class="glyph pick">${ICON[ic]}</span><div><b>${t}</b><div class="cap">${d}</div></div><span class="check on"></span></div>`).join("")}<span class="btn primary lg" style="width:100%;margin-top:14px">Read my mailbox</span>`;
      st.style.transform = UI.rm ? "none" : "translateX(16px)"; void st.offsetWidth; st.style.opacity = 1; st.style.transform = "none";
      await wait(3200); if (!alive()) return; p.state("");
    }
  }

  const docs = () => shell("documents", `${mast({ u: "documents", title: "Documents", sub: "2,400 found in your email", say: "<span data-say>1,600 are only in Gmail.</span>", sayCls: "say-sm", size: 90, acts: `<span class="btn primary">Save all 1,600…</span>` }).replace(/data-pochi="[^"]+"/, 'data-pochi="m"')}<div class="pad" style="padding-top:16px">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:12px"><h2>Saving, kind by kind</h2><span class="crumb">${ICON.folder}<span>Documents</span>${ICON.chev}<span>Pochimail</span></span></div>
    <div class="kinds" style="margin-top:12px">${[["doc", "Invoices", 1359], ["sheet", "Payslips", 309], ["key", "IDs", 75], ["doc", "Contracts", 163], ["cal", "Tickets", 296], ["doc", "Other", 198]].map(([ic, l, n], i) => `<div class="kind" data-kind="${i}"><div class="k">${ICON[ic]}<span class="ell">${l}</span></div><div class="n">${fmt(n)}</div><div class="bar"><i style="width:0%"></i></div><div class="cap ell" data-saved>waiting</div></div>`).join("")}</div>
    <div class="dcols" style="margin-top:18px"><section style="min-width:0"><h2>Invoices by issuer</h2>${[["HE", "Harbor Energy", "154 documents"], ["NT", "Northwind Telecom", "73 documents"], ["AW", "Atlas Water", "66 documents"]].map(([m, n, d], r) => `<div class="iss" style="grid-template-columns:34px minmax(0,1fr) auto 16px"><span class="mono">${m}</span><div class="ell"><b>${n}</b><div class="cap">${d}</div></div><div class="months">${[...Array(12)].map((_, i) => `<i class="mk ${(i + r) % 3 ? "g" : "s"}" data-mk></i>`).join("")}</div><span class="chev">${ICON.chev}</span></div>`).join("")}</section>
    <aside>${emptyP({ obj: "folder", u: "documents", title: "A saved file opens here", body: "Choose an issuer to see where its files are saved." })}</aside></div>
    ${nextUp("What comes next", [{ obj: "folder", u: "documents", t: "Each kind to its folder", d: "Invoices, Payslips, IDs… inside Pochimail", state: "now" }, { obj: "envelope", u: "overview", t: "Named by month and issuer", d: "2026-11 harbor-energy invoice.pdf" }])}</div>`);
  async function docsPlay(root, alive) {
    while (alive()) {
      const p = pa(root); const say = root.querySelector("[data-say]"); say.classList.add("xf");
      p.pose("idle"); await setText(say, "1,600 are only in Gmail."); await wait(1600); if (!alive()) return;
      const kinds = [...root.querySelectorAll("[data-kind]")]; kinds.forEach((k) => { k.querySelector(".bar i").style.width = "0%"; k.querySelector("[data-saved]").textContent = "waiting"; });
      root.querySelectorAll("[data-mk]").forEach((m, i) => { if (i % 3) { m.classList.remove("s"); m.classList.add("g"); } });
      p.pose("docs"); await setText(say, "Saving 1,600 documents, each kind to its folder.");
      const PCT = [34, 30, 40, 36, 31, 35];
      root.querySelectorAll("[data-mk].g").forEach((m, i) => setTimeout(() => { m.classList.remove("g"); m.classList.add("s"); }, (UI.rm ? 60 : 110) * i));
      for (let i = 0; i < kinds.length; i++) { if (!alive()) return; const k = kinds[i]; k.querySelector(".bar i").style.width = `${PCT[i] + 50}%`; k.querySelector("[data-saved]").textContent = "saving…"; await wait(UI.rm ? 250 : 450); k.querySelector("[data-saved]").textContent = "saved"; }
      await wait(600); if (!alive()) return;
      p.pose("happy"); p.state("celebrate"); await setText(say, "Saved 1,600 documents to your folders."); await wait(2600); if (!alive()) return; p.state("");
    }
  }

  const NOTE_RM = " Reduced motion: 200 ms cross-fades, final values, Pochi still.";
  screen("motion", "A check: start, progress, what’s new", "motion", check, { play: checkPlay, note: "Status swaps (200 ms); Pochi puts glasses on; the one sidebar bar glides (600 ms); findings rise 8 px (320 ms); done: Pochi hops once (1.2 s), the figure counts up (600 ms)." + NOTE_RM });
  screen("motion", "Confirm, act, fold, Undo", "motion", fold, { play: foldPlay, note: "Press collapses the 2 px edge (150 ms); the impact card rises (220 ms) and Pochi leans toward it (700 ms spring); the move folds (260 ms); the toast rises (220 ms) with Undo for 5 s." + NOTE_RM });
  screen("motion", "Pochi’s states", "motion", states, { play: statesPlay, note: "Every change is a transition between rows of one pose table: layers fade (240 ms), eyes and hands move (500–600 ms), the flap folds (420 ms). Loops: breathing, blink, reading sway, sleepy breath." + NOTE_RM });
  screen("motion", "Sheet and toast", "motion", nav2, { play: nav2Play, note: "Scrim fades and the sheet slides in (250 ms); no stamp, overshoot or rotation." + NOTE_RM });
  screen("motion", "Setup steps", "motion", setup, { play: setupPlay, note: "Pochi reads while the browser sign-in runs, hops when it lands, the step slides 16 px (240 ms)." + NOTE_RM });
  screen("motion", "Working on documents", "motion", docs, { play: docsPlay, note: "The docs pose: the flap folds open and a letter with a paperclip rises (520 ms). Real progress stays in the sidebar bar." + NOTE_RM });
}
