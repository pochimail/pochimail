{
  const KEYS = {
    "sw-leave": "to the Archive: out of the inbox, still searchable",
    "sw-unsub": "unsubscribe, then archive",
    "sw-trash": "to the provider’s Trash, after you approve",
    "sw-call": "opened or unclear",
    "sw-stay": "you chose Keep, or I protect them",
    "sw-keep": "you chose Keep",
  };
  const key = (c, n, l) => `<span title="${KEYS[c]}"><i class="sw ${c}"></i><b class="num">${fmt(n)}</b> ${l}</span>`;
  const mailbar = (segs, h = 22) => `<div class="ibar" style="height:${h}px;margin-top:18px" role="img" aria-label="${segs.map((s) => `${fmt(s[1])} ${s[2]}`).join(", ")}">${segs.map(([c, n]) => `<i class="${c}" style="flex:${n}"></i>`).join("")}</div><div class="ikeys" style="flex-direction:column;gap:4px">${segs.map(([c, n, l]) => key(c, n, l)).join("")}</div>`;
  const move = (sw, icon, title, why, n, act, o = {}) => `<div class="move ${o.dim ? "dim" : ""} ${o.dashed ? "dashed" : ""}"><span class="lead"><span class="glyph">${ICON[icon]}</span>${icon === "clip" || icon === "warn" ? "" : `<i class="sw ${sw}"></i>`}</span>
    <div style="min-width:0"><div class="ui ell" style="font-size:15px">${title}</div>${why ? `<div class="cap ell">${why}</div>` : ""}</div>
    <div class="figcol" style="text-align:right"><div class="fig">${n}</div><div class="cap">emails</div></div><span class="go-cue ${o.primary ? "pick" : ""}">${act}${act === "Wait" ? "" : ICON.chev}</span></div>`;
  const call = (kind, n) => `<div class="move dashed"><span class="lead"><span class="glyph">${ICON.people}</span><i class="sw sw-call"></i></span><div style="min-width:0"><div class="ui">${fmt(n)} emails to check</div><div class="cap">${kind}, opened or unclear</div></div><div class="figcol" style="text-align:right"><div class="fig">${fmt(n)}</div><div class="cap">emails</div></div><span class="go-cue">Review${ICON.chev}</span></div>`;
  const calls = `${call("Newsletters", 9100)}${call("Promotions", 6300)}${call("Alert emails", 2800)}`;
  const top = (sub, pose, t, lead, state = "") => mast({ u: "cleanup", title: "Clean up", sub, pose, state, say: t, sayCls: "say-sm", lead, size: 64 });

  const full = () => `${top("", "idle", "60,040 emails to clear")}<div class="pad" style="padding-top:14px">
    ${mailbar([["sw-leave", 31260, "archive"], ["sw-unsub", 9840, "unsubscribe"], ["sw-trash", 18940, "Trash"], ["sw-call", 18200, "your choice"], ["sw-stay", 26642, "kept"]])}
    <h2 style="margin-top:22px">Moves</h2>
    ${move("sw-leave", "archive", "Archive 31,260 alert emails", "640 senders, never opened", "31,260", "Review 640 senders", { primary: true })}
    ${move("sw-trash", "trash", "Move 18,940 promotions you never open to the Trash", "880 senders, never opened, frees 4.1 GB", "18,940", "Review 880 senders")}
    ${move("sw-unsub", "unsub", "Unsubscribe from 212 newsletters you never open", "", "9,840", "Review 212 senders")}
    ${move("sw-leave", "clip", "Save 4,812 documents only in your email", "", "4,812", "Open in Documents")}
    ${calls}</div>`;


  const reading = () => `${top("", "reading", "41,200 emails read")}<div class="pad" style="padding-top:14px">
    <div class="ibar" style="height:22px;margin-top:18px"><i class="sw-trash" style="flex:7400"></i><i class="sw-leave" style="flex:12300"></i><i class="sw-unsub" style="flex:3900"></i><i class="sw-call" style="flex:6900"></i><i class="sw-stay" style="flex:10700"></i><i class="skel" style="flex:63000"></i></div>
    <div class="ikeys"><span><i class="sw skel"></i>not read yet</span></div>
    <h2 style="margin-top:22px">Moves</h2>
    ${move("sw-leave", "archive", "Archive 12,300 alert emails", "260 senders, never opened", "12,300", "Wait")}
    ${move("sw-trash", "trash", "Move 7,400 promotions you never open to the Trash", "340 senders, never opened", "7,400", "Wait", { dim: false })}
    ${[1, 2].map(() => `<div class="move" style="cursor:default"><span class="glyph skel"></span><div><div class="skel" style="width:60%;height:14px"></div><div class="skel" style="width:40%;margin-top:8px"></div></div><div class="figcol"><div class="skel" style="width:70px;height:22px"></div></div><span class="skel" style="width:90px;height:30px;border-radius:10px"></span></div>`).join("")}</div>`;

  const done = () => `${top("", "happy", "Nothing to clear")}<div class="pad" style="padding-top:14px">
    <div class="ov" style="margin-top:6px"><div style="min-width:0">${emptyP({ obj: "pigeonholes", u: "cleanup", title: "New moves appear after each check" })}
    <div style="margin:22px 0 0"><h2>Kept</h2>${mailbar([["sw-call", 18200, "your choice"], ["sw-stay", 26642, "kept"]], 16)}
      <div class="row wrap" style="margin-top:16px"><span class="btn">Review your choices</span><span class="btn ghost">See it in Activity</span></div></div></div></div></div>`;

  const error = () => `${top("", "signedout", "60,040 emails to clear")}<div class="pad" style="padding-top:14px">
    ${mailbar([["sw-leave", 31260, "archive"], ["sw-trash", 18940, "Trash"], ["sw-call", 18200, "your choice"], ["sw-stay", 26642, "kept"]])}
    <h2 style="margin-top:22px">Moves</h2>
    ${move("sw-leave", "archive", "Archive 23,140 alert emails", "512 senders, never opened", "23,140", "Review 512 senders", { primary: true })}
    ${move("sw-trash", "trash", "Move 18,940 promotions you never open to the Trash", "880 senders, never opened, frees 4.1 GB", "18,940", "Review 880 senders")}
    ${move("sw-unsub", "unsub", "Unsubscribe from 212 newsletters you never open", "", "9,840", "Review 212 senders")}
    ${move("sw-leave", "warn", "Archive 8,120 alert emails on me@work.example", "Its emails are waiting", "8,120", "Reconnect", { dashed: true })}
    ${calls}</div>`;

  const small = () => `${top("", "idle", "113 emails to clear")}<div class="pad" style="padding-top:14px">
    ${mailbar([["sw-leave", 52, "archive"], ["sw-unsub", 33, "unsubscribe"], ["sw-trash", 28, "Trash"], ["sw-call", 31, "your choice"], ["sw-stay", 46, "kept"]])}
    <h2 style="margin-top:22px">Moves</h2>
    ${move("sw-leave", "archive", "Archive 52 alert emails", "6 senders, never opened", "52", "Review 6 senders", { primary: true })}
    ${move("sw-unsub", "unsub", "Unsubscribe from 9 newsletters you never open", "", "33", "Review 9 senders")}
    ${move("sw-trash", "trash", "Move 28 promotions you never open to the Trash", "11 senders, never opened, frees 9 MB", "28", "Review 11 senders")}
    ${call("Newsletters", 14)}${call("Promotions", 11)}${call("Alert emails", 6)}</div>`;

  const sender = (name, line, on) => `<div class="row" style="gap:12px;padding:10px 0;border-top:1px solid var(--border)"><input type="checkbox" ${on ? "checked" : ""} aria-label="${name}"><div class="grow" style="min-width:0"><div class="ui ell">${name}</div><div class="cap ell">${line}</div></div><span class="btn sm ghost">${on ? "Unsubscribe" : "Choose"}</span>${ICON.chev}</div>`;
  const panel = (foot) => `${full()}<div class="scrim"></div><div class="sheet"><div class="row" style="justify-content:space-between"><h2 style="font:450 24px/1.2 var(--font-display)">Newsletters</h2><span class="btn sm icon ghost" title="Close">${ICON.x}</span></div>
    <h3 style="margin-top:18px">Never opened</h3>${sender("sunday.example", "25 emails, never opened", true)}${sender("weekend.example", "24 emails, never opened", true)}
    <h3 style="margin-top:18px">Opened or unclear</h3>${sender("weekly.example", "26 emails, opened 10 times", false)}
    <div style="margin:auto -28px -26px;padding:16px 28px;border-top:1px solid var(--border)">${foot}</div></div>`;
  const acts = (a, b) => `<div class="row" style="justify-content:flex-end;gap:8px">${a}${b}</div>`;
  const ready = acts(`<span class="btn ghost">Cancel</span>`, `<span class="btn primary">Unsubscribe and archive 49 emails…</span>`);
  const asks = `<p class="ui" style="margin:0 0 12px"><strong>Unsubscribe and archive 49 emails from 2 senders</strong><br>I unsubscribe you from 2 senders. This part can’t be undone.</p>${acts(`<span class="btn">Cancel</span>`, `<span class="btn danger">Unsubscribe and archive 49 emails</span>`)}`;

  const o = { counts: { cleanup: "60,040", documents: 18240 }, accounts: "All accounts · 3" };
  screen("cleanup", "Full mailbox at a glance: three moves", "populated", () => shell("cleanup", full(), { ...o, tall: true }), { note: "One bar is the whole mailbox; every pattern in it is named beside its count. Moves are grouped by what happens, not by kind, so a 3,412-sender mailbox reads as five lines and the first button is the obvious next step." });
  screen("cleanup", "A move, in the panel", "populated", () => shell("cleanup", panel(ready), o), { note: "A move or a row that names one opens this sheet over the page it is on. A sender opens one level down, with a way back." });
  screen("cleanup", "A move: unsubscribe asks first", "confirm", () => shell("cleanup", panel(asks), o), { note: "The question is in the footer, in the words of the dialog used elsewhere." });
  screen("cleanup", "While Pochi reads", "scanning", () => shell("cleanup", reading(), { ...o, counts: { cleanup: "…", documents: 6920 }, status: "unknown", read: "41,200", left: "Around 40 min for this size" }), { note: "The bar fills from the left as emails are read; the skeleton part is what is still unread, and it says so. Moves appear as soon as they are certain." });
  screen("cleanup", "Every move done", "empty", () => shell("cleanup", done(), { ...o, counts: { cleanup: 0, documents: 18240 } }), { note: "Done reads as an achievement. The bar shows only what stays and your call, with the next optional step." });
  screen("cleanup", "A move waits on a signed-out account", "error", () => shell("cleanup", error(), { ...o, status: "error" }), { note: "Dashed = waiting on you. The other moves stay ready; the stuck one says why and offers the one fix." });
  screen("cleanup", "Small mailbox: 190 emails", "populated", () => shell("cleanup", small(), { ...o, counts: { cleanup: 113, documents: 7 }, accounts: "me@example.com" }), { note: "The same page scales down: three moves, the same bar and keys." });
  screen("cleanup", "Narrow", "populated", () => shell("cleanup", full(), { ...o, narrow: true, tall: true }), { note: "At 720 the figures column folds into the row; the bar and its keys stay." });

}
