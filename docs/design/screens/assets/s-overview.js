const OV_PAGE = {};
{
  const spark = (vals) => { const mx = Math.max(...vals); const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 70},${17 - (v / mx) * 15}`).join(" "); return `<svg class="spark" viewBox="0 0 70 18" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--ink-2)" stroke-width="1.5"/></svg>`; };
  const sug = (icon, title, why, act) => `<div class="sug"><span class="glyph">${ICON[icon]}</span><div style="min-width:0"><div class="ui ell" style="font-size:15px">${title}</div>${why ? `<div class="cap ell">${why}</div>` : ""}</div><span class="go-cue">${act}${ICON.chev}</span></div>`;
  const glance = (items) => `<div class="glance">${items.map(([fig, cap, plus, wait]) => `<a>${ICON.chev.replace("<svg", '<svg class="go"')}<div class="fig num">${wait ? `<span class="skel" style="width:56px;height:24px;display:inline-block"></span>` : fig}${plus ? `<small>${plus}</small>` : ""}</div><div class="cap ell">${cap}</div></a>`).join("")}</div>`;
  const w = (d, acct, n, age, dim) => `<div class="wr ${dim ? "dim" : ""}"><div class="ell"><b class="ell" style="display:block">${d}</b><span class="cap">${acct}</span></div><span class="age">${age}</span><span title="Open in Gmail">${ICON.ext}</span></div>`;
  const waiting = (rows, total, more = true) => `<section class="o-wait"><div class="sec-h"><h2>Waiting on you</h2>${more ? `<span class="link cap">See all ${total}</span>` : ""}</div>${rows}</section>`;
  const waitEmpty = () => `<section class="o-wait"><div class="sec-h"><h2>Waiting on you</h2></div>${emptyP({ obj: "tray", u: "overview", title: "Nobody is waiting on you" })}</section>`;
  const BIG = { size: "6.4 GB", stays: 78, keep: "5.0 GB", go: "1.4 GB", rows: [["Alert emails", "14,120", "+12", [5, 6, 7, 6, 8, 9, 8, 10]], ["Newsletters", "11,402", "+14", [9, 9, 8, 10, 11, 10, 12, 11]], ["Promotions", "9,876", "+7", [4, 6, 5, 7, 6, 8, 7, 9]], ["Personal", "7,330", "+3", [3, 3, 4, 3, 4, 4, 3, 4]], ["Transactional", "5,482", "+2", [2, 3, 3, 2, 3, 4, 3, 3]]] };
  const links = (counts = ["17", "3", "8"]) => `<section class="o-mail" style="min-width:0"><h2>Connections</h2>${["Accounts", "Subscriptions", "Orders"].map((l, i) => `<div class="kv click"><span>${l}</span><span class="dots"></span><span class="num">${counts[i]}</span>${ICON.chev}</div>`).join("")}</section>`;
  const mailbox = (m = BIG) => `<section class="o-mail" style="min-width:0"><div class="sec-h"><h2>Your mailbox</h2></div>
    <div class="space" role="img" aria-label="Stays ${m.keep}, can go ${m.go}"><i style="width:${m.stays}%;background:var(--ink-1)"></i><i class="hatch" style="width:${100 - m.stays}%"></i></div>
    <div class="row cap" style="gap:16px;flex-wrap:wrap"><span><i class="sw" style="background:var(--ink-1)"></i> Stays ${m.keep}</span><span><i class="sw hatch"></i> Can go ${m.go}</span><span>of ${m.size}</span></div>
    <div style="margin-top:12px">${m.rows.map(([l, n, plus, v]) => `<div class="kv click"><span>${l}</span>${plus ? `<span class="plus" style="margin-left:8px;font-size:12px">${plus}</span>` : ""}<span class="dots"></span><span class="num">${n}</span>${v ? spark(v) : ""}</div>`).join("")}</div>
    ${m.foot ?? ""}</section>${links(m.links)}`;
  const page = (m, g, left, rail) => `${mast({ u: "overview", title: "Overview", ...m })}<div class="pad" style="padding-top:18px">${g ? glance(g) : ""}<div class="ov"><div style="min-width:0">${left}</div><div class="rail col" style="gap:26px;min-width:0">${rail}</div></div></div>`;
  const L = (icon, label, n, cls = "") => `<div class="ledger ${cls}">${ICON[icon]}<span class="lbl">${label}</span><span class="dots"></span><span class="num">${n}</span></div>`;
  const Wt = (icon, label) => `<div class="ledger" style="color:var(--muted-foreground)">${ICON[icon]}<span class="lbl">${label}</span><span class="wait-dash"></span><span class="skel" style="width:46px"></span></div>`;
  const plan = (steps, note = "") => `<div class="sec-h"><h2>Pochi’s plan</h2><span class="cap">${note}</span></div>${steps}`;
  const W2 = w("cedar-works.example", "Work", 2, "2 days") + w("example.com", "Gmail", 1, "1 day");

  const firstZero = () => page({ pose: "reading", say: "I’m still sorting 190 emails." },
    [["190", "emails"]],
    `<div class="sec-h"><h2>Sorting into</h2></div>${Wt("alert", "Alert emails")}${Wt("news", "Newsletters")}${Wt("promo", "Promotions")}${Wt("person", "Personal")}${Wt("doc", "Transactional")}
     <div style="margin-top:20px">${emptyP({ obj: "pigeonholes", u: "cleanup", title: "Your plan lands here" })}</div>`,
    `${waitEmpty()}`);
  const firstHalf = () => page({ pose: "reading", say: "Sorting your emails: 112 read so far. Nothing found yet." },
    [["112", "of 190 sorted"], ["", "can go", "", true]],
    `<div class="sec-h"><h2>Found so far</h2></div>${L("alert", "Alert emails", "38", "fade-in")}${L("news", "Newsletters", "24", "fade-in")}${L("promo", "Promotions", "22", "fade-in")}${L("person", "Personal", "17", "fade-in")}${L("doc", "Transactional", "11", "fade-in")}`,
    `${waiting(w("cedar-works.example", "Work", 2, "2 days") + `<div class="wr" style="cursor:default"><div class="skel" style="width:70%"></div><span class="skel" style="width:30px"></span><span></span></div>`, "1 so far", false)}`);
  const SMALL = { size: "38 MB", stays: 64, keep: "24 MB", go: "14 MB", rows: [["Alert emails", "64"], ["Newsletters", "41"], ["Promotions", "38"], ["Personal", "29"], ["Transactional", "18"]], foot: `<div class="cap" style="margin-top:8px">Since March 2019 · 47 senders</div>` };
  const firstDone = () => page({ pose: "happy", state: "celebrate", say: "2 people are waiting on you", lead: "The oldest has waited 3 days", acts: `<span class="btn primary">See who</span>` },
    [["190", "emails sorted"], ["2", "waiting on you"], ["14 MB", "can go"], ["7", "documents to save"]],
    plan(`${sug("alert", "Archive 52 alert emails", "", "Review 6 senders")}${sug("news", "Unsubscribe from 9 newsletters you never open", "", "Review 9 senders")}${sug("promo", "Move 28 promotions you never open to the Trash", "", "Review 11 senders")}`),
    `${waiting(w("cedar-works.example", "Gmail", 2, "3 days") + w("example.com", "Gmail", 1, "1 day"), 2, false)}${mailbox(SMALL)}`);
  const normal = (o = {}) => page({ pose: "idle", say: "2 people are waiting on you", lead: "The oldest has waited 2 days", acts: `<span class="btn primary">See who</span>`, narrow: o.narrow },
    [["38", "new since your last check"], ["2", "waiting on you"], ["1.4 GB", "can go"], ["40", "documents to save"]],
    plan(`${sug("alert", "Archive 2,830 alert emails", "", "Review 84 senders")}${sug("news", "Unsubscribe from 12 newsletters you never open", "", "Review 12 senders")}${sug("promo", "Move 1,960 promotions you never open to the Trash", "", "Review 120 senders")}`),
    `${waiting(W2, 2, false)}${mailbox()}`);
  const stillWrites = () => page({ pose: "idle", say: "sunday.example still writes", lead: "I archive its new emails.", acts: `<span class="btn">Stop archiving…</span>` },
    [["38", "new since your last check"], ["2", "waiting on you"], ["1.4 GB", "can go"], ["40", "documents to save"]],
    plan(sug("alert", "Archive 2,830 alert emails", "", "Review 84 senders")),
    `${waiting(W2, 2, false)}${mailbox()}`);
  const quiet = () => page({ pose: "sleepy", say: "Nothing needs you today.", },
    [["6", "new since your last check"], ["0", "waiting on you"], ["0.1 GB", "can go"], ["0", "documents to save"]],
    `<div class="sec-h"><h2>This week</h2><span class="link cap">See it in Activity</span></div>
     <div class="kv"><span>Emails in</span><span class="dots"></span><span class="num">214</span></div><div class="kv"><span>Handled by you</span><span class="dots"></span><span class="num">1,240</span></div><div class="kv"><span>Archived automatically</span><span class="dots"></span><span class="num">96</span></div><div class="kv"><span>Freed</span><span class="dots"></span><span class="num">0.4 GB</span></div>
     <div style="margin-top:18px">${emptyP({ obj: "pigeonholes", u: "cleanup", title: "No plan today" })}</div>`,
    `${waitEmpty()}${mailbox({ ...BIG, stays: 98, keep: "6.3 GB", go: "0.1 GB", rows: BIG.rows.map(([a, b, , d]) => [a, b, "", d]) })}`);
  const error = () => page({ pose: "signedout", say: "me@work.example signed out, so I can’t read it.", acts: `<span class="btn primary">Reconnect</span>` },
    [["21", "new on me@example.com"], ["1", "waiting, 1 more from Tuesday"], ["0.9 GB", "can go"], ["22", "documents to save"]],
    `<div class="notice" style="margin-bottom:14px"><span class="glyph warn">${ICON.warn}</span><span class="grow">Figures for me@work.example are from Tuesday, 6:40 PM.</span></div>
     ${plan(`${sug("alert", "Archive 1,630 alert emails", "", "Review 51 senders")}${sug("news", "Unsubscribe from 8 newsletters you never open", "", "Review 8 senders")}${sug("promo", "Move 1,204 promotions you never open to the Trash", "", "Review 72 senders")}`)}
     ${emptyP({ obj: "mailbox", u: "setup", title: "me@work.example’s steps return here" })}`,
    `${waiting(w("example.com", "Gmail", 1, "1 day") + w("cedar-works.example", "Work", 2, "Tuesday’s list", true), 2, false)}${mailbox()}`);
  const paused = () => page({ pose: "sleepy", say: "Paused at 2,016 of 4,800.", acts: `<span class="btn primary">${ICON.play} Resume</span>` },
    [["2,016", "of 4,800 read"], ["3", "waiting so far"], ["", "can go", "", true], ["", "documents", "", true]],
    `<div class="sec-h"><h2>Found so far</h2></div>${L("alert", "Alert emails", "812")}${L("news", "Newsletters", "540")}${L("promo", "Promotions", "466")}${L("person", "Personal", "128")}${L("doc", "Transactional", "70")}
     <div style="margin-top:20px">${emptyP({ obj: "pigeonholes", u: "cleanup", title: "Your plan waits for the rest" })}</div>`,
    `${waiting(w("cedar-works.example", "Work", 2, "8 days") + w("example.com", "Gmail", 3, "4 days") + w("example.jp", "Gmail", 1, "5 h"), 3, false)}`);
  const offline = () => page({ pose: "offline", say: "You’re offline" },
    [["0", "new since your last check"], ["2", "waiting on you"], ["1.4 GB", "can go"], ["40", "documents to save"]],
    plan(`${sug("alert", "Archive 2,830 alert emails", "", "Review 84 senders")}${sug("news", "Unsubscribe from 12 newsletters you never open", "Unsubscribing waits for the connection", "Review 12 senders")}${sug("promo", "Move 1,960 promotions you never open to the Trash", "Runs when you are back online", "Review 120 senders")}`),
    `${waiting(W2, 2, false)}${mailbox()}`);
  const BIGGEST = { size: "18.6 GB", stays: 61, keep: "11.3 GB", go: "7.3 GB", rows: [["Alert emails", "38,410", "", [5, 7, 9, 8, 10, 12, 11, 13]], ["Newsletters", "27,966", "", [9, 9, 10, 11, 11, 12, 12, 13]], ["Promotions", "21,302", "", [4, 6, 5, 7, 8, 8, 9, 9]], ["Personal", "9,880", "", [3, 3, 4, 3, 4, 4, 3, 4]], ["Transactional", "7,324", "", [2, 3, 3, 2, 3, 4, 3, 3]]] };
  const hugeReading = () => page({ pose: "reading", say: "Sorting your emails: 41,200 read so far." },
    [["41,200", "read so far"], ["31", "waiting so far"], ["", "can go", "", true], ["6,920", "documents found"]],
    `<div class="sec-h"><h2>Found so far</h2></div>${L("alert", "Alert emails", "15,604")}${L("news", "Newsletters", "11,218")}${L("promo", "Promotions", "8,733")}${L("person", "Personal", "3,902")}${L("doc", "Transactional", "1,743")}`,
    `${waiting(w("regional-health-insurance-and-benefits-office.example", "Gmail", 4, "47 days") + w("cedar-works.example", "Work", 2, "8 days"), 31)}`);
  const hugeDone = () => page({ pose: "happy", say: "31 people are waiting on you", acts: `<span class="btn primary">See the 31 ${ICON.chev}</span>` },
    [["104,882", "emails sorted"], ["31", "waiting on you"], ["7.3 GB", "can go"], ["4,812", "documents to save"]],
    plan(`${sug("alert", "Archive 31,260 alert emails", "", "Review 640 senders")}${sug("promo", "Move 18,940 promotions you never open to the Trash", "", "Review 880 senders")}${sug("news", "Unsubscribe from 212 newsletters you never open", "", "Review 212 senders")}`),
    `${waiting(w("regional-health-insurance-and-benefits-office.example", "Gmail", 4, "47 days") + w("a-very-long-subdomain.of-a-property-management-company.example", "Work", 12, "40 days") + w("example.com", "Gmail", 1, "33 days"), 31)}${mailbox(BIGGEST)}`);
  const elsewhere = () => `${mast({ u: "activity", title: "Activity", })}<div class="pad" style="padding-top:8px">${ACT_PAGE.body()}
    <div class="toast fade-in"><img src="${P("happy")}" width="26" alt=""><span>Check done: 38 new, 2 people waiting.</span><span class="btn sm">See what’s new</span><span class="btn sm icon" title="Dismiss">${ICON.x}</span></div></div>`;
  const nc = { cleanup: 33, documents: 3 };
  OV_PAGE.normal = normal; OV_PAGE.page = page; OV_PAGE.sug = sug;
  const NOTE = "Masthead: one sentence and the one thing to do first (people waiting, then a broken account, then the biggest move). Glance line: four figures, each opens its place. Then the plan beside who is waiting and the mailbox.";
  screen("overview", "A normal day", "populated", () => shell("overview", normal(), { newCounts: nc, status: "done" }), { note: NOTE });
  screen("overview", "A sender still writes", "populated", () => shell("overview", stillWrites(), { newCounts: nc, status: "done" }), { note: "Shown before any new question, for 7 days or until Stop. Stop keeps the sender." });
  screen("overview", "Stop archiving: confirm", "confirm", () => shell("overview", `${stillWrites()}<div class="scrim"></div><div class="dlg"><h3>Stop archiving sunday.example?</h3><p class="ui muted">Its new emails will stay in your inbox, and I keep this sender. This can’t be undone.</p><div class="row" style="justify-content:flex-end;gap:8px"><span class="btn">Cancel</span><span class="btn danger">Stop archiving</span></div></div>`, { newCounts: nc, status: "done" }), { note: "Asks once. Activity uses the same dialog." });
  screen("overview", "Unsubscribe: confirm", "confirm", () => shell("overview", `${stillWrites()}<div class="scrim"></div><div class="dlg"><h3>Unsubscribe from sunday.example?</h3><p class="ui muted">You never opened its 25 emails. If this fails or it keeps writing, I archive the new ones. Unsubscribing can’t be undone.</p><div class="row" style="justify-content:flex-end;gap:8px"><span class="btn">Cancel</span><span class="btn danger">Unsubscribe and archive 25</span></div></div>`, { newCounts: nc, status: "done" }), { note: "Every unsubscribe asks first; the cleanup plan bar too." });
  screen("overview", "First read: 190 emails in, none sorted yet", "scanning", () => shell("overview", firstZero(), { status: "scanning", verb: "Sorting", read: "0 of 190", percent: 2, left: "About a minute", counts: { cleanup: "…", documents: "…" } }), { note: "Full from the first second: the five piles waiting (a skeleton where a count lands) and empty-with-purpose blocks that say what will appear." });
  screen("overview", "First read: 112 of 190 sorted", "scanning", () => shell("overview", firstHalf(), { status: "scanning", verb: "Sorting", read: "112 of 190", percent: 59, left: "About 30 s left", counts: { cleanup: "…", documents: 9 } }), { note: "Findings rise in as ledger lines; the first person waiting already shows." });
  screen("overview", "First read done: the plan", "done", () => shell("overview", firstDone(), { status: "done", newTotal: 190, counts: { cleanup: 113, documents: 7 }, accounts: "me@example.com" }), { note: "Pochi hops once." });
  screen("overview", "Quiet day: nothing needs you", "empty", () => shell("overview", quiet()), { note: "Pochi is sleepy; This week replaces the plan; both empty areas say what will appear and from where." });
  screen("overview", "An account signed out", "error", () => shell("overview", error(), { status: "error" }), { note: "Pochi’s stamp is missing (dashed, like everything that needs you) and Pochi holds the key toward Reconnect." });
  screen("overview", "Paused", "scanning", () => shell("overview", paused(), { status: "paused" }), { note: "Keeps what was read and says the plan waits for the rest." });
  screen("overview", "Offline", "error", () => shell("overview", offline(), { status: "offline" }), { note: "A status line and the masthead, never a pop-up. Pochi looks at the cut line to its cloud." });
  screen("overview", "100k emails: total unknown, still reading", "extreme", () => shell("overview", hugeReading(), { status: "unknown", read: "41,200", left: "Around 40 min for this size", counts: { cleanup: "…", documents: 6920 }, accounts: "All accounts · 3" }), { note: "No stale total: count read, a gliding sidebar hairline, real findings." });
  screen("overview", "100k emails: done", "extreme", () => shell("overview", hugeDone(), { status: "done", newTotal: "104,882", counts: { cleanup: "60,040", documents: 4812 }, accounts: "All accounts · 3" }), { note: "Six-digit figures fit the glance line; long domains cut with an ellipsis." });
  screen("overview", "Check done while on another screen", "done", () => shell("activity", elsewhere(), { status: "done", newCounts: nc }), { note: "A quiet toast and +n badges; nothing jumps." });
  screen("overview", "Narrow window", "populated", () => shell("overview", normal({ narrow: true }), { narrow: true, newCounts: nc, tall: true }), { note: "At 720 the scene becomes a strip above the title, the glance line wraps to two by two, and Waiting on you moves above the plan." });

  const sheet = (inner, foot = "") => `<div class="scrim"></div><div class="sheet"><div class="row" style="justify-content:space-between"><h2 style="font:450 24px/1.2 var(--font-display)">Waiting on you</h2><span class="btn sm icon ghost" title="Close">${ICON.x}</span></div>${inner}<div style="margin-top:auto">${foot}</div></div>`;
  const why = `<p class="cap" style="margin:12px 0 0">Oldest first</p>`;
  const grp = (t, rows) => `<div style="margin-top:14px"><div class="over">${t}</div>${rows}</div>`;
  const full = () => sheet(`${why}${grp("More than a week", w("lumen-care.example", "Gmail", 1, "9 days") + w("cedar-works.example", "Work", 2, "8 days"))}${grp("This week", w("example.com", "Gmail", 3, "4 days") + w("atlas-water.example", "Work", 1, "3 days") + w("example.net", "Gmail", 1, "3 days") + w("example.org", "Work", 2, "2 days"))}${grp("Today", w("example.jp", "Gmail", 1, "5 h") + w("north-studio.example", "Work", 1, "1 h") + `<div class="cap" style="padding:10px 0;border-top:1px solid var(--border)">+ 14 more, oldest first</div>`)}`);
  const loading = () => sheet(`<div class="row" style="margin-top:14px;gap:12px"><p class="cap grow">Still reading. 3 so far; more may join, oldest first.</p></div><div style="margin-top:12px">${w("cedar-works.example", "Work", 2, "8 days")}${w("example.com", "Gmail", 3, "4 days")}${w("example.jp", "Gmail", 1, "5 h")}${[1, 2, 3].map(() => `<div class="wr" style="cursor:default"><div class="skel" style="height:12px;width:70%"></div><span class="skel" style="width:40px"></span><span></span></div>`).join("")}</div><div style="margin-top:18px">${emptyP({ obj: "tray", u: "overview", title: "More people may join" })}</div>`);
  const empty = () => sheet(`<div style="margin-top:60px">${emptyP({ page: true, obj: "tray", u: "overview", title: "Nobody is waiting on you" })}</div>`);
  const err = () => sheet(`<div class="notice" style="margin-top:14px"><span class="glyph warn">${ICON.warn}</span><span class="grow">me@work.example signed out, so its list is from Tuesday. The Gmail list is current.</span><span class="btn sm primary">Reconnect</span></div>${grp("More than a week", w("lumen-care.example", "Gmail", 1, "9 days") + w("cedar-works.example", "Work", 2, "8 days · Tuesday’s list", true))}${grp("This week", w("example.com", "Gmail", 3, "4 days") + w("example.net", "Gmail", 1, "3 days") + w("example.org", "Gmail", 2, "2 days"))}${grp("Today", w("example.jp", "Gmail", 1, "5 h") + w("north-studio.example", "Gmail", 1, "1 h"))}`);
  const extreme = () => sheet(`${why}${grp("More than a month · 18", w("regional-health-insurance-and-benefits-office.example", "Gmail", 4, "47 days") + w("a-very-long-subdomain.of-a-property-management-company.example", "Work", 12, "40 days") + `<div class="cap" style="padding:8px 0">+ 16 more</div>`)}${grp("More than a week · 21", w("cedar-works.example", "Work", 2, "8 days") + `<div class="cap" style="padding:8px 0">+ 20 more</div>`)}${grp("This week · 25", w("example.jp", "Gmail", 1, "5 h") + `<div class="cap" style="padding:8px 0">+ 24 more</div>`)}`);
  screen("needs", "Waiting on you", "populated", () => shell("overview", normal() + full()), { note: "Opened from the glance line or See all. Grouped by age, oldest first." });
  screen("needs", "Still reading", "scanning", () => shell("overview", normal() + loading(), { status: "scanning" }), { note: "Real people first, a skeleton where rows will land." });
  screen("needs", "Nobody waiting", "empty", () => shell("overview", quiet() + empty()), { note: "Empty with purpose: the empty letter tray, what will appear, and when." });
  screen("needs", "One account signed out", "error", () => shell("overview", error() + err(), { status: "error" }), { note: "Stale rows are dimmed and say from when." });
  screen("needs", "64 people, long domains", "extreme", () => shell("overview", hugeDone() + extreme()), { note: "Group counts and first rows." });
  screen("needs", "Narrow", "populated", () => shell("overview", normal({ narrow: true }) + full(), { narrow: true }), { note: "At 720 the sheet takes the page width." });
}
