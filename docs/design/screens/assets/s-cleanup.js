{
  const KEYS = {
    "sw-leave": "to the Archive: out of the inbox, still searchable",
    "sw-unsub": "unsubscribe, then archive",
    "sw-trash": "to the provider’s Trash, after you approve",
    "sw-call": "your call: you open these sometimes",
    "sw-stay": "stays: you read it",
    "sw-keep": "you chose Keep",
  };
  const key = (c, n, l) => `<span><i class="sw ${c}"></i><b class="num">${fmt(n)}</b> ${l} <span class="cap">${KEYS[c]}</span></span>`;
  const mailbar = (segs, h = 22) => `<div class="ibar" style="height:${h}px;margin-top:18px" role="img" aria-label="${segs.map((s) => `${fmt(s[1])} ${s[2]}`).join(", ")}">${segs.map(([c, n]) => `<i class="${c}" style="flex:${n}"></i>`).join("")}</div><div class="ikeys" style="flex-direction:column;gap:4px">${segs.map(([c, n, l]) => key(c, n, l)).join("")}</div>`;
  const move = (sw, icon, title, why, n, act, o = {}) => `<div class="move ${o.dim ? "dim" : ""} ${o.dashed ? "dashed" : ""}"><i class="edge ${sw}"></i><span class="glyph">${ICON[icon]}</span>
    <div style="min-width:0"><div class="row" style="gap:8px"><span class="ui ell" style="font-size:15px">${title}</span>${o.pick ? `<span class="stamp-tag">${ICON.stamp}Pochi’s pick</span>` : ""}</div><div class="cap ell">${why}</div></div>
    <div class="figcol" style="text-align:right"><div class="fig">${n}</div><div class="cap">emails</div></div><span class="btn sm ${o.primary ? "pick" : ""}">${act}</span></div>`;
  const top = (sub, pose, t, lead, state = "") => mast({ u: "cleanup", title: "Clean up", sub, pose, state, say: t, sayCls: "say-sm", lead, size: 64 });

  const full = () => `${top("104,882 emails from 3,412 senders · 3 accounts", "idle", "Four moves clear 60,040 emails. The rest stays.", "Each move is one act you already know, on many senders, from the kinds I sort today: alerts, newsletters, promotions.")}<div class="pad" style="padding-top:14px">
    ${mailbar([["sw-leave", 31260, "archive"], ["sw-unsub", 9840, "unsubscribe"], ["sw-trash", 18940, "Trash"], ["sw-call", 18200, "your call"], ["sw-stay", 26642, "stay"]])}
    <div class="row" style="justify-content:space-between;margin-top:22px"><h2>Four moves, biggest first</h2><span class="cap">Nothing changes until you confirm. Undo for 30 days.</span></div>
    ${move("sw-trash", "trash", "Move 18,940 old promotions to the Trash", "880 senders · not opened in a year · frees 4.1 GB", "18,940", "Review 880 senders", { primary: true, pick: true })}
    ${move("sw-leave", "archive", "Archive 31,260 alert emails", "640 senders · automated, older than 3 months", "31,260", "Review 640 senders")}
    ${move("sw-unsub", "unsub", "Leave 212 newsletters you never open", "Unsubscribe, then archive 9,840 emails · frees 1.9 GB in the Trash later", "9,840", "Review 212 senders")}
    ${move("sw-leave", "clip", "Save 4,812 documents only in your email", "Invoices and payslips, to your folders · nothing leaves the inbox", "4,812", "Open in Documents")}
    <div class="move dashed"><i class="edge sw-call" style="border:0;background:var(--ink-4)"></i><span class="glyph">${ICON.people}</span><div style="min-width:0"><div class="ui">Your call: 1,940 senders you open now and then</div><div class="cap">18,200 emails. I won’t guess; go through them 20 at a time, biggest first.</div></div><div class="figcol" style="text-align:right"><div class="fig">18,200</div><div class="cap">emails</div></div><span class="btn sm">Start</span></div>${nextUp("After a move", [{ obj: "ledger", u: "activity", t: "A line in Activity", d: "What changed, on which accounts, with Undo for 30 days" }, { obj: "tray", u: "overview", t: "A lighter inbox", d: "Archived mail stays searchable in Gmail" }, { obj: "pigeonholes", u: "cleanup", t: "New moves after checks", d: "Only when enough old mail piles up again" }])}</div>`;


  const reading = () => `${top("41,200 emails read so far", "reading", "Moves are taking shape: 41,200 emails read so far.", "The bar grows as I read. Moves appear when I’m sure of them; I suggest nothing until the read ends.")}<div class="pad" style="padding-top:14px">
    <div class="ibar" style="height:22px;margin-top:18px"><i class="sw-trash" style="flex:7400"></i><i class="sw-leave" style="flex:12300"></i><i class="sw-unsub" style="flex:3900"></i><i class="sw-call" style="flex:6900"></i><i class="sw-stay" style="flex:10700"></i><i class="skel" style="flex:63000"></i></div>
    <div class="ikeys"><span><i class="sw skel"></i>shimmer: not read yet, about 63,000 to go</span></div>
    <h2 style="margin-top:22px">Taking shape</h2>
    ${move("sw-trash", "trash", "Old promotions you don’t open", "340 senders so far · not opened in a year", "7,400", "Wait", { dim: false })}
    ${move("sw-leave", "archive", "Automated alerts", "260 senders so far · older than 3 months", "12,300", "Wait")}
    ${[1, 2].map(() => `<div class="move" style="cursor:default"><i class="edge skel"></i><span class="glyph skel"></span><div><div class="skel" style="width:60%;height:14px"></div><div class="skel" style="width:40%;margin-top:8px"></div></div><div class="figcol"><div class="skel" style="width:70px;height:22px"></div></div><span class="skel" style="width:90px;height:30px;border-radius:10px"></span></div>`).join("")}${nextUp("When the read ends", [{ obj: "pigeonholes", u: "cleanup", t: "Moves are settled", d: "Biggest first, each one act on many senders", state: "now" }, { obj: "envelope", u: "overview", t: "You review a move", d: "Every sender listed; set any to Keep" }, { obj: "ledger", u: "activity", t: "You confirm, then Undo is there", d: "For 30 days, in Activity" }])}</div>`;

  const done = () => `${top("44,842 emails from 1,830 senders · 3 accounts", "happy", "Nothing to clear. Every move is done.", "This month you cleared 60,040 emails.")}<div class="pad" style="padding-top:14px">
    <div class="ov" style="margin-top:6px"><div style="min-width:0">${emptyP({ obj: "pigeonholes", u: "cleanup", title: "New moves land here after each check", body: "When enough old mail piles up again, I group it into moves, biggest first. Nothing waits on you now." })}
    <div style="margin:22px 0 0"><h2>What stays</h2>${mailbar([["sw-call", 18200, "your call"], ["sw-stay", 26642, "stay"]], 16)}
      <div class="row wrap" style="margin-top:16px"><span class="btn">Go through your call, 20 at a time</span><span class="btn ghost">See it in Activity</span></div></div></div></div>${nextUp("Next time", [{ obj: "door", u: "overview", t: "New mail comes in", d: "Each check sorts it into the same kinds" }, { obj: "pigeonholes", u: "cleanup", t: "A move appears here", d: "When enough old mail piles up, biggest first" }, { obj: "envelope", u: "overview", t: "Your call stays yours", d: "18,200 emails I won’t guess about" }])}</div>`;

  const error = () => `${top("104,882 emails from 3,412 senders · 3 accounts", "signedout", "Three moves are ready. One waits on your Work account.", "me@work.example signed out. Its emails stay in the moves, marked, and wait until you sign in again.")}<div class="pad" style="padding-top:14px">
    ${mailbar([["sw-leave", 31260, "archive"], ["sw-trash", 18940, "Trash"], ["sw-call", 18200, "your call"], ["sw-stay", 26642, "stay"]])}
    <h2 style="margin-top:22px">Moves</h2>
    ${move("sw-trash", "trash", "Move 18,940 old promotions to the Trash", "880 senders · frees 4.1 GB", "18,940", "Review 880 senders", { primary: true, pick: true })}
    ${move("sw-leave", "warn", "Archive 8,120 alert emails on me@work.example", "Waiting: sign in again to go on. Nothing was lost.", "8,120", "Sign in again", { dashed: true })}
    ${move("sw-leave", "archive", "Archive 23,140 alert emails", "Gmail accounts · automated, older than 3 months", "23,140", "Review 512 senders")}
    ${move("sw-unsub", "unsub", "Leave 212 newsletters you never open", "Unsubscribe, then archive 9,840 emails", "9,840", "Review 212 senders")}
    <div class="move dashed"><i class="edge sw-call" style="border:0;background:var(--ink-4)"></i><span class="glyph">${ICON.people}</span><div style="min-width:0"><div class="ui">Your call: 1,940 senders you open now and then</div><div class="cap">18,200 emails, 20 at a time, biggest first.</div></div><div class="figcol" style="text-align:right"><div class="fig">18,200</div><div class="cap">emails</div></div><span class="btn sm">Start</span></div></div>`;

  const small = () => `${top("190 emails from 47 senders", "idle", "Three moves clear 113 emails. The rest stays.")}<div class="pad" style="padding-top:14px">
    ${mailbar([["sw-leave", 52, "archive"], ["sw-unsub", 33, "unsubscribe"], ["sw-trash", 28, "Trash"], ["sw-call", 31, "your call"], ["sw-stay", 46, "stay"]])}
    <h2 style="margin-top:22px">Three moves</h2>
    ${move("sw-leave", "archive", "Archive 52 alert emails", "6 senders · automated, older than 3 months", "52", "Review 6 senders", { primary: true, pick: true })}
    ${move("sw-unsub", "unsub", "Leave 9 newsletters you never open", "Unsubscribe, then archive 33 emails", "33", "Review 9 senders")}
    ${move("sw-trash", "trash", "Move 28 old promotions to the Trash", "11 senders · frees 6 MB", "28", "Review 11 senders")}
    <div class="move dashed"><i class="edge sw-call" style="border:0;background:var(--ink-4)"></i><span class="glyph">${ICON.people}</span><div style="min-width:0"><div class="ui">Your call: 31 emails from 9 senders you open sometimes</div><div class="cap">I won’t guess; look when you like.</div></div><div class="figcol" style="text-align:right"><div class="fig">31</div><div class="cap">emails</div></div><span class="btn sm">Start</span></div></div>`;

  const o = { counts: { cleanup: "60,040", documents: 18240 }, accounts: "All accounts · 3" };
  screen("cleanup", "Full mailbox at a glance: four moves", "populated", () => shell("cleanup", full(), { ...o, tall: true }), { note: "One bar is the whole mailbox; every pattern in it is named beside its count. Moves are grouped by what happens, not by kind, so a 3,412-sender mailbox reads as five lines and the first button is the obvious next step." });
  screen("cleanup", "While Pochi reads", "scanning", () => shell("cleanup", reading(), { ...o, counts: { cleanup: "…", documents: 6920 }, status: "unknown", read: "41,200", left: "Around 40 min for this size" }), { note: "The bar fills from the left as emails are read; the shimmering part is what is still unread, and it says so. Moves appear as soon as they are certain." });
  screen("cleanup", "Every move done", "empty", () => shell("cleanup", done(), { ...o, counts: { cleanup: 0, documents: 18240 } }), { note: "Done reads as an achievement. The bar shows only what stays and your call, with the next optional step." });
  screen("cleanup", "A move waits on a signed-out account", "error", () => shell("cleanup", error(), { ...o, status: "error" }), { note: "Dashed = waiting on you. The other moves stay ready; the stuck one says why and offers the one fix." });
  screen("cleanup", "Small mailbox: 190 emails", "populated", () => shell("cleanup", small(), { ...o, counts: { cleanup: 113, documents: 7 }, accounts: "me@example.com" }), { note: "The same page scales down: three moves, the same bar and keys." });
  screen("cleanup", "Narrow", "populated", () => shell("cleanup", full(), { ...o, narrow: true, tall: true }), { note: "At 720 the figures column folds into the row; the bar and its keys stay." });

}
