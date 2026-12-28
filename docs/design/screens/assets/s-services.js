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
  const row = ([mono, name, domain, why, years]) => `<div class="sv"><span class="mono">${mono}</span><span class="name"><b class="ell">${name}</b><span class="cap ell">${domain}</span></span><span class="cap ell why">${why}</span><span class="years">${[...years].map((c) => `<i class="${{ 1: "a", 2: "b", 3: "c" }[c] ?? ""}"></i>`).join("")}</span></div>`;
  const list = () => `<div class="pad"><span class="btn sm ghost">${ICON.back}Services</span><h1>Home and contracts</h1><p class="muted" style="margin:4px 0 18px">9 services</p>
    <div class="sv yrs"><span></span><span></span><span></span><span class="cap"><span>2015</span><span>2026</span></span></div>${[
    ["FH", "Fernway Housing", "fernway-housing.example", "2 contracts, 31 invoices", "000001122333"],
    ["CI", "Cedar Insurance", "cedar-insurance.example", "1 contract, writes once a year", "001111111111"],
    ["HE", "Harbor Energy", "harbor-energy.example", "1 contract, 84 invoices", "000022333333"],
    ["WS", "Willow Storage", "willow-storage.example", "1 contract, quiet since 2021", "001221100000"],
  ].map(row).join("")}</div>`;
  screen("services", "One group", "populated", () => shell("services", list()));
  screen("services", "One group, narrow", "populated", () => shell("services", list(), { narrow: true }));
  screen("services", "Empty group", "empty", () => shell("services", `<div class="pad"><span class="btn sm ghost">${ICON.back}Services</span><h1>Money</h1>${emptyP({ page: true, obj: "mailbox", u: "setup", title: "No service in this group", act: "Back to services" })}</div>`));
  screen("services", "By what breaks", "populated", () => shell("services", page(total, rows())));
  screen("services", "Still reading", "scanning", () => shell("services", page({ pose: "reading", say: "I’m still reading your mailbox", lead: "Services appear as I go." }, rows()), { status: "scanning" }));
  screen("services", "No service yet", "empty", () => shell("services", page({}, emptyP({ page: true, obj: "mailbox", u: "setup", title: "No service has written to you yet", act: "Back to overview" }))));
  screen("services", "Narrow", "populated", () => shell("services", page(total, rows()), { narrow: true }));
}
