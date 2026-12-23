{
  const K = [["doc", "Invoices", 1359, 34], ["sheet", "Payslips", 309, 30], ["key", "IDs", 75, 40], ["doc", "Contracts", 163, 36], ["cal", "Tickets", 296, 31], ["doc", "Other", 198, 35]];
  const kinds = (on, list = K) => `<div class="kinds" role="tablist" style="margin-top:14px">${list.map(([ic, l, n, p]) => `<div class="kind ${l === on ? "on" : ""}" role="tab" aria-selected="${l === on}">${l === on ? `<span class="showing">Showing</span>` : ""}<div class="k">${ICON[ic]}<span class="ell">${l}</span></div><div class="n">${typeof n === "number" ? fmt(n) : n}</div><div class="bar"><i style="width:${p}%"></i></div><div class="cap ell">${typeof n === "number" ? `${fmt(Math.round(n * p / 100))} saved` : "finding…"}</div></div>`).join("")}</div>`;
  const crumb = (parts) => `<span class="crumb">${ICON.folder}${parts.map((p) => `<span title="${p}">${p}</span>`).join(ICON.chev)}</span>`;
  const dest = (parts = ["Documents", "Pochimail"], o = {}) => `<div class="dest" style="${o.err ? "border:1.5px dashed var(--ink-3)" : ""}"><span class="cap" style="white-space:nowrap">${o.err ? "Can’t reach" : "Files go to"}</span>${crumb(parts)}<span class="btn sm">${o.err ? "Choose again…" : "Choose folder…"}</span></div>`;
  const months = (m, tip) => `<div class="months">${m.map((v) => `<i class="mk ${v}"></i>`).join("")}${tip ? `<span class="tip" style="left:${2 * 25 + 11}px;top:0">${tip}</span>` : ""}</div>`;
  const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const iss = (on, mono, name, sub, m, act, tip) => `<div class="iss ${on ? "on" : ""}"><span class="mono">${mono}</span><div class="ell"><b>${name}</b><div class="cap ell">${sub}</div></div>${months(m, tip)}<span class="btn sm" style="justify-self:end">${act}</span><span class="chev">${ICON.chev}</span></div>`;
  const top = (sub, d = dest(), m = {}) => `${mast({ u: "documents", title: "Documents", sub, sayCls: "say-sm", size: 64, ...m })}<div class="pad" style="padding-top:16px"><div class="row" style="justify-content:flex-end">${d}</div>`;
  const monthHead = `<div class="iss" style="padding-top:12px;padding-bottom:0;cursor:default;background:none"><span></span><span></span><div class="months">${MN.map((m, i) => `<span style="white-space:nowrap;overflow:visible">${i % 3 === 0 ? m : ""}</span>`).join("")}</div><span></span><span></span></div>`;
  const legend = `<div class="row cap wrap" style="gap:14px;margin:14px 0 0"><span><i class="mk s" style="display:inline-block;width:12px;height:8px"></i> saved</span><span><i class="mk g" style="display:inline-block;width:12px;height:8px"></i> only in Gmail</span><span><i class="mk" style="display:inline-block;width:12px;height:8px"></i> none that month</span><span>one mark per month, Jan → Dec</span></div>`;
  const detail = (o = {}) => `<aside class="detail">
    <div class="row" style="justify-content:space-between;gap:10px"><h2 class="ell">Harbor Energy</h2><span class="cap">harbor-energy.example</span></div>
    <p class="cap" style="margin:4px 0 8px">Newest first.</p>
    <div class="file"><div class="page">${ICON.doc}<span class="ext">PDF</span></div><div><b>Invoice · November 2026</b><div class="cap">84 kB · received Nov 12 · only in Gmail</div></div></div>
    <div class="file"><div class="page">${ICON.doc}<span class="ext">PDF</span></div><div><b>Invoice · October 2026</b><div class="cap">79 kB · received Oct 11 · saved</div></div></div>
    <dl class="kvs"><dt>Saved to</dt><dd>${crumb(o.long ?? ["Finance", "Invoices", "2026"])}</dd><dt>Named</dt><dd class="ell">2026-11-12 Harbor-energy invoice.pdf</dd><dt>Copies</dt><dd>Only this one</dd></dl>
    <div style="margin-top:12px"><span class="btn sm">Save 104</span></div>
    <p class="cap" style="margin:12px 0 0">PDFs are not drawn here, for safety. A saved photo or scan shows its page.</p></aside>`;
  const ROWS = () => `${monthHead}
    ${iss(true, "HE", "Harbor Energy", "154 documents · 104 only in Gmail", ["s", "s", "g", "s", "g", "s", "s", "g", "s", "s", "g", ""], "Save 104", "March 2026 · 1 invoice · only in Gmail")}
    ${iss(false, "NT", "Northwind Telecom", "73 documents · 42 only in Gmail", ["g", "s", "s", "g", "s", "g", "s", "s", "g", "s", "s", ""], "Save 42")}
    ${iss(false, "AW", "Atlas Water", "66 documents · 40 only in Gmail", ["", "", "s", "", "", "g", "", "", "s", "", "", ""], "Save 40")}
    ${iss(false, "PC", "Pixel Cloud", "62 documents · 46 only in Gmail", ["g", "g", "g", "s", "g", "g", "g", "g", "s", "g", "g", ""], "Save 46")}
    ${iss(false, "SM", "Summit Mobile", "53 documents · 38 only in Gmail", ["s", "g", "s", "g", "s", "g", "s", "g", "s", "g", "", ""], "Save 38")}`;
  const main = () => `${top("2,400 found in your email", dest(), { pose: "docs", say: "1,600 are only in Gmail. I’d save each kind to its folder.", acts: `<span class="btn primary">Save all 1,600…</span>` })}
    ${kinds("Invoices")}
    <div class="dcols"><section style="min-width:0"><div class="row" style="gap:10px"><h2>Invoices by issuer</h2><span class="seg"><span class="on">2026</span><span>2025</span><span>2024</span></span></div>${ROWS()}${legend}</section>${detail()}</div></div>`;
  const tg = (ic, l, why, n, pick) => `<div class="typeg" style="cursor:default"><span class="glyph ${pick ? "pick" : ""}">${ICON[ic]}</span><div style="min-width:0"><b>${l}</b><div class="cap ell">${why}</div></div><span class="num cap">${n}</span>${pick ? `<span class="btn sm pick">Hide</span>` : "<span></span>"}</div>`;
  const other = () => `${top("2,400 found in your email", dest(), { pose: "idle", say: "198 files I couldn’t name. 112 are small pictures, most likely logos and signatures.", lead: "Hide them and 86 are left, grouped by type so you can decide in a few clicks.", acts: `<span class="btn pick">Hide 112 small pictures</span>` })}${kinds("Other")}
    <div class="dcols"><section><h2>Other, by type</h2>
      ${tg("image", "Small pictures", "Pictures under 50 kB, most likely logos and signatures", "112", true)}${tg("doc", "PDFs", "Not named as an invoice, payslip, ID, contract or ticket", "41")}${tg("image", "Photos and scans", "Larger pictures; a saved one shows in Details", "17")}${tg("sheet", "Spreadsheets", "XLSX, CSV, ODS", "12")}${tg("zip", "Archives", "ZIP, RAR, 7Z", "9")}${tg("doc", "Everything else", "DOCX, TXT, ICS and others", "7")}
    </section><aside class="detail"><h2>Hidden stays findable</h2><p class="cap" style="margin:6px 0 0">Hidden pictures stay in Gmail. Show them again from this card any time.</p></aside></div></div>`;
  const reading = () => `${top("41 found so far · still reading", dest(), { pose: "reading", say: "I’m finding documents as I read: 41 so far, from 12 issuers." })}
    ${kinds("Invoices", [["doc", "Invoices", 24, 0], ["sheet", "Payslips", 6, 0], ["key", "IDs", 1, 0], ["doc", "Contracts", "…", 0], ["cal", "Tickets", 8, 0], ["doc", "Other", 2, 0]])}
    <div class="dcols"><section><h2>Invoices by issuer</h2>${monthHead}
      ${iss(false, "HE", "Harbor Energy", "9 so far", ["", "", "", "", "", "", "", "", "g", "g", "g", ""], "Wait")}
      ${iss(false, "NT", "Northwind Telecom", "6 so far", ["", "", "", "", "", "", "", "", "", "g", "g", ""], "Wait")}
      ${[1, 2, 3].map(() => `<div class="iss" style="cursor:default"><span class="mono skel"></span><div><div class="skel" style="width:50%;height:13px"></div><div class="skel" style="width:30%;margin-top:6px"></div></div><div class="skel" style="width:300px;height:12px"></div><span></span><span></span></div>`).join("")}
      <p class="cap" style="margin-top:10px">Shimmer = issuers I’m still reading. Saving waits until I finish, so nothing is saved twice.</p></section>
    <aside class="detail"><h2>Meanwhile</h2><p class="cap" style="margin:6px 0 12px">Check where files go. You can change it later; saved files move with it.</p>${crumb(["Documents", "Pochimail"])}<div style="margin-top:12px"><span class="btn sm">Choose folder…</span></div></aside></div></div>`;
  const empty = () => `${top("None found yet", dest(), { pose: "idle", say: "No documents in this mailbox yet." })}
    ${kinds("", [["doc", "Invoices", 0, 0], ["sheet", "Payslips", 0, 0], ["key", "IDs", 0, 0], ["doc", "Contracts", 0, 0], ["cal", "Tickets", 0, 0], ["doc", "Other", 0, 0]])}
    <div class="dcols"><section>${emptyP({ page: true, obj: "cabinet", u: "documents", title: "Issuers appear here, one row each", body: "When an invoice, payslip, ID, contract or ticket arrives as an attachment, its sender gets a row with one mark per month, and I offer to save it to your folder." })}</section>
    <aside class="detail">${emptyP({ obj: "folder", u: "documents", title: "A document opens here", body: "Choose an issuer to see its newest files, where each is saved and under which name.", act: "Choose the folder now" })}</aside></div></div>`;
  const error = () => `${top("2,400 found in your email", dest(["Backup drive", "Pochimail"], { err: true }), { pose: "signedout", say: "I can’t reach your folder, so saving waits.", acts: `<span class="btn primary">Choose again…</span>` })}
    <div class="notice" style="margin-top:20px"><span class="glyph warn">${ICON.folder}</span><span class="grow">The folder <b>Backup drive › Pochimail</b> isn’t there. If it’s on a drive, plug it in; or choose another folder. 812 saved files are safe where they were.</span><span class="btn sm primary">Choose again…</span></div>
    ${kinds("Invoices")}
    <div class="dcols"><section style="min-width:0"><div class="row" style="gap:10px"><h2>Invoices by issuer</h2></div>${ROWS().replaceAll("Save ", "Waiting · ")}${legend}</section>${detail()}</div></div>`;
  const LONGP = ["Shared drives", "Household administration and paperwork", "Finance", "Invoices and receipts from utility companies", "2026"];
  const extreme = () => `${top("18,240 found in your email", dest(["Shared drives", "…", "Invoices and receipts from utility companies", "2026"]), { pose: "docs", say: "12,904 are only in Gmail.", acts: `<span class="btn primary">Save all 12,904…</span>` })}
    ${kinds("Invoices", [["doc", "Invoices", 10412, 22], ["sheet", "Payslips", 1309, 60], ["key", "IDs", 275, 40], ["doc", "Contracts", 863, 36], ["cal", "Tickets", 2296, 11], ["doc", "Other", 3085, 5]])}
    <div class="dcols"><section style="min-width:0"><div class="row" style="gap:10px"><h2>Invoices by issuer</h2><span class="cap">612 issuers</span></div>${monthHead}
      ${iss(true, "NE", "Northern Energy and Gas Distribution Company Limited", "1,204 documents · 980 only in Gmail", ["s", "s", "g", "s", "g", "s", "s", "g", "s", "s", "g", "g"], "Save 980")}
      ${iss(false, "MU", "municipal-services-and-waste-collection.example", "640 documents · 640 only in Gmail", ["g", "g", "g", "g", "g", "g", "g", "g", "g", "g", "g", "g"], "Save 640")}
      ${iss(false, "HE", "Harbor Energy", "154 documents · 104 only in Gmail", ["s", "s", "g", "s", "g", "s", "s", "g", "s", "s", "g", ""], "Save 104")}
      <p class="cap" style="margin-top:10px">609 more issuers · loads as you scroll</p>${legend}</section>${detail({ long: LONGP })}</div></div>`;
  screen("documents", "Invoices, with an issuer open", "populated", () => shell("documents", main()), { note: "Kinds are tabs: the selected one has a 2 px ink border and ‘Showing’. Marks: solid ink = saved, dashed = only in Gmail, pale = none that month; the legend says it under the list." });
  screen("documents", "Other, by type", "populated", () => shell("documents", other()), { note: "One sage action where Pochi is sure (small pictures); the rest is grouped by type so the bucket reads in a glance. Hide asks first." });
  screen("documents", "While Pochi reads", "scanning", () => shell("documents", reading(), { status: "scanning", counts: { documents: 41 } }), { note: "Real issuers appear first with their months filling in; shimmering rows are still being read and the caption says so. Saving waits for the end." });
  screen("documents", "No documents yet", "empty", () => shell("documents", empty(), { counts: { documents: 0 } }), { note: "Says what will show here and offers the one useful step now." });
  screen("documents", "The folder can’t be reached", "error", () => shell("documents", error()), { note: "Dashed = needs you. The path control itself shows the problem; saved files are safe and the sentence says so." });
  screen("documents", "18,240 documents, long names and paths", "extreme", () => shell("documents", extreme(), { counts: { documents: 18240 } }), { note: "Paths collapse in the middle with ‘…’ and each part cuts with an ellipsis; the full path shows on hover. No sideways scroll." });
  screen("documents", "Narrow", "populated", () => shell("documents", main(), { narrow: true, tall: true }), { note: "At 720 kinds wrap to two rows of three and the detail panel goes under the list." });
}
