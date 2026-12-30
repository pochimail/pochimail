{
  const K = [["doc", "Invoices", 1359], ["sheet", "Payslips", 309], ["key", "IDs", 75], ["contract", "Contracts", 163], ["cal", "Tickets", 296], ["clip", "Other", 198]];
  const sheet = `<rect x="30" y="8" width="44" height="62" rx="2" fill="var(--paper-shade)"/><rect x="28" y="6" width="44" height="62" rx="2" fill="var(--paper)"/>`;
  const lines = (d, width = 3) => `<path d="${d}" fill="none" stroke="var(--paper-shade)" stroke-width="${width}" stroke-linecap="round"/>`;
  const DRAWING = {
    Invoices: sheet + `<rect x="35" y="14" width="18" height="6" fill="var(--u-accent)"/>` + lines("M35,28 h22 M62,28 h3 M35,36 h18 M62,36 h3 M35,44 h20 M62,44 h3") + `<rect x="47" y="53" width="19" height="8" fill="var(--stamp)"/>`,
    Payslips: sheet + `<rect x="35" y="14" width="30" height="10" fill="var(--u-accent)"/>` + lines("M35,32 h30 M35,42 h30 M35,52 h30 M35,62 h30 M50,32 v30", 2),
    IDs: `<rect x="12" y="18" width="76" height="46" rx="6" fill="var(--paper)"/><rect x="12" y="24" width="76" height="8" fill="var(--u-accent)"/><circle cx="28" cy="43" r="6" fill="var(--kraft)"/><path d="M18,58 c1,-10 19,-10 20,0z" fill="var(--kraft)"/>` + lines("M46,42 h32 M46,50 h24 M46,57 h28"),
    Contracts: sheet + lines("M36,16 h28 M36,24 h28 M36,32 h28 M36,40 h20") + `<path d="M36,58 c4,-10 8,-8 7,-1 s5,3 9,-4 s2,8 12,3" fill="none" stroke="var(--obj-ink)" stroke-width="2" stroke-linecap="round"/>`,
    Tickets: `<path d="M10,22 h80 v13 a7,7 0 0 0 0,14 v13 h-80 v-13 a7,7 0 0 0 0,-14z" fill="var(--kraft)"/><path d="M66,24 v36" stroke="var(--paper)" stroke-width="2" stroke-dasharray="4 4"/><path d="M24,34 h30 M24,43 h22 M24,52 h26" stroke="var(--paper)" stroke-width="3.5" stroke-linecap="round"/><circle cx="78" cy="42" r="6" fill="var(--paper)"/>`,
    Other: OBJ.folder(16, 70, 70, 50),
  };
  const tile = (l, n, on) => `<span role="tab" aria-selected="${l === on}" data-u="documents" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 4px 8px;border-radius:16px;border:2px solid ${l === on ? "var(--foreground)" : "transparent"};background:var(--u-wall);text-align:center;opacity:${n ? 1 : 0.5}"><svg viewBox="0 0 104 80" style="width:100%;height:80px" aria-hidden="true">${DEFS}${DRAWING[l]}</svg>${l}<b style="margin-top:auto">${fmt(n)}</b></span>`;
  const tabs = (on, list = K) => `<div role="tablist" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px">${list.map(([, l, n]) => tile(l, n, on)).join("")}</div>`;
  const crumb = (parts) => `<span class="crumb">${ICON.folder}${parts.map((p) => `<span title="${p}">${p}</span>`).join(ICON.chev)}</span>`;
  const dest = (parts = ["Documents", "Pochimail"], o = {}) => `<div class="dest" style="${o.err ? "border:1.5px dashed var(--ink-3)" : ""}"><span class="cap" style="white-space:nowrap">${o.err ? "Can’t reach" : "Files go to"}</span>${crumb(parts)}<span class="btn sm">${o.err ? "Choose again…" : "Choose folder…"}</span></div>`;
  const saving = (text = "Saving to ~/Finance/Invoices") => `<p class="cap" style="margin:14px 0 0">${text} <span style="text-decoration:underline;margin-left:8px;color:var(--foreground)">Change</span></p>`;
  const row = (sender, date, saved, o = {}) => `<div class="docrow"><b class="ell">${sender}</b><span class="cap">${date}</span><span class="${saved ? "cap" : ""}">${saved ? "Saved" : "Not saved"}</span><span style="justify-self:end">${saved ? "" : `<span class="btn sm" ${o.held ? `style="opacity:.5"` : ""}>Save</span>`}</span>${ICON.chev}</div>`;
  const month = (name, rows) => `<h2 style="margin:22px 0 8px">${name}</h2>${rows}`;
  const ROWS = (o = {}) => `${month("December 2026", `${row("Harbor Energy", "Dec 12", false, o)}${row("Northwind Telecom", "Dec 9", false, o)}${row("Atlas Water", "Dec 3", true)}`)}
    ${month("November 2026", `${row("Pixel Cloud", "Nov 28", true)}${row("Summit Mobile", "Nov 14", false, o)}${row("Harbor Energy", "Nov 12", true)}`)}
    <div style="margin-top:12px"><span class="btn sm ghost">Show more</span></div>`;
  const top = (sub, d = dest(), m = {}) => `${mast({ u: "documents", title: "Documents", sub, sayCls: "say-sm", size: 64, ...m })}<div class="pad" style="padding-top:16px"><div class="row" style="justify-content:flex-end;margin-bottom:16px">${d}</div>`;
  const ready = { pose: "docs", say: "1,600 documents not saved", acts: `<span class="btn primary">Save 1,600 documents</span>` };
  const main = () => `${top(undefined, dest(), ready)}${tabs("Invoices")}${saving()}${ROWS()}</div>`;
  const other = () => `${top(undefined, dest(), ready)}${tabs("Other")}${saving("Default folder")}
    <div class="row" style="gap:10px;margin-top:14px"><span class="btn sm">Hide 112 small pictures</span></div>
    ${month("December 2026", `${row("Harbor Energy", "Dec 12", false)}${row("Atlas Water", "Dec 3", true)}`)}</div>`;
  const reading = () => `${top("1,200 emails still being read", dest(), { pose: "reading", say: "41 documents found so far. You can save them all once I finish." })}
    ${tabs("Invoices", [["doc", "Invoices", 24], ["sheet", "Payslips", 6], ["key", "IDs", 1], ["contract", "Contracts", 0], ["cal", "Tickets", 8], ["clip", "Other", 2]])}${saving()}
    ${month("December 2026", `${row("Harbor Energy", "Dec 12", false, { held: true })}${row("Northwind Telecom", "Dec 9", false, { held: true })}`)}</div>`;
  const empty = () => `${top(undefined, dest(), { pose: "idle", say: "No documents yet" })}
    ${emptyP({ page: true, obj: "cabinet", u: "documents", title: "Your documents appear here", body: "Invoices, payslips, IDs, contracts and tickets attached to email show here." })}</div>`;
  const error = () => `${top(undefined, dest(["Backup drive", "Pochimail"], { err: true }), { pose: "signedout", say: "I can’t reach your folder, so saving waits.", acts: `<span class="btn primary">Choose again…</span>` })}
    <div class="notice" style="margin-bottom:16px"><span class="glyph warn">${ICON.folder}</span><span class="grow">The folder <b>Backup drive › Pochimail</b> isn’t there. If it’s on a drive, plug it in; or choose another folder. 812 saved files are safe where they were.</span><span class="btn sm">Choose again…</span></div>
    ${tabs("Invoices")}${saving()}${ROWS({ held: true })}</div>`;
  const extreme = () => `${top(undefined, dest(["Shared drives", "…", "Invoices and receipts from utility companies", "2026"]), { pose: "docs", say: "12,904 documents not saved", acts: `<span class="btn primary">Save 12,904 documents</span>` })}
    ${tabs("Invoices", [["doc", "Invoices", 10412], ["sheet", "Payslips", 1309], ["key", "IDs", 275], ["contract", "Contracts", 863], ["cal", "Tickets", 2296], ["clip", "Other", 3085]])}
    ${saving("Saving to /Volumes/Shared drives/Household administration and paperwork/Finance/Invoices and receipts from utility companies/2026")}
    ${month("December 2026", `${row("Northern Energy and Gas Distribution Company Limited", "Dec 31", false)}${row("municipal-services-and-waste-collection.example", "Dec 30", false)}${row("Harbor Energy", "Dec 12", true)}`)}
    <div style="margin-top:12px"><span class="btn sm ghost">Show more</span></div></div>`;
  screen("documents", "Invoices", "populated", () => shell("documents", main()), { note: "Kinds are tabs, each with its own drawing and count. One list by month; the whole row opens the document in a panel over the page." });
  const fact = (k, v) => `<div class="ledger"><span class="lbl" style="margin:0">${k}</span><span style="flex:1;margin:0 8px;border-bottom:1px dotted var(--border)"></span><span>${v}</span></div>`;
  const panel = (sender, date, saved) => `<div class="scrim"></div><div class="sheet"><div class="row" style="justify-content:space-between"><h2 style="font:450 24px/1.2 var(--font-display)">${sender}</h2><span class="btn sm icon ghost" title="Close">${ICON.x}</span></div><p class="cap">${date}</p><div style="margin-top:12px">${fact("Folder", "~/Finance/Invoices")}${fact("File", saved ? "Saved" : "Not saved")}</div><div class="row" style="margin-top:auto;justify-content:flex-end;gap:8px;border-top:1px solid var(--border);padding-top:16px"><span class="btn">Open in Gmail ${ICON.ext}</span>${saved ? `<span class="btn">Show in folder</span>` : `<span class="btn primary">Save</span>`}</div></div>`;
  screen("documents", "A saved document", "populated", () => shell("documents", main() + panel("Atlas Water", "December 3, 2026", true)), { note: "Opened from a row. The folder, the state and where to go from here." });
  screen("documents", "A document not saved", "populated", () => shell("documents", main() + panel("Harbor Energy", "December 12, 2026", false)), { note: "Save leads; the folder shows when you have chosen one." });
  screen("documents", "Other", "populated", () => shell("documents", other()), { note: "The same list. Small pictures can be hidden; Hide asks first." });
  screen("documents", "While Pochi reads", "scanning", () => shell("documents", reading(), { status: "scanning", counts: { documents: 41 } }), { note: "Real rows appear as they are read. Each can be saved at once; saving them all waits for the end." });
  screen("documents", "No documents yet", "empty", () => shell("documents", empty(), { counts: { documents: 0 } }), { note: "Says what will show here." });
  screen("documents", "The folder can’t be reached", "error", () => shell("documents", error()), { note: "Dashed = needs you. The path control shows the problem; saved files are safe and the sentence says so." });
  screen("documents", "18,240 documents, long names and paths", "extreme", () => shell("documents", extreme(), { counts: { documents: 18240 } }), { note: "Sender names cut with an ellipsis; the folder path wraps. No sideways scroll." });
  screen("documents", "Narrow", "populated", () => shell("documents", main(), { narrow: true, tall: true }), { note: "At 720 the six kinds stay in one row and the rows keep every column." });
}
