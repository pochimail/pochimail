{
  const sub = (on) => `<div class="subnav">${[["Accounts", "person"], ["Documents", "clip"], ["Appearance", "sun"]].map(([l, ic]) => `<div class="nav ${l === on ? "on" : ""}" style="${l === on ? "background:var(--muted)" : ""}">${ICON[ic]}<span>${l}</span></div>`).join("")}</div>`;
  const arow = (addr) => `<div class="arow"><span class="glyph"><span class="dot" style="background:var(--provider-google-blue)"></span></span><div style="min-width:0"><b class="ell" style="display:block">${addr}</b><div class="cap ell">Gmail</div></div><span class="btn sm ghost">Remove</span></div>`;
  const srow = (t, d, ctl) => `<div class="srow"><div style="min-width:0"><div class="ui">${t}</div>${d ? `<div class="cap">${d}</div>` : ""}</div>${ctl}</div>`;
  const body = (o = {}) => `${mast({ u: "settings", title: "Settings", sub: "Everything here stays on this computer" })}<div class="pad" style="padding-top:8px"><div class="set" style="margin-top:12px">${sub("Accounts")}<div style="min-width:0">
    <div class="sblock"><div class="row" style="justify-content:space-between"><h2>Accounts</h2><span class="btn sm">${ICON.plus} Add an account</span></div>
      ${o.accounts ?? `${arow("me@example.com")}${arow("me@work.example")}`}</div>
    <div class="sblock"><h2>Documents</h2>${srow("Files go to", "Each kind gets a folder inside", `<div class="row" style="gap:8px"><span class="crumb">${ICON.folder}<span>Documents</span>${ICON.chev}<span>Pochimail</span></span><span class="btn sm">Choose folder…</span></div>`)}</div>
    <div class="sblock"><h2>Appearance</h2>${srow("Theme", "", `<span class="seg"><span>System</span><span class="${UI.dark ? "" : "on"}">Light</span><span class="${UI.dark ? "on" : ""}">Dark</span></span>`)}${srow("Language", "", `<span class="chip">${ICON.globe} English ${ICON.down}</span>`)}</div>
  </div></div></div>`;
  const signedOut = `${arow("me@example.com")}<div class="arow" style="border:1.5px dashed var(--ink-3);border-radius:12px;padding:10px 12px;margin:6px 0"><span class="glyph warn">${ICON.warn}</span><div style="min-width:0"><b class="ell" style="display:block">me@work.example</b><div class="cap">Signed out on Tuesday. Figures are from then; nothing was lost.</div></div><span class="btn sm primary">Sign in again</span><span class="btn sm ghost">Remove</span></div>`;
  const LONG = ["family.receipts.and.subscriptions.for.the.whole.household@example.com", "accounts-payable-department@long-company-name-international.example", "me@example.com", "me@work.example", "old-address-from-school@example.net", "shop@example.org"];
  const many = LONG.map(arow).join("");
  screen("settings", "All settings", "populated", () => shell("settings", body(), { tall: true }), { note: "One page, sections in a side list." });
  screen("settings", "An account signed out", "error", () => shell("settings", body({ accounts: signedOut }), { status: "error" }), { note: "Dashed = needs you, with the one fix first. The sidebar says the same thing." });
  screen("settings", "Six accounts, long addresses", "extreme", () => shell("settings", body({ accounts: many }), { tall: true, accounts: "All accounts · 6" }), { note: "Addresses cut with an ellipsis and show in full on hover." });
  screen("settings", "Narrow", "populated", () => shell("settings", body(), { narrow: true, tall: true }), { note: "At 720 the side list goes away; the sections stack." });
}
