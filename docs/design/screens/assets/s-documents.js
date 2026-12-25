{
  const K = [["doc", "Invoices", 1359], ["sheet", "Payslips", 309], ["key", "IDs", 75], ["contract", "Contracts", 163], ["cal", "Tickets", 296], ["clip", "Other", 198]];
  const tabs = (on, list = K) => `<div class="seg" role="tablist" style="display:flex;flex-wrap:wrap;border-radius:16px">${list.map(([ic, l, n]) => `<span class="${l === on ? "on" : ""}" role="tab" aria-selected="${l === on}">${ICON[ic] ?? ICON.doc} ${l} <span class="cap">${fmt(n)}</span></span>`).join("")}</div>`;
  const crumb = (parts) => `<span class="crumb">${ICON.folder}${parts.map((p) => `<span title="${p}">${p}</span>`).join(ICON.chev)}</span>`;
  const dest = (parts = ["Documents", "Pochimail"], o = {}) => `<div class="dest" style="${o.err ? "border:1.5px dashed var(--ink-3)" : ""}"><span class="cap" style="white-space:nowrap">${o.err ? "Can’t reach" : "Files go to"}</span>${crumb(parts)}<span class="btn sm">${o.err ? "Choose again…" : "Choose folder…"}</span></div>`;
  const saving = (text = "Saving to ~/Finance/Invoices") => `<p class="cap" style="margin:14px 0 0">${text} <span style="text-decoration:underline;margin-left:8px;color:var(--foreground)">Change</span></p>`;
  const row = (sender, date, saved, o = {}) => `<div class="docrow"><b class="ell">${sender}</b><span class="cap">${date}</span><span class="${saved ? "cap" : ""}">${saved ? "Saved" : "Not saved"}</span><span style="justify-self:end">${saved ? "" : `<span class="btn sm" ${o.held ? `style="opacity:.5"` : ""}>Save</span>`}</span>${saved ? ICON.folder : ICON.ext}</div>`;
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
  screen("documents", "Invoices", "populated", () => shell("documents", main()), { note: "Kinds are tabs with their count. One list by month; the whole row opens the folder when saved, the email when not, and the icon at its end says which." });
  screen("documents", "Other", "populated", () => shell("documents", other()), { note: "The same list. Small pictures can be hidden; Hide asks first." });
  screen("documents", "While Pochi reads", "scanning", () => shell("documents", reading(), { status: "scanning", counts: { documents: 41 } }), { note: "Real rows appear as they are read. Each can be saved at once; saving them all waits for the end." });
  screen("documents", "No documents yet", "empty", () => shell("documents", empty(), { counts: { documents: 0 } }), { note: "Says what will show here." });
  screen("documents", "The folder can’t be reached", "error", () => shell("documents", error()), { note: "Dashed = needs you. The path control shows the problem; saved files are safe and the sentence says so." });
  screen("documents", "18,240 documents, long names and paths", "extreme", () => shell("documents", extreme(), { counts: { documents: 18240 } }), { note: "Sender names cut with an ellipsis; the folder path wraps. No sideways scroll." });
  screen("documents", "Narrow", "populated", () => shell("documents", main(), { narrow: true, tall: true }), { note: "At 720 the tabs wrap and the rows keep every column." });
}
