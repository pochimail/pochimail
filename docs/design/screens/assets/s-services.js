{
  const level = ([name, why, names, n], cls = "") => `<div class="lv ${cls} ${n === "0" ? "quiet" : ""}"><b class="ell">${name}</b><span class="cap ell">${why}</span><span class="mgs">${names.map((each) => `<span class="mono">${each}</span>`).join("")}</span><span class="n">${n}</span>${n === "0" ? "<span></span>" : ICON.chev}</div>`;
  const rows = () => [
    level(["Sign-in", "Writes from a security or account address", ["PC", "MB", "OS", "KS"], "14"]),
    level(["Money", "Sends you payslips", ["JW", "BP"], "4"]),
    level(["Official", "Government addresses and ID documents", ["RO", "CH", "PS"], "5"]),
    level(["Home and contracts", "Sends you contracts", ["FH", "CI", "HE", "AW"], "9"]),
    level(["Paid", "Sends you invoices or tickets", ["NT", "SM", "AR", "LH"], "36"]),
    level(["Have a look", "Rare or unclear, so worth a glance", ["MC", "SA", "QF", "VC"], "58"], "look"),
    level(["Just mail", "Only newsletters, offers and alerts", ["DF", "TG", "PD", "NW"], "86"], "quiet"),
  ].join("");
  const page = (head, inner) => `${mast({ u: "setup", title: "Services", ...head })}<div class="pad" style="padding-top:8px">${inner}</div>`;
  const total = { pose: "idle", say: "212 services have written to you", lead: "68 services would matter if this address stopped working. All of this stays on your Mac." };
  const status = (label) => `<span class="btn sm ${label ? "" : "ghost"}" style="justify-self:end">${label || "Set status"}${ICON.down}</span>`;
  const filter = (on) => `<span class="seg">${["All", "No status", "Change address", "Close"].map((each) => `<span class="${each === on ? "on" : ""}">${each}</span>`).join("")}</span>`;
  const row = ([mono, name, domain, why, years, state]) => `<div class="sv"><span class="mono">${mono}</span><span class="name"><b class="ell">${name}</b><span class="cap ell">${domain}</span></span><span class="cap ell why">${why}</span><span class="years">${[...years].map((c) => `<i class="${{ 1: "a", 2: "b", 3: "c" }[c] ?? ""}"></i>`).join("")}</span>${status(state)}</div>`;
  const list = () => `<div class="pad"><span class="btn sm ghost">${ICON.back}Services</span><div class="row" style="justify-content:space-between;align-items:flex-end;flex-wrap:wrap;margin-bottom:18px"><div><h1>Home and contracts</h1><p class="muted" style="margin-top:4px">9 services</p></div>${filter("All")}</div>
    <div class="sv yrs"><span></span><span></span><span></span><span class="cap"><span>2015</span><span>2026</span></span><span></span></div>${[
    ["FH", "Fernway Housing", "Pinned, fernway-housing.example", "You moved it here, 2 contracts", "000001122333", "Keep"],
    ["CI", "Cedar Insurance", "cedar-insurance.example", "1 contract, writes once a year", "001111111111"],
    ["HE", "Harbor Energy", "harbor-energy.example", "1 contract, 84 invoices", "000022333333", "Change address"],
    ["WS", "Willow Storage", "willow-storage.example", "1 contract, quiet since 2021", "001221100000"],
  ].map(row).join("")}</div>`;
  screen("services", "One group", "populated", () => shell("services", list()));
  const fact = ([name, value]) => `<span class="muted">${name}</span><span>${value}</span>`;
  const sheet = () => `<div class="scrim"></div><div class="sheet" style="gap:18px"><div class="row" style="gap:12px;align-items:flex-start"><span class="mono">CI</span><span class="name grow"><h2 style="font:450 24px/1.2 var(--font-display)">Cedar Insurance</h2><span class="muted">cedar-insurance.example has written to you</span></span><span class="btn sm icon ghost" title="Close">${ICON.x}</span></div>
    <div style="display:grid;grid-template-columns:128px 1fr;gap:8px 16px">${[["Why here", "Sends you contracts"], ["First email", "Mar 2017"], ["Last email", "Mar 2026"], ["How often", "About once a year, 14 emails"], ["You open", "12 of 14"], ["Documents", "1 contract"]].map(fact).join("")}</div>
    <div style="max-width:320px"><span class="cap">Emails by month</span><div style="display:flex;align-items:flex-end;gap:4px;height:96px;margin:6px 0">${[3, 6, 96, 8, 3, 3, 3, 3, 14, 3, 3, 5].map((h) => `<i style="flex:1;height:${h}px;border-radius:3px;background:var(--ink-2)"></i>`).join("")}</div><div class="row cap" style="justify-content:space-between"><span>Jan</span><span>Dec</span></div></div>
    <div class="row" style="gap:8px"><span class="btn sm">Home and contracts${ICON.down}</span><span class="btn sm">Pin to top</span>${status("")}</div><span class="cap">This only notes your plan. Nothing is sent or changed.</span>
    <span class="btn" style="margin-top:auto;align-self:flex-start">Open in Gmail ${ICON.ext}</span></div>`;
  screen("services", "One service", "populated", () => shell("services", list() + sheet()));
  screen("services", "One group, narrow", "populated", () => shell("services", list(), { narrow: true }));
  screen("services", "No service with this status", "empty", () => shell("services", `<div class="pad"><span class="btn sm ghost">${ICON.back}Services</span><div class="row" style="justify-content:space-between;align-items:flex-end;flex-wrap:wrap"><h1>Money</h1>${filter("Close")}</div>${emptyP({ page: true, obj: "mailbox", u: "setup", title: "No service with this status", act: "Show all" })}</div>`));
  screen("services", "Empty group", "empty", () => shell("services", `<div class="pad"><span class="btn sm ghost">${ICON.back}Services</span><h1>Money</h1>${emptyP({ page: true, obj: "mailbox", u: "setup", title: "No service in this group", act: "Back to services" })}</div>`));
  screen("services", "By what breaks", "populated", () => shell("services", page(total, rows())));
  screen("services", "Still reading", "scanning", () => shell("services", page({ pose: "reading", say: "I’m still reading your mailbox", lead: "Services appear as I go." }, rows()), { status: "scanning" }));
  screen("services", "No service yet", "empty", () => shell("services", page({}, emptyP({ page: true, obj: "mailbox", u: "setup", title: "No service has written to you yet", act: "Back to overview" }))));
  screen("services", "Narrow", "populated", () => shell("services", page(total, rows()), { narrow: true }));
}
