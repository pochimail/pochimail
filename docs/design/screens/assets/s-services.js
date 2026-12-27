{
  const level = ([name, why, names, n], cls = "") => `<div class="lv ${cls} ${n === "0" ? "quiet" : ""}"><b class="ell">${name}</b><span class="cap ell">${why}</span><span class="mgs">${names.map((each) => `<span class="mono">${each}</span>`).join("")}</span><span class="n">${n}</span></div>`;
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
  screen("services", "By what breaks", "populated", () => shell("services", page(total, rows())));
  screen("services", "Still reading", "scanning", () => shell("services", page({ pose: "reading", say: "I’m still reading your mailbox", lead: "Services appear as I go." }, rows()), { status: "scanning" }));
  screen("services", "No service yet", "empty", () => shell("services", page({}, emptyP({ page: true, obj: "mailbox", u: "setup", title: "No service has written to you yet", act: "Back to overview" }))));
  screen("services", "Narrow", "populated", () => shell("services", page(total, rows()), { narrow: true }));
}
